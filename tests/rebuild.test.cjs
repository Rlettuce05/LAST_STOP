'use strict';
const { test, before, after } = require('node:test');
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
async function street(t, { live = false, touch = false } = {}) {
  const page = await browser.newPage({
    hasTouch: touch,
    isMobile: touch,
    viewport: { width: 1280, height: 720 }
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  if (!live) await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
  await page.goto(url);
  await page.keyboard.press('Enter');
  return page;
}
test('通常入力で掲示板を読み、休憩して裏路地の放送を見つける', async t => {
  const page = await street(t, { live: true });
  const key = k => page.keyboard.press(k);
  const walk = async (k, axis, target) => {
    await page.keyboard.down(k);
    try {
      await page.waitForFunction(([axis, target]) => cityDebug.player[axis] <= target, [axis, target]);
    } finally {
      await page.keyboard.up(k);
    }
  };
  await key('f');
  await key('x');
  await key('c');
  assert.equal(await page.evaluate(() => !!p.car && p.car.lamps != null && p.car.hornAt >= 0), true);
  await key('f');
  await walk('w', 'y', 483);
  await walk('a', 'x', 515);
  await key('e');
  await page.getByText(/客船ターミナル開業式/).waitFor();
  await page.getByRole('button', { name: /ゲーム機を地図/ }).click();
  await walk('a', 'x', 416);
  await key('e');
  assert.equal(await page.evaluate(() => p.seat), 'row-bench');
  await walk('a', 'x', 305);
  await walk('w', 'y', 318);
  await key('e');
  await page.getByRole('button', { name: '波止場 FM' }).click();
  assert.deepEqual(
    await page.evaluate(() => [mode, life.street.station, cash, stats.earned, p.seat, waypoint?.x]),
    ['play', 1, 250, 0, null, 500]
  );
  await key('k');
  await page.reload();
  await key('Enter');
  assert.deepEqual(await page.evaluate(() => life.street.discoveries), [
    'seen-0',
    'row-board',
    'row-bench',
    'row-radio'
  ]);
});

test('通常入力でゲーム機を遊び、三回の操作後に再挑戦できる', async t => {
  const page = await street(t, { live: true });
  await page.keyboard.down('w');
  await page.waitForFunction(() => cityDebug.player.y < 315);
  await page.keyboard.up('w');
  await page.keyboard.down('a');
  await page.waitForFunction(() => cityDebug.player.x < 514);
  await page.keyboard.up('a');
  await page.keyboard.press('e');
  const grab = page.getByRole('button', { name: 'つかむ' });
  await grab.waitFor();
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => Math.abs(cabinet.position - cabinet.goal) < 0.04);
    await page.keyboard.press('Enter');
  }
  const score = await page.evaluate(() => life.street.best);
  assert.ok(score > 0 && score <= 3);
  await page.getByRole('button', { name: 'もう一度遊ぶ' }).click();
  assert.equal(await page.evaluate(() => cabinet.tries), 0);
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(() => [mode, cabinet, cash, mouse.down]), ['play', null, 250, false]);
});

test('店内にいても固有住民の会話、休憩、買い物が進み、音への反応が異なる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const [mina, so] = people.filter(n => n.routine);
    enterBuilding(facilities[0]);
    const poses = new Set(),
      speech = new Set();
    for (let i = 0; i < 1600; i++) {
      update(0.04);
      for (const n of [mina, so]) {
        poses.add(n.routine.pose);
        speech.add(n.speech?.text);
      }
    }
    exitBuilding();
    return [
      poses.has('shop'),
      poses.has('sit'),
      poses.has('drink'),
      poses.has('listen'),
      speech.has('今日もぴったり。'),
      speech.has('早いのは君の配達。'),
      mina.id !== so.id
    ];
  });
  assert.deepEqual(result, Array(7).fill(true));
});

test('缶かごの衝突と減速、飲み物の精算、路地の状態を復元する', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    const find = kind => life.street.objects.find(o => o.kind === kind);
    const bin = find('bin'),
      old = bin.x;
    p.x = bin.x + 21;
    p.y = bin.y;
    interact();
    let nearestWall = old,
      nearestPlayer = Infinity,
      rebounded = false;
    for (let j = 0; j < 85; j++) {
      update(0.04);
      nearestWall = Math.min(nearestWall, bin.x);
      nearestPlayer = Math.min(nearestPlayer, dist(bin, p));
      if (bin.vx > 0) rebounded = true;
    }
    const stopped =
      nearestWall < old && rebounded && nearestPlayer >= p.r + 9 && bin.vx === 0 && !blocked(bin.x, bin.y, 9);
    const vending = find('drink');
    p.x = vending.x;
    p.y = vending.y;
    career.hunger = 60;
    interact();
    const before = cash;
    $('lifeBody').querySelector('button').click();
    saveGame();
    init(444);
    loadGame();
    return [stopped, bin.x === find('bin').x, before - cash, career.hunger];
  });
  assert.deepEqual(result, [true, true, 4, 66]);
});

test('旧形式11の保存位置・住民関係・所持金・乱数を保って街区を追加する', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(7);
      play();
      const r = life.residents['street-1'];
      r.met = 2;
      r.name = '知人';
      r.friend = 11;
      const raw = JSON.parse(snapshotWorld());
      delete raw.life.street;
      for (const n of raw.people) delete n.routine;
      raw.time = 123;
      raw.p.x = 955;
      raw.cash = 298;
      localStorage.setItem(SAVE_KEY, JSON.stringify(raw));
      const ok = loadGame();
      const restored = life.residents['street-1'];
      return [
        ok,
        restored.name,
        restored.friend,
        p.x,
        cash,
        time,
        rngState === raw.rngState,
        life.street.objects.filter(o => o.id.startsWith('row-')).length,
        people.filter(a => a.routine && localById.get(a.residentId)?.place === undefined).length
      ];
    }),
    [true, '知人', 11, 955, 298, 123, true, 6, 2]
  );
});

test('無許可の乗車は取り消せる。許可車では確認せず、重量と路面が挙動に反映される', async t => {
  const page = await street(t);
  let dialogs = 0;
  page.on('dialog', async d => {
    dialogs++;
    await d.dismiss();
  });
  const state = await page.evaluate(() => {
    const other = cars.find(v => !v.driver && !v.owned);
    p.x = other.x;
    p.y = other.y;
    enterExit();
    const declined = !wanted && !p.car && !stats.stolen;
    const speed = (kind, hp, park) => {
      init(42);
      play();
      enterExit();
      const v = p.car;
      Object.assign(v, { kind, hp, x: park ? 1500 : 1150, y: park ? 230 : 600, dir: 0, travelDir: 0 });
      keys.add('w');
      for (let i = 0; i < 14; i++) carUpdate(v, 0.02);
      keys.clear();
      return v.speed;
    };
    const base = speed('sedan', 100, false);
    return [
      declined,
      base > speed('バス', 100, false),
      base > speed('sedan', 30, false),
      base > speed('sedan', 100, true)
    ];
  });
  assert.deepEqual(state, [true, true, true, true]);
  assert.equal(dialogs, 1);
});

test('省表示と常時表示の切替、危険・勤務の自動表示、遠方の事件の通知抑制', async t => {
  const page = await street(t, { touch: true });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    const values = await page.evaluate(() => {
      init(42);
      play();
      resize();
      spawnCityEvent('cargo', 19);
      updateUI();
      const visible = id => !!$(id).getClientRects().length;
      const quiet =
        !visible('cityEvents') &&
        !visible('mission') &&
        !visible('speedometer') &&
        !notice.some(n => n.s.includes('落とし物'));
      const hud = $('hudToggle').getBoundingClientRect();
      const usable = document.elementFromPoint(hud.x + 4, hud.y + 4) === $('hudToggle');
      career.id = 'retail';
      career.site = 0;
      career.next = careerNow() + 5;
      career.hunger = 10;
      p.hp = 23;
      updateUI();
      return [
        quiet,
        usable,
        visible('clock'),
        visible('mini'),
        visible('mission'),
        visible('streetStatus'),
        $('streetStatus').textContent.includes('HP 23')
      ];
    });
    assert.deepEqual(values, Array(7).fill(true), width + 'x' + height);
  }
  await page.keyboard.press('v');
  await page.reload();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#cityEvents').isVisible(), true);
});
test('通常操作で第八駐車場を発見し、夜の会場案内から次の場所を選ぶ', async t => {
  const page = await street(t, { live: true });
  await page.keyboard.down('s');
  await page.waitForFunction(() => cityDebug.player.y > 1056);
  await page.keyboard.up('s');
  await page.keyboard.down('a');
  await page.waitForFunction(() => cityDebug.player.x < 318);
  await page.keyboard.up('a');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: /次の手がかり.*夜更け食堂/ }).click();
  await page.keyboard.press('m');
  assert.equal(await page.locator('#map').isVisible(), true);
  assert.deepEqual(
    await page.evaluate(() => [
      life.street.discoveries.includes('seen-5'),
      life.street.discoveries.includes('seen-9'),
      waypoint.x,
      waypoint.y
    ]),
    [true, false, 2750, 1091]
  );
});

test('各地区の目印と住民の動線が通行でき、朝昼夕夜で活動が変わる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const sites = [...life.street.objects, ...locals.flatMap(a => a.route.map(([x, y]) => ({ x, y })))];
    const invalid = sites.filter(o => blocked(o.x, o.y, p.r)).length;
    const seen = locals.map(() => new Set());
    const peopleByID = new Map(people.map(a => [a.residentId, a]));
    for (let j = 0; j < 2400; j++) {
      update(0.08);
      locals.forEach((a, i) => seen[i].add(peopleByID.get(a.id).routine.point));
    }
    const reached = locals.every((a, i) => seen[i].size === a.route.length);
    const schedule = [6, 12, 17, 23].map(h => {
      time = (1440 - 1060 + h * 60) / 3;
      render();
      return partOfDay();
    });
    return [invalid, reached, new Set(quarterKeys).size, landmarks.length, schedule];
  });
  assert.deepEqual(result, [0, true, 6, 7, ['morning', 'day', 'dusk', 'night']]);
});

test('閉店中の利用制限と従業員の入店、日付をまたぐ営業、治安悪化での早仕舞い', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'cafe');
    p.x = b.door.x;
    p.y = b.door.y;
    const states = [17, 23, 1, 5, 12].map(h => {
      time = (1440 - 1060 + h * 60) / 3;
      return mayEnter(b);
    });
    interact();
    const denied = !scene && actionNear().label.includes('閉店');
    careerHire(
      careers.find(c => c.id === 'cafe'),
      b
    );
    interact();
    const employee = scene?.b === b;
    exitBuilding();
    time = (1440 - 1060 + 3 * 60) / 3;
    const before = doorState(b).open;
    life.districts[blockId(b.door)].safety = 35;
    return [states, denied, employee, before, !doorState(b).open];
  });
  assert.deepEqual(result, [[true, true, true, false, false], true, true, true, true]);
});

test('事件の候補は同じ時刻と地区条件なら観測位置に依存しない', async t => {
  const page = await street(t);
  const results = await page.evaluate(() =>
    [false, true].map(inside => {
      init(42);
      play();
      if (inside) {
        const shop = facilities.find(b => b.type === 'shop');
        enterBuilding(shop);
      } else {
        p.x = 2900;
        p.y = 2190;
      }
      rngState = 852;
      return ['aid', 'cargo', 'robbery'].map(kind => spawnCityEvent(kind).block);
    })
  );
  assert.deepEqual(results[0], results[1]);
});

test('徒歩でミナと知り合い、同行・同乗・保存再開・待機・帰還まで操作できる', async t => {
  const page = await street(t, { live: true });
  const key = k => page.keyboard.press(k);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  async function walk(k, axis, n, sign) {
    await page.keyboard.down(k);
    try {
      await page.waitForFunction(([axis, n, sign]) => (p[axis] - n) * sign >= 0, [axis, n, sign]);
    } finally {
      await page.keyboard.up(k);
    }
  }
  await walk('w', 'y', 491, -1);
  await walk('a', 'x', 378, -1);
  await key('t');
  await click('挨拶・近況を話す');
  await click('連絡先を交換する');
  await click('散歩に誘う');
  assert.equal(await page.evaluate(() => companion()?.residentId), 'street-1');
  await walk('d', 'x', 521, 1);
  await walk('s', 'y', 633, 1);
  await key('f');
  await page.waitForFunction(() => companion()?.onBoard);
  assert.deepEqual(
    await page.evaluate(() => {
      const id = companion().id,
        car = p.car.id;
      return [
        saveGame(),
        loadGame(),
        companion().id === id,
        p.car.id === car,
        companion().rideId === p.car.id,
        people.filter(n => n.id === id).length
      ];
    }),
    [true, true, true, true, true, 1]
  );
  await key('t');
  await page
    .getByText(/同乗中/)
    .first()
    .waitFor();
  await key('Escape');
  await key('f');
  await key('t');
  await click('ここで待ってもらう');
  const old = await page.evaluate(() => [companion().x, companion().y]);
  await walk('w', 'y', 545, -1);
  assert.deepEqual(await page.evaluate(() => [companion().x, companion().y]), old);
  await key('t');
  await click('一緒に歩く');
  await page.waitForFunction(() => dist(companion(), p) < 50);
  await key('t');
  await click('帰ってもらう');
  await page.waitForFunction(() => !life.company && !people.find(a => a.residentId === 'street-1').goHome);
});

test('後続車の停車で抗議が起き、仲裁と声かけのどちらでも収まる', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const a = people[1],
        b = people[2],
        v = cars[0],
        l = lanes[v.edge];
      Object.assign(v, lanePoint(l, 120), { along: 120, speed: 0, stopped: 0, turn: null });
      const obstruction = cars.find(c => c.owned);
      Object.assign(obstruction, lanePoint(l, 166));
      Object.assign(a, lanePoint(l, 105));
      Object.assign(b, lanePoint(l, 78));
      for (let j = 0; j < 30; j++) {
        time += 0.1;
        advanceTraffic(v, 0.1);
      }
      const result = [!!v.speech, a.attention?.kind, b.attention?.kind];
      for (let j = 0; j < 110; j++) {
        time += 0.1;
        pedestrianTick(0.1);
      }
      result.push(!a.attention && !b.attention);
      protest(a, obstruction);
      settleDispute(a, true);
      return [...result, !a.attention, life.residents[a.residentId].friend];
    }),
    [true, 'protest', 'mediate', true, true, 5]
  );
});

test('店内の間にも住民が負傷者に駆け寄り、無報酬で救護する。担当中は搬送を優先', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(16);
      play();
      const e = spawnCityEvent('aid', 0),
        a = people[0],
        b = people[1];
      Object.assign(a, { x: e.x - 46, y: e.y });
      Object.assign(b, { x: e.x + 69, y: e.y });
      enterBuilding(facilities[0]);
      const before = cash;
      for (let i = 0; i < 40; i++) update(0.04);
      const flags = [a.attention?.kneel, e.called];
      const saved = saveGame() && loadGame();
      const task = cityEvents.find(n => n.id === e.id);
      time = task.rescueAt + 1;
      const old = shift;
      shift = { eventId: task.id };
      respondToIncident(task);
      flags.push(cityEvents.includes(task));
      shift = old;
      time += 2;
      respondToIncident(task);
      return [
        ...flags,
        saved,
        !cityEvents.includes(task),
        cash === before,
        eventStats.community,
        eventStats.helped
      ];
    }),
    [true, true, true, true, true, true, 1, 0]
  );
});

test('スマホ全10アプリと設定をタッチとキーで操作。停止中の時間、フォーカス、音量と表示を検証', async t => {
  const page = await street(t, { live: true, touch: true });
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844]
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('#phoneButton').tap();
    const opened = await page.evaluate(() => [mode, time]);
    assert.equal(opened[0], 'phone');
    const names = await page.locator('.appGrid button small').allTextContents();
    assert.equal(names.length, 10);
    for (const name of names) {
      await page.getByText(name, { exact: true }).tap();
      assert.equal(
        await page.evaluate(() => !!phoneTab && $('apps').scrollWidth <= $('apps').clientWidth + 1),
        true,
        name
      );
      await page.locator('#phoneHome').tap();
    }
    assert.deepEqual(await page.evaluate(() => [mode, time]), opened);
    await page.locator('#phoneClose').tap();
  }
  await page.keyboard.press('Escape');
  await page.locator('#titleSettings').tap();
  await page.getByText(/文字サイズ/).tap();
  await page.getByText(/画面振動/).tap();
  await page.getByText(/画質/).tap();
  await page.getByText('25%', { exact: true }).tap();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => mode), 'pause');
  await page.reload();
  assert.deepEqual(
    await page.evaluate(() => [preferences.large, preferences.shake, preferences.light, masterVolume]),
    [true, false, true, 0.25]
  );
  await page.keyboard.press('Enter');
  await page.keyboard.press('p');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => phoneTab), 'map');
  await page.keyboard.press('Escape');
  await page.keyboard.press('p');
  assert.deepEqual(await page.evaluate(() => [mode, keys.size, mouse.down]), ['play', 0, false]);
});

test('求人から遠い職場へ経路を引き、銀行では現地だけ入出金できる', async t => {
  const page = await street(t);
  await page.keyboard.press('p');
  await page.getByText('JOBS').click();
  await page.locator('#apps button').filter({ hasText: 'コンビニ店員' }).last().click();
  await page.keyboard.press('m');
  assert.deepEqual(
    await page.evaluate(() => {
      const target = facilities.find(b => b.name === 'DOCK MART').door;
      return [
        dist(target, waypoint),
        routeCache.path.length > 60,
        routeCache.path.every(q => cityOutdoorFree(q.x, q.y, 8))
      ];
    }),
    [0, true, true]
  );
  await page.keyboard.press('m');
  await page.keyboard.press('p');
  await page.getByText('BANK', { exact: true }).click();
  assert.equal(await page.getByText(/預ける/).count(), 0);
  await page.getByText(/HARBOR BANK へ/).click();
  await page.evaluate(() => {
    Object.assign(p, waypoint);
    update(0.02);
  });
  await page.keyboard.press('p');
  await page.getByText('BANK', { exact: true }).click();
  await page.getByText(/預ける/).click();
  assert.deepEqual(await page.evaluate(() => [life.bank, cash]), [100, 150]);
  await page.getByText(/引き出す/).click();
  assert.deepEqual(await page.evaluate(() => [life.bank, cash]), [0, 250]);
});

test('連絡先から発見済みの目印で待ち合わせ、遠方から徒歩で来てメッセージが残る', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
    const o = landmarks.find(o => o.i === 5);
    Object.assign(p, { x: o.x, y: o.y });
    flagNearPlaces();
    Object.assign(life.residents['street-1'], { contact: true, met: 1, friend: 14 });
  });
  await page.keyboard.press('p');
  await page.getByText('CONTACTS').click();
  await page.locator('#apps button').filter({ hasText: '第八駐車場' }).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const q = waypoint,
        start = dist(companion(), q);
      for (let i = 0; i < 600; i++) update(0.04);
      return [start > 480, dist(companion(), q) < 30, life.company.mode, life.unread, life.inbox.length];
    }),
    [true, true, 'wait', true, 1]
  );
  await page.keyboard.press('p');
  await page.getByText('MESSAGES').click();
  await page.getByText(/先に着いたら/).waitFor();
  assert.equal(await page.evaluate(() => life.unread), false);
});

test('勤務の列は実際に動き、同僚の応援と会計で在庫が減り、精算明細が残る', async t => {
  const page = await street(t);
  const line = await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities[0]);
    careerHire(careers[0], facilities[0]);
    careerStart();
    for (let j = 0; j < 400; j++) update(0.04);
    const staff = scene.people[0];
    // Stay in the customer area with the queue between us and the clerk.
    p.x = 635;
    p.y = 190;
    const customers = scene.people.filter(a => a.customer);
    return [
      customers.length,
      customers.every(a => dist(a, { x: 606, y: 187 + a.lineIndex * 39 }) < 8),
      relationship(life.residents[staff.residentId])
    ];
  });
  assert.deepEqual(line, [3, true, '同僚']);
  await page.keyboard.press('t');
  await page.getByText(/レジの応援/).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const district = life.districts[0],
        count = scene.people.filter(a => a.leaving).length;
      const before = [shift.queue, district.stock, count, shift.covered];
      p.x = shift.target.x;
      p.y = shift.target.y;
      careerAct();
      return [...before, mode];
    }),
    [2, 71, 1, true, 'work']
  );
  const question = await page.locator('#workDetail').textContent();
  const sum = [...question.matchAll(/\$(\d+)/g)].reduce((n, m) => n + Number(m[1]), 0);
  await page.getByRole('button', { name: '$' + sum, exact: true }).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const d = life.districts[0];
      const stock = d.stock,
        dirty = shift.needClean;
      careerEnd('退勤');
      saveGame();
      loadGame();
      return [stock, dirty, life.slips[0].site, life.slips[0].count];
    }),
    [53, 1, 0, 1]
  );
});

test('タクシーで乗客と会話し、助言を聞き、目的地で次の客に交代する', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(55);
    play();
    const site = facilities.find(b => b.type === 'taxi');
    Object.assign(p, site.door);
    careerHire(
      careers.find(c => c.id === 'taxi'),
      site
    );
    careerStart();
    const v = shift.vehicle;
    Object.assign(p, { x: v.x, y: v.y });
    enterExit();
    Object.assign(v, { x: shift.target.x, y: shift.target.y, speed: 0 });
    Object.assign(p, { x: v.x, y: v.y });
    for (let n = 0; n < 36; n++) update(0.04);
  });
  assert.equal(await page.evaluate(() => !!shift.rider), true);
  await page.keyboard.press('t');
  await page.getByText('街のおすすめを聞く').click();
  assert.deepEqual(
    await page.evaluate(() => {
      const hint = p.car.speech.text.includes('歩いて');
      saveGame();
      loadGame();
      const seated = !!shift.rider;
      Object.assign(p.car, { x: shift.target.x, y: shift.target.y, speed: 0 });
      Object.assign(p, { x: p.car.x, y: p.car.y });
      for (let n = 0; n < 36; n++) update(0.04);
      return [hint, seated, shift.count, !!shift.rider, !!shift.passenger];
    }),
    [true, true, 1, false, true]
  );
});

test('3拠点の紹介は、その場の別人から1件ずつ得る。電話、無人、同じ人の再訪では増えない', async t => {
  const page = await street(t);
  const rows = await page.evaluate(() => {
    return clubs.map((club, f) => {
      init(42);
      play();
      const pair = club.residents.map(n => contactActor('street-' + n));
      Object.assign(p, gangHQ[f]);
      const intro = () => [...$('gangButtons').children].filter(b => b.textContent.includes('に紹介を頼む'));
      gangOpen(f);
      const empty =
        !intro().length && $('gangDescription').textContent.includes('誰もいない') && !clubContact(f);
      gangClose();
      const [a, b] = pair,
        r = life.residents[a.residentId];
      openLife('social', a);
      const remote = !$('lifeBody').textContent.includes('に紹介してもらう') && !clubContact(f, a, false);
      closeLife();
      p.x = a.x;
      p.y = a.y;
      openLife('social', a);
      [...$('lifeBody').children].find(el => el.textContent.includes('に紹介してもらう')).click();
      closeLife();
      const first = life.contacts[f] === 1 && r.contact && life.inbox[0].name === r.name && !gangJoin(f);
      for (const [i, actor] of pair.entries())
        Object.assign(actor, { x: gangHQ[f].x + (i ? 28 : -28), y: gangHQ[f].y - 3 });
      Object.assign(p, gangHQ[f]);
      gangOpen(f);
      const cooldown = intro().length === 1 && intro()[0].disabled && !clubContact(f, b);
      gangClose();
      time += 21;
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      const [again, other] = club.residents.map(n => contactActor('street-' + n));
      const duplicate =
        !clubContact(f, again) && life.contacts[f] === 1 && life.residents[again.residentId].friend === 5;
      other.panic = 2;
      const busy = !clubContact(f, other);
      other.panic = 0;
      gangOpen(f);
      intro()[0].click();
      const join = [...$('gangButtons').children].find(el => el.textContent === '加入する');
      join.click();
      const accepted = life.contacts[f] === 2 && member === f && mode === 'play' && gangXP[f] === 0;
      gangLeave(true);
      const reset = life.contacts[f] === 0 && !introducedBy(life.residents[again.residentId], f);
      return [empty, remote, first, cooldown, duplicate, busy, accepted, reset];
    });
  });
  assert.deepEqual(
    rows,
    Array.from({ length: 3 }, () => Array(8).fill(true))
  );
});

test('巡回者は同じ相手から二重に紹介を受けず、評判15での加入も残る', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const patrol = people.find(a => a.cityKind === 'patrol' && a.faction >= 0),
        f = patrol.faction;
      Object.assign(p, { x: 300, y: 303 });
      Object.assign(patrol, { x: 301, y: 304 });
      const greet = () => {
        openLife('social');
        [...$('lifeBody').children].find(el => el.textContent === '挨拶する')?.click();
        closeLife();
        return life.contacts[f];
      };
      const first = greet();
      time += 25;
      const second = greet(),
        rejected = !gangJoin(f);
      reputation[f] = 15;
      return [first, second, rejected, gangJoin(f)];
    }),
    [1, 1, true, true]
  );
});

