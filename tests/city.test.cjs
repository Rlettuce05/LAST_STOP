const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(resolve(__dirname, '../last_stop_city_v9.html')).href;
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
