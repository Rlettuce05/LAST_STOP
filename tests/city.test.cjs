const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href;
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
});
after(async () => browser?.close());

async function openCity(t, touch = false) {
  const page = await browser.newPage({ hasTouch: touch, isMobile: touch });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  // Advance the simulation explicitly so random events cannot change the test scene.
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto(url);
  await page.evaluate(() => document.getElementById('start').click());
  return page;
}

test('中止の確認を拒否した場合は乗車を維持し、承認した場合だけ指定車両を撤去する', async t => {
  const page = await openCity(t);
  const result = await page.evaluate(() => {
    const count = cars.length,
      balance = cash;
    missionIndex = jobs.findIndex(job => job.type === 'car');
    startMission();
    const car = mission.vehicle;
    p.car = car;
    car.driver = 'player';
    car.speed = 50;
    window.confirm = () => false;
    startMission();
    const retained = mission?.vehicle === car && p.car === car && cars.includes(car);
    window.confirm = () => true;
    startMission();
    return [
      retained,
      mission,
      p.car,
      car.driver,
      car.speed,
      cars.includes(car),
      cars.length - count,
      cash - balance
    ];
  });
  assert.deepEqual(result, [true, null, null, null, 0, false, 0, 0]);
});

test('複数回の中止、入院、拘禁で指定車両が残らず、自家用車を失わない', async t => {
  const page = await openCity(t);
  const result = await page.evaluate(() => {
    const count = cars.length,
      own = cars.find(v => v.owned);
    window.confirm = () => true;
    p.car = own;
    for (let i = 0; i < jobs.length * 4; i++) {
      startMission();
      startMission();
    }
    const kept = p.car === own;
    const carJob = jobs.findIndex(job => job.type === 'car');
    missionIndex = carJob;
    startMission();
    respawn();
    missionIndex = carJob;
    startMission();
    life.casePoints = 1;
    lifeSurrender();
    return [kept, cars.includes(own), cars.length - count, mission, mode];
  });
  assert.deepEqual(result, [true, true, 0, null, 'jail']);
});

test('出勤通知は同じ勤務につき一度だけ鳴り、660 Hz から 880 Hz に変わる', async t => {
  const page = await openCity(t);
  const result = await page.evaluate(async () => {
    const rate = 48000;
    const ctx = new OfflineAudioContext(1, rate * 0.3, rate);
    let count = 0;
    audio = {
      currentTime: 0,
      destination: ctx.destination,
      createGain: () => ctx.createGain(),
      createOscillator() {
        count++;
        return ctx.createOscillator();
      }
    };
    career.id = 'retail';
    career.next = careerNow() + SHIFT_NOTICE + 1;
    tickShiftReminder();
    const early = count;
    career.next--;
    tickShiftReminder();
    tickShiftReminder();
    const samples = (await ctx.startRendering()).getChannelData(0);
    function frequency(start) {
      let cycles = 0;
      for (let i = start; i < start + rate * 0.075; i++) {
        if (samples[i] <= 0 && samples[i + 1] > 0) cycles++;
      }
      return cycles / 0.075;
    }
    return [early, count, frequency(0), frequency(rate * 0.1)];
  });
  assert.deepEqual(result.slice(0, 2), [0, 1]);
  assert.ok(Math.abs(result[2] - 660) < 14);
  assert.ok(Math.abs(result[3] - 880) < 14);
});

for (const touch of [false, true]) {
  test(
    (touch ? 'タッチ端末' : 'PC') + 'で左HUDを通して操作でき、最新の事件とメニューボタンが見える',
    async t => {
      const page = await openCity(t, touch);
      await page.evaluate(() => {
        spawnCityEvent('cargo', 3);
        spawnCityEvent('aid', 2);
        spawnCityEvent('clash', 1);
        missionIndex = jobs.findIndex(job => job.type === 'car');
        startMission();
        career.id = 'mechanic';
        career.site = facilities.findIndex(b => b.type === 'garage');
        career.next = careerNow() + 12;
        update(1 / 60);
        render();
      });
      const sizes = touch
        ? [
            [320, 568],
            [360, 640],
            [568, 320],
            [844, 390]
          ]
        : [
            [1280, 720],
            [960, 540]
          ];
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const result = await page.evaluate(() => {
          const hit = el => {
            const r = el.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id;
          };
          const panels = [$('mission'), $('cityEvents')];
          const events = [...document.querySelectorAll('.eventItem')].filter(el => el.offsetHeight);
          return {
            targets: panels.map(hit),
            clipped: panels.some(el => el.scrollHeight > el.clientHeight),
            count: events.length,
            latest: events.at(-1)?.textContent.includes(cityEvents.at(-1).name),
            buttons: ['lifeButton', 'talkButton', 'empButton'].every(id => hit($(id)) === id)
          };
        });
        assert.deepEqual(
          result,
          {
            targets: ['game', 'game'],
            clipped: false,
            count: touch || height <= 650 ? 1 : 3,
            latest: true,
            buttons: true
          },
          width + 'x' + height
        );
        for (const id of ['mission', 'cityEvents']) {
          const box = await page.locator('#' + id).boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          assert.equal(await page.evaluate(() => mouse.down), true);
          await page.mouse.up();
        }
      }
    }
  );
}