test('6人を追って目的地で調べる。時計屋の路地、横断、途中復元、寄り道後の会話も確認する', async t => {
  const page = await street(t);
  const walks = await page.evaluate(() => {
    const results = [];
    for (let n = 0; n < 7; n++) {
      init(42);
      play();
      const f = n === 6 ? 0 : n >> 1,
        k = n === 6 ? 1 : n % 2;
      time = (1440 + [17, 21, 6][f] * 60 - 1060) / 3;
      Object.assign(p, gangHQ[f]);
      for (let i = 0; i < 420; i++) update(0.04);
      const id = 'street-' + clubs[f].residents[k],
        a = contactActor(id),
        r = life.residents[id];
      const place = clubWalk(a).place;
      const press = (panel, text) =>
        [...$(panel).querySelectorAll('button')]
          .find(b => !b.disabled && b.textContent.includes(text))
          .click();
      waypoint = { x: 800, y: 900 };
      const money = cash;
      if (n === 6) {
        Object.assign(a, { x: 304, y: 376 });
        Object.assign(p, { x: 300, y: 380 });
        openLife('social', a);
        press('lifeBody', 'に紹介してもらう');
        press('lifeBody', 'へ案内してもらう');
      } else {
        gangOpen(f);
        press('gangButtons', r.name + ' に紹介');
        press('gangButtons', place.name + ' へ案内');
      }
      const invited = life.company?.mode === 'guide' && mode === 'play';
      let clear = true;
      for (let step = 0; step < 450 && life.company?.mode === 'guide'; step++) {
        if (step === 18) restoreSnapshot(parseSnapshot(snapshotWorld()));
        const leader = companion(),
          x = leader.x - p.x,
          y = leader.y - p.y,
          old = { x: leader.x, y: leader.y };
        keys.clear();
        if (Math.hypot(x, y) > (dist(leader, place) < 19 ? 10 : 30)) {
          if (Math.abs(x) > 5) keys.add(x < 0 ? 'a' : 'd');
          if (Math.abs(y) > 5) keys.add(y < 0 ? 'w' : 's');
        }
        update(0.04);
        if (
          dist(leader, old) > 5 ||
          blocked(leader.x, leader.y, leader.r) ||
          cars.some(v => !v.dead && footContact(v, leader.x, leader.y))
        )
          clear = false;
      }
      keys.clear();
      const memory = life.residents[id],
        leader = companion();
      const arrived =
        life.company?.mode === 'follow' &&
        dist(leader, place) < 20 &&
        availableActions().some(action => action.label.includes(place.name)) &&
        recallOuting(memory, leader)?.includes(place.name);
      const preserved =
        member === -1 && cash === money && gangXP[f] === 0 && waypoint?.x === 800 && memory.friend === 5;
      if (n === 0) {
        interact();
        if (lifeTab === 'select') press('lifeBody', '波止場キャッチで遊ぶ');
        for (let j = 0; j < 3; j++) press('lifeBody', 'つかむ');
        if (!$('lifeBody').textContent.includes('陸 は') || memory.memories[0].text !== 'ゲーム機で遊んだ')
          throw Error('案内後の対戦');
        closeLife();
      }
      results.push([place.name, invited, clear, arrived, preserved]);
    }
    return results;
  });
  assert.deepEqual(
    walks,
    [
      '波止場キャッチ',
      '第八駐車場',
      '風見百貨店',
      '凧の丘',
      '夜更け食堂',
      '青空モール予定地',
      '第八駐車場'
    ].map(name => [name, true, true, true, true])
  );
});

test('縦画面で案内を頼み、遅れた時の振り返り、待機と復元、再開、中止と帰還を操作できる', async t => {
  const { page, tick } = await touchStreet(t);
  const tap = key => page.locator('#touch [data-key="' + key + '"]').tap();
  const choose = label => page.getByRole('button', { name: label }).tap();
  await page.evaluate(() => Object.assign(p, gangHQ[0]));
  await tick(300);
  await tap('e');
  await choose(/陸 に紹介を頼む/);
  await choose(/波止場キャッチ へ案内/);
  await tick(120);
  const stopped = await page.evaluate(() => [companion().x, companion().y, life.company.guideWait]);
  await tick(20);
  assert.deepEqual(await page.evaluate(() => [companion().x, companion().y, 'behind']), stopped);
  await tap('q');
  await choose('ここで待ってもらう');
  await page.evaluate(() => restoreSnapshot(parseSnapshot(snapshotWorld())));
  await tick(25);
  assert.deepEqual(await page.evaluate(() => [companion().x, companion().y, life.company.mode]), [
    stopped[0],
    stopped[1],
    'wait'
  ]);
  await tap('q');
  await choose(/案内を再開/);
  await tick(5);
  assert.equal(await page.evaluate(() => life.company.mode), 'guide');
  await tap('q');
  await choose('案内をやめて一緒に歩く');
  await tick(5);
  assert.equal(await page.evaluate(() => life.company.mode), 'follow');
  await tap('q');
  await choose('帰ってもらう');
  assert.equal(await page.evaluate(() => life.company), null);
});

test('案内役は横断の直前で車を待ち、店内の座標に釣られず、乗車すると助手席に切り替える', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const a = contactActor('street-3');
      Object.assign(a, { x: 360, y: 504 });
      Object.assign(p, { x: 360, y: 485 });
      if (!clubContact(0, a, false) || !inviteResident(a) || !groupCommand('guide')) throw Error('guide');
      const v = cars.find(v => v.traffic);
      Object.assign(v, { x: 280, y: 576, speed: 95, dir: 0 });
      guideStep(a, life.company, 0.04, null);
      const waiting = life.company.guideWait === 'traffic' && a.y === 504;
      for (const v of cars) if (v.traffic) v.x += 600;
      guideStep(a, life.company, 0.04, null);
      const crossed = a.y > 504 && !life.company.guideWait;
      const b = facilities.find(b => b.type === 'shop');
      enterBuilding(b);
      const pos = { x: a.x, y: a.y };
      for (let j = 0; j < 20; j++) update(0.04);
      const rested = scene?.b === b && dist(a, pos) === 0 && life.company.guideWait === 'behind';
      exitBuilding();
      const car = cars.find(v => v.owned);
      Object.assign(car, { x: a.x + 35, y: a.y });
      boardCar(car);
      update(0.04);
      const riding = a.onBoard && a.rideId === car.id && life.company.mode === 'follow';
      enterExit();
      return [
        waiting,
        crossed,
        rested,
        riding,
        !a.onBoard && !life.residents[a.residentId].memories.some(m => m.text.includes('案内'))
      ];
    }),
    Array(5).fill(true)
  );
});

// Start from a qualifying record. Apply funds through the real HQ menu, leave the
// clock and walking simulation running while staff and guests make their way over.
async function openFair(page, f, hour = [17, 21, 6][f]) {
  await page.evaluate(
    ({ f, hour }) => {
      init(42);
      play();
      time = (1440 + hour * 60 - 1060) / 3;
      Object.assign(p, gangHQ[f]);
      for (let i = 0; i < 400; i++) update(0.04);
      life.contacts[f] = 2;
      if (!gangJoin(f)) throw Error('join');
      const record = gangRecord(f);
      record.days = [0, 1, 2, 3, 4];
      record.types = { courier: 3, patrol: 2 };
      gangXP[f] = 180;
      reputation[f] = 55;
      emp.gangFunds[f] = 160;
      gangOpen(f);
      [...$('gangButtons').children].find(b => b.textContent.includes(clubs[f].cause)).click();
      gangClose();
      updateUI();
      render();
    },
    { f, hour }
  );
}

test('地域活動の開場時刻、資金、日またぎ、ニュース、旧版の支出記録を復元する', async t => {
  const page = await street(t);
  await openFair(page, 1, 16);
  const state = await page.evaluate(() => {
    const before = fairAt(1);
    const funded = before.opens === 1440 + 19 * 60 && emp.gangFunds[1] === 60;
    emp.gangFunds[1] = 600;
    fundFair(1);
    const unique = fairAt(1) === before && emp.gangFunds[1] === 600;
    const q = fairSites[1];
    p.x = q.x;
    p.y = q.y + 31;
    const prep = !fairOptions().length && !before.visits.length;
    openPhone('news');
    [...$('apps').querySelectorAll('button')]
      .find(b => b.textContent.includes('丘の夜市') && b.textContent.includes('19:00'))
      .click();
    const guided = dist(waypoint, q) === 0 && mode === 'play';
    if (!saveGame() || !loadGame()) throw Error('pending');
    advancePassive(63);
    const fair = fairAt(1),
      open = fairOptions().length === 1 && guestsAt(fair).length === 3;
    advancePassive(92);
    const midnight = dayNow() === 2 && !mayFundFair(1) && fairAt(1)?.opens === before.opens;
    advancePassive(27);
    const closed = !fairAt(1) && !fairOptions().length;
    delete life.street.fairs;
    life.communityDay = { f: 1, day: dayNow(), i: 2 };
    const cost = emp.gangFunds[1],
      trade = life.districts[2].trade;
    restoreSnapshot(parseSnapshot(snapshotWorld()));
    const restored =
      fairAt(1)?.closes === 3 * 1440 && emp.gangFunds[1] === cost && life.districts[2].trade === trade;
    return [funded, unique, prep, guided, open, midnight, closed, restored];
  });
  assert.deepEqual(state, Array(8).fill(true));
});

test('地域活動は幹部以上が現地で支出し、ほかの組織方針と支出日を共有する', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      Object.assign(p, gangHQ[0]);
      life.contacts[0] = 2;
      gangJoin(0);
      const r = gangRecord(0);
      gangXP[0] = 360;
      reputation[0] = 65;
      emp.gangFunds[0] = 350;
      fundFair(0);
      const noRank = !fairAt(0);
      r.days = Array.from({ length: 8 }, (_, i) => i);
      r.types = { courier: 4, patrol: 2, war: 2 };
      p.x += 120;
      fundFair(0);
      const far = !fairAt(0);
      Object.assign(p, gangHQ[0]);
      emp.gangFunds[0] = 99;
      fundFair(0);
      const poor = !fairAt(0) && emp.gangFunds[0] === 99;
      emp.gangFunds[0] = 350;
      gangOpen(0);
      [...$('gangButtons').children].find(b => b.textContent.includes('安定を優先')).click();
      const blocked = [...$('gangButtons').children].find(b =>
        b.textContent.includes(clubs[0].cause)
      ).disabled;
      gangClose();
      fundFair(0);
      return [noRank, far, poor, blocked, !fairAt(0), emp.gangFunds[0]];
    }),
    [true, true, true, true, true, 170]
  );
});

test('音楽室でドラムの応答を一拍ずつ返す。救護中や避難中の人は演奏せず、記憶は重複しない', async t => {
  const page = await street(t);
  await openFair(page, 0);
  await page.evaluate(() => {
    for (let i = 0; i < 400; i++) update(0.04);
    const site = fairSites[0];
    p.x = site.x;
    p.y = site.y + 32;
    const a = contactActor('street-1'),
      b = contactActor('street-2');
    noticeStreet(a, 'watch', site, 6, 'あっ');
    b.panic = 4;
    updateUI();
    render();
  });
  await page.keyboard.press('e');
  const one = await page.evaluate(() => {
    for (let i = 0; i < 32; i++) {
      time += 0.04;
      fairTick();
    }
    const fair = fairAt(0);
    const first = fair.shared.slice();
    const a = contactActor('street-1'),
      b = contactActor('street-2');
    a.attention = null;
    b.panic = 0;
    for (let j = 0; j < 2; j++) {
      interact();
      for (let i = 0; i < 16; i++) update(0.04);
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      for (let i = 0; i < 18; i++) update(0.04);
    }
    const active = fairAt(0);
    const memories = active.shared.map(
      id => life.residents[id].memories.filter(m => m.text === fairSites[0].memory).length
    );
    return [first, active.shared, memories, gangXP[0], emp.gangFunds[0]];
  });
  assert.deepEqual(one, [['street-0'], ['street-0', 'street-1', 'street-2'], [1, 1, 1], 180, 60]);
});

test('夜市で提灯を選び、保存後も同じ灯りと会話を保つ。各画面の吹き出しが提灯を覆わない', async t => {
  const { page, tick } = await touchStreet(t);
  await openFair(page, 1);
  await page.evaluate(() => {
    const site = fairSites[1];
    p.x = site.x;
    p.y = site.y + 32;
  });
  await tick(415);
  await page.locator('#touch [data-key="e"]').tap();
  await page.getByRole('button', { name: '港の魚の提灯を飾る' }).tap();
  await tick(6);
  for (const [width, height] of [
    [375, 667],
    [844, 390],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    assert.deepEqual(
      await page.evaluate(() => {
        resize();
        render();
        const boxes = voiceBoxes(),
          fair = fairAt(1);
        return [
          fair.pattern,
          fair.lanterns.length,
          fair.shared.length,
          boxes.some(q => q.a.speech.text.includes('魚が空')),
          boxes.some(q => coversFair(q.x, q.y, q.width, q.height))
        ];
      }),
      [1, 3, 3, true, false]
    );
  }
  assert.deepEqual(
    await page.evaluate(() => {
      const seed = rngState;
      render();
      render();
      const stable = rngState === seed;
      if (!saveGame() || !loadGame()) throw Error('market');
      const fair = fairAt(1),
        r = life.residents[fair.shared[0]];
      return [stable, fair.pattern, fair.lanterns.length, recallOuting(r, contactActor(fair.shared[0]))];
    }),
    [true, 1, 3, 'あの夜市の灯り、風に揺れてきれいだったね。']
  );
});

test('共同食堂の配膳は目の前の客に限る。運搬中の保存、二重配膳、食事と時間切れを確認する', async t => {
  const page = await street(t);
  await openFair(page, 2);
  await page.evaluate(() => {
    for (let j = 0; j < 400; j++) update(0.04);
    const site = fairSites[2];
    p.x = site.x;
    p.y = site.y + 32;
    career.hunger = 40;
  });
  await page.keyboard.press('e');
  await page.getByRole('button', { name: /自分も一杯/ }).click();
  assert.equal(await page.evaluate(() => career.hunger), 58);
  await page.keyboard.press('e');
  assert.ok(await page.getByRole('button', { name: 'ごちそうさま' }).isDisabled());
  await page.getByRole('button', { name: 'あら汁を運ぶ' }).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const bowl = fairAt(2).bowl;
      if (!saveGame() || !loadGame()) throw Error('save soup');
      const fair = fairAt(2);
      const action = { kind: 'fair', f: 2, slot: 1 };
      performAction(action);
      const distant = !fair.fed && fair.bowl === bowl;
      keys.add('d');
      for (let i = 0; i < 9; i++) update(0.04);
      keys.clear();
      const guest = contactActor('street-57');
      const both = availableActions().filter(a => a.slot).length;
      guest.panic = 4;
      performAction(action);
      const unsafe = !fair.fed && carryingSoup();
      guest.panic = 0;
      return [distant, both, unsafe, carryingSoup()];
    }),
    [true, 2, true, true]
  );
  await page.keyboard.press('e');
  await page.getByRole('button', { name: /岸 マリ にあら汁/ }).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const fair = fairAt(2),
        guest = life.residents['street-57'];
      performAction({ kind: 'fair', f: 2, slot: 1 });
      return [fair.fed, fair.shared, carryingSoup(), guest.memories[0].text, guest.met > 0, emp.gangFunds[2]];
    }),
    [[1], ['street-57'], false, '共同食堂であら汁を運んでくれた', true, 60]
  );
  await page.evaluate(() => (p.x = fairSites[2].x));
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'あら汁を運ぶ' }).click();
  await page.evaluate(() => advancePassive(21));
  assert.deepEqual(await page.evaluate(() => [carryingSoup(), fairAt(2).fed]), [false, [1]]);
});

test('共同食堂で配膳を任せると住民が席から鍋へ歩き、椀を持って戻る。再開後も同じ人物が残る', async t => {
  const page = await street(t);
  await openFair(page, 2);
  const result = await page.evaluate(() => {
    const journeys = [],
      seen = new Set();
    const old = people.filter(a => a.residentId).map(a => a.residentId);
    for (let i = 0; i < 870; i++) {
      update(0.1);
      const fair = fairAt(2),
        trip = fair.collect;
      if (trip?.full && !seen.has(trip.id)) {
        const a = contactActor(trip.id);
        if (dist(a, fairSites[2]) > 30) throw Error('pot');
        if (!saveGame() || !loadGame()) throw Error('meal');
        const same = contactActor(trip.id).id === a.id && fairAt(2).collect?.full;
        journeys.push([trip.slot, same]);
        seen.add(trip.id);
      }
    }
    const fair = fairAt(2);
    const back = guestsAt(fair).length;
    const presentOnce = [...seen].every(
      id => old.includes(id) && people.filter(a => a.residentId === id).length === 1
    );
    advancePassive(38);
    return [journeys, fair.fed, fair.shared, back, presentOnce, !!fairAt(2)];
  });
  assert.deepEqual(result, [
    [
      [1, true],
      [2, true]
    ],
    [1, 2],
    [],
    3,
    true,
    false
  ]);
});

test('3組織の活動時間と集合場所、紹介条件、昇進後の車と地元への投資が連動する', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const checks = [];
      for (let f = 0; f < 3; f++) {
        init(42);
        play();
        const hours = [17, 21, 6];
        time = (1440 + hours[f] * 60 - 1060) / 3;
        for (let j = 0; j < 220; j++) {
          time += 0.1;
          pedestrianTick(0.1);
        }
        const group = people.filter(a => a.club === f && a.atClub);
        const car = cars.find(v => v.club === f);
        const check =
          group.length === 2 &&
          group.every(a => dist(a, gangHQ[f]) < 45) &&
          car.kind === clubs[f].car &&
          !canDrive(car);
        Object.assign(p, gangHQ[f]);
        const intro = !gangJoin(f);
        life.contacts[f] = 2;
        const accepted = gangJoin(f);
        const r = gangRecord(f);
        r.days = [0, 1, 2, 3, 4];
        r.types = { courier: 3, patrol: 2 };
        gangXP[f] = 180;
        reputation[f] = 55;
        gangOpen(f);
        const action = [...$('gangButtons').children].find(b => b.textContent.includes(clubs[f].cause));
        action.click();
        const active = life.communityDay.f === f && emp.gangFunds[f] === 60 && canDrive(car);
        gangClose();
        clubContact(f);
        const contact = group.find(a => life.residents[a.residentId].contact);
        checks.push([check, intro, accepted, active, !!contact && inviteResident(contact)]);
      }
      return checks;
    }),
    Array.from({ length: 3 }, () => Array(5).fill(true))
  );
});

test('地元企業と外部資本で商品、従業員、地域への影響が変わり常連客の記憶が残る', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const store = facilities[0];
      const data = [];
      for (const r of emp.rivals) {
        r.sites.push(0);
        enterBuilding(store);
        const d = life.districts[0],
          safety = d.safety;
        rivalInvestment(r);
        regularVisit();
        regularVisit();
        data.push([
          localMeal().name,
          life.residents['site-0-0'].job,
          d.safety - safety,
          life.residents['site-0-0'].meals
        ]);
        r.sites.pop();
        exitBuilding();
      }
      return data;
    }),
    [
      ['市場弁当', '地元採用の店員', 1, 1],
      ['限定デリセット', '本社からの派遣員', -1, 1]
    ]
  );
});

test('短い入力でも動作し、回避は壁で止まる。視線が通らない間は追跡になる', async t => {
  const page = await street(t);
  await page.mouse.click(710, 360);
  assert.equal(await page.evaluate(() => p.attackAt === time && p.cool > 0), true);
  await page.keyboard.press('q');
  assert.equal(await page.evaluate(() => !!p.evade), true);
  assert.deepEqual(
    await page.evaluate(() => {
      const origin = p.x;
      for (let i = 0; i < 6; i++) update(0.04);
      const end = p.x;
      evade();
      const result = [end < origin - 59, !p.evade];
      enterBuilding(facilities[0]);
      p.x = 635;
      p.y = 174;
      p.dir = Math.PI / 2;
      time += 2;
      evade();
      stepEvade(0.2);
      result.push(p.y >= 167 && !blocked(p.x, p.y, p.r));
      const cop = actor(635, 72, 'cop');
      scene.people.push(cop);
      wanted = 1;
      pedestrianTick(0.04);
      result.push(!cop.sight && cop.alertUntil > time);
      cop.x = 500;
      cop.y = 185;
      pedestrianTick(0.04);
      return [...result, cop.sight];
    }),
    Array(5).fill(true)
  );
});
test('近くの所有車を塗装し、保存後も色とラインを保持できる', async t => {
  const page = await street(t);
  await page.keyboard.press('l');
  await page.getByText('車両・ロードサービス', { exact: true }).last().click();
  await page.getByText(/車体の色とライン/).click();
  await page.getByText('茜', { exact: true }).click();
  await page.getByText('ラインの切替').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('k');
  await page.reload();
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => [nearCar().owned, nearCar().color, nearCar().stripe, cash]), [
    true,
    '#e26d4b',
    true,
    250
  ]);
});
test('競合店を引き継いでも同業の商圏は残り、平時の回復だけでは景気が一律に最大化しない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const shops = empSites().filter(o => o.b.type === 'shop');
      const i = shops[1].i,
        a = { i: shops[0].i, level: 1, staff: 2, damage: 0, plan: 'steady', planUntil: 10 };
      emp.assets.push(a);
      const alone = empForecast(a).sales;
      emp.rivals[0].sites.push(i);
      const previous = empForecast(a).sales;
      emp.rivals[0].sites.pop();
      emp.assets.push({ i, staff: 1 });
      const after = empForecast(a).sales;
      life.districts[3].trade = 98;
      time += 480 * 30;
      tickDistrictRecovery();
      return [
        previous < alone,
        after === previous,
        life.districts[3].trade,
        life.districts[0].trade,
        life.districts[2].trade
      ];
    }),
    [true, true, 98, 78, 86]
  );
});

test('タッチでの乗降に合わせて操作が切り替わり、ホーン・ライト・会話を使っても降車時に攻撃しない', async t => {
  const page = await street(t, { touch: true, live: true });
  await page.setViewportSize({ width: 360, height: 640 });
  const tap = key => page.locator('#touch [data-key="' + key + '"]').tap();
  await tap('f');
  assert.equal(await page.locator('#touch [data-key="fire"]').innerText(), 'ホーン');
  await tap('fire');
  await tap('r');
  await tap('q');
  assert.deepEqual(await page.evaluate(() => [mode, !!p.car.hornAt, p.car.lamps != null]), [
    'life',
    true,
    true
  ]);
  await page.locator('#lifeClose').tap();
  await tap('f');
  assert.deepEqual(await page.evaluate(() => [!p.car, keys.has('fire'), wanted, p.cool]), [
    true,
    false,
    0,
    0
  ]);
  assert.equal(await page.locator('#touch [data-key="fire"]').innerText(), '攻撃');
});

test('7か所すべての目印の間を同行者が徒歩で移動できる', async t => {
  const page = await street(t);
  const failures = await page.evaluate(() => {
    init(42);
    play();
    const failed = [],
      a = people[1];
    Object.assign(life.residents[a.residentId], { contact: true, met: 1, friend: 14 });
    for (const from of landmarks)
      for (const to of landmarks)
        if (from !== to) {
          Object.assign(a, { x: from.x, y: from.y, path: [], pathT: 0 });
          life.company = null;
          const q = { x: to.x, y: to.y };
          inviteResident(a, q);
          for (let i = 0; i < 300 && life.company.mode === 'meet'; i++) {
            time += 0.2;
            trafficTick(0.2);
            companyStep(a, 0.2, null);
          }
          if (life.company.mode !== 'wait' || dist(a, q) > 30 || blocked(a.x, a.y, a.r))
            failed.push([from.name, to.name]);
        }
    return failed;
  });
  assert.deepEqual(failures, []);
});

test('夜の品評会では住民が所有車を見に来て、日をまたいでも感想が残る', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
    time = 50;
    const v = cars.find(v => v.owned);
    Object.assign(v, { x: 285, y: 1018, dir: 0, stripe: true, color: '#366986' });
    Object.assign(p, { x: 304, y: 1061 });
    for (let j = 0; j < 160; j++) update(0.04);
  });
  await page.keyboard.press('e');
  await page.getByText(/今夜の品評会に出す/).click();
  assert.deepEqual(
    await page.evaluate(() => {
      for (let j = 0; j < 240; j++) update(0.04);
      const entry = life.street.exhibit;
      time = (1440 + 60 - 1060) / 3;
      const ok = saveGame() && loadGame();
      const result = [
        ok,
        dayNow(),
        exhibitedCar()?.id === entry.car,
        new Set(life.street.exhibit.guests).size,
        life.street.exhibit.notes.length,
        life.street.exhibit.notes.some(n => n.includes('ライン')),
        cash
      ];
      time = (1440 + 180 - 1060) / 3;
      result.push(exhibitedCar() === null);
      loadGame();
      enterExit();
      return [...result, p.car?.id === entry.car, life.street.exhibit === null];
    }),
    [true, 1, true, 3, 3, true, 250, true, true, true]
  );
});

test('天気予報と雨の時間が一致し、環境音と雨の描画が街の乱数を進めない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(async () => {
      init(42);
      play();
      const before = rngState;
      const run = async (minutes, volume) => {
        time = (minutes - 1060) / 3;
        masterVolume = volume;
        audio = new OfflineAudioContext(1, 48000, 48000);
        drawDrizzle();
        coastalSound();
        const data = (await audio.startRendering()).getChannelData(0);
        let energy = 0;
        for (const x of data) energy += x * x;
        return [harborRain(), weatherReport().includes('雨'), energy];
      };
      const dry = await run(1199, 0.7),
        wet = await run(1200, 0.7),
        muted = await run(1320, 0);
      return [
        dry[0],
        dry[1],
        dry[2] > 0,
        wet[0],
        wet[1],
        wet[2] > 0,
        wet[2] !== dry[2],
        ...muted,
        rngState === before
      ];
    }),
    [false, false, true, true, true, true, true, false, false, 0, true]
  );
});

test('徒歩と運転で配送・回収・特急便を2周し、渋滞から復帰して依頼車を返す', async t => {
  const page = await street(t);
  for (const seed of [7, 42]) {
    const result = await page.evaluate(seed => {
      init(seed);
      play();
      const job = facilities.find(b => b.type === 'job');
      let retries = 0,
        quoted = 0;
      // Only steer with the regular movement keys. The simulation and collisions run for every step.
      function walk(q, range = 24) {
        // Outdoor trips use the walking route a player sees on the map.
        // The old indoor grid can run down an oncoming traffic lane.
        let path = [...(scene ? findPath(p, q) : guidance(p, q)), q];
        let previous = { x: p.x, y: p.y };
        for (let n = 0; n < 1600 && dist(p, q) > range; n++) {
          if (!scene && n && n % 26 === 0) {
            if (dist(previous, p) < 12) path = [...guidance(p, q), q];
            previous = { x: p.x, y: p.y };
          }
          while (path.length > 1 && dist(p, path[0]) < 9) path.shift();
          const dx = path[0].x - p.x,
            dy = path[0].y - p.y;
          keys.clear();
          keys.add('shift');
          if (Math.abs(dx) > 4) keys.add(dx > 0 ? 'd' : 'a');
          if (Math.abs(dy) > 4) keys.add(dy > 0 ? 's' : 'w');
          update(0.04);
        }
        keys.clear();
        if (dist(p, q) > range) throw Error('徒歩で到達できません ' + JSON.stringify([p.x, p.y, q, mode]));
      }
      function act(q, kind) {
        walk(q, 33);
        const option = availableActions().find(a => a.kind === kind);
        if (!option) throw Error('選択肢がありません ' + kind);
        if (actionNear()?.kind === 'select') performAction(option);
        else interact();
      }
      function drive() {
        const dest = mission.drop,
          v = p.car;
        if (!v || v !== mission.vehicle || mission.stage !== 'drop') throw Error('依頼車に乗車できません');
        // Follow the northbound street, then pass the parked cars on the building side.
        const trail = [
          [1692, 1733],
          [1721, 1692],
          [1721, 1480],
          [1721, 1190],
          [1721, 740],
          [1721, 550],
          [1750, 500],
          [1880, 489],
          [2020, 486]
        ].map(([x, y]) => ({ x, y }));
        let reverse = 0,
          tryAgain = 0;
        for (let i = 0; i < 1450 && p.car && mission && mode === 'play'; i++) {
          while (trail.length > 1 && dist(v, trail[0]) < 26) trail.shift();
          const turn = wrap(ang(v, trail[0]) - v.dir) - (v.steer || 0) * 0.18;
          keys.clear();
          if (v.speed < 0 && time > tryAgain) {
            reverse = time + 1;
            tryAgain = time + 4;
            retries++;
          }
          if (time < tryAgain) keys.add(time < reverse ? 's' : 'space');
          else {
            if (Math.abs(turn) > 0.04) keys.add(turn > 0 ? 'd' : 'a');
            if (dist(v, dest) < 58) keys.add('space');
            else if (v.speed < 64) keys.add('w');
          }
          update(0.04);
        }
        keys.clear();
        if (mission || p.car || cars.includes(v))
          throw Error('回収が完了しません ' + JSON.stringify([v.x, v.y, v.hp]));
      }
      for (let i = 0; i < 6; i++) {
        act(job.door, 'enter');
        act(
          scene.actions.find(a => a.kind === 'job'),
          'job'
        );
        quoted += mission.reward;
        act(scene.exit, 'exit');
        if (mission.type === 'delivery') {
          act(mission.pick, 'mission');
          act(mission.drop, 'mission');
        } else {
          walk(mission.pick);
          enterExit();
          update(0.04);
          drive();
        }
      }
      return {
        earned: stats.earned,
        jobs: stats.jobs,
        quoted,
        wanted,
        mode,
        seconds: +time.toFixed(2),
        retries
      };
    }, seed);
    t.diagnostic(JSON.stringify({ seed, ...result }));
    assert.equal(result.mode, 'play');
    assert.equal(result.wanted, 0);
    assert.equal(result.jobs, 6);
    assert.equal(result.earned, result.quoted);
  }
});

test('配送窓口の提示額をスマホで確認でき、中止しても同じ依頼から選べる', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities.find(b => b.type === 'job'));
    const desk = scene.actions.find(a => a.kind === 'job');
    p.x = desk.x;
    p.y = desk.y;
  });
  const key = k => page.keyboard.press(k);
  const options = page.locator('#lifeBody button');
  await key('e');
  const offers = await options.allTextContents();
  assert.equal(offers.length, 3);
  assert.match(offers[1], /車両回収/);
  await key('Escape');
  await key('p');
  await page.getByText('JOBS', { exact: true }).tap();
  for (const offer of offers) await page.locator('#apps').getByText(offer, { exact: true }).waitFor();
  await key('p');
  await key('e');
  await options.nth(1).tap();
  const [id, reward] = await page.evaluate(() => [mission.vehicle.id, mission.reward]);
  assert.ok(offers[1].includes('$' + reward));
  await key('p');
  await page.getByText('JOBS', { exact: true }).tap();
  await page.getByText('確定 $' + reward).waitFor();
  await key('p');
  page.once('dialog', d => d.accept());
  await key('e');
  assert.deepEqual(await page.evaluate(id => [mission, cars.some(v => v.id === id), stats.jobs, cash], id), [
    null,
    false,
    0,
    250
  ]);
  await key('e');
  assert.deepEqual(await options.allTextContents(), offers);
  await options.last().tap();
  assert.equal(await page.evaluate(() => mission.name), 'CROSS TOWN / 特急便');
});

test('23時59分に納品しても深夜に単価は戻らず、受注額と直近の入金を復元できる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    time = (1439 - 1060) / 3;
    startMission();
    missionAdvance();
    missionAdvance();
    const atNight = dispatchReward(jobs[1]);
    time += 1;
    const after = dispatchReward(jobs[1]);
    startMission();
    const saved = saveGame() && loadGame();
    const receipt = recentDeliveries()[0];
    time += 240;
    const later = dispatchReward(jobs[1]);
    time += 240;
    const full = dispatchReward(jobs[1]);
    return [
      saved,
      receipt.pay,
      receipt.at,
      after < jobs[1].reward,
      atNight < jobs[1].reward,
      after < later,
      later < full,
      full === jobs[1].reward,
      mission.reward === after,
      recentDeliveries().length
    ];
  });
  assert.deepEqual(result, [true, 220, 1439, true, true, true, true, true, true, 0]);
  await page.reload();
  await page.keyboard.press('Enter');
  await page.keyboard.press('p');
  await page.getByText('JOBS', { exact: true }).click();
  await page.getByText('直近24時間の入金　$220', { exact: true }).waitFor();
});

test('旧版で受けた依頼を元の金額で精算し、次の依頼と当日の需要を引き継ぐ', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      life.dispatch = { day: dayNow(), completed: 1 };
      startMission(1);
      delete mission.index;
      mission.reward = 480;
      missionIndex = 2;
      const restored = saveGame() && loadGame();
      const discounted = dispatchReward(jobs[0]) < jobs[0].reward;
      const old = mission.vehicle;
      Object.assign(p, mission.pick);
      enterExit();
      update(0.04);
      Object.assign(old, mission.drop);
      Object.assign(p, mission.drop);
      update(0.04);
      finishMission();
      return [
        restored,
        discounted,
        cash,
        stats.jobs,
        recentDeliveries().length,
        missionIndex,
        mission,
        cars.includes(old)
      ];
    }),
    [true, true, 730, 1, 1, 2, null, false]
  );
});

test('運転中の500経路が車幅を確保し、建物や駐車車両を避けて入口・目印・配送先まで届く', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    enterExit();
    const v = p.car,
      targets = [...facilities.map(b => b.door), ...landmarks, ...jobs.flatMap(j => [j.pick, j.drop])];
    const parked = cars.filter(o => o !== v && !o.traffic && !o.dead);
    let testN = 0,
      max = 0,
      errs = [];
    for (const start of [p, ...junctions, ...landmarks]) {
      if (blocked(start.x, start.y, v.r) || parked.some(o => dist(o, start) < 39)) continue;
      for (const q of targets) {
        const route = guidance(start, q);
        let last = start,
          hit = false;
        for (const z of route) {
          const n = Math.ceil(dist(last, z) / 3);
          for (let i = 1; i <= n; i++) {
            const pt = { x: last.x + ((z.x - last.x) * i) / n, y: last.y + ((z.y - last.y) * i) / n };
            if (blocked(pt.x, pt.y, v.r) || parked.some(o => dist(o, pt) < 39)) hit = true;
          }
          last = z;
        }
        max = Math.max(max, dist(last, q));
        if (hit || dist(last, q) > 35) errs.push([start.x, start.y, q.x, q.y, hit, route.length]);
        testN++;
      }
    }

    return { testN, max, errs };
  });
  assert.equal(result.testN, 500);
  assert.deepEqual(result.errs, []);
  assert.ok(result.max < 35);
});

test('小画面の地図でタップと拡大、ドラッグ、建物入口、案内終了、乗降の経路切り替えを確認する', async t => {
  const page = await street(t, { touch: true });
  const key = k => page.keyboard.press(k);
  const touch = async (x, y) => {
    const r = await page.locator('#map').boundingBox();
    await page.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
  };
  await key('f');
  await key('m');
  for (const [width, height] of [
    [844, 390],
    [320, 568],
    [568, 320],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = await page.locator('#map').boundingBox();
    assert.ok(Math.abs(bounds.width / bounds.height - 1.25) < 0.005);
    assert.ok(
      bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= height
    );
    await touch(0.25, 0.5);
    assert.ok(await page.evaluate(() => dist(waypoint, { x: 750, y: 1200 }) < 4));
    assert.match(await page.locator('#routeLegend').innerText(), /車の経路/);
    await page.locator('#mapZoom').tap();
    await touch(0.55, 0.5);
    assert.ok(await page.evaluate(() => dist(waypoint, { x: 800, y: 1200 }) < 6));
    await page.locator('#mapZoom').tap();
  }
  await touch(197 / 3000, 300 / 2400);
  assert.ok(await page.evaluate(() => dist(waypoint, facilities[0].door) === 0));
  await page.locator('#mapZoom').tap();
  const box = await page.locator('#map').boundingBox();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.5, { steps: 4 });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => mapView.x > 300 && dist(waypoint, facilities[0].door) === 0));
  await page.locator('#mapLocate').tap();
  assert.ok(await page.evaluate(() => mapView.x < 100 && mapView.zoom === 3));
  await key('m');
  await key('f');
  await key('m');
  assert.match(await page.locator('#routeLegend').innerText(), /徒歩経路/);
  await page.locator('#mapClear').tap();
  assert.equal(await page.evaluate(() => waypoint), null);
  await key('ArrowRight');
  assert.ok(await page.evaluate(() => waypoint.x === p.x + 100));
  await key('Escape');
  assert.deepEqual(await page.evaluate(() => [mode, !p.car, keys.size, mouse.down]), [
    'play',
    true,
    0,
    false
  ]);
});

test('カウンター越しに連絡先を交換し、勤務後に店員を散歩に誘う。交代中も接客と記憶を分ける', async t => {
  const page = await street(t);
  const key = k => page.keyboard.press(k);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const walk = async (k, axis, goal, sign) => {
    await page.keyboard.down(k);
    await page.evaluate(
      ([axis, goal, sign]) => {
        for (let i = 0; i < 160 && (p[axis] - goal) * sign < 0; i++) update(0.04);
        updateUI();
      },
      [axis, goal, sign]
    );
    await page.keyboard.up(k);
  };
  await key('f');
  await key('f');
  await walk('w', 'y', 498, -1);
  await walk('a', 'x', 212, -1);
  await key('e');
  await walk('d', 'x', 630, 1);
  await walk('w', 'y', 191, -1);
  assert.match(await page.locator('#prompt').innerText(), /E.*T.*話す/s);
  const worker = await page.evaluate(() => {
    const a = nearResident();
    return [a.id, a.residentId, dist(p, a) > 65, los(p, a)];
  });
  assert.deepEqual(worker.slice(1), ['site-0-0', true, false]);
  await key('t');
  await click('挨拶・近況を話す');
  await click('連絡先を交換する');
  assert.match(await page.locator('#lifeBody').innerText(), /もう少し仲良く/);
  await key('Escape');
  await page.evaluate(() => {
    advancePassive(31);
    careerHire(careers[0], facilities[0]);
    careerStart();
  });
  await key('t');
  await click('挨拶・近況を話す');
  assert.match(await page.locator('#lifeBody').innerText(), /一緒のシフト/);
  assert.equal(await page.evaluate(() => inviteResident(nearResident())), false);
  await key('Escape');
  await page.evaluate(() => careerEnd('退勤'));
  await key('t');
  await click('散歩に誘う');
  assert.deepEqual(
    await page.evaluate(() => {
      const a = companion(),
        start = { x: a.x, y: a.y };
      for (let j = 0; j < 24; j++) update(0.04);
      const moving = dist(a, start) > 65 && scene.people.includes(a);
      const saved = saveGame() && loadGame();
      const relief = deskClerk(scene);
      regularVisit();
      const result = [
        moving,
        saved,
        companion().id,
        life.company.leaving,
        relief.relief,
        life.residents[relief.residentId].meals,
        life.residents['site-0-0'].meals || 0
      ];
      for (let j = 0; j < 180; j++) update(0.04);
      return [
        ...result,
        scene.people.includes(companion()),
        people.includes(companion()),
        dist(companion(), scene.b.door) < 40
      ];
    }),
    [true, true, worker[0], 0, true, 1, 0, false, true, true]
  );
  await walk('s', 'y', 493, 1);
  await walk('a', 'x', 406, -1);
  await key('e');
  await walk('d', 'x', 345, 1);
  assert.equal(await page.evaluate(() => !scene && companion().x > 220), true);
  await key('t');
  await click('帰ってもらう');
  assert.deepEqual(
    await page.evaluate(() => {
      saveGame();
      loadGame();
      for (let j = 0; j < 120; j++) update(0.04);
      const room = interiors.get(facilities[0]);
      const a = deskClerk(room);
      return [
        a.id,
        room.people.filter(n => n.role === 'clerk').length,
        people.includes(a),
        life.residents[a.residentId].memories[0].text
      ];
    }),
    [worker[0], 1, false, '散歩の帰りに別れた']
  );
});

test('職場への電話では店舗入口を案内し、屋外の目印で同じ人と待ち合わせできる', async t => {
  const page = await street(t);
  const key = k => page.keyboard.press(k);
  const open = async () => {
    await key('p');
    await page.getByText('CONTACTS').click();
  };
  const id = await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities[0]);
    const a = deskClerk(scene);
    Object.assign(life.residents[a.residentId], { contact: true, friend: 14, met: 2 });
    exitBuilding();
    const spot = landmarks.find(o => o.i === 5);
    p.x = spot.x;
    p.y = spot.y;
    flagNearPlaces();
    return a.id;
  });
  await open();
  await page.getByText('現在地を地図に記す').click();
  assert.equal(await page.evaluate(() => dist(waypoint, facilities[0].door)), 0);
  await open();
  await page.getByText('電話する').click();
  assert.match(await page.locator('#lifeBody').innerText(), /友人/);
  await key('Escape');
  await open();
  await page.locator('#apps button').filter({ hasText: '第八駐車場' }).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const here = dist(residentLocation(companion()), facilities[0].door),
        target = waypoint;
      for (let j = 0; j < 750 && life.company.mode === 'meet'; j++) update(0.04);
      const a = companion();
      return [here, life.company.mode, dist(a, target) < 24, a.id, people.filter(n => n.id === a.id).length];
    }),
    [0, 'wait', true, id, 1]
  );
});

test('受付のある全10施設から7つの目印まで往復し、交代が重複しない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      people = []; // Isolate the walking routes from other residents and events.
      let count = 0;
      const failed = [];
      for (const b of facilities) {
        const room = interior(b);
        interiors.set(b, room);
        const a = deskClerk(room);
        if (!a) continue;
        Object.assign(life.residents[a.residentId], { contact: true, friend: 14, met: 2 });
        for (const spot of landmarks) {
          const ok = inviteResident(a, { x: spot.x, y: spot.y });
          for (let j = 0; j < 1100 && life.company?.mode !== 'wait'; j++) {
            time += 0.1;
            trafficTick(0.1);
            pedestrianTick(0.1);
          }
          const arrived =
            life.company?.mode === 'wait' && dist(a, spot) < 24 && deskClerk(room) === room.relief;
          groupCommand('return');
          for (let j = 0; j < 1600 && a.offDuty; j++) {
            time += 0.1;
            trafficTick(0.1);
            pedestrianTick(0.1);
          }
          if (
            !ok ||
            !arrived ||
            deskClerk(room) !== a ||
            people.length ||
            room.people.filter(n => n.role === 'clerk').length !== 1
          ) {
            failed.push([b.name, spot.name]);
            break;
          }
          count++;
        }
      }
      return [count, failed];
    }),
    [70, []]
  );
});

test('同乗者はラジオや車の衝突に反応し、再開直後に同じ出来事を繰り返さない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const a = people.find(n => n.residentId === 'street-1');
      Object.assign(life.residents[a.residentId], { contact: true, friend: 14, met: 2 });
      enterExit();
      p.y = p.car.y = 58;
      a.x = p.x + 18;
      a.y = p.y;
      inviteResident(a);
      pedestrianTick(0.04);
      const boarded = a.onBoard;
      life.street.station = 1;
      time += 6;
      updateRide();
      const music = a.speech.text;
      cars.push(vehicle(p.x + 240, p.y, 0, '#436044'));
      keys.add('w');
      for (let i = 0; i < 80 && !p.car.hit; i++) update(0.04);
      keys.delete('w');
      const crash = a.speech.text;
      time += 1;
      p.car.hit = time;
      updateRide();
      const until = a.speech.until;
      saveGame();
      loadGame();
      time += 5;
      updateRide();
      return [
        boarded,
        music,
        crash,
        companion().speech.until === until,
        life.residents[a.residentId].memories.filter(m => m.text.includes('ぶつけた')).length
      ];
    }),
    [true, 'この曲、波止場でよく聴いたよ。', '大丈夫？　いったん停めよう。', true, 1]
  );
  await page.keyboard.press('t');
  assert.match(await page.locator('#lifeBody .conversation').innerText(), /次はゆっくり/);
});

test('10人の寄り道先が街にあり、スマホ幅で話を聞いても現地を訪れるまで発見扱いにならない', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const tips = [];
      for (const b of facilities) {
        const room = interior(b);
        interiors.set(b, room);
        const a = deskClerk(room);
        if (!a) continue;
        const r = life.residents[a.residentId];
        r.met = 1;
        const tip = favoriteStop(r);
        if (tip?.place && tip.line.includes(tip.place.name)) tips.push(tip);
      }
      enterBuilding(facilities[0]);
      p.x = 635;
      p.y = 190;
      updateUI();
      return [new Set(tips.map(t => t.line)).size, new Set(tips.map(t => t.place.i)).size];
    }),
    [10, 7]
  );
  await page.keyboard.press('t');
  await page.getByText('仕事帰りの寄り道を聞く').tap();
  assert.match(await page.locator('#lifeBody .conversation').innerText(), /値札/);
  await page.getByText('第八駐車場 を地図に記す').tap();
  assert.deepEqual(
    await page.evaluate(() => [
      mode,
      dist(waypoint, placeByBlock.get(5)),
      life.street.discoveries.includes('seen-5')
    ]),
    ['play', 0, false]
  );
});

test('店を出る前に予定を取り消せる。交代要員を再利用し、同じ人を二重に配置しない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      enterBuilding(facilities[0]);
      const a = deskClerk(scene);
      Object.assign(life.residents[a.residentId], { contact: true, friend: 14, met: 2 });
      inviteResident(a);
      const cover = deskClerk(scene);
      for (let i = 0; i < 12; i++) update(0.04);
      const canceled = groupCommand('return') && !life.company && deskClerk(scene) === a;
      inviteResident(a);
      const reused = deskClerk(scene) === cover;
      exitBuilding();
      for (let i = 0; i < 180; i++) update(0.04);
      const victim = companion();
      hurt(victim, 200);
      update(0.04);
      saveGame();
      loadGame();
      enterBuilding(facilities[0]);
      return [
        canceled,
        reused,
        !!companion(),
        !!contactActor(a.residentId),
        deskClerk(scene).id === cover.id,
        scene.people.filter(n => n.role === 'clerk').length
      ];
    }),
    [true, true, false, false, true, 1]
  );
});

test('近くからスマホでロードサービスを呼び、修理中に再開して店内で結果を受け取る', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  const news = async () => {
    await page.locator('#phoneButton').tap();
    await page.getByText('CITY NEWS', { exact: true }).tap();
  };
  const call = page.getByRole('button', { name: 'ロードサービスを呼ぶ' });
  await page.evaluate(() => {
    init(42);
    play();
    spawnCityEvent('breakdown', 6);
    updateUI();
  });
  await news();
  assert.equal(await call.count(), 0);
  await page.locator('#phoneClose').tap();
  await page.evaluate(() => {
    const e = cityEvents[0];
    p.x = e.victim.x + 103;
    p.y = e.victim.y - 5;
    update(0.04);
    render();
  });
  await news();
  await call.tap();
  await news();
  assert.equal(await call.count(), 0);
  assert.match(await page.locator('#apps').innerText(), /あなたが通報/);
  await page.locator('#phoneClose').tap();
  const state = await page.evaluate(() => {
    const e = cityEvents[0],
      before = cash;
    const again = requestResponse(e, p);
    for (let i = 0; i < 500 && !e.dispatch.unit?.working; i++) update(0.05);
    render();
    const unit = e.dispatch.unit;
    const working = unit.working && dist(unit, e.vehicle) < 45 && e.vehicle.eventLocked;
    const saved = saveGame() && loadGame();
    const task = cityEvents.find(n => n.id === e.id);
    const mechanic = task.dispatch.unit;
    const unique =
      task.actors.includes(mechanic) &&
      people.filter(a => a.id === unit.id).length === 1 &&
      people.includes(mechanic);
    enterBuilding(facilities[0]);
    for (let j = 0; j < 350; j++) update(0.05);
    cityInteract(task);
    return [
      again,
      working,
      saved,
      unique,
      eventStats.community,
      eventStats.helped,
      cash - before,
      task.vehicle.hp,
      task.vehicle.eventLocked,
      people.includes(mechanic),
      life.inbox.filter(m => m.name === '街の連絡窓口').length
    ];
  });
  assert.deepEqual(state, [false, true, true, true, 1, 0, 0, 100, false, false, 1]);
  await news();
  const report = await page.locator('#apps').innerText();
  assert.match(report, /整備士が故障車を修理した/);
  assert.doesNotMatch(report, /立ち往生/);
  await page.locator('#phoneClose').tap();
  await page.locator('#phoneButton').tap();
  await page.getByText('MESSAGES', { exact: true }).tap();
  assert.match(await page.locator('#apps').innerText(), /整備士が故障車を修理した/);
});