test('職業ボタンのタップで、開いたメニューの項目まで選択されない', async t => {
  const page = await openCity(t, true);
  await page.setViewportSize({ width: 360, height: 640 });
  const button = await page.locator('[data-key="j"]').boundingBox();
  await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
  assert.deepEqual(await page.evaluate(() => [mode, career.id, waypoint]), ['career', null, null]);
});

test('勤務タスクの優先、退勤精算、保存と再開での勤務履歴の維持', async t => {
  const page = await openCity(t);
  const expected = await page.evaluate(() => {
    const shop = facilities.find(b => b.type === 'shop');
    enterBuilding(shop);
    careerHire(
      careers.find(c => c.id === 'retail'),
      shop
    );
    careerStart();
    // The shop counter is closer than the shift task, but work takes priority.
    p.x = 635;
    p.y = 190;
    keyAction('e');
    const task = mode;
    keyAction('escape');
    shift.count = 2;
    time += 30;
    careerEnd('退勤');
    const saved = saveGame();
    return [task, saved, cash, career.next, life.journal[0].text];
  });
  assert.equal(expected[0], 'work');
  assert.equal(expected[1], true);
  assert.ok(expected[2] > 250);
  await page.reload();
  const actual = await page.evaluate(() => [cash, career.next, life.journal[0].text]);
  assert.deepEqual(actual, expected.slice(2));
});

test('合法の回収許可は指定車両だけに適用される', async t => {
  const page = await openCity(t);
  assert.deepEqual(
    await page.evaluate(() => {
      missionIndex = 1;
      startMission();
      const v = mission.vehicle;
      p.x = v.x;
      p.y = v.y;
      enterExit();
      update(0.04);
      const accepted =
        p.car === v && mission.stage === 'drop' && !v.stolen && !wanted && !career.record && !stats.stolen;
      enterExit();
      const other = cars.find(o => !o.driver && !o.owned && o !== v);
      p.x = other.x;
      p.y = other.y;
      enterExit();
      return [accepted, wanted, career.record, stats.stolen];
    }),
    [true, 1, 1, 1]
  );
});
test('屋内で屋外が進み、事件で死亡した住民が名簿に反映される', async t => {
  const page = await openCity(t);
  assert.deepEqual(
    await page.evaluate(() => {
      enterBuilding(facilities[0]);
      const a = people[0],
        v = cars[0],
        old = { ...a },
        car = { ...v };
      for (let j = 0; j < 50; j++) update(0.04);
      eventShots.push({ x: a.x, y: a.y, vx: 0, vy: 0, life: 1, damage: 100, source: people[20] });
      update(0.04);
      return [
        dist(a, old) > 20,
        dist(v, car) > 20,
        a.dead,
        life.residents[a.residentId].dead,
        scene.b === facilities[0]
      ];
    }),
    [true, true, true, true, true]
  );
});
test('セーブで勤務・車両・事件参加者の参照と乱数の続きが復元され、同じ事件は二重精算されない', async t => {
  const page = await openCity(t);
  const expected = await page.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'taxi');
    p.x = b.door.x;
    p.y = b.door.y;
    careerHire(
      careers.find(c => c.id === 'taxi'),
      b
    );
    careerStart();
    if (!shift) throw Error('taxi shift missing');
    p.x = shift.vehicle.x;
    p.y = shift.vehicle.y;
    enterExit();
    spawnCityEvent('breakdown', 5);
    missionIndex = 1;
    startMission();
    for (let i = 0; i < 30; i++) update(0.04);
    const saved = saveGame();
    return [saved, time, cityEvents[0].remaining, randomUnit(), p.car.id];
  });
  await page.reload();
  const actual = await page.evaluate(() => {
    play();
    const e = cityEvents[0],
      same =
        p.car === shift.vehicle &&
        cars.includes(p.car) &&
        people.includes(shift.passenger) &&
        people.includes(e.victim) &&
        e.actors.includes(e.victim) &&
        cars.includes(e.vehicle) &&
        cars.includes(mission.vehicle);
    const before = cash;
    const result = [same, time, e.remaining, randomUnit(), p.car.id];
    finishCityEvent(e, true, '完了');
    finishCityEvent(e, true, '完了');
    return [...result, cash - before === e.reward];
  });
  assert.deepEqual(actual, [...expected, true]);
});
test('固定シード108秒の一般交通で持続的な閉塞や車両の飛びがない', async t => {
  const page = await openCity(t);
  const results = await page.evaluate(() =>
    [7, 42, 173].map(seed => {
      init(seed);
      play();
      let n = 0,
        stopped = 0,
        slow = 0,
        peak = 0,
        mean = 0;
      const vehicles = cars.filter(v => v.traffic),
        last = vehicles.map(v => ({ ...v }));
      for (let j = 0; j < 2700; j++) {
        update(0.04);
        for (const [i, v] of vehicles.entries()) {
          n++;
          stopped += v.speed < 2;
          slow += v.stopped > 10;
          mean += v.speed;
          peak = Math.max(peak, dist(last[i], v));
          last[i].x = v.x;
          last[i].y = v.y;
        }
      }
      return {
        seed,
        stop: stopped / n,
        long: slow / n,
        avg: mean / n,
        peak,
        count: vehicles.filter(v => cars.includes(v)).length
      };
    })
  );
  t.diagnostic(JSON.stringify(results));
  for (const r of results) {
    assert.equal(r.count, 21);
    assert.ok(r.peak < 30 && r.stop < 0.3 && r.long < 0.03);
  }
});