test('住民が呼んだ警察官が追跡し、荷物を持ち主に返す。途中再開してもプレイヤーの報酬はない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    eventNext = 1e5;
    const e = spawnCityEvent('robbery', 0);
    people.slice(0, 2).forEach((a, i) => Object.assign(a, { x: e.x - 40 - i * 60, y: e.y }));
    enterBuilding(facilities[0]);
    const before = cash;
    for (let i = 0; i < 800 && e.stage === 'chase'; i++) update(0.05);
    const caught = e.thief.arrested && dist(e.thief, e.courier) <= 26;
    const caller = e.dispatch.caller;
    const saved = saveGame() && loadGame();
    exitBuilding();
    const task = cityEvents[0];
    const carrier = task.courier;
    const original = carrier === task.dispatch.unit && people.includes(carrier);
    render();
    cityInteract(task);
    const reserved = cityEvents.includes(task) && !cityOptions().some(o => o.ref === task);
    for (let j = 0; j < 380 && cityEvents.includes(task); j++) update(0.05);
    return [
      caught,
      saved,
      original,
      reserved,
      dist(carrier, task.victim) < 30,
      life.residents[caller].memories[0]?.text,
      eventStats.community,
      eventStats.helped,
      cash - before,
      wanted,
      cityEvents.length
    ];
  });
  assert.deepEqual(result, [true, true, true, true, true, '通報した現場に助けが来た', 1, 0, 0, 0, 0]);
});

test('現場で先に助ければ、通報済みでも直接対応の精算は一度だけ', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
    eventNext = 1e5;
    const e = spawnCityEvent('aid', 6);
    p.x = e.x;
    p.y = e.y + 20;
  });
  await page.keyboard.press('p');
  await page.getByText('CITY NEWS').click();
  await page.getByRole('button', { name: '救急に連絡する' }).click();
  const before = await page.evaluate(() => {
    const e = cityEvents[0];
    for (let i = 0; i < 300 && !e.dispatch.unit; i++) update(0.05);
    return [cash, !!e.dispatch.unit];
  });
  await page.keyboard.press('e');
  assert.deepEqual(
    await page.evaluate(() => {
      for (let i = 0; i < 750; i++) update(0.05);
      return [
        cash,
        eventStats.helped,
        eventStats.community || 0,
        cityEvents.length,
        people.some(a => a.serviceRole === 'aid')
      ];
    }),
    [before[0] + 90, 1, 0, 0, false]
  );
  assert.equal(before[1], true);
});

test('全20街区で3種の通報後、担当者が歩いて到着し、無報酬で解決する', async t => {
  const page = await street(t);
  const counts = await page.evaluate(() => {
    const counts = [];
    for (const type of ['aid', 'breakdown', 'robbery']) {
      let count = 0;
      for (let i = 0; i < blocks.length; i++) {
        init(42);
        play();
        // Only the event actors move in this route check.
        people = [];
        cars = [];
        eventNext = 1e6;
        eventSerial = i;
        const e = spawnCityEvent(type, i);
        p.x = e.victim.x;
        p.y = e.victim.y;
        const before = cash;
        if (!requestResponse(e, p)) continue;
        let start;
        for (let j = 0; j < 1100 && cityEvents.includes(e); j++) {
          time += 0.1;
          cityUpdate(0.1);
          const a = e.dispatch.unit;
          if (a && !start) start = { x: a.x, y: a.y };
        }
        if (
          e.community &&
          start &&
          dist(start, e.dispatch.unit) > 100 &&
          !cityEvents.includes(e) &&
          !eventStats.helped &&
          cash === before
        )
          count++;
      }
      counts.push(count);
    }
    return counts;
  });
  assert.deepEqual(counts, [20, 20, 20]);
});

test('拾った住民が届けるか、避難して手放したかばんをプレイヤーが引き継いで返せる', async t => {
  const page = await street(t);
  const run = async interrupt =>
    page.evaluate(interrupt => {
      init(42);
      play();
      eventNext = 1e6;
      const a = people.find(n => n.residentId && !n.routine && n.club == null);
      people = [a];
      const e = spawnCityEvent('cargo', 6);
      Object.assign(a, { x: e.x - 54, y: e.y });
      e.remaining = e.duration - 21;
      for (let j = 0; j < 40 && !e.courier; j++) update(0.05);
      const pickedUp = e.courier === a && !cityOptions().some(o => o.ref === e);
      const saved = saveGame() && loadGame();
      const task = cityEvents[0];
      const carrier = task.courier;
      const before = cash;
      render();
      if (interrupt) {
        carrier.panic = 3;
        const loc = { x: carrier.x, y: carrier.y };
        update(0.04);
        const dropped = task.stage === 'pickup' && dist(eventPosition(task), loc) < 1;
        p.x = loc.x;
        p.y = loc.y;
        interact();
        const taken = task.stage === 'return';
        p.x = task.victim.x;
        p.y = task.victim.y;
        interact();
        cityInteract(task);
        return [pickedUp, saved, dropped, taken, eventStats.helped, cash - before, cityEvents.length];
      }
      for (let j = 0; j < 140 && cityEvents.includes(task); j++) update(0.05);
      return [
        pickedUp,
        saved,
        life.residents[carrier.residentId].memories[0]?.text,
        eventStats.community,
        cash - before,
        cityEvents.length,
        people.includes(carrier),
        !carrier.attention
      ];
    }, interrupt);
  assert.deepEqual(await run(false), [true, true, '落とし物を持ち主に届けた', 1, 0, 0, true, true]);
  assert.deepEqual(await run(true), [true, true, true, true, 1, 65, 0]);
});

test('通報後に救急勤務で引き継ぐと、現場の残り時間を過ぎても搬送が取り消されない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(7);
    play();
    eventNext = 1e5;
    const e = spawnCityEvent('aid', 6);
    p.x = e.x;
    p.y = e.y;
    requestResponse(e, p);
    const clinic = facilities.find(b => b.type === 'clinic');
    p.x = clinic.door.x;
    p.y = clinic.door.y;
    careerHire(
      careers.find(c => c.id === 'medic'),
      clinic
    );
    careerStart();
    p.x = shift.vehicle.x;
    p.y = shift.vehicle.y;
    enterExit();
    for (let i = 0; i < 340; i++) update(0.05);
    const assigned = shift.eventId === e.id && !e.dispatch.unit && !eventStats.resolved;
    e.remaining = 1.7;
    function stop() {
      p.car.x = p.x = shift.target.x;
      p.car.y = p.y = shift.target.y;
      p.car.speed = 0;
      for (let i = 0; i < 33; i++) update(0.04);
    }
    stop();
    const saved = saveGame() && loadGame();
    const task = cityEvents[0];
    for (let j = 0; j < 75; j++) update(0.04);
    const active =
      task.victim.onBoard &&
      task.stage === 'transport' &&
      cityEvents.includes(task) &&
      eventPosition(task) === shift.vehicle &&
      !cityOptions().some(o => o.ref === task);
    const before = cash;
    stop();
    return [
      assigned,
      saved,
      active,
      shift.count,
      cash - before,
      eventStats.resolved,
      eventStats.community || 0
    ];
  });
  assert.deepEqual(result, [true, true, true, 1, 90, 1, 0]);
});

test('旧セーブに残った通報からも応援が一人だけ出動する。通報のない現場は時間切れになる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    eventNext = 1e5;
    people = [];
    cars = [];
    const called = spawnCityEvent('breakdown', 5);
    called.called = true;
    const silent = spawnCityEvent('robbery', 3);
    const saved = saveGame() && loadGame();
    const task = cityEvents.find(e => e.id === called.id);
    const before = cash;
    for (let i = 0; i < 800; i++) {
      time += 0.1;
      cityUpdate(0.1);
    }
    return [
      saved,
      task.actors.filter(n => n.serviceRole).length,
      cityEvents.length,
      eventStats.resolved,
      eventStats.community,
      cash - before,
      life.incidents.find(e => e.id === silent.id).outcome
    ];
  });
  assert.deepEqual(result, [true, 1, 0, 1, 1, 0, 'ひったくり：現場は解散した']);
});

test('住民の解決だけでは平常水準以上に街が成長せず、直接救護の地区効果と報酬は残る', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    eventNext = 1e5;
    const d = life.districts[0],
      before = cash;
    d.trade = 76;
    d.safety = 82;
    function condition() {
      return [d.safety, d.trade, cash - before];
    }
    for (let i = 0; i < 6; i++) communityResult(spawnCityEvent('aid', 0), '救護完了');
    const normal = condition();
    cityInteract(spawnCityEvent('aid', 0));
    const active = condition();
    communityResult(spawnCityEvent('aid', 0), '救護完了');
    return [normal, active, condition(), eventStats.community, eventStats.helped];
  });
  assert.deepEqual(result, [[84, 78, 0], [88, 81, 90], [88, 81, 90], 7, 1]);
});

test('故障車で止まった後続車が修理を呼び、経路の再計算の間に開く安全な間隔でUターンできる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    people = [];
    cars = [];
    eventNext = 1e6;
    const e = spawnCityEvent('breakdown', 18);
    const edge = lanes.findIndex(l => l.from === 10 && l.to === 11);
    const reverse = lanes.findIndex(l => l.from === 11 && l.to === 10);
    const x = e.vehicle.x - 46;
    const v = vehicle(x, 1824, 0, 'red', true);
    Object.assign(v, { edge, along: x - lanes[edge].x, speed: 0, stopped: 0, cruise: 100, driver: 'npc' });
    const opposing = [125, 575].map(dx =>
      Object.assign(vehicle(x + dx, 1776, Math.PI, 'grey', true), { edge: reverse, speed: 0 })
    );
    cars.push(v, ...opposing);
    let started,
      gap,
      minimum = Infinity;
    for (let i = 0; i < 234; i++) {
      time += 0.04;
      if (i >= 102) for (const other of opposing) other.x -= 4.4;
      if (!gap && opposing.every(o => Math.abs(o.x - x) >= 175)) gap = time;
      advanceTraffic(v, 0.04);
      cityUpdate(0.04);
      minimum = Math.min(minimum, dist(v, e.vehicle), ...opposing.map(o => dist(v, o)));
      if (!started && v.turn) started = time;
    }
    const status = incidentStatus(e);
    for (let i = 0; i < 300 && cityEvents.includes(e); i++) {
      time += 0.1;
      cityUpdate(0.1);
    }
    return [
      status,
      started === gap,
      minimum >= 38,
      v.edge === reverse,
      v.speed > 0,
      e.vehicle.hp,
      eventStats.community,
      e.actors.filter(a => a.serviceRole === 'breakdown').length
    ];
  });
  assert.deepEqual(result, ['後続車が通報・整備士が移動中', true, true, true, true, 100, 1, 1]);
});

test('追跡中に第三者が落とした被害品は現場に残り、警察勤務では拾って返却して初めて1件になる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const station = facilities.find(b => b.type === 'police');
    p.x = station.door.x;
    p.y = station.door.y;
    const e = spawnCityEvent('robbery', 6);
    careerHire(
      careers.find(c => c.id === 'police'),
      station
    );
    careerStart();
    const before = cash;
    hurt(e.thief, 100, false);
    update(0.04);
    update(0.04);
    const dropped = e.stage === 'pickup' && dist(shift.target, e.thief) < 1 && shift.eventId === e.id;
    const act = () => {
      p.x = shift.target.x;
      p.y = shift.target.y;
      interact();
    };
    act();
    const picked = e.stage === 'return' && shift.count === 0 && cash === before;
    act();
    return [dropped, picked, shift.count, cash - before, cityEvents.length, wanted];
  });
  assert.deepEqual(result, [true, true, 1, 100, 0, 0]);
});

async function touchStreet(t) {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.evaluate(() => {
    init(42);
    play();
    render();
  });
  const client = await page.context().newCDPSession(page);
  const gesture = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const center = async (selector, id = 1) => {
    const b = await page.locator(selector).boundingBox();
    return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const origin = await center('#stick');
  const stickAt = (x, y) => ({ id: 1, x: origin.x + x, y: origin.y + y });
  const button = (key, id) => center('#touch [data-key="' + key + '"]', id);
  const tick = n =>
    page.evaluate(steps => {
      for (let i = 0; i < steps; i++) update(0.04);
      updateUI();
      render();
      return [p.x, p.y, p.moving, p.running];
    }, n);
  return { page, gesture, stickAt, button, tick };
}

test('タッチ移動は中央で静止し、傾きで歩き・走りを変え、別の指で移動方向へ回避できる', async t => {
  const { page, gesture, stickAt, button, tick } = await touchStreet(t);
  const right = stickAt(50, 0);
  await gesture('touchStart', stickAt(2, 3));
  const [x, y, moving] = await tick(2);
  assert.equal(moving, false);
  await gesture('touchMove', stickAt(0, -20));
  const [wx, wy, walking, run] = await tick(4);
  assert.equal(wx, x);
  assert.ok(walking && !run && y - wy > 0 && y - wy < 24);
  await gesture('touchMove', right);
  const [rx, ry, , sprint] = await tick(4);
  assert.ok(sprint && rx - x > 36 && rx - x < 37);
  assert.equal(ry, wy);
  const dodge = await button('space', 2);
  await gesture('touchStart', right, dodge);
  assert.equal(await page.evaluate(() => p.evade?.dir), 0);
  await gesture('touchEnd', dodge);
  const [after] = await tick(6);
  assert.ok(after - rx > 63);
  await gesture('touchCancel');
  assert.deepEqual((await tick(2)).slice(0, 3), [after, ry, false]);
  assert.equal(await page.locator('#touch .held').count(), 0);
  await gesture('touchStart', right);
  await page.keyboard.press('p');
  await page.keyboard.press('p');
  await gesture('touchMove', stickAt(0, -46));
  assert.deepEqual((await tick(2)).slice(0, 3), [after, ry, false]);
  await gesture('touchEnd');
});

test('タッチ運転で直進、曲がりながら加速、制動、後退ができ、降車時に操舵と画面押下が残らない', async t => {
  const { page, gesture, stickAt, button, tick } = await touchStreet(t);
  await page.keyboard.press('2');
  await page.keyboard.press('f');
  const diagonal = stickAt(-27, -46),
    brake = await button('space', 2);
  await gesture('touchStart', stickAt(4, -46));
  await tick(5);
  const speed = await page.evaluate(() => p.car.speed);
  assert.ok(speed > 0);
  assert.equal(await page.evaluate(() => p.car.steer), 0);
  await gesture('touchMove', diagonal);
  await tick(3);
  const turning = await page.evaluate(() => p.car.speed);
  assert.ok(turning > speed);
  assert.ok(await page.evaluate(() => p.car.steer < 0 && p.car.steer > -1));
  await gesture('touchStart', diagonal, brake);
  await tick(4);
  assert.ok(await page.evaluate(n => p.car.braking && p.car.speed < n, turning));
  await gesture('touchEnd', brake);
  const reverse = stickAt(0, 46);
  await gesture('touchMove', reverse);
  await tick(5);
  assert.ok(await page.evaluate(() => p.car.speed < 0));
  const hold = { x: 205, y: 270, id: 3 };
  await gesture('touchStart', reverse, hold);
  await page.keyboard.press('f');
  await gesture('touchMove', diagonal, { ...hold, x: 225 });
  await tick(8);
  assert.deepEqual(await page.evaluate(() => [!!p.car, p.moving, mouse.active, mouse.down, p.ammo, wanted]), [
    false,
    false,
    false,
    false,
    12,
    0
  ]);
  await gesture('touchEnd');
});

test('方向ボタンの設定を再読込し、指を滑らせて方向を変えても同じキーのキーボード入力を消さない', async t => {
  const { page, gesture, button, tick } = await touchStreet(t);
  await page.locator('#phoneButton').tap();
  await page.locator('#apps').getByText('SETTINGS', { exact: true }).tap();
  await page.getByText(/移動.*スティック/).tap();
  await page.reload();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#stick').isVisible(), false);
  const up = await button('w'),
    right = await button('d');
  const [x, y] = await tick(1);
  await gesture('touchStart', up);
  assert.deepEqual((await tick(4)).slice(0, 2), [x, y - 24]);
  await gesture('touchMove', right);
  assert.deepEqual((await tick(4)).slice(0, 2), [x + 24, y - 24]);
  await page.keyboard.down('d');
  await gesture('touchEnd');
  assert.deepEqual((await tick(1)).slice(0, 2), [x + 30, y - 24]);
  await page.keyboard.up('d');
  assert.equal((await tick(1))[2], false);
});

test('手動照準は別の指を離しても継続し、指を離すかメニューを開くと止まる', async t => {
  const { page, gesture, stickAt, tick } = await touchStreet(t);
  await page.keyboard.press('2');
  const point = { id: 2, x: 205, y: 270 },
    left = stickAt(-30, 0);
  await gesture('touchStart', point, left);
  await gesture('touchEnd', left);
  await tick(7);
  assert.deepEqual(await page.evaluate(() => [mouse.active, mouse.down, p.ammo]), [true, true, 10]);
  await gesture('touchEnd');
  await tick(8);
  assert.deepEqual(await page.evaluate(() => [mouse.active, mouse.down, p.ammo]), [false, false, 10]);
  await gesture('touchStart', point);
  await page.keyboard.press('m');
  await page.keyboard.press('Escape');
  await gesture('touchMove', { ...point, x: 225 });
  await tick(8);
  assert.deepEqual(await page.evaluate(() => [mode, mouse.active, mouse.down, p.ammo]), [
    'play',
    false,
    false,
    9
  ]);
  await gesture('touchEnd');
});

test('自動照準で通行人・同じ組織の人を選ばず、手前にいる人を巻き込まずに敵を殴る', async t => {
  const { page } = await touchStreet(t);
  const fire = page.locator('#touch [data-key="fire"]');
  await page.evaluate(() => {
    people = [actor(p.x + 24, p.y + 8)];
    member = 1;
    const ally = cityActor({ x: p.x + 25, y: p.y - 9 }, member, 'fighter');
    Object.assign(ally, { alertUntil: time + 1, sight: true });
    p.dir = Math.PI;
  });
  await fire.tap();
  assert.deepEqual(await page.evaluate(() => [people.map(a => a.hp), wanted, p.cool]), [[65, 85], 0, 0]);
  await page.evaluate(() => {
    const enemy = cityActor({ x: p.x + 39, y: p.y }, 0, 'fighter');
    Object.assign(enemy, { alertUntil: time + 1, sight: true });
  });
  await fire.tap();
  assert.deepEqual(await page.evaluate(() => [people.map(a => a.hp), p.dir, p.cool]), [
    [65, 85, 61],
    0,
    0.37
  ]);
});

test('自動照準で壁や車、通行人、散弾の広がりを考慮し、長押しの次弾も発射直前に確認する', async t => {
  const { page, gesture, button } = await touchStreet(t);
  const fire = await button('fire');
  const blocked = async () => {
    await gesture('touchStart', fire);
    await gesture('touchEnd');
    assert.deepEqual(
      await page.evaluate(() => [p.ammo, p.shotAmmo, wanted, bullets.length, keys.has('fire')]),
      [12, 6, 0, 0, false]
    );
  };
  await page.evaluate(() => {
    equip(2);
    p.hasShot = true;
    p.shotAmmo = 6;
    people = [];
    cars = [];
    const enemy = cityActor({ x: p.x, y: p.y - 115 }, 0, 'fighter');
    Object.assign(enemy, { alertUntil: time + 1, sight: true });
    buildings.push({ x: p.x - 40, y: p.y - 65, w: 80, h: 20 });
  });
  await blocked();
  await page.evaluate(() => {
    buildings.pop();
    cars.push(vehicle(p.x, p.y - 60, 0, 'white'));
  });
  await blocked();
  await page.evaluate(() => {
    cars = [];
    people.push(actor(p.x, p.y - 58));
  });
  await blocked();
  await page.evaluate(() => {
    equip(3);
    people[1].x += 21;
  });
  await blocked();
  await page.evaluate(() => equip(2));
  await gesture('touchStart', fire);
  assert.deepEqual(await page.evaluate(() => [p.ammo, bullets.length, p.dir]), [11, 1, -Math.PI / 2]);
  await page.evaluate(() => {
    people[1].x = p.x;
    for (let i = 0; i < 7; i++) {
      time += 0.04;
      updateWorld(0.04);
    }
  });
  assert.deepEqual(await page.evaluate(() => [p.ammo, keys.has('fire')]), [11, false]);
  await gesture('touchEnd');
});

test('小画面の速度と燃料・車体・道案内が操作パネルに隠れない', async t => {
  const { page } = await touchStreet(t);
  await page.keyboard.press('f');
  await page.evaluate(() => {
    waypoint = { x: 800, y: 800 };
    career.hunger = 12;
    updateUI();
  });
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [844, 390]
  ]) {
    await page.setViewportSize({ width, height });
    for (const large of [false, true]) {
      const result = await page.evaluate(large => {
        document.body.classList.toggle('largeText', large);
        const el = $('streetStatus'),
          r = el.getBoundingClientRect();
        const blocked = [...document.querySelectorAll('#touch button,#stick')].filter(b => {
          const a = b.getBoundingClientRect();
          return a.width && a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
        });
        return [
          r.width > 0 && r.left >= 0 && r.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1,
          /km\/h.*燃料.*車体.*案内/.test(el.textContent),
          blocked.length
        ];
      }, large);
      assert.deepEqual(result, [true, true, 0], width + ' / ' + large);
    }
  }
});

test('小画面の武器と装填に装備・残弾が表示され、乗車中には車両とライトに切り替わる', async t => {
  const { page, tick } = await touchStreet(t);
  const swap = page.locator('#touch [data-key="weapon"]'),
    reload = page.locator('#touch [data-key="r"]');
  const read = async () => [
    await swap.getAttribute('data-detail'),
    await reload.getAttribute('data-detail'),
    await reload.isEnabled()
  ];
  assert.deepEqual(await read(), ['素手', null, false]);
  await swap.tap();
  await tick(1);
  assert.deepEqual(await read(), ['拳銃', '12/60', true]);
  await page.touchscreen.tap(205, 270);
  await tick(1);
  assert.deepEqual(await read(), ['拳銃', '11/60', true]);
  await reload.tap();
  await tick(1);
  assert.deepEqual(await read(), ['拳銃', '装填中', false]);
  await page.locator('#touch [data-key="f"]').tap();
  assert.deepEqual(await read(), [null, null, true]);
  assert.deepEqual([await swap.innerText(), await reload.innerText()], ['車両', 'ライト']);
});

test('クリニック脇の立ち話に加わり、地図に記した凧の丘を実際に訪ねてから感想を伝える', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.evaluate(() => {
    init(42);
    play();
  });
  const walk = async (key, frames) => {
    if (key) {
      await page.keyboard.down('Shift');
      await page.keyboard.down(key);
    }
    await page.evaluate(n => {
      for (let i = 0; i < n; i++) update(0.04);
      updateUI();
      render();
    }, frames);
    if (key) {
      await page.keyboard.up(key);
      await page.keyboard.up('Shift');
    }
  };
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  await walk('d', 60);
  await walk('w', 30);
  await walk('', 40);
  assert.match(await page.locator('#prompt').innerText(), /立ち話/);
  await page.keyboard.press('t');
  await tap('立ち話に加わる');
  assert.deepEqual(
    await page.evaluate(() =>
      [people[5], people[6]].map(a => [life.residents[a.residentId].met, a.chat.joined])
    ),
    [
      [1, true],
      [1, true]
    ]
  );
  assert.equal(await page.getByText('凧の丘 に行ったと伝える').count(), 0);
  await tap('凧の丘 を地図に記す');
  assert.deepEqual(await page.evaluate(() => [waypoint, life.street.discoveries.includes('seen-2')]), [
    { x: 1500, y: 397 },
    false
  ]);
  await walk('d', 42);
  assert.equal(await page.evaluate(() => life.street.discoveries.includes('seen-2')), true);
  await walk('a', 42);
  await page.keyboard.press('t');
  await tap('凧の丘 に行ったと伝える');
  assert.match(await page.locator('#lifeBody').innerText(), /手ぶらでも風の音/);
  assert.equal(await page.getByText('凧の丘 に行ったと伝える').count(), 0);
  assert.equal(await page.getByText('立ち話に加わる').count(), 0);
  assert.deepEqual(
    await page.evaluate(() => [cash, stats.earned, stats.jobs, life.residents['street-5'].friend]),
    [250, 0, 0, 0]
  );
});

test('住民は店内からも見えない場所で出会い、保存後も同じ相手に返事をして歩道へ戻る', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities[0]);
    const pair = () => people.find(a => a.chat?.lead && life.residents[a.residentId].block === 1);
    for (let i = 0; i < 300 && !pair(); i++) update(0.04);
    const a = pair(),
      b = chatPeer(a);
    const start = [a.x, a.y, b.x, b.y];
    const initial = [
      a.speech.text,
      !!b.speech,
      Math.abs(wrap(a.dir - ang(a, b))) < 0.01,
      Math.abs(wrap(b.dir - ang(b, a))) < 0.01
    ];
    const save = snapshotWorld();
    function finish() {
      for (let i = 0; i < 90; i++) update(0.04);
      const first = pair(),
        second = chatPeer(first);
      const reply = [first.id, second.id, first.x, first.y, second.x, second.y, second.speech.text];
      for (let i = 0; i < 150; i++) update(0.04);
      return [
        reply,
        !!first.chat,
        !!second.chat,
        dist(first, { x: start[0], y: start[1] }) > 15,
        dist(second, { x: start[2], y: start[3] }) > 15,
        !!scene,
        rngState
      ];
    }
    const normal = finish();
    restoreSnapshot(parseSnapshot(save));
    return { start, initial, normal, resumed: finish() };
  });
  assert.deepEqual(result.initial, ['凧、返してもらえた？', false, true, true]);
  assert.deepEqual(result.normal, result.resumed);
  assert.deepEqual(result.normal[0].slice(2), [...result.start, 'まだ木と交渉中。']);
  assert.deepEqual(result.normal.slice(1, 6), [false, false, true, true, true]);
});

test('立ち話が同行・救援・危険に優先せず、割り込んだ後に遅れた返事をしない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    const checks = [];
    for (const interrupt of ['invite', 'rescue', 'panic', 'death']) {
      init(42);
      play();
      for (let i = 0; i < 130; i++) update(0.04);
      const a = people[5],
        b = chatPeer(a);
      if (interrupt === 'invite') {
        Object.assign(life.residents[a.residentId], { contact: true, met: 1, friend: 14 });
        inviteResident(a);
      } else if (interrupt === 'rescue') {
        const e = spawnCityEvent('aid', 1);
        Object.assign(e.victim, { x: a.x + 10, y: a.y });
        e.remaining -= 2;
        respondToIncident(e, 0.1);
      } else if (interrupt === 'panic') a.panic = 10;
      else hurt(a, 100);
      for (let i = 0; i < 90; i++) update(0.04);
      checks.push([
        !!a.chat,
        !!b.chat,
        !!b.speech?.casual,
        interrupt === 'invite'
          ? companion() === a
          : interrupt === 'rescue'
          ? a.attention?.kind === 'help'
          : interrupt === 'panic'
          ? a.panic > 0
          : a.dead
      ]);
    }
    return checks;
  });
  assert.deepEqual(
    result,
    Array.from({ length: 4 }, () => [false, false, false, true])
  );
});

test('避難先と次の角の間に建物があっても、住民は壁に止まらず歩道の周回に戻る', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const a = people[4];
      Object.assign(a, { x: 902, y: 464, idx: 1, state: 'flee', panic: 0 });
      const hidden = !los(a, a.route[1]);
      let searched = false,
        collision = false;
      for (let i = 0; i < 180 && a.idx === 1; i++) {
        time += 0.16;
        walkPeople([a], 0.16);
        if (a.detour?.length) searched = true;
        if (blocked(a.x, a.y, a.r)) collision = true;
      }
      return [hidden, searched, collision, a.idx, a.state];
    }),
    [true, true, false, 2, 'walk']
  );
});

test('小画面では画面外の声が枠を使わず、手前の三人を優先して読める大きさで表示する', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 320, height: 568 });
  const boxes = await page.evaluate(() => {
    resize();
    people = [];
    cars = [];
    for (const x of [340, 80, -70, 60, 40]) {
      const a = actor(p.x + x, p.y);
      people.push(a);
      talkBubble(a, '荷物を届けてきたよ。');
    }
    render();
    return voiceBoxes().map(b => [
      Math.abs(b.a.x - p.x),
      b.size,
      b.x - b.width / 2,
      b.x + b.width / 2,
      b.y,
      b.height
    ]);
  });
  assert.deepEqual(
    boxes.map(b => b[0]),
    [40, 60, 70]
  );
  for (const [, size, left, right, y, h] of boxes) {
    assert.ok(size >= 12 && left >= 0 && right <= 320 && y - h / 2 >= 0 && y + h / 2 <= 568);
    assert.equal(boxes.filter(b => Math.abs(b[4] - y) < h).length, 1);
  }
});

test('住民の相談で復興を支援し、ニュースの案内から現場を訪れ、完成後に待ち合わせる', async t => {
  const page = await street(t);
  const key = k => page.keyboard.press(k);
  const button = name => page.getByRole('button', { name });
  await page.evaluate(() => {
    init(42);
    play();
    Object.assign(life.residents['street-1'], { met: 1, friend: 10, contact: true });
    Object.assign(life.districts[0], { safety: 30, trade: 30 });
    strategyDay(0);
    openPhone('messages');
  });
  page.once('dialog', dialog => dialog.accept());
  await button(/商店街を支援 \$85/).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const again = beginRenewal(0, 180);
      phoneScreen('news');
      return [cash, again, life.projects, life.residents['street-1'].friend];
    }),
    [165, false, [{ i: 0, day: 2 }], 24]
  );
  await button(/D3 完成予定.*時守り/).click();
  assert.equal(
    await page.evaluate(() => {
      Object.assign(p, waypoint);
      return actionNear()?.object === renewalSite(0);
    }),
    true
  );
  await key('e');
  assert.match(await page.locator('#lifeBody').innerText(), /工程表.*D1 着工.*D2 組み立て.*D3 完成/);
  assert.equal(await page.locator('#lifeBody button').count(), 0);
  await key('Escape');
  assert.deepEqual(
    await page.evaluate(() => {
      time = 310;
      advancePassive(0.1);
      const site = renewalSite(0);
      const pending = [site.finishedDay == null, life.street.discoveries.includes(site.id)];
      openPhone('contacts');
      return pending;
    }),
    [true, false]
  );
  assert.equal(await button(/時守りのベンチ/).count(), 0);
  assert.deepEqual(
    await page.evaluate(() => {
      closePhone();
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      time = (2 * 1440 - 1060) / 3 - 0.05;
      // Compare with an unfunded block to exclude normal morning recovery.
      const [d, control] = life.districts;
      for (const block of [d, control]) Object.assign(block, { safety: 30, trade: 30 });
      advancePassive(0.1);
      finishRenewals(2);
      return [
        dayNow(),
        renewalSite(0).finishedDay,
        life.projects.length,
        d.safety - control.safety,
        d.trade - control.trade
      ];
    }),
    [2, 2, 0, 12, 16]
  );
  await key('e');
  await button(/ベンチでひと休み/).click();
  assert.equal(await page.evaluate(() => p.seat), 'commons-0');
  await key('e');
  await page.evaluate(() => openPhone('map'));
  await button(/時守りのベンチ/).click();
  await page.evaluate(() => openPhone('contacts'));
  await button(/時守りのベンチ/).click();
  assert.deepEqual(
    await page.evaluate(() => {
      const o = renewalSite(0);
      return [mode, life.company.mode, dist(waypoint, o), dist(life.company.destination, o)];
    }),
    ['play', 'meet', 0, 0]
  );
});

test('地区情報から着工した街区は未回答の相談を無償で整理し、重ねて支援できない', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
    cash = 600;
    life.visits = [0];
    member = 0;
    Object.assign(gangRecord(0), { days: [0, 1, 2, 3, 4], types: { courier: 3, patrol: 2 } });
    gangXP[0] = 180;
    reputation[0] = 55;
    offer('friend', 'street-1', '時計屋の相談', '復興', '商店街を支援', 85);
    offer('friend', 'street-4', '隣町の相談', '復興', '商店街を支援', 85);
  });
  await page.keyboard.press('b');
  await page.locator('#empTabs [data-tab="district"]').click();
  const support = page.getByRole('button', { name: /復興を支援.*時守り/ });
  await support.click();
  assert.equal(await support.count(), 0);
  assert.deepEqual(
    await page.evaluate(() => {
      offer('friend', 'street-1', '古い相談', '復興', '商店街を支援', 85);
      resolveOffer(
        life.offers.find(o => o.subject === 'street-1'),
        true
      );
      return [cash, life.projects, life.offers.map(o => o.subject), life.residents['street-1'].friend];
    }),
    [420, [{ i: 0, day: 2 }], ['street-4'], 0]
  );
  await page.getByRole('button', { name: /時守り.*地図に記す/ }).click();
  assert.equal(await page.evaluate(() => mode === 'play' && dist(waypoint, renewalSite(0)) === 0), true);
});

test('旧セーブで支払った工事を引き継ぎ、再整備しても同じ休憩所と壁画を残す', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      life.projects = [
        { i: 13, day: 2 },
        { i: 13, day: 3 }
      ];
      Object.assign(life.districts[13], { safety: 30, trade: 30 });
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      const initial = renewalSite(13).finishedDay == null && cash === 250;
      time = 960;
      strategyDay(2);
      const q = renewalSite(13);
      p.x = q.x;
      p.y = q.y;
      interact();
      const during = $('lifeBody').textContent.includes('整備中もご利用');
      $('lifeBody').querySelectorAll('button')[1].click();
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      time += 480;
      strategyDay(3);
      const d = life.districts[13];
      const prior = [d.safety, d.trade];
      const started = beginRenewal(13, 180);
      const double = beginRenewal(13, 180);
      time += 960;
      strategyDay(5);
      restoreSnapshot(parseSnapshot(snapshotWorld()));
      return [
        initial,
        during,
        prior,
        started,
        double,
        cash,
        renewalSite(13).sunset,
        renewalSite(13).finishedDay,
        life.street.objects.filter(o => o.kind === 'commons').length
      ];
    }),
    [true, true, [54, 62], true, false, 70, true, 5, 1]
  );
});

test('全20街区の休憩所を歩道から調べて座れ、通行人は南北どちらからも横を通過する', async t => {
  const page = await street(t);
  const checks = await page.evaluate(() => {
    init(42);
    play();
    cash = 3600;
    for (const i of blocks.keys()) beginRenewal(i, 180);
    time = 960;
    finishRenewals(dayNow());
    const a = people.find(localWalker);
    return blocks.map((b, i) => {
      const site = renewalSite(i);
      let ok = site && blockId(site) === i && !blocked(site.x, site.y, p.r);
      const route = blockRoute(b);
      for (const side of [1, 2]) {
        const end = route[3 - side];
        Object.assign(a, route[side]);
        a.x -= 10;
        let minGap = Infinity;
        for (let step = 0; step < 100 && dist(a, end) > 12; step++) {
          returnToRoute(a, end, 0.1);
          if (Math.abs(a.y - site.y) < 45) minGap = Math.min(minGap, a.x - site.x);
        }
        ok &&= minGap >= 20 && minGap < 27 && dist(a, end) <= 12;
      }
      p.x = b.x + b.w - 4;
      p.y = site.y;
      cam.x = p.x;
      cam.y = p.y;
      render();
      if (actionNear()?.object !== site) return false;
      interact();
      $('lifeBody').querySelector('button').click();
      ok &&= p.seat === site.id && dist(p, site) === 0 && !blocked(p.x, p.y, p.r);
      interact();
      return ok && !p.seat && cash === 0;
    });
  });
  assert.deepEqual(checks, Array(20).fill(true));
});

test('地区ごとの休憩所で遊び、花と壁画は保存、鐘の音には手の空いた通行人が反応する', async t => {
  const page = await street(t);
  const results = await page.evaluate(() => {
    init(42);
    play();
    cash = 1100;
    for (const i of [0, 1, 6, 13, 14, 17]) beginRenewal(i, 180);
    time = 960;
    finishRenewals(dayNow());
    const [waiting, passing] = people.filter(availableWitness);
    const visit = i => {
      const o = renewalSite(i);
      p.x = o.x + 20;
      p.y = o.y;
      cam.x = p.x;
      cam.y = p.y;
      interact();
      return $('lifeBody').querySelectorAll('button')[1];
    };
    const checks = [];
    for (const [i, action, app] of [
      [0, '風鈴を鳴らす'],
      [1, '花壇に水をやる'],
      [6, '地元紙を読む', 'news'],
      [13, '壁画を塗り替える'],
      [14, '出航ベルを鳴らす'],
      [17, '選局する', 'radio']
    ]) {
      const button = visit(i);
      if (i === 14) {
        for (const a of [waiting, passing]) {
          a.x = p.x + 10;
          a.y = p.y + 25;
        }
        talkBubble(waiting, '会話中');
      }
      checks.push(button.textContent === action);
      button.click();
      if (app) {
        checks.push(mode === 'phone' && phoneTab === app);
        closePhone();
      } else if (i !== 13) {
        checks.push(visit(i).disabled);
        closeLife();
      }
      if (i === 14) checks.push(waiting.speech.text === '会話中' && passing.speech?.text.includes('乗せて'));
      render();
    }
    restoreSnapshot(parseSnapshot(snapshotWorld()));
    checks.push(renewalSite(13).sunset === true, renewalSite(1).watered === dayNow(), cash === 20);
    time += 480;
    checks.push(!visit(1).disabled);
    return checks;
  });
  assert.deepEqual(results, Array(16).fill(true));
});

test('小画面でも20か所の休憩所を必要な人の欄だけ開いて待ち合わせできる', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => {
    init(42);
    play();
    cash = 3600;
    for (const i of blocks.keys()) beginRenewal(i, 180);
    time = 960;
    finishRenewals(dayNow());
    for (const i of blocks.keys()) discoverStreet(renewalSite(i).id);
    for (const id of ['street-1', 'street-2'])
      Object.assign(life.residents[id], { contact: true, met: 1, friend: 14 });
    openPhone('contacts');
  });
  const toggles = page.getByRole('button', { name: /訪れた休憩所/ });
  assert.equal(await toggles.count(), 2);
  const places = page.locator('#apps div button');
  assert.equal(await places.count(), 0);
  await toggles.last().tap();
  assert.equal(await places.count(), 20);
  assert.deepEqual(
    await page.evaluate(() => [
      document.activeElement.textContent.includes('時守り'),
      $('apps').scrollWidth <= $('apps').clientWidth
    ]),
    [true, true]
  );
  await toggles.last().tap();
  assert.equal(await places.count(), 0);
  await toggles.first().tap();
  await places.last().tap();
  assert.deepEqual(
    await page.evaluate(() => [mode, life.company.id, dist(life.company.destination, renewalSite(19))]),
    ['play', 'street-1', 0]
  );
});

test('車体は向きに応じて警察・抗争・プレイヤーの弾を止め、最初の一台だけに当たる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    const cases = [];
    for (const kind of ['cop', 'patrol', 'player'])
      for (const dt of [0.02, 0.16])
        for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
          init(42);
          play();
          people = [];
          p.x = kind === 'player' ? 530 : 670;
          p.y = 600;
          const a = actor(kind === 'player' ? 670 : 530, 600, 'cop');
          people.push(a);
          const front = vehicle(582, 600, angle, 'gray');
          const rear = vehicle(634, 600, angle, 'red');
          cars = [rear, front];
          if (kind === 'patrol') cityShoot(a, p);
          else fire(kind === 'player' ? p : a, 0, kind === 'player' ? 'p' : 'cop', 20);
          for (let n = 0; n < 12; n++) {
            if (kind === 'patrol') cityUpdate(dt);
            else updateWorld(dt);
          }
          if (
            front.hp !== (kind === 'patrol' ? 94.8 : 92) ||
            !front.impact ||
            rear.hp !== 100 ||
            p.hp !== 100 ||
            a.hp !== 100 ||
            bullets.length ||
            eventShots.length
          )
            cases.push([kind, dt, angle, front.hp, rear.hp, p.hp, a.hp]);
        }
    return cases;
  });
  assert.deepEqual(result, []);
});

test('発射直後の物陰・飛行中に入った車・射程の末端で判定し、運転中の被害軽減も維持する', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      people = [];
      const source = actor(510, 600, 'cop');
      const v = vehicle(524, 600, Math.PI / 2, 'red');
      p.x = 650;
      p.y = 600;
      cars = [v];
      fire(source, 0, 'cop', 20);
      updateWorld(0.04);
      const near = [p.hp, v.hp];
      v.x = 600;
      v.y = 660;
      fire(source, 0, 'cop', 20);
      updateWorld(0.04);
      v.y = 600;
      const save = snapshotWorld();
      updateWorld(0.16);
      const crossing = [p.hp, v.hp, bullets.length];
      restoreSnapshot(parseSnapshot(save));
      updateWorld(0.16);
      const restored = [p.hp, cars[0].hp, bullets.length];
      const driver = cars[0];
      driver.x = p.x;
      driver.driver = 'player';
      p.car = driver;
      fire(source, 0, 'cop', 20);
      updateWorld(0.2);
      const seated = [p.hp, driver.hp];
      bullets.push({ x: 625, y: 600, life: 0.01, vx: 870, vy: 0, owner: 'cop', damage: 20 });
      updateWorld(0.2);
      return [near, crossing, restored, seated, [p.hp, bullets.length]];
    }),
    [
      [100, 92],
      [100, 84, 0],
      [100, 84, 0],
      [93, 84],
      [86, 0]
    ]
  );
});

test('車の反対側は素手でも攻撃できず、店の中では屋外の同じ座標の車に遮られない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      people = [];
      p.x = 580;
      p.y = 600;
      p.dir = 0;
      const enemy = cityActor({ x: 620, y: 600 }, 0, 'fighter');
      Object.assign(enemy, { sight: true, alertUntil: 1 });
      const car = vehicle(600, 600, Math.PI / 2, 'blue');
      cars = [car];
      const assisted = assistAttack(true);
      attack();
      const streetHp = enemy.hp;
      enterBuilding(facilities[0]);
      Object.assign(car, { x: 400, y: 525 });
      p.x = 440;
      p.y = 525;
      fire({ x: 360, y: 525 }, 0, 'cop', 20);
      updateWorld(0.16);
      return [assisted, streetHp, !!scene, p.hp, car.hp];
    }),
    [false, 85, true, 80, 100]
  );
});

test('警察と組織の照準は遮蔽で中断し、射線が開いてから再び半秒待つ', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const outcomes = [];
      for (const police of [true, false]) {
        init(42);
        play();
        people = [];
        cars = [];
        p.x = 660;
        p.y = 600;
        const a = police ? actor(540, 600, 'cop') : cityActor({ x: 540, y: 600 }, 1, 'patrol');
        if (police) {
          people.push(a);
          wanted = heat = 1;
          spawnTimer = 99;
        } else a.angryUntil = 10;
        a.cool = 0;
        const step = n => {
          for (let j = 0; j < n; j++) update(0.02);
        };
        const shots = () => bullets.length + eventShots.length;
        step(21);
        updateUI();
        const tracking = [a.sight, shots(), $('hud').classList.contains('inDanger')];
        const obstacle = vehicle(600, 600, 0, 'gray');
        obstacle.speed = 28;
        cars.push(obstacle);
        step(7);
        const paused = [a.sight, shots(), a.x, a.y];
        cars = [];
        step(25);
        const before = shots();
        step(2);
        outcomes.push([tracking, paused, before, shots()]);
      }
      return outcomes;
    }),
    Array(2).fill([[true, 0, true], [false, 0, 540, 600], 0, 1])
  );
});

test('回り込み中に保存して再開しても、同じ場所から同じタイミングで攻撃する', async t => {
  const page = await street(t);
  const { first, again } = await page.evaluate(() => {
    init(42);
    play();
    people = [];
    p.x = 660;
    p.y = 600;
    cars = [vehicle(600, 600, Math.PI / 2, 'gray')];
    const a = cityActor({ x: 540, y: 600 }, 1, 'patrol');
    a.angryUntil = 10;
    a.cool = 0;
    for (let i = 0; i < 5; i++) update(0.02);
    if (!a.flank || a.sight) throw Error('回り込みが始まっていません');
    const saved = snapshotWorld();
    function run() {
      const actor = people[0];
      let when,
        at,
        clip = false;
      for (let j = 0; j < 180; j++) {
        update(0.02);
        if (Math.abs(actor.x - 600) < 22 && Math.abs(actor.y - 600) < 35) clip = true;
        if (actor.sight && when == null) when = time;
        if (eventShots.length && at == null) at = time;
      }
      return { when, at, clip, hp: p.hp, x: actor.x, y: actor.y, rngState };
    }
    const first = run();
    restoreSnapshot(parseSnapshot(saved));
    return { first, again: run() };
  });
  assert.deepEqual(again, first);
  assert.ok(first.at - first.when >= 0.49 && first.hp < 100 && !first.clip);
});

test('駐車した車の側面で歩行と回避が止まり、斜め移動で回り、旧セーブの重なりから抜け出せる', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    people = [];
    const v = vehicle(600, 600, 0, 'gray');
    cars = [v];
    const positions = [];
    for (const dt of [0.016, 0.02, 0.04, 0.1, 0.16]) {
      p.x = 600;
      p.y = 520;
      for (let n = 0; n < 45; n++) moveOnFoot(0, 150 * dt);
      positions.push([p.x, Math.round(p.y)]);
    }
    p.x = 600;
    p.y = 555;
    p.dir = -Math.PI / 2;
    evade();
    stepEvade(0.2);
    const after = Math.round(p.y);
    for (let n = 0; n < 22; n++) moveOnFoot(4, 4);
    const around = p.x > 650 && p.y > 620;
    p.x = 600;
    p.y = 600;
    moveOnFoot(0, 44);
    const escaped = p.y > 625;
    // Check the body in vehicle coordinates, independently of the collision code.
    let hits = 0;
    for (let k = 0; k < 24; k++) {
      v.dir = (k * Math.PI) / 12;
      p.x = 600;
      p.y = 520;
      const c = Math.cos(v.dir),
        s = Math.sin(v.dir);
      for (let j = 0; j < 32; j++) {
        moveOnFoot(0, 9.2);
        const x = (p.x - v.x) * c + (p.y - v.y) * s,
          y = (p.y - v.y) * c - (p.x - v.x) * s;
        if (Math.hypot(Math.max(0, Math.abs(x) - 25), Math.max(0, Math.abs(y) - 12)) < 4.99) hits++;
      }
    }
    return [positions, after, around, escaped, hits];
  });
  assert.deepEqual(result, [Array(5).fill([600, 583]), 583, true, true, 0]);
});

test('徒歩の案内線は駐車車両と建物を避け、施設・目印・配送先・休憩所に届く', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    cash = 3600;
    for (const i of blocks.keys()) beginRenewal(i, 180);
    time = 960;
    finishRenewals(2);
    const goals = [
      ...facilities.map(b => b.door),
      ...landmarks,
      ...jobs.flatMap(j => [j.pick, j.drop]),
      ...life.street.objects
    ];
    const parked = cars.filter(v => !v.driver && !v.traffic && !v.dead);
    const starts = [p, ...junctions, ...landmarks];
    let count = 0,
      errors = [];
    for (const start of starts)
      for (const target of goals) {
        if (dist(start, target) < 1) continue;
        let last = start,
          blockedBy = null;
        const path = guidance(start, target);
        for (const z of path) {
          if (parked.some(v => carEntry(v, last, z, 4.99) !== Infinity)) blockedBy = 'car';
          const n = Math.ceil(dist(last, z) / 3);
          for (let i = 1; i <= n; i++)
            if (!cityOutdoorFree(last.x + ((z.x - last.x) * i) / n, last.y + ((z.y - last.y) * i) / n, 12))
              blockedBy = 'wall';
          last = z;
        }
        count++;
        if (blockedBy || dist(last, target) > 40)
          errors.push([start.x, start.y, target.x, target.y, blockedBy]);
      }
    cars = [vehicle(600, 600, 0, 'red')];
    const q = { x: 625 + Math.SQRT1_2 * 5, y: 612 + Math.SQRT1_2 * 5 };
    const edge = guidance(q, { x: 900, y: 600 });
    return [count, errors.slice(0, 5), edge.length > 0];
  });
  assert.ok(result[0] >= 1200);
  assert.deepEqual(result.slice(1), [[], true]);
});

test('小画面で手配されたとき、警察の通知の表示と所持金・体力欄が重ならない', async t => {
  const page = await street(t, { touch: true });
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [430, 932],
    [667, 375]
  ]) {
    await page.setViewportSize({ width, height });
    const shown = await page.evaluate(() => {
      init(42);
      play();
      wanted = heat = 1;
      feed('警察の増援が到着', true);
      updateUI();
      const a = $('feed').firstElementChild.getBoundingClientRect();
      const b = $('top').getBoundingClientRect();
      return [
        a.width > 0 && b.width > 0,
        a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right
      ];
    });
    assert.deepEqual(shown, [true, true], width + 'x' + height);
  }
});

test('乗車した側を保存し、車の向きが変わっても空きのある場所に降りる', async t => {
  const page = await street(t);
  const outcomes = await page.evaluate(() => {
    const result = [];
    for (const side of [-1, 1])
      for (const occupied of [false, true]) {
        init(42);
        play();
        people = [];
        const v = vehicle(600, 600, 0, 'gray');
        v.owned = true;
        cars = [v];
        p.x = 600;
        p.y = 600 + side * 24;
        enterExit();
        p.car.dir = Math.PI / 2;
        restoreSnapshot(parseSnapshot(snapshotWorld()));
        if (occupied) for (const y of [574, 626]) cars.push(vehicle(600 - side * 36, y, Math.PI / 2, 'gray'));
        enterExit();
        result.push([!p.car, Math.sign(600 - p.x), !firstCover(p, p, null, footRadius)]);
      }
    return result;
  });
  assert.deepEqual(outcomes, [
    [true, -1, true],
    [true, 1, true],
    [true, 1, true],
    [true, -1, true]
  ]);
});