test('業務終了後は車庫で返却して初めて精算し、放置時は会社が回収する', async t => {
  const page = await openCity(t);
  const result = await page.evaluate(() => {
    const b = facilities.find(b => b.type === 'taxi');
    p.x = b.door.x;
    p.y = b.door.y;
    careerHire(
      careers.find(c => c.id === 'taxi'),
      b
    );
    careerStart();
    const v = shift.vehicle;
    p.x = v.x;
    p.y = v.y;
    enterExit();
    shift.count = 1;
    time += 120;
    update(0.04);
    const pending = !!shift?.returning && p.car === v && cars.includes(v) && career.shifts === 0;
    interact();
    const done = shift === null && p.car === null && v.stored && career.shifts === 1;
    p.x = b.door.x;
    p.y = b.door.y;
    time += 480;
    careerStart();
    const reuse = shift.vehicle === v;
    careerEnd('中断', true);
    const reclaim = !!v.service && cars.includes(v) && career.strikes > 0;
    return [pending, done, reuse, reclaim];
  });
  assert.deepEqual(result, [true, true, true, true]);
});
test('出張給油・復旧は有料で時間がかかり、予約はセーブをまたいで残る', async t => {
  const page = await openCity(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const v = cars.find(o => o.owned);
      v.fuel = 0;
      v.hp = 0;
      v.dead = true;
      orderService(v, 'repair');
      const refused = !orderService(v, 'repair');
      saveGame();
      init();
      loadGame();
      const car = cars.find(o => o.id === v.id);
      const before = car.dead;
      advancePassive(11);
      orderService(car, 'fuel');
      advancePassive(6);
      return [before, refused, car.dead, car.hp, car.fuel, cash];
    }),
    [true, true, false, 65, 50, 120]
  );
});
test('キーボードでメニューを移動・決定・終了し、入力が移動に残らない', async t => {
  const page = await openCity(t);
  await page.keyboard.down('w');
  await page.keyboard.press('l');
  await page.keyboard.press('Tab');
  assert.match(await page.evaluate(() => document.activeElement.textContent), /車両/);
  await page.keyboard.press('Enter');
  assert.match(await page.locator('#lifeTitle').textContent(), /ロードサービス/);
  await page.keyboard.press('Escape');
  await page.keyboard.down('w');
  assert.deepEqual(await page.evaluate(() => [mode, keys.size]), ['play', 0]);
  await page.keyboard.up('w');
});