test('射程外から追うときも車体を回り、敵意がなくなれば攻撃予告を消す', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    people = [];
    p.x = 760;
    p.y = 600;
    cars = [vehicle(525, 600, Math.PI / 2, 'gray')];
    const a = cityActor({ x: 450, y: 600 }, 1, 'patrol');
    a.cool = 0;
    a.angryUntil = 20;
    let crossed = false;
    for (let i = 0; i < 125 && !a.sight; i++) {
      update(0.04);
      if (Math.abs(a.x - 525) < 13 && Math.abs(a.y - 600) < 25) crossed = true;
    }
    const sight = a.sight && a.alertUntil > time;
    a.angryUntil = 0;
    update(0.04);
    return [crossed, sight, a.sight, a.alertUntil, eventShots.length];
  });
  assert.deepEqual(result, [false, true, false, 0, 0]);
});

test('故障車から折り返す車は、接近中の対向車に譲り、十分に通過したら発進する', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const edges = lanes.map((l, i) => i).filter(i => lanes[i].from === 5);
    return edges.map(i => {
      const l = lanes[i];
      const reverse = junctions[l.to].exits.find(idx => lanes[idx].to === l.from);
      const v = cars.find(o => o.traffic);
      const other = cars.find(o => o.traffic && o !== v);
      const broken = vehicle(0, 0, 0, 'gray');
      cars = [v, broken, other];
      const along = l.length / 2;
      Object.assign(v, lanePoint(l, along), {
        edge: i,
        along,
        speed: 0,
        stopped: 4,
        turn: null,
        complaintAt: 10
      });
      Object.assign(broken, lanePoint(l, along + 46));
      const turn = [];
      for (const d of [-120, 34, 90]) {
        Object.assign(other, lanePoint(lanes[reverse], along + d), {
          edge: reverse,
          along: along + d,
          turn: null
        });
        advanceTraffic(v, 0.04);
        turn.push(v.turn?.next === reverse);
      }
      return turn;
    });
  });
  assert.deepEqual(result, Array(4).fill([false, false, true]));
});

test('夜更け食堂で応募し、歩いて注文を受け、厨房から同じ卓に運び、下げて精算する', async t => {
  const page = await street(t);
  const key = k => page.keyboard.press(k);
  const wait = frames =>
    page.evaluate(n => {
      for (let i = 0; i < n; i++) update(0.02);
      updateUI();
      render();
    }, frames);
  const walk = async (k, frames) => {
    await page.keyboard.down(k);
    await wait(frames);
    await page.keyboard.up(k);
  };
  const start = await page.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'cafe');
    Object.assign(p, b.door);
    return cash;
  });
  await key('e');
  await key('j');
  await page.getByRole('button', { name: /飲食店員.*応募/ }).click();
  await page.getByRole('button', { name: /出勤 \// }).click();
  await walk('d', 8);
  await walk('w', 89);
  await key('e');
  assert.deepEqual(await page.evaluate(() => [mode, scene.dining[1].phase, shift.count]), [
    'play',
    'cooking',
    0
  ]);
  await walk('d', 42);
  await walk('w', 12);
  await wait(124);
  await key('e');
  assert.deepEqual(await page.evaluate(() => [scene.dining[1].phase, shift.count]), ['tray', 0]);
  await key('k');
  assert.ok(await page.evaluate(() => loadGame()));
  await walk('a', 42);
  await walk('s', 12);
  await key('e');
  await key('e');
  assert.deepEqual(await page.evaluate(() => [scene.dining[1].phase, shift.count]), ['eat', 1]);
  await wait(660);
  await key('e');
  await key('e');
  assert.equal(await page.evaluate(() => shift.count), 2);
  await key('j');
  await page.getByRole('button', { name: /退勤（/ }).click();
  const result = await page.evaluate(() => [
    shift,
    life.slips[0].count,
    cash,
    life.slips[0].pay,
    workRecord('cafe').good
  ]);
  assert.ok(result[3] > 0);
  assert.deepEqual(result, [null, 2, start + result[3], result[3], 1]);
});

test('相席で食事代と回復を一度だけ適用し、常連の話から地図へ。相席は無料でもできる', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  const action = async key => page.locator('#touch [data-key="' + key + '"]').tap();
  const meal = await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities.find(b => b.type === 'cafe'));
    Object.assign(p, scene.dining[1].service);
    p.hp = 40;
    career.hunger = 25;
    cash = 0;
    updateUI();
    render();
    return localMeal();
  });
  await action('e');
  assert.ok(await page.getByRole('button', { name: /を頼んで座る/ }).isDisabled());
  await page.getByRole('button', { name: '座ってひと休み' }).tap();
  await action('q');
  await page.getByRole('button', { name: '相席した人に街の話を聞く' }).tap();
  await page.getByRole('button', { name: '前に聞いた話の続きを聞く' }).tap();
  await page.getByRole('button', { name: '第八駐車場 を地図に記す' }).tap();
  assert.deepEqual(
    await page.evaluate(() => {
      const a = tableNeighbor().guest;
      return [
        cash,
        p.hp,
        career.hunger,
        life.residents[a.residentId].friend,
        dist(waypoint, placeByBlock.get(5)),
        life.street.discoveries.includes('seen-5')
      ];
    }),
    [0, 40, 25, 2, 0, false]
  );
  await action('e');
  await page.evaluate(price => {
    cash = price;
    updateUI();
  }, meal.price);
  await action('e');
  await page.getByRole('button', { name: /を頼んで座る/ }).tap();
  assert.deepEqual(
    await page.evaluate(() => [
      cash,
      p.hp,
      career.hunger,
      saveGame(),
      loadGame(),
      tableNeighbor()?.index,
      p.mealUntil > time
    ]),
    [0, 65, 70, true, true, 1, true]
  );
  await action('e');
  assert.equal(await page.evaluate(() => p.seat), null);
});

test('4卓の注文を並行して運ぶ。別の卓や古い操作では精算せず、店を出れば料理を厨房に戻す', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'cafe');
    enterBuilding(b);
    careerHire(
      careers.find(c => c.id === 'cafe'),
      b
    );
    careerStart();
    const tick = n => {
      for (let j = 0; j < n; j++) update(0.04);
    };
    tick(230);
    const dishes = scene.dining.map(t => t.dish),
      ids = scene.dining.map(t => t.guest.id);
    for (const t of scene.dining) {
      Object.assign(p, t.service);
      interact();
      interact();
    }
    const phases = scene.dining.map(t => t.phase);
    exitBuilding();
    tick(90);
    enterBuilding(b);
    const finished = scene.dining.map(t => t.phase);
    Object.assign(p, passPoint);
    interact();
    interact();
    const held = actionNear();
    const ticket = careerOptions()[0];
    Object.assign(p, scene.dining[3].service);
    interact();
    performAction(ticket);
    const invalid = [!!held, shift.count, careerOptions().length];
    exitBuilding();
    tick(3);
    enterBuilding(b);
    const returned = scene.dining[0].phase;
    const next = () => {
      Object.assign(p, shift.target);
      interact();
    };
    for (let i = 0; i < 4; i++) {
      next();
      next();
      performAction(ticket);
    }
    tick(550);
    const before = scene.dining.map(t => [t.phase, scene.people.includes(t.guest)]);
    const state = snapshotWorld();
    const replay = () => {
      for (let i = 0; i < 4; i++) {
        next();
        interact();
      }
      tick(595);
      const credit = shift.count;
      careerEnd('退勤');
      return {
        credit,
        credited: workRecord('cafe').tasks,
        paid: life.slips[0].pay,
        ids: scene.dining.map(t => t.guest.id),
        members: scene.dining.map(t => scene.people.filter(a => a === t.guest).length),
        friends: scene.dining.map(t => life.residents[t.guest.residentId].friend),
        dishes: scene.dining.map(t => t.dish),
        rngState
      };
    };
    const first = replay();
    restoreSnapshot(parseSnapshot(state));
    return { phases, finished, invalid, returned, before, dishes, ids, first, second: replay() };
  });
  assert.deepEqual(result.phases, Array(4).fill('cooking'));
  assert.deepEqual(result.finished, Array(4).fill('ready'));
  assert.deepEqual(result.invalid, [false, 0, 1]);
  assert.equal(result.returned, 'ready');
  assert.deepEqual(result.before, Array(4).fill(['dirty', false]));
  assert.deepEqual(result.first, result.second);
  assert.equal(result.first.credit, 8);
  assert.equal(result.first.credited, 6);
  assert.ok(result.first.paid > 0);
  assert.deepEqual(result.first.ids, result.ids);
  assert.deepEqual(result.first.members, [1, 1, 1, 1]);
  assert.deepEqual(result.first.friends, [2, 2, 2, 2]);
  assert.equal(new Set(result.dishes).size, 4);
  assert.notDeepEqual(result.first.dishes, result.dishes);
});

test('夜更け食堂の客は退店後も同じ時刻に行動し、店外から戻る。店内の進行や描画は街の乱数を消費しない', async t => {
  const page = await street(t);
  const results = await page.evaluate(() => {
    const runs = [];
    for (const seed of [7, 42, 173]) {
      for (const away of [false, true]) {
        init(seed);
        play();
        const b = facilities.find(b => b.type === 'cafe');
        enterBuilding(b);
        const room = scene;
        if (away) exitBuilding();
        const before = rngState,
          phases = new Set();
        let overlap = 0;
        for (let j = 0; j < 2400; j++) {
          time += 0.04;
          dinerTick(0.04);
          if (!away && j % 30 === 0) render();
          for (const t of room.dining) {
            phases.add(t.phase);
            if (room.people.filter(a => a === t.guest).length > 1) overlap++;
          }
        }
        if (away) enterBuilding(b);
        runs.push({
          seed,
          same: before === rngState,
          overlap,
          phases: [...phases].sort(),
          data: room.dining.map(t => [t.visits, t.phase, t.guest.x, t.guest.y])
        });
      }
    }
    return runs;
  });
  for (let i = 0; i < results.length; i += 2) {
    const a = results[i];
    assert.deepEqual(a, results[i + 1]);
    assert.ok(a.same && a.data.every(row => row[0] >= 2));
    assert.deepEqual(a.phases, ['away', 'cooking', 'dirty', 'eat', 'leave', 'order', 'ready', 'walk']);
    assert.equal(a.overlap, 0);
  }
});

test('食堂での閉店中の応募と治安による早じまい。勤務も客席も閉じ、二重に精算しない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'cafe');
    Object.assign(p, b.door);
    time = (1440 + 12 * 60 - 1060) / 3;
    careerHire(
      careers.find(c => c.id === 'cafe'),
      b
    );
    enterBuilding(b);
    const closed = [
      career.next,
      careerStart(),
      dinerGuestOptions().length,
      worldOptions().some(a => a.kind === 'food')
    ];
    time = (1440 + 23 * 60 - 1060) / 3;
    career.next = careerNow();
    const started = careerStart();
    const before = shift.end;
    life.districts[blockId(b.door)].safety = 30;
    update(0.04);
    const after = shift.end;
    time = (2880 + 120 - 1060) / 3;
    update(0.04);
    update(0.04);
    return [
      closed,
      started,
      before,
      after,
      shift,
      life.slips.length,
      life.slips[0].pay,
      dinerGuestOptions().length,
      career.missed
    ];
  });
  assert.deepEqual(result, [[2400, false, 0, false], true, 3120, 3000, null, 1, 0, 0, 0]);
});

test('食堂の勤務中、受取口の端で調理中に操作してもレジで定食を購入しない', async t => {
  const page = await street(t);
  const state = await page.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities.find(b => b.type === 'cafe'));
    careerHire(
      careers.find(c => c.id === 'cafe'),
      scene.b
    );
    careerStart();
    Object.assign(p, scene.dining[1].service);
    interact();
    const start = cash;
    Object.assign(p, { x: 590, y: 195 });
    interact();
    const waiting = [scene.dining[1].phase, cash - start];
    for (let j = 0; j < 90; j++) update(0.04);
    interact();
    interact();
    const held = [scene.dining[1].phase, cash - start];
    Object.assign(p, scene.dining[1].service);
    interact();
    Object.assign(p, { x: 635, y: 190 });
    interact();
    return [waiting, held, start - cash === localMeal().price];
  });
  assert.deepEqual(state, [['cooking', 0], ['tray', 0], true]);
});

test('食堂の大きな文字設定で、タッチパッドと勤務表示が客席・配膳場所・厨房を塞がない', async t => {
  const page = await street(t, { touch: true });
  await page.evaluate(() => {
    init(42);
    play();
    preferences.large = true;
    document.body.classList.add('largeText');
    enterBuilding(facilities.find(b => b.type === 'cafe'));
    careerHire(
      careers.find(c => c.id === 'cafe'),
      scene.b
    );
    careerStart();
    Object.assign(p, scene.dining[2].service);
    interact();
    for (let i = 0; i < 100; i++) update(0.04);
  });
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [667, 375],
    [960, 540],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    const covered = await page.evaluate(() => {
      resize();
      updateUI();
      render();
      const controls = ['#mission', '#touch .pad', '#touch .actions'].map(id =>
        document.querySelector(id).getBoundingClientRect()
      );
      const areas = [{ ...passPoint, w: 7, h: 7 }];
      for (const t of scene.dining) {
        areas.push(
          { ...t.seat, w: 6, h: 6 },
          { ...t.service, w: 6, h: 6 },
          { x: t.seat.x + 69, y: t.seat.y + 33, w: 36, h: 11 }
        );
      }
      return areas.filter(q => {
        const x = innerWidth / 2 + (q.x - cam.x) * zoom,
          y = innerHeight / 2 + (q.y - cam.y) * zoom;
        return controls.some(
          r => x + q.w > r.left && x - q.w < r.right && y + q.h > r.top && y - q.h < r.bottom
        );
      });
    });
    assert.deepEqual(covered, [], width + 'x' + height);
  }
});

test('環状線の4枚の路線図から、街の目印と車庫を案内できる', async t => {
  const page = await street(t, { touch: true });
  await page.setViewportSize({ width: 375, height: 667 });
  for (let index = 0; index < 4; index++) {
    const { name, point } = await page.evaluate(i => {
      init(42);
      play();
      resize();
      const stop = busStops[i];
      p.x = stop.x;
      p.y = stop.y;
      updateUI();
      render();
      return { name: stop.name, point: { x: stop.place.x, y: stop.place.y } };
    }, index);
    await page.keyboard.press('e');
    assert.equal(await page.locator('#lifeTitle').innerText(), '環状線　' + name);
    await page.locator('#lifeBody button').first().tap();
    assert.deepEqual(await page.evaluate(() => [mode, waypoint]), ['play', point]);
  }
  await page.keyboard.press('e');
  await page.getByRole('button', { name: /BUS DEPOT を地図/ }).tap();
  assert.ok(await page.evaluate(() => dist(waypoint, busDepot.door) === 0));
});

function beginBus() {
  init(42);
  play();
  Object.assign(p, busDepot.door);
  careerHire(
    careers.find(c => c.id === 'bus'),
    busDepot
  );
  careerStart();
  p.y += 10;
  enterExit();
  if (p.car !== shift.vehicle) throw Error('Bus not found');
}

test('環状線の待ち客、乗降、車内の会話メモ、下車後の行き先を保存から再開できる', async t => {
  const page = await street(t, { touch: true });
  await page.evaluate(beginBus);
  const id = await page.evaluate(() => {
    const a = shift.bus.waiting,
      r = life.residents[a.residentId];
    r.contact = true;
    const start = { x: a.x, y: a.y };
    for (let i = 0; i < 100; i++) update(0.04);
    if (!shift.bus.ready || dist(start, a) < 10 || dist(a, busStop(shift).wait) > 5 || inviteResident(a))
      throw Error('Missing walker');
    if (!saveGame() || !loadGame() || !people.includes(shift.bus.waiting)) throw Error('Waiting save');
    Object.assign(p.car, shift.target);
    Object.assign(p, shift.target);
    for (let i = 0; i < 75; i++) update(0.04);
    updateUI();
    render();
    return a.id;
  });
  assert.deepEqual(
    await page.evaluate(() => {
      const a = shift.bus.rider;
      return [
        a.id,
        a.onBoard,
        a.rideId === shift.vehicle.id,
        shift.count,
        inviteResident(a),
        $('careerTaskLine').textContent.includes('発車まで')
      ];
    }),
    [id, true, true, 0, false, true]
  );
  await page.keyboard.press('t');
  await page.getByRole('button', { name: 'この辺りの話を聞く' }).tap();
  await page.getByRole('button', { name: /凧の丘 をメッセージ/ }).tap();
  assert.deepEqual(
    await page.evaluate(() => {
      const ok = saveGame() && loadGame();
      const a = shift.bus.rider;
      for (let i = 0; i < 205; i++) update(0.04);
      return [
        ok,
        shift.bus.saved,
        shift.count,
        career.tasks,
        people.filter(n => n.id === a.id).length,
        people.includes(a),
        p.car === shift.vehicle,
        navigationTarget() === shift.target,
        waypoint
      ];
    }),
    [true, true, 1, 1, 1, true, true, true, null]
  );
  await page.keyboard.press('t');
  assert.equal(await page.getByRole('button', { name: /メッセージに保存済み/ }).isDisabled(), true);
  await page.keyboard.press('Escape');
  const result = await page.evaluate(id => {
    const a = shift.bus.rider;
    Object.assign(p.car, shift.target);
    Object.assign(p, shift.target);
    for (let i = 0; i < 12; i++) update(0.04);
    const off = [a.id, !a.onBoard, !a.rideId, dist(a, p) > 30, !blocked(a.x, a.y, a.r), shift.bus.trips];
    if (!saveGame() || !loadGame()) throw Error('missing exit');
    const same = people.find(n => n.id === id);
    for (let i = 0; i < 145; i++) update(0.04);
    const arrived = !!same.commute?.here && dist(same, busStops[2].destination) <= 16;
    const history = recallOuting(life.residents[same.residentId], same);
    openPhone('messages');
    return { off, arrived, history };
  }, id);
  assert.deepEqual(result.off, [id, true, true, true, true, 1]);
  assert.ok(result.arrived);
  assert.match(result.history, /バスの運転手/);
  await page.getByRole('button', { name: /凧の丘 を地図に記す/ }).click();
  assert.ok(await page.evaluate(() => dist(waypoint, placeByBlock.get(2)) === 0));
});

test('勤務の途中で返却、早退、大破したときも乗客は1人のまま残り、歩道へ戻る', async t => {
  const page = await street(t);
  for (const reason of ['return', 'abort', 'destroy', 'timeout']) {
    await page.evaluate(beginBus);
    const result = await page.evaluate(reason => {
      const v = p.car;
      Object.assign(v, shift.target);
      Object.assign(p, shift.target);
      for (let i = 0; i < 390; i++) update(0.04);
      const rider = shift.bus.rider,
        waiting = shift.bus.waiting;
      if (!rider || !waiting) throw Error('missing passenger');
      const before = career.tasks;
      if (reason === 'return' || reason === 'timeout') {
        requestReturn(shift);
        if (!rider.onBoard || waitingForBus(waiting) || !saveGame() || !loadGame())
          throw Error('short service');
        if (reason === 'return') {
          Object.assign(p.car, shift.depot);
          Object.assign(p, shift.depot);
          interact();
        } else {
          time += 81;
          update(0.04);
        }
      } else if (reason === 'destroy') {
        v.dead = true;
        update(0.04);
      } else {
        enterExit();
        enterBuilding(busDepot);
        careerEnd('早退', true);
        if (scene?.b !== busDepot) throw Error('Lost interior');
      }
      const a = people.find(z => z.id === rider.id);
      return [
        !!shift,
        !!a.onBoard,
        a.rideId,
        people.filter(z => z.id === rider.id).length,
        people.some(z => z.id === waiting.id),
        career.tasks - before,
        cityOutdoorFree(a.x, a.y, a.r),
        life.residents[a.residentId].memories[0].text
      ];
    }, reason);
    assert.deepEqual(result, [false, false, null, 1, true, 0, true, 'バスが途中で運休した'], reason);
  }
});

test('早発や通過で加算せず、事件を見に行った人を連れ去らず、遅延を一度だけ計上する', async t => {
  const page = await street(t);
  await page.evaluate(beginBus);
  const state = await page.evaluate(() => {
    const a = shift.bus.waiting;
    noticeStreet(a, 'watch', a, 8, '何があったの？');
    update(0.04);
    const interrupted = !waitingForBus(a);
    const v = shift.vehicle;
    Object.assign(p, shift.target);
    Object.assign(v, shift.target);
    for (let i = 0; i < 75; i++) update(0.04);
    const early = shift.count;
    v.speed = 50;
    keys.add('shift');
    keys.add('w');
    for (let i = 0; i < 51; i++) update(0.04);
    keys.clear();
    enterExit();
    for (let i = 0; i < 530; i++) update(0.04);
    const passed = shift.count;
    Object.assign(v, shift.target);
    Object.assign(p, shift.target);
    enterExit();
    for (let i = 0; i < 85; i++) update(0.04);
    return [interrupted, early, passed, shift.count, shift.delays, career.tasks, !!a.onBoard];
  });
  assert.deepEqual(state, [true, 0, 0, 1, 1, 1, false]);
});

test('車庫で応募して乗務し、実際の衝突が乗客の反応と再会時の記憶に残る', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
    Object.assign(p, busDepot.door);
    updateUI();
  });
  await page.keyboard.press('j');
  await page.getByRole('button', { name: /バス運転手.*応募/ }).click();
  await page.getByRole('button', { name: /^出勤 \// }).click();
  await page.keyboard.down('s');
  await page.evaluate(() => update(0.04));
  await page.keyboard.up('s');
  await page.keyboard.press('f');
  const reaction = await page.evaluate(() => {
    const v = p.car;
    Object.assign(p, shift.target);
    Object.assign(v, shift.target);
    for (let i = 0; i < 390; i++) update(0.04);
    const a = shift.bus.rider;
    const parked = cars.find(u => u.x === 1970 && u.y === 1133);
    v.x = p.x = parked.x - 55;
    v.y = p.y = parked.y;
    v.speed = 130;
    for (let i = 0; i < 10; i++) update(0.04);
    return [shift.bus.crash, shift.delays, v.hp < 100, a.speech.text];
  });
  assert.deepEqual(reaction, [true, 1, true, 'わっ、ゆっくりでいいよ！']);
  await page.keyboard.press('t');
  assert.match(await page.locator('#lifeBody').innerText(), /ゆっくり曲がって/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('j');
  assert.match(
    await page.locator('#careerDescription').innerText(),
    /住宅口 .*→ 工場通り .*→ 百貨店口 .*→ 食堂通り/
  );
  await page.keyboard.press('Escape');
  assert.match(
    await page.evaluate(() => {
      const a = shift.bus.rider;
      p.car.speed = 0;
      Object.assign(p, shift.target);
      Object.assign(p.car, shift.target);
      for (let i = 0; i < 20; i++) update(0.04);
      return recallOuting(life.residents[a.residentId], a);
    }),
    /ぶつかったら怖い/
  );
});

test('徒歩で凧の丘を訪れ、夜の街灯から糸を外して凧を上げ、風見百貨店で光の色を選ぶ', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
  });
  const key = k => page.keyboard.press(k);
  const walk = async (k, n, untilY = null) => {
    if (k) {
      await page.keyboard.down('Shift');
      await page.keyboard.down(k);
    }
    await page.evaluate(
      ([n, untilY]) => {
        for (let j = 0; j < n && (untilY == null || p.y < untilY); j++) update(0.04);
        updateUI();
        render();
      },
      [n, untilY]
    );
    if (k) {
      await page.keyboard.up(k);
      await page.keyboard.up('Shift');
    }
  };
  const click = name => page.getByRole('button', { name }).click();
  const resume = async () => {
    await key('k');
    assert.ok(await page.evaluate(() => loadGame()));
  };
  await walk('d', 60);
  await walk('w', 30);
  await walk('', 100);
  await walk('d', 46);
  await key('e');
  await click('街灯の糸巻きを地図に記す');
  assert.ok(await page.evaluate(() => dist(waypoint, kiteLamp) === 0 && !life.street.kite));
  await walk('w', 25);
  await key('e');
  await resume();
  assert.ok(await page.evaluate(() => p.kite.snagged && !life.street.kite.freed));
  await walk('s', 10);
  await page.keyboard.down('Space');
  await walk('', 25);
  await page.keyboard.up('Space');
  assert.ok(await page.evaluate(() => life.street.kite.freed && !p.kite.snagged && p.kite.length === 42));
  await walk('a', 18);
  const snapshot = await page.evaluate(() => p.kite);
  await resume();
  assert.deepEqual(await page.evaluate(() => p.kite), snapshot);
  await walk('', 70);
  assert.ok(
    await page.evaluate(
      () =>
        life.street.kite.soared && life.street.kite.high >= 31 && !life.street.discoveries.includes('seen-7')
    )
  );
  await key('e');
  await walk('d', 14);
  await walk('s', 15);
  await key('e');
  assert.match(await page.locator('#lifeBody').innerText(), /刺繍は風見百貨店/);
  assert.doesNotMatch(await page.locator('#lifeBody').innerText(), /引っかかった/);
  await click(/次の手がかり.*風見百貨店/);
  // Cross on the east stripes (x ≈ 1265), clear of the waiting queue.
  await walk('a', 26);
  // A turning car can delay the crossing. Continue until the pavement
  // beside the destination is reached, with a hard limit on the wait.
  await walk('s', 170, await page.evaluate(() => waypoint.y - 4));
  assert.ok(await page.evaluate(() => Math.abs(p.y - waypoint.y) < 6));
  await walk('d', 41);
  await key('e');
  await click(/リボンを青と白/);
  await resume();
  const data = await page.evaluate(() => {
    render();
    return [
      life.street.kite.signal,
      hillNews().includes('青と白'),
      life.residents['street-9'].sawKite,
      life.residents['street-29'].litWheel,
      !!p.kite,
      cash,
      stats.earned,
      stats.jobs,
      career.id
    ];
  });
  assert.deepEqual(data, [1, true, true, true, false, 250, 0, 0, null]);
  await key('e');
  assert.ok(await page.getByRole('button', { name: /リボンを青と白/ }).isDisabled());
  await click('凧の丘へ戻る道を地図に記す');
  assert.ok(await page.evaluate(() => dist(waypoint, kiteHill) === 0));
});

test('糸巻きと移動を別の指で操作し、糸を返しても発砲や押し残しが起きない', async t => {
  const { page, gesture, stickAt, button, tick } = await touchStreet(t);
  await page.evaluate(() => {
    equip(2);
    p.x = kiteHill.x;
    p.y = kiteHill.y;
  });
  await tick(2);
  await page.locator('#touch [data-key="e"]').tap();
  await page.getByRole('button', { name: '赤い凧を借りる' }).tap();
  const slot = page.locator('#touch [data-key="fire"]');
  assert.equal(await slot.innerText(), '糸巻き');
  const spool = await button('fire', 2),
    left = stickAt(-48, 0);
  await gesture('touchStart', spool);
  await tick(15);
  await gesture('touchStart', spool, left);
  const [x, , , running] = await tick(8);
  assert.ok(running && x < 1440);
  assert.deepEqual(await page.evaluate(() => [p.kite.length, p.kite.reeling, p.weapon, p.ammo, wanted]), [
    42,
    true,
    1,
    12,
    0
  ]);
  await gesture('touchEnd', left);
  await tick(6);
  await gesture('touchEnd');
  await tick(13);
  assert.ok(await page.evaluate(() => p.kite.length > 68 && !p.kite.reeling));
  await gesture('touchStart', spool);
  await page.keyboard.press('e');
  await gesture('touchEnd');
  await tick(8);
  assert.equal(await slot.innerText(), '攻撃');
  assert.deepEqual(
    await page.evaluate(() => [p.kite, p.weapon, p.ammo, wanted, keys.size, touches.size, !!mouse.down]),
    [null, 2, 12, 0, 0, 0, false]
  );
});

test('凧の綱の長さを超えず、向かい風で走った後に上昇する。描画と風は乱数を消費しない', async t => {
  const page = await street(t);
  const trials = await page.evaluate(() => {
    init(42);
    play();
    const rows = [];
    for (const start of [0, 6, 7, 12, 24, 35, 49, 80, 98, 118, 149, 216, 236, 288, 350]) {
      time = start;
      p.x = 1500;
      p.y = 295;
      life.street.kite = { freed: true };
      takeKite();
      const k = p.kite;
      const seed = rngState;
      let longest = -Infinity;
      for (let j = 0; j < 180; j++) {
        time += 0.04;
        if (j >= 16 && j < 34) p.x -= 230 * 0.04;
        kiteFlight(k, 0.04, j < 25);
        const length = Math.hypot(k.x - p.x, k.y - p.y, k.z);
        if (!(k.z >= 0 && k.length >= 42 && k.length <= 148 && length <= k.length + 1e-5))
          throw Error('Invalid flight');
        if (j % 25 === 0) drawPaperKite();
        longest = Math.max(longest, k.z);
      }
      rows.push([longest > 92, rngState === seed]);
      foldKite();
    }
    return rows;
  });
  assert.deepEqual(
    trials,
    Array.from({ length: 15 }, () => [true, true])
  );
});

test('丘の仲間は一緒に遊んだことを覚え、歩行者は事件対応と立ち話を優先する', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    time = 24;
    const [ally, busy, chat, peer, idle] = people.filter(a => localWalker(a) && a.id % 3 !== 0);
    for (const a of [p, ally, busy, chat, peer, idle]) {
      a.x = 1450;
      a.y = 315;
    }
    const r = life.residents[ally.residentId];
    r.contact = true;
    inviteResident(ally);
    noticeStreet(busy, 'call', p, 15, '連絡中');
    const previous = busy.attention;
    startChat(chat, peer, 2);
    life.street.kite = { freed: true };
    for (let j = 0; j < 2; j++) {
      takeKite();
      p.kite.z = 104;
      p.kite.length = 139;
      kiteTick(0.04);
      foldKite();
    }
    return [
      busy.attention === previous && chatPeer(chat) === peer,
      idle.attention?.kind,
      idle.speech?.text,
      r.memories.filter(m => m.text === '一緒に凧を上げた').length,
      r.friend,
      recallOuting(r, ally),
      kiteTip(busStops[2])
    ];
  });
  assert.deepEqual(result.slice(0, 2), [true, 'watch']);
  assert.match(result[2], /木を越えた|ツバメ/);
  assert.deepEqual(result.slice(3, 5), [1, 3]);
  assert.match(result[5], /凧を上げよう/);
  assert.match(result[6], /街灯から外れた/);
});

test('凧の持ち出しと操作の中断。夕方をまたいで返した凧は、その晩は街灯に戻らない', async t => {
  const page = await street(t);
  const checks = await page.evaluate(() => {
    init(42);
    play();
    p.x = 1500;
    p.y = 397;
    equip(2);
    takeKite();
    time = 25;
    foldKite();
    const tonight = !kiteSnagged();
    time = 140;
    const midnight = !kiteSnagged();
    time = 510;
    const tomorrow = kiteSnagged();
    p.x = kiteLamp.x;
    p.y = kiteLamp.y;
    interact();
    interact();
    const noCredit = !p.kite && !life.street.kite.freed;
    life.street.kite.freed = true;
    const outcomes = [];
    for (const action of [
      () => {
        p.y = 88;
        kiteTick(0.04);
      },
      () => evade(),
      () => equip(2),
      () => enterBuilding(facilities[0])
    ]) {
      p.evade = null;
      p.x = 1500;
      p.y = 397;
      takeKite();
      action();
      outcomes.push(!p.kite && p.weapon === 2);
    }
    return [tonight, midnight, tomorrow, noCredit, ...outcomes];
  });
  assert.ok(checks.every(Boolean), JSON.stringify(checks));
});

test('凧の上昇時も操作欄・レーダー・通知・吹き出しが凧本体に重ならない', async t => {
  const page = await street(t, { touch: true });
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    const result = await page.evaluate(() => {
      init(42);
      play();
      preferences.large = true;
      resize();
      time = 24;
      Object.assign(p, kiteLamp);
      interact();
      keys.add('s');
      for (let i = 0; i < 23; i++) update(0.04);
      keys.clear();
      let samples = 0;
      const collisions = new Set();
      for (const y of [254, 398, 127]) {
        p.y = y;
        p.kite.anchorY = y;
        for (let i = 0; i < 200; i++) {
          update(0.04);
          if (i % 5 !== 0 || i < 15) continue;
          updateUI();
          const k = kiteScreenPoint();
          const x = Vw / 2 + (k.x - cam.x) * zoom,
            ky = Vh / 2 + (k.y - cam.y) * zoom;
          const overlap = (u, v, w, h) =>
            Math.abs(x - u) < w / 2 + 18 * zoom && Math.abs(ky - v) < h / 2 + 22 * zoom;
          if (ky < 25 * zoom || x < 22 * zoom || x > Vw - 22 * zoom || ky > Vh - 25 * zoom)
            collisions.add('offscreen');
          for (const el of document.querySelectorAll(
            '#prompt,#feed div,#hud .street-tools button,#hud .quick-actions button,#miniwrap .radar-shell,#touch button,#stick,#hud .loc-bar'
          )) {
            const r = el.getBoundingClientRect();
            if (!r.height || !r.width) continue;
            if (overlap(r.x + r.width / 2, r.y + r.height / 2, r.width, r.height))
              collisions.add(el.id || el.parentNode.id || el.textContent);
          }
          for (const b of voiceBoxes()) if (overlap(b.x, b.y, b.width, b.height)) collisions.add('bubble');
          samples++;
        }
      }
      return [samples, [...collisions]];
    });
    assert.deepEqual(result, [111, []], width + ' × ' + height);
  }
});

test('中古車をスマホで探し、徒歩で到着、試乗中と回収待ちに再開し同じ現車を買える', async t => {
  const page = await street(t);
  const key = k => page.keyboard.press(k);
  const button = name => page.getByRole('button', { name });
  const go = async (k, n) => {
    await page.keyboard.down(k);
    await page.evaluate(n => {
      for (let j = 0; j < n; j++) update(0.04);
      updateUI();
      render();
    }, n);
    await page.keyboard.up(k);
  };
  const resume = async () => {
    await key('k');
    await page.reload();
    await key('Enter');
  };
  page.on('dialog', d => d.accept());
  await page.evaluate(() => {
    init(42);
    play();
  });
  await key('l');
  await button(/車両・ロードサービス/).click();
  await button(/売却 \+\$270/).click();
  await key('Escape');
  await key('p');
  await page.getByText('MARKET').click();
  await button(/整備工場前.*現地で確認/).click();
  assert.ok(
    await page.evaluate(() => guidance(p, waypoint).length && dist(waypoint, listedCar(motorRow[0])) < 56)
  );
  await page.keyboard.down('Shift');
  await go('w', 19);
  await go('d', 168);
  await page.keyboard.up('Shift');
  assert.deepEqual(await page.evaluate(() => [actionNear().kind, waypoint, cash]), ['usedCar', null, 520]);
  await key('e');
  assert.match(await page.locator('#lifeBody').innerText(), /相乗りクーペ.*72%.*60%/);
  await button(/無料で試乗/).click();
  await go('w', 23);
  const car = () =>
    page.evaluate(() => [
      p.car.id,
      p.car.trial.left,
      p.car.fuel,
      p.car.color,
      p.car.hp,
      p.car === listedCar(motorRow[0]),
      wanted,
      cash
    ]);
  const state = await car();
  assert.ok(state[1] < 2900 && state[2] < 60);
  assert.deepEqual(state.slice(4), [72, true, 0, 520]);
  await resume();
  assert.deepEqual(await car(), state);
  await go('Space', 12);
  await key('f');
  const pending = () =>
    page.evaluate(() => {
      const v = listedCar(motorRow[0]);
      return [v.id, v.fuel, v.service.kind, v.service.due, v.eventLocked];
    });
  const record = await pending();
  await resume();
  assert.deepEqual(await pending(), record);
  await key('e');
  await button(/中古車を購入/).click();
  await key('f');
  assert.deepEqual(
    await page.evaluate(() => [
      p.car.id,
      p.car.fuel,
      p.car.color,
      p.car.usedFrom,
      p.car.service,
      p.car.owned,
      cash,
      wanted,
      stats.stolen
    ]),
    [state[0], record[1], state[3], 3, null, true, 200, 0, 0]
  );
  await go('w', 8);
  await go('Space', 16);
  await resume();
  assert.deepEqual(
    await page.evaluate(() => {
      const v = p.car;
      for (let j = 0; j < 400; j++) update(0.04);
      return [
        v.mileage > 0,
        v === p.car,
        cars.filter(x => x.id === v.id).length,
        !!listedCar(motorRow[0]),
        cash
      ];
    }),
    [true, true, 1, false, 200]
  );
  await key('l');
  await button(/車両・ロードサービス/).click();
  await button(/メモ.*第八駐車場/).click();
  assert.equal(await page.evaluate(() => dist(waypoint, placeByBlock.get(5))), 0);
});

test('中古車のタッチ試乗は所持金不足でも可能。移動・降車・回収で誤発砲や手配がない', async t => {
  const { page, gesture, stickAt, tick } = await touchStreet(t);
  await page.evaluate(() => {
    const v = listedCar(motorRow[2]);
    Object.assign(p, salePoint(v));
    cam.x = p.x;
    cam.y = p.y;
  });
  await tick(2);
  await page.locator('#touch [data-key=e]').tap();
  assert.equal(await page.getByRole('button', { name: /中古車を購入/ }).isDisabled(), true);
  await page.getByRole('button', { name: /無料で試乗/ }).tap();
  await gesture('touchStart', stickAt(0, -45));
  await tick(20);
  await gesture('touchEnd');
  const id = await page.evaluate(() => p.car.id);
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [844, 390]
  ]) {
    await page.setViewportSize({ width, height });
    assert.deepEqual(
      await page.evaluate(() => {
        document.body.classList.add('largeText');
        updateUI();
        const r = $('prompt').getBoundingClientRect();
        const blocked = [...document.querySelectorAll('#touch button,#stick,#streetStatus')].filter(b => {
          const q = b.getBoundingClientRect();
          return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
        });
        return [
          /試乗.*残り/.test($('prompt').innerText),
          r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
          blocked.map(b => b.id || b.dataset.key)
        ];
      }),
      [true, true, []],
      String(width)
    );
  }
  await page.locator('#touch [data-key=f]').tap();
  await tick(400);
  assert.deepEqual(
    await page.evaluate(() => {
      const v = listedCar(motorRow[2]);
      return [
        v.id,
        v.hp,
        v.fuel < 60,
        v.service,
        v.trial,
        dist(v, motorRow[2]) < 1,
        demoAvailable(v),
        cash,
        stats.stolen,
        wanted,
        p.ammo
      ];
    }),
    [id, 72, true, null, null, true, false, 250, 0, 0, 12]
  );
});

test('中古車の購入は全店1日1回、キャンセル、価格、重複、翌日の再入荷と持ち主を検査', async t => {
  const page = await street(t);
  let accept = false;
  page.on('dialog', d => (accept ? d.accept() : d.dismiss()));
  await page.evaluate(() => {
    init(42);
    play();
    cash = 1200;
    Object.assign(p, { x: 2050, y: 95 });
  });
  await page.keyboard.press('p');
  await page.getByText('MARKET').click();
  await page.getByRole('button', { name: /この街区の中古車/ }).click();
  const purchase = page.getByRole('button', { name: /中古車を購入/ });
  await purchase.click();
  assert.equal(await page.evaluate(() => cash), 1200);
  accept = true;
  await purchase.click();
  await page.keyboard.press('Escape');
  const result = await page.evaluate(() => {
    const first = cars.find(v => v.usedFrom === 3),
      count = cars.length;
    if (!first || dist(first, waypoint) > 56) throw Error('納車位置');
    const again = buyUsed(first);
    const second = listedCar(motorRow[2]);
    Object.assign(p, salePoint(second));
    const sameDay = buyUsed(second);
    time = 130;
    stockMotorRow();
    const fresh = listedCar(motorRow[0]);
    const wrongBlock = buyUsed(listedCar(motorRow[1]));
    const next = buyUsed(second);
    return [
      again,
      sameDay,
      wrongBlock,
      next,
      cars.length - count,
      dist(fresh, first) >= 52,
      fresh.id !== first.id,
      cash,
      cars.filter(v => v.owned).length,
      life.usedDay
    ];
  });
  assert.deepEqual(result, [false, false, false, true, 1, true, true, 560, 3, 1]);
});

test('中古車の窃盗は試乗扱いにならず、放置した盗難車だけが翌日回収される', async t => {
  const page = await street(t);
  page.on('dialog', d => d.accept());
  const result = await page.evaluate(() => {
    init(42);
    play();
    const lot = motorRow[1],
      v = listedCar(lot),
      n = cars.length;
    Object.assign(p, salePoint(v));
    enterExit();
    const crime = [wanted, stats.stolen, v.stolen, !!v.trial, carForSale(v)];
    time = 130;
    stockMotorRow();
    const intact = v === p.car && !v.service && v.stolen && cars.length === n;
    enterExit();
    p.x += 120;
    time += 480;
    stockMotorRow();
    const returning = v.eventLocked && v.service?.kind === 'collection';
    time += 16;
    trafficTick(0.04);
    return [
      ...crime,
      intact,
      returning,
      carForSale(v),
      v === listedCar(lot),
      cars.length === n,
      life.casePoints > 0
    ];
  });
  assert.deepEqual(result, [1, 1, true, false, false, true, true, true, true, true, true]);
});

test('中古車の紹介者は車を見た時だけ反応し、再読込後に同じ記憶を増やさない', async t => {
  const page = await street(t);
  page.on('dialog', d => d.accept());
  const result = await page.evaluate(() =>
    motorRow.map(lot => {
      init(42);
      play();
      cash = 500;
      const v = listedCar(lot);
      Object.assign(p, salePoint(v));
      if (!buyUsed(v)) throw Error('購入');
      enterExit();
      const a = people.find(a => a.residentId === lot.author);
      const stop = placeByBlock.get(lot.host);
      v.x = p.x = stop.x;
      v.y = p.y = stop.y;
      a.x = stop.x + 55;
      a.y = stop.y;
      a.panic = 1;
      spotLocalCar(v);
      const wait = !v.introduced;
      a.panic = 0;
      spotLocalCar(v);
      if (!saveGame() || !loadGame()) throw Error('再開');
      const b = people.find(b => b.id === a.id);
      b.speech = null;
      b.attention = null;
      spotLocalCar(p.car);
      return [
        wait,
        a.speech?.text === lot.reply,
        life.residents[lot.author].memories.filter(m => m.text === 'おすすめの車で会いに来た').length,
        !!b.speech
      ];
    })
  );
  assert.deepEqual(result, Array(4).fill([true, true, 1, false]));
});

test('新車は空き枠に引き渡し、満車なら代金を請求しない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    cash = 3500;
    enterBuilding(facilities.find(b => b.type === 'garage'));
    const a = scene.actions.find(a => a.kind === 'buycar');
    p.x = a.x;
    p.y = a.y;
    const count = cars.length,
      initial = cash;
    for (let k = 0; k < 7; k++) {
      interact();
      $('lifeBody').querySelectorAll('button')[1].click();
    }
    const extra = cars.slice(count);
    return [
      extra.length > 0 && extra.length < 7,
      initial - cash === extra.length * 500,
      extra.every(v => v.owned && cars.every(o => o === v || dist(o, v) >= 52)),
      notice[0].s.includes('満車')
    ];
  });
  assert.deepEqual(result, [true, true, true, true]);
});

test('車道にいる人は前進・後退とも近い側に避け、車道の外の人は飛び込まない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      const results = [];
      for (const speed of [180, -95])
        for (const side of [-1, 1]) {
          const v = vehicle(600, 600, 0, 'gray');
          v.speed = speed;
          cars = [v];
          const a = actor(600 + Math.sign(speed) * 50, 600 + side * 12);
          const avoided = giveWay(a, v, 0.04),
            further = (a.y - 600) * side > 12;
          a.y = 600 + side * 27;
          results.push([avoided, further, giveWay(a, v, 0.04), a.y === 600 + side * 27]);
        }
      return results;
    }),
    Array(4).fill([true, true, false, true])
  );
});

test('歩行者と車体の判定は前進・後退と旋回中の角に対応し、歩道と同乗者を巻き込まない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    const results = [];
    for (const dir of [0, Math.PI / 4, Math.PI / 2])
      for (const speed of [120, -100]) {
        init(42);
        play();
        const v = vehicle(600, 600, dir, 'gray');
        v.speed = speed;
        v.driver = 'player';
        cars = [v];
        p.car = v;
        const at = (u, w) =>
          actor(600 + u * Math.cos(dir) - w * Math.sin(dir), 600 + u * Math.sin(dir) + w * Math.cos(dir));
        const sidewalk = at(1, 27),
          crossing = at(Math.sign(speed) * 38, 0),
          rider = at(0, 0);
        rider.onBoard = true;
        people = [sidewalk, crossing, rider];
        carUpdate(v, 0.04);
        results.push([sidewalk.hp, crossing.hp < 65, rider.hp, life.accidents, wanted > 0]);
      }
    const v = vehicle(600, 600, Math.PI / 2, 'gray');
    const corner = actor(624, 624);
    return [
      results,
      struckByCar(corner, v, 600, 600, 0),
      struckByCar(corner, v, 600, 600, v.dir),
      struckByCar(actor(545, 600), { ...v, dir: 0 }, 490, 600, 0)
    ];
  });
  assert.deepEqual(result, [Array(6).fill([65, true, 65, 1, true]), true, false, true]);
});

test('中古車の試乗で大破・入院・拘禁・回収先満車を処理し、距離切れ時は逆走もできない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    const out = [];
    for (const event of ['crash', 'hospital', 'law', 'blocked']) {
      init(42);
      play();
      const lot = motorRow[0],
        v = listedCar(lot);
      Object.assign(p, salePoint(v));
      interact();
      startDemo(v);
      if (event === 'crash') {
        v.hp = 1;
        v.speed = 170;
        cars.push(vehicle(v.x + 42, v.y, 0, 'gray'));
        carUpdate(v, 0.04);
        if (!v.dead || carForSale(v)) throw Error('wreck');
      } else if (event === 'hospital') {
        death();
        respawn();
        play();
      } else if (event === 'law') {
        life.casePoints = 1;
        lifeSurrender();
      } else {
        v.trial.left = 14;
        v.speed = -95;
        keys.add('s');
        const x = v.x;
        for (let i = 0; i < 100; i++) carUpdate(v, 0.04);
        if (v.trial.left || v.speed || Math.abs(x - v.x - 14) > 1e-5) throw Error('distance cap');
        keys.clear();
        enterExit();
        const count = cars.length;
        for (let dx = -224; dx <= 160; dx += 32) cars.push(vehicle(lot.x + dx, lot.y, 0, 'gray'));
        time += 16;
        trafficTick(0.04);
        if (!v.service || !v.eventLocked) throw Error('occupied bay');
        cars.length = count;
      }
      time += 20;
      trafficTick(0.04);
      out.push([!p.car, !v.service, !v.trial, v === listedCar(lot), !v.driver, !v.owned]);
    }
    return out;
  });
  assert.deepEqual(result, Array(4).fill([true, true, true, true, true, true]));
});

test('行動ボタンで乗降し、押している間のHUD更新でも攻撃に化けず、街をクリックすると撃てる', async t => {
  const page = await street(t);
  const button = key => page.locator('#prompt [data-action="' + key + '"]');
  await page.evaluate(() => {
    init(42);
    play();
  });
  await page.keyboard.press('2');
  const ammo = await page.evaluate(() => p.ammo);
  const box = await button('f').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.evaluate(() => {
    for (let j = 0; j < 30; j++) {
      update(0.04);
      render(0.04);
    }
  });
  await page.mouse.up();
  await button('c').click();
  await button('x').click();
  assert.deepEqual(
    await page.evaluate(() => [p.car?.owned, p.car?.hornAt === time, p.car?.lamps, p.ammo, wanted]),
    [true, true, true, ammo, 0]
  );
  await button('f').click();
  assert.deepEqual(await page.evaluate(() => [!!p.car, p.cool, mouse.down, keys.size, bullets.length]), [
    false,
    0,
    false,
    0,
    0
  ]);
  await page.mouse.click(770, 355);
  assert.deepEqual(await page.evaluate(() => [p.ammo, bullets.length]), [ammo - 1, 1]);
});

test('開始地点で60秒待っても通過車は自分の車の乗車操作を奪わず、離れれば乗車できる', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const own = nearCar();
      let changes = 0;
      for (let j = 0; j < 1500; j++) {
        update(0.04);
        if (nearCar() !== own) changes++;
      }
      // Drivers now yield before the pedestrian crossing. Also check a
      // closer passing car explicitly, without relying on traffic clipping us.
      const traffic = cars.find(v => v.traffic && !v.dead && !v.eventLocked && dist(v, p) > 200);
      Object.assign(traffic, { x: p.x + 35, y: p.y, dir: Math.PI / 2 });
      const preferred = dist(p, traffic) < dist(p, own) && nearCar() === own;
      p.x = traffic.x;
      p.y = traffic.y;
      return [own.owned, preferred, changes, nearCar() === traffic];
    }),
    [true, true, 0, true]
  );
});

test('会話・乗車の表示が古くなっても同名の別の相手に切り替わらず、車両窃盗は取り消せる', async t => {
  const page = await street(t);
  let dialogs = 0;
  page.on('dialog', async d => {
    dialogs++;
    await d.dismiss();
  });
  const prompt = key => page.locator('#prompt [data-action="' + key + '"]');
  await page.evaluate(() => {
    init(42);
    play();
    Object.assign(p, { x: 327, y: 490 });
    updateUI();
  });
  assert.deepEqual(
    await page.locator('#prompt button').evaluateAll(list => list.map(b => b.dataset.action)),
    ['e', 't', 'f']
  );
  await page.evaluate(() => {
    const a = nearResident();
    const b = people.find(n => n !== a && n.residentId && !n.dead && !n.onBoard && !n.panic);
    life.residents[b.residentId].name = life.residents[a.residentId].name;
    Object.assign(b, { x: p.x, y: p.y });
    a.x += 150;
    nearCar().x += 200;
    cars.push(vehicle(p.x, p.y + 30, 0, '#abc'));
  });
  // No render between the change and click. Playwright clicks the stale control.
  await prompt('t').click();
  assert.equal(await page.evaluate(() => mode), 'play');
  await page.evaluate(() => {
    nearCar().x += 200;
    cars.push(vehicle(p.x, p.y + 30, 0, '#abc'));
  });
  await prompt('f').click();
  assert.equal(dialogs, 0);
  await prompt('f').click();
  assert.equal(dialogs, 1);
  assert.deepEqual(await page.evaluate(() => [wanted, stats.stolen, p.cool, !!p.car]), [0, 0, 0, false]);
});

test('小画面の行動ボタンがプレイヤーと両手の操作を隠さず、タップで座ったまま会話できる', async t => {
  const { page } = await touchStreet(t);
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [844, 390]
  ]) {
    await page.setViewportSize({ width, height });
    assert.deepEqual(
      await page.evaluate(() => {
        document.body.classList.add('largeText');
        Object.assign(p, { x: 327, y: 490 });
        resize();
        updateUI();
        const r = $('prompt').getBoundingClientRect();
        const blocked = [...document.querySelectorAll('#stick,#touch button,#streetStatus')].filter(b => {
          const q = b.getBoundingClientRect();
          return q.width && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
        });
        const hits = [...$('prompt').children].map(b => {
          const q = b.getBoundingClientRect();
          return (
            q.height >= 36 &&
            q.left >= 0 &&
            q.right <= innerWidth &&
            b.scrollWidth <= b.clientWidth + 1 &&
            b.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2))
          );
        });
        return [r.top > innerHeight / 2 + 18, blocked.length, hits];
      }),
      [true, 0, [true, true, true]],
      String(width)
    );
  }
  await page.evaluate(() => {
    p.x = 412;
    p.y = 488;
    updateUI();
  });
  const tap = key => page.locator('#prompt [data-action="' + key + '"]').tap();
  await tap('e');
  await tap('t');
  await page.getByRole('button', { name: '時計塔の裏について聞く' }).waitFor();
  await page.locator('#lifeClose').tap();
  assert.deepEqual(await page.evaluate(() => [p.seat, mode, p.cool, mouse.down]), [
    'row-bench',
    'play',
    0,
    false
  ]);
  await tap('e');
  assert.equal(await page.evaluate(() => p.seat), null);
});

test('大きな買い物は支払前に残高を示す。残高不足、取消、確定、購入済みを区別する', async t => {
  const page = await street(t);
  const setCounter = (type, kind, cash) =>
    page.evaluate(
      ({ type, kind, cash: money }) => {
        init(42);
        play();
        cash = money;
        enterBuilding(facilities.find(b => b.type === type));
        const a = scene.actions.find(a => a.kind === kind);
        p.x = a.x;
        p.y = a.y;
        updateUI();
      },
      { type, kind, cash }
    );
  await setCounter('garage', 'buycar', 499);
  const use = () => page.locator('#prompt [data-action=e]').click();
  await use();
  const body = page.locator('#lifeBody');
  assert.match(await body.innerText(), /あと \$1 必要/);
  assert.equal(await body.getByText('$500 を支払う').isDisabled(), true);
  await page.keyboard.press('Escape');
  await setCounter('arms', 'shot', 325);
  await use();
  assert.match(await body.innerText(), /購入後 \$25/);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => [mode, cash, !!p.hasShot]), ['play', 325, false]);
  await page.keyboard.press('e');
  await body.getByText('$300 を支払う').click();
  await use();
  assert.deepEqual(await page.evaluate(() => [mode, cash, p.weapon, !!p.hasShot, bullets.length, wanted]), [
    'play',
    25,
    3,
    true,
    0,
    0
  ]);
});

test('探索と詳細の両表示で近くの行動や既存ボタンの中央に別の操作がかぶらない', async t => {
  for (const touch of [true, false]) {
    const page = await street(t, { touch });
    const sizes = touch
      ? [
          [320, 568],
          [360, 640],
          [375, 667],
          [414, 896],
          [568, 320],
          [667, 375],
          [844, 390],
          [915, 412],
          [1024, 768]
        ]
      : [
          [800, 600],
          [960, 540],
          [1024, 768],
          [1280, 720],
          [1440, 900]
        ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const blocked = await page.evaluate(() => {
        const problems = [];
        for (const detail of [false, true])
          for (const large of [false, true])
            for (const loc of ['start', 'drive', 'triple', 'seated', 'counter']) {
              init(42);
              play();
              hudFull = detail;
              document.body.classList.toggle('largeText', large);
              if (loc === 'drive') enterExit();
              if (loc === 'triple') Object.assign(p, { x: 327, y: 490 });
              if (loc === 'seated') {
                Object.assign(p, { x: 412, y: 488 });
                interact();
              }
              if (loc === 'counter') {
                enterBuilding(facilities.find(b => b.type === 'shop'));
                Object.assign(p, { x: 635, y: 190 });
              }
              updateUI();
              for (const b of document.querySelectorAll(
                '#prompt button,#hud .quick-actions button,#hud .street-tools button,#stick,#touch button'
              )) {
                const q = b.getBoundingClientRect();
                if (q.width && !b.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)))
                  problems.push([detail, large, loc, b.id || b.dataset.key || b.dataset.action]);
              }
            }
        return problems;
      });
      assert.deepEqual(blocked, [], width + ' × ' + height);
    }
  }
});

test('横断中に保存して再開しても車は停止線で待ち、渡り終えると進む', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const edge = lanes.findIndex(l => l.from === 0 && l.to === 1),
      next = lanes.findIndex(l => l.from === 1 && l.to === 2);
    const v = Object.assign(vehicle(1010, 624, 0, '#dc8751', true), {
      edge,
      along: 330,
      stopped: 0,
      cruise: 98,
      speed: 96,
      destination: 2,
      next
    });
    cars = [...cars.filter(c => !c.traffic), v];
    Object.assign(p, { x: 1135, y: 624 });
    for (let i = 0; i < 38; i++) update(0.04);
    const before = v.x;
    const saved = saveGame() && loadGame();
    const car = cars.find(o => o.id === v.id);
    for (let i = 0; i < 8; i++) update(0.04);
    const halted =
      car.braking &&
      car.speed === 0 &&
      car.yielding > 0 &&
      car.x === before &&
      car.x + 25 < 1200 - 73 &&
      car.speech?.until > time;
    keys.add('s');
    for (let i = 0; i < 18; i++) update(0.04);
    keys.clear();
    for (let i = 0; i < 98; i++) update(0.04);
    return [saved, halted, car.x > 1300 && car.speed > 0 && !car.yielding && !car.braking];
  });
  assert.deepEqual(result, [true, true, true]);
});

test('横断する住民は譲ってくれた運転手に応じる。乗客や屋内の主人公は車道を塞がない', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const edge = lanes.findIndex(l => l.from === 0 && l.to === 1),
        next = lanes.findIndex(l => l.from === 1 && l.to === 2);
      const v = Object.assign(vehicle(950, 624, 0, '#dc8751', true), {
        edge,
        along: 270,
        stopped: 0,
        cruise: 98,
        speed: 96,
        destination: 2,
        next
      });
      cars = [...cars.filter(c => !c.traffic), v];

      Object.assign(p, { x: 1100, y: 497 });
      const a = people[6];
      Object.assign(a, {
        x: 1135,
        y: 504,
        route: [
          { x: 1135, y: 696 },
          { x: 1230, y: 696 }
        ],
        idx: 0
      });
      for (let i = 0; i < 99; i++) {
        update(0.04);
        if (a.thankedAt && time - a.thankedAt > 0.28) break;
      }
      const thanked =
        !!a.thankedAt && a.speech?.text === 'ありがとう！' && v.speech?.until > time && v.braking;
      const passenger = Object.assign(actor(a.x, a.y), { onBoard: true });
      const dead = Object.assign(actor(a.x, a.y), { dead: true });
      people = [a, passenger, dead];
      Object.assign(p, { x: a.x, y: a.y });
      const outside = roadWalkers();
      scene = interior(facilities[0]);
      const inside = roadWalkers();
      return [thanked, outside.length, outside.includes(p), inside.length, inside.includes(a)];
    }),
    [true, 2, true, 1, true]
  );
});

test('右折車の前を住民が横切るとき、隣の列の先頭と互いに待ち続けない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const edge = lanes.findIndex(l => l.from === 7 && l.to === 11),
      next = lanes.findIndex(l => l.from === 11 && l.to === 10);
    const v = Object.assign(vehicle(2376, 1690, Math.PI / 2, 'gray', true), {
      edge,
      along: 410,
      cruise: 90,
      speed: 0,
      stopped: 1,
      yielding: 1,
      destination: 10
    });
    const t = turnPath(v, next);
    t.u = 0.7545;
    beginTurn(v, t);
    Object.assign(v, turnPoint(t, t.u), { dir: 2.63 });
    const queued = Object.assign(vehicle(2290, 1824, 0, 'white', true), {
      edge: lanes.findIndex(l => l.from === 10 && l.to === 11),
      along: 410,
      stopped: 1,
      cruise: 90,
      speed: 0,
      destination: 7
    });
    cars = [v, queued];
    const a = actor(2328, 1793.28);
    people = [a];
    const end = { x: 2494, y: 1894 };
    a.detour = streetRoute(a, end, null, true);
    let touched = false;
    for (let i = 0; i < 32; i++) {
      time += 0.16;
      advanceTraffic(v, 0.16);
      advanceTraffic(queued, 0.16);
      if (i % 2 === 1) returnToRoute(a, end, 0.32);
      if (cars.some(o => footContact(o, a.x, a.y))) touched = true;
    }
    return [v.edge === next, lanes[queued.edge].to === 7 && !queued.turn, a.y > 1860, touched];
  });
  assert.deepEqual(result, [true, true, true, false]);
});

test('潮待ち通りから徒歩で桟橋へ。二音目で保存し、合奏の録音を持ち帰って時報にする', async t => {
  const page = await street(t);
  await page.evaluate(() => {
    init(42);
    play();
  });
  const key = k => page.keyboard.press(k);
  const walk = async target =>
    page.evaluate(goal => {
      const q = goal || { ...waypoint };
      if (!q.x) throw Error('No waypoint');
      let path = [...guidance(p, q), q],
        last = { x: p.x, y: p.y };
      for (let i = 0; i < 1250 && dist(p, q) > 9; i++) {
        if (i % 25 === 24) {
          if (dist(p, last) < 16) path = [...guidance(p, q), q];
          last = { x: p.x, y: p.y };
        }
        while (path.length > 1 && dist(p, path[0]) < 8) path.shift();
        const dx = path[0].x - p.x,
          dy = path[0].y - p.y;
        keys.clear();
        keys.add('shift');
        if (Math.abs(dx) > 4) keys.add(dx > 0 ? 'd' : 'a');
        if (Math.abs(dy) > 4) keys.add(dy > 0 ? 's' : 'w');
        update(0.04);
      }
      keys.clear();
      updateUI();
      render();
      if (dist(p, q) > 9) throw Error(JSON.stringify([p.x, p.y, q, time, mode]));
    }, target);
  const click = name => page.getByRole('button', { name }).click();
  await walk({ x: 300, y: 307 });
  await key('e');
  await click('潮見埠頭の鐘を地図に記す');
  assert.ok(
    await page.evaluate(() => !life.street.discoveries.includes('seen-14') && dist(waypoint, landing) === 0)
  );
  await walk();
  await key('e');
  assert.match(await page.locator('#lifeBody').innerText(), /こよみ.*低高低/);
  await key('Escape');
  for (const [i, pitch] of [...'低高低'].entries()) {
    await walk({ x: pitch === '低' ? 2748 : 2848, y: 1685 });
    await key('e');
    await page.evaluate(() => {
      for (let j = 0; j < 6; j++) update(0.04);
      render();
    });
    if (i === 1) {
      await key('k');
      assert.ok(
        await page.evaluate(
          () => loadGame() && life.street.launch.played === '低高' && !life.street.launch.record
        )
      );
    }
  }
  assert.deepEqual(
    await page.evaluate(() => [
      life.street.launch.record,
      life.street.launch.broadcast ?? null,
      cash,
      stats.jobs,
      stats.earned
    ]),
    ['低高低', null, 250, 0, 0]
  );
  await key('p');
  await click(/ラジオ/);
  await click('時計塔の裏のラジオを地図に記す');
  await walk();
  await key('e');
  await click(/時報に使う/);
  assert.deepEqual(
    await page.evaluate(() => {
      const ok = saveGame() && loadGame();
      for (let i = 0; i < 120; i++) update(0.04);
      const quiet = !life.street.launch.playback;
      while (time < 70) update(0.04);
      return [ok, quiet, life.street.launch.playback?.notes, life.street.station, life.street.caption];
    }),
    [true, true, '低高低', 1, '潮見埠頭　鐘と汽笛「低高低」']
  );
  await key('e');
  await click('時報から録音を外す');
  assert.ok(
    await page.evaluate(
      () => !life.street.launch.playback && !life.street.launch.broadcast && !!life.street.launch.record
    )
  );
  await key('p');
  await click(/ラジオ/);
  await click(/FM で再生/);
  assert.ok(await page.evaluate(() => mode === 'play' && life.street.launch.playback?.notes === '低高低'));
  await key('p');
  await click(/ラジオ/);
  await click(/夜勤便 AM/);
  await key('p');
  assert.ok(await page.evaluate(() => !life.street.launch.playback && life.street.station === 2));
});

test('作業船は時計で運航し、違う音階にも答える。出港と日付変更で前の合図を引き継がない', async t => {
  const page = await street(t);
  const result = await page.evaluate(() => {
    init(42);
    play();
    const at = m => (time = (m - 1060) / 3);
    const strike = i => {
      Object.assign(p, { x: pierBells[i].x, y: 1681 });
      interact();
      time += 0.3;
    };
    at(1260);
    strike(0);
    strike(0);
    strike(1);
    const response = launchPhrase(launchAt());
    const wrong = [response.notes, response.match, !!life.street.launch.record];
    strike(1);
    strike(1);
    at(1368);
    strike(0);
    const absent = [launchAt().moored, !!life.street.launch.record, launchBoard(launchAt())];
    at(1440);
    strike(0);
    const midnight = [dayNow(), launchAt().moored, life.street.launch.played, launchAt().call];
    return [wrong, absent, midnight];
  });
  assert.deepEqual(result, [
    ['低低高', false, false],
    [false, false, '作業船「こよみ」　次の入港 00:00'],
    [1, true, '低', '低低高']
  ]);
});

test('避難中に休憩地点から離れた住民が車道に留まらず自宅へ戻る', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      time = 7914;
      const a = people.find(a => a.residentId === 'street-53');
      people = [a];
      Object.assign(a, { x: 1712, y: 1168, routine: { point: 3, until: time + 25, pose: 'home' } });
      const edge = lanes.findIndex(l => l.from === 7 && l.to === 6),
        next = lanes.findIndex(l => l.from === 6 && l.to === 5);
      const v = Object.assign(vehicle(1910, 1176, Math.PI, 'gray', true), {
        edge,
        along: 410,
        cruise: 104,
        speed: 0,
        stopped: 1,
        yielding: 1,
        destination: 1
      });
      const t = turnPath(v, next);
      t.u = 0.845;
      beginTurn(v, t);
      Object.assign(v, turnPoint(t, t.u));
      cars = [v];
      let hit = false;
      for (let j = 0; j < 92; j++) {
        time += 0.16;
        advanceTraffic(v, 0.16);
        walkPeople(people, 0.16, false);
        if (footContact(v, a.x, a.y)) hit = true;
      }
      return [hit, a.routine.pose, dist(a, { x: 1901, y: 1315 }) < 6, dist(v, { x: 1800, y: 1200 }) > 400];
    }),
    [false, 'home', true, true]
  );
});
test('対向車列の間にいる港の仲間が停車中の車の脇を通って歩道へ戻る', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      time = 6160;
      const actors = people.filter(a => [57, 60].includes(a.id));
      people = actors;
      for (const [i, a] of actors.entries())
        Object.assign(a, { x: i ? 2393.15 : 2402.56, y: i ? 1281.29 : 1294.33, idx: 0, pending: 0 });
      const edge = lanes.findIndex(l => l.from === 3 && l.to === 7),
        next = lanes.findIndex(l => l.from === 7 && l.to === 11);
      const v = Object.assign(vehicle(2376, 1090, Math.PI / 2, 'gray', true), {
        edge,
        along: 410,
        cruise: 98,
        speed: 0,
        stopped: 2,
        yielding: 2,
        destination: 9
      });
      const t = turnPath(v, next);
      t.u = 0.85387;
      beginTurn(v, t);
      Object.assign(v, turnPoint(t, t.u));
      const o = Object.assign(vehicle(2424, 1310, -Math.PI / 2, 'white', true), {
        edge: lanes.findIndex(l => l.from === 11 && l.to === 7),
        along: 410,
        cruise: 110,
        speed: 0,
        stopped: 3,
        destination: 5
      });
      cars = [v, o];
      let hit = false;

      for (let j = 0; j < 48; j++) {
        time += 0.16;
        advanceTraffic(v, 0.16);
        advanceTraffic(o, 0.16);
        walkPeople(people, 0.16, false);
        if (cars.some(c => actors.some(a => footContact(c, a.x, a.y)))) hit = true;
      }
      return [hit, actors.length, actors.every(a => a.x > 2490 && !inStreet(a)), v.y > 1680, o.x < 2200];
    }),
    [false, 2, true, true, true]
  );
});
test('作業船の合図は無音での表示にも使える。1日8回の寄港で各3組、歩行中の更新間隔に依存しない', async t => {
  const page = await street(t);
  const runs = await page.evaluate(() => {
    init(42);
    play();
    Object.assign(p, landing);
    people = [];
    let logs = [];
    harborNote = (pitch, ship) => {
      if (ship) logs.push(pitch);
    };
    const result = [];
    for (const dt of [0.04, 1 / 60, 0.1, 0.16]) {
      time = 0;
      logs = [];
      for (let i = 0; i < 480 / dt; i++) {
        time += dt;
        launchTick(dt);
      }
      result.push(logs.join(''));
    }
    return result;
  });
  const day = ['低高低', '高高低', '低低高', '高低高', '高低低', '低高高', '低高低', '高高低']
    .map(s => s.repeat(3))
    .join('');
  assert.deepEqual(runs, Array(4).fill(day));
});
test('鐘と汽笛にはそれぞれ高低と方向があり、音量ゼロと屋内では屋外の音が漏れない', async t => {
  const page = await street(t);
  const [lo, hi, ship, highShip, muted, inside] = await page.evaluate(async () => {
    init(42);
    play();
    Object.assign(p, { x: 2650, y: 1687 });
    async function renderNote(pitch, ship, volume = 0.7) {
      const ctx = new OfflineAudioContext(2, 48000, 48000);
      // Offline contexts start suspended. Schedule the real oscillators before rendering.
      audio = new Proxy(ctx, {
        get(obj, prop) {
          if (prop === 'state') return 'running';
          const value = obj[prop];
          return typeof value === 'function' ? value.bind(obj) : value;
        }
      });
      soundEnabled = true;
      masterVolume = volume;
      harborNote(pitch, ship, landing);
      const result = await ctx.startRendering();
      const left = result.getChannelData(0),
        right = result.getChannelData(1);
      let l = 0,
        r = 0,
        peaks = 0;
      for (let i = 1; i < 9600; i++) {
        l += left[i] ** 2;
        r += right[i] ** 2;
        if (right[i] > 0 && right[i - 1] <= 0) peaks++;
      }
      return { l, r, peaks };
    }
    const rows = [
      await renderNote('低', false),
      await renderNote('高', false),
      await renderNote('低', true),
      await renderNote('高', true),
      await renderNote('高', true, 0)
    ];
    scene = interior(facilities[0]);
    return [...rows, await renderNote('高', true)];
  });
  for (const o of [lo, hi, ship, highShip]) assert.ok(o.r > o.l && o.l > 0);
  assert.ok(ship.peaks < highShip.peaks && highShip.peaks < lo.peaks && lo.peaks < hi.peaks);
  assert.equal(muted.l + muted.r + inside.l + inside.r, 0);
});

test('検数員が向かい合う車の間から斜めに抜けて埠頭へ戻れる', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      time = 4091;
      const a = people.find(a => a.residentId === 'street-57');
      people = [a];
      Object.assign(a, { x: 2391.328, y: 1280.116, idx: 2, routine: { point: 3, until: 0, pose: 'walk' } });
      const edge = lanes.findIndex(l => l.from === 6 && l.to === 7),
        next = lanes.findIndex(l => l.from === 7 && l.to === 11);
      const v = Object.assign(vehicle(2290, 1224, 0, 'gray', true), {
        edge,
        along: 410,
        cruise: 108,
        speed: 0,
        stopped: 2,
        yielding: 2,
        destination: 11
      });
      const t = turnPath(v, next);
      t.u = 0.81283;
      beginTurn(v, t);
      Object.assign(v, turnPoint(t, t.u), { dir: 1.163 });
      const o = Object.assign(vehicle(2424, 1310, -Math.PI / 2, 'white', true), {
        edge: lanes.findIndex(l => l.from === 11 && l.to === 7),
        along: 410,
        cruise: 110,
        speed: 0,
        stopped: 3,
        destination: 3
      });
      cars = [v, o];
      let hit = false;
      for (let j = 0; j < 42; j++) {
        time += 0.16;
        advanceTraffic(v, 0.16);
        advanceTraffic(o, 0.16);
        walkPeople(people, 0.16, false);
        if (cars.some(c => footContact(c, a.x, a.y))) hit = true;
      }
      return [hit, v.y > 1550, o.y < 1050, a.x > 2490 && !inStreet(a)];
    }),
    [false, true, true, true]
  );
});

test('横長と縦長のタッチ画面で消音のまま両方の鐘を鳴らす。文字と操作、そばのベンチ・組合は共存する', async t => {
  const page = await street(t, { touch: true });
  for (const [width, height] of [
    [375, 667],
    [667, 375]
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      init(42);
      play();
      resize();
      soundEnabled = false;
      time = 6;
      Object.assign(p, { x: 2748, y: 1686 });
    });
    const tick = n =>
      page.evaluate(n => {
        for (let i = 0; i < n; i++) update(0.04);
        updateUI();
        render();
      }, n);
    await tick(40);
    const prompt = page.locator('#prompt');
    assert.match(await prompt.innerText(), /船 低高低/);
    for (const k of ['', 'd', 'a']) {
      if (k) {
        await page.keyboard.down(k);
        await tick(17);
        await page.keyboard.up(k);
      }
      const e = page.locator('#prompt [data-action=e]');
      assert.match(await e.innerText(), k === 'd' ? /右の鐘/ : /左の鐘/);
      await e.tap();
      await tick(7);
    }
    assert.match(await prompt.innerText(), /汽笛と合奏/);
    assert.deepEqual(
      await page.evaluate(() => {
        const pads = [...document.querySelectorAll('#touch > div')].map(el => el.getBoundingClientRect());
        const hidden = voiceBoxes().some(b =>
          pads.some(
            r =>
              b.x + b.width / 2 > r.left &&
              b.x - b.width / 2 < r.right &&
              b.y + b.height / 2 > r.top &&
              b.y - b.height / 2 < r.bottom
          )
        );
        const choices = (x, y) => {
          Object.assign(p, { x, y });
          return availableActions().map(o => (o.kind === 'street' ? o.object.kind : o.kind));
        };
        return [
          hidden,
          life.street.launch.record,
          choices(2700, 1706).includes('ganghq'),
          choices(2708, 1682).includes('bench'),
          choices(2798, 1687).includes('plaque')
        ];
      }),
      [false, '低高低', true, true, true]
    );
  }
});

test('一緒に鐘を鳴らした仲間は再会時に覚えている。同行者が離れた時と別の便の繰り返しを区別する', async t => {
  const page = await street(t);
  assert.deepEqual(
    await page.evaluate(() => {
      init(42);
      play();
      const a = people.find(o => o.residentId === 'street-1');
      const r = life.residents[a.residentId];
      Object.assign(r, { contact: true, met: 2, friend: 18 });
      inviteResident(a);
      const answer = () => {
        for (const pitch of launchAt().call) {
          Object.assign(p, { x: pitch === '低' ? 2748 : 2848, y: 1684 });
          interact();
          time += 0.3;
        }
      };
      time = 8;
      answer();
      const distant = !r.shared?.launch;
      time = 68;
      Object.assign(a, { x: 2795, y: 1684 });
      answer();
      answer();
      const saved = saveGame() && loadGame();
      const actual = life.residents[a.residentId];
      return [
        distant,
        saved,
        actual.memories.filter(m => m.text === '埠頭の鐘で船に返事をした').length,
        recallOuting(actual, companion())?.includes('汽笛')
      ];
    }),
    [true, true, 1, true]
  );
});
