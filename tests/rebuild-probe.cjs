'use strict';
// Usage: node tests/rebuild-probe.cjs [path to unpacked v0.11]. Each page has fresh storage.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const url = root => pathToFileURL(resolve(root, 'last_stop_city.html')).href;
const report = { viewport: { width: 1280, height: 720 }, samples: [] };
const fps = () =>
  new Promise(done => {
    const frames = [];
    function sample(t) {
      frames.push(t);
      if (t - frames[0] < 5000) {
        requestAnimationFrame(sample);
        return;
      }
      const deltas = frames
        .slice(1)
        .map((v, i) => v - frames[i])
        .sort((a, b) => a - b);
      done({
        fps: +((1000 * deltas.length) / (t - frames[0])).toFixed(2),
        p95ms: +deltas[Math.floor(deltas.length * 0.95)].toFixed(2),
        long: deltas.filter(ms => ms > 50).length
      });
    }
    requestAnimationFrame(sample);
  });
async function migration(browser, root) {
  const old = await browser.newPage();
  await old.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await old.goto(url(root));
  const raw = await old.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities[0]);
    careerHire(
      careers.find(c => c.id === 'retail'),
      facilities[0]
    );
    careerStart();
    spawnCityEvent('aid', 6);
    remember('street-1', '店を訪ねた', 8);
    offer('friend', 'street-5', '商店会', '復興工事', '支援', 85);
    resolveOffer(
      life.offers.find(o => o.kind === 'friend'),
      true
    );
    for (let j = 0; j < 120; j++) update(0.04);
    if (!saveGame()) throw Error('Could not save reference');
    return localStorage.getItem(SAVE_KEY);
  });
  await old.close();
  const saved = JSON.parse(raw);
  const next = await browser.newPage();
  await next.addInitScript(value => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('laststop-city-v2', value);
  }, raw);
  await next.goto(url(resolve(__dirname, '..')));
  const s = await next.evaluate(() => {
    const event = cityEvents.find(e => e.type === 'aid');
    const state = [
      localStorage.getItem(SAVE_KEY),
      time,
      rngState,
      cash,
      shift.count,
      career.id,
      life.residents['street-1'].friend,
      p.x,
      p.y,
      scene.b === facilities[0],
      people.includes(event.victim)
    ];
    play();
    for (let j = 0; j < 75; j++) update(0.04);
    return [
      ...state,
      !!life.street,
      saveGame() && loadGame(),
      scene.b === careerSite(),
      !!cityEvents.find(e => e.type === 'aid')
    ];
  });
  assert.ok(saved.schema === 11 && saved.shift && saved.cityEvents.length);
  assert.ok(s[0] === raw, 'The old save should remain untouched before a manual save.');
  assert.deepEqual(s.slice(1), [
    saved.time,
    saved.rngState,
    saved.cash,
    saved.shift.count,
    'retail',
    8,
    saved.p.x,
    saved.p.y,
    true,
    true,
    true,
    true,
    true,
    true
  ]);
  const project = saved.life.projects[0];
  assert.ok(project);
  assert.deepEqual(
    await next.evaluate(({ i, day }) => {
      const pending = renewalPlan(i)?.day === day && renewalSite(i).finishedDay == null;
      finishRenewals(day);
      const restored = saveGame() && loadGame();
      const site = renewalSite(i);
      return [pending, restored, site.finishedDay, site.label === restAreaName(i), !!renewalPlan(i), cash];
    }, project),
    [true, true, project.day, true, false, saved.cash]
  );
  await next.close();
  return 'v0.11 retail + indoor + aid + resident memory + funded renewal';
}

async function migrateClub(browser, root) {
  const old = await browser.newPage();
  await old.addInitScript(() => (window.requestAnimationFrame = () => 0));
  await old.goto(url(root));
  const raw = await old.evaluate(() => {
    init(42);
    play();
    Object.assign(p, gangHQ[0]);
    gangOpen(0);
    $('gangButtons').firstChild.click();
    gangClose();
    const r = life.residents['street-0'];
    r.met++;
    r.contact = true;
    remember('street-0', '近況を話した', 7);
    if (life.contacts[0] !== 1 || !saveGame()) throw Error('Expected one introduction');
    return localStorage.getItem(SAVE_KEY);
  });
  await old.close();
  const next = await browser.newPage();
  await next.addInitScript(raw => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('laststop-city-v2', raw);
  }, raw);
  await next.goto(url(resolve(__dirname, '..')));
  const state = await next.evaluate(raw => {
    const r = life.residents['street-0'];
    const inherited =
      life.contacts[0] === 1 &&
      r.contact &&
      r.friend === 7 &&
      r.name === parseSnapshot(raw).life.residents['street-0'].name;
    play();
    for (let i = 0; i < 530; i++) update(0.04);
    gangOpen(0);
    const press = text =>
      [...$('gangButtons').children].find(b => !b.disabled && b.textContent.includes(text)).click();
    press('ニコ に紹介');
    press('加入する');
    const unchanged = localStorage.getItem(SAVE_KEY) === raw;
    if (!saveGame() || !loadGame()) throw Error('Club save');
    return { inherited, unchanged, member, count: life.contacts[0], name: life.residents['street-0'].name };
  }, raw);
  await next.close();
  assert.ok(state.inherited && state.unchanged && state.member === 0 && state.count === 2);
  return state;
}

async function migrateCars(browser, root) {
  const old = await browser.newPage();
  await old.addInitScript(() => (window.requestAnimationFrame = () => 0));
  await old.goto(url(root));
  const sample = await old.evaluate(() => {
    init(42);
    play();
    cash = 800;
    // One of the later display bays already contains a stolen vehicle in this save.
    p.x = 2115;
    p.y = 1133;
    enterExit();
    const stolen = p.car.id;
    enterExit();
    Object.assign(p, cityPoint(blocks[3]));
    empOpen();
    empTab = 'district';
    empRender();
    const buy = [...$('empBody').querySelectorAll('button')].find(b =>
      b.textContent.includes('中古車を購入')
    );
    buy.click();
    empClose();
    enterExit();
    keys.add('w');
    for (let j = 0; j < 8; j++) update(0.04);
    if (!p.car?.owned || p.car.hp !== 72 || cash !== 480 || !saveGame())
      throw Error('Old used car not purchased');
    return {
      raw: localStorage.getItem(SAVE_KEY),
      id: p.car.id,
      stolen,
      fuel: p.car.fuel,
      color: p.car.color,
      x: p.car.x
    };
  });
  await old.close();
  const next = await browser.newPage();
  await next.addInitScript(raw => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('laststop-city-v2', raw);
  }, sample.raw);
  await next.goto(url(resolve(__dirname, '..')));
  const result = await next.evaluate(({ raw, stolen }) => {
    const untouched = localStorage.getItem(SAVE_KEY) === raw;
    play();
    if (!saveGame() || !loadGame()) throw Error('Used car reload failed');
    const v = p.car;
    const other = cars.find(o => o.id === stolen);
    return [
      untouched,
      cash,
      v.id,
      v.x,
      v.color,
      v.fuel,
      v.hp,
      !!v.owned,
      v === cars.find(o => o.id === v.id),
      v.dealer == null,
      life.usedDay === dayNow(),
      other.stolen,
      other.dealer == null,
      cars.filter(x => x.dealer != null).length
    ];
  }, sample);
  assert.deepEqual(result, [
    true,
    480,
    sample.id,
    sample.x,
    sample.color,
    sample.fuel,
    72,
    true,
    true,
    true,
    true,
    true,
    true,
    3
  ]);
  await next.close();
  return 'v0.11 purchased car in motion + stolen vehicle + purchase date';
}

async function migrateBus(browser, root) {
  const old = await browser.newPage();
  await old.addInitScript(() => (window.requestAnimationFrame = () => 0));
  await old.goto(url(root));
  const raw = await old.evaluate(() => {
    init(42);
    play();
    const b = facilities.find(b => b.type === 'bus');
    Object.assign(p, b.door);
    careerHire(
      careers.find(c => c.id === 'bus'),
      b
    );
    careerStart();
    p.x = shift.vehicle.x;
    p.y = shift.vehicle.y;
    enterExit();
    Object.assign(p, shift.target);
    Object.assign(p.car, shift.target);
    for (let i = 0; i < 400; i++) update(0.04);
    if (shift.count !== 1 || !saveGame()) throw Error('v0.11 bus service did not reach stop 1');
    return localStorage.getItem(SAVE_KEY);
  });
  await old.close();
  const original = JSON.parse(raw);
  const next = await browser.newPage();
  await next.addInitScript(data => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('laststop-city-v2', data);
  }, raw);
  await next.goto(url(resolve(__dirname, '..')));
  const state = await next.evaluate(() => {
    const before = [
      localStorage.getItem(SAVE_KEY),
      shift.count,
      shift.due,
      shift.target,
      shift.route,
      shift.bus.trips,
      cash,
      p.car === shift.vehicle,
      busStop(shift).name
    ];
    play();
    Object.assign(p, shift.target);
    Object.assign(p.car, shift.target);
    for (let i = 0; i < 400; i++) update(0.04);
    if (!saveGame() || !loadGame()) throw Error('Could not resume bus');
    return [
      ...before,
      shift.count,
      busStop(shift).name,
      people.includes(shift.bus.rider),
      shift.bus.rider?.rideId === p.car.id
    ];
  });
  await next.close();
  assert.deepEqual(state, [
    raw,
    1,
    original.shift.due,
    original.shift.target,
    original.shift.route,
    0,
    original.cash,
    true,
    '食堂通り',
    2,
    '住宅口',
    true,
    true
  ]);
  return 'v0.11 bus + original departure order, next stop, passenger, save, reload';
}

async function migrateCafe(browser, root) {
  const old = await browser.newPage();
  await old.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await old.goto(url(root));
  const raw = await old.evaluate(() => {
    init(42);
    play();
    enterBuilding(facilities.find(b => b.type === 'cafe'));
    careerHire(
      careers.find(c => c.id === 'cafe'),
      scene.b
    );
    careerStart();
    Object.assign(p, { x: shift.target.x, y: shift.target.y });
    interact();
    const answer = workChallenge.choices.findIndex(c => c.correct);
    $('workChoices').children[answer].click();
    if (mode !== 'play' || shift.count !== 1 || !saveGame()) throw Error('Missing v0.11 order');
    return localStorage.getItem(SAVE_KEY);
  });
  await old.close();
  const snapshot = JSON.parse(raw);
  const next = await browser.newPage();
  await next.addInitScript(data => {
    window.requestAnimationFrame = () => 0;
    localStorage.setItem('laststop-city-v2', data);
  }, raw);
  await next.goto(url(resolve(__dirname, '..')));
  const state = await next.evaluate(() => {
    const before = [localStorage.getItem(SAVE_KEY), shift.id, shift.count, shift.start, shift.end, cash];
    play();
    const tables = scene.dining;
    const peopleBefore = scene.people.map(a => a.id);
    const step = n => {
      for (let i = 0; i < n; i++) update(0.04);
    };
    const act = () => {
      p.x = shift.target.x;
      p.y = shift.target.y;
      interact();
    };
    step(230);
    act();
    step(92);
    act();
    if (!tables.some(t => t.phase === 'tray')) throw Error('Order did not reach pass');
    if (!saveGame() || !loadGame()) throw Error('Could not resume service');
    act();
    return [...before, shift.count, scene.dining.some(t => t.phase === 'eat'), peopleBefore];
  });
  assert.deepEqual(state.slice(0, 8), [
    raw,
    'cafe',
    1,
    snapshot.shift.start,
    snapshot.shift.end,
    snapshot.cash,
    2,
    true
  ]);
  const room = snapshot.rooms.find(([index]) => index === snapshot.room)[1];
  assert.ok(room.people.every(a => state[8].includes(a.id)));
  await next.close();
  return 'v0.11 cafe + previously credited order + carry, save, reload, serve';
}

// Separate retained heap measurements from animation sampling and include menu and save churn.
async function retainedHeap(browser) {
  const page = await browser.newPage({ viewport: report.viewport });
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.goto(url(resolve(__dirname, '..')));
  await page.evaluate(() => {
    init(42);
    play();
  });
  const history = [];
  for (let day = 0; day < 30; day++) {
    await page.evaluate(() => {
      for (let step = 0; step < 3000; step++) {
        if (mode === 'dead' || mode === 'pause') play();
        if (mode === 'jail') jailTick(0.16);
        else update(0.16);
        if (step % 200 === 0) render(0.16);
      }
      if (mode !== 'play') throw Error('unexpected mode ' + mode);
      openPhone();
      for (const name in phoneApps) phoneScreen(name);
      closePhone();
      if (!saveGame() || !loadGame()) throw Error('snapshot failed');
    });
    if (day === 0 || (day + 1) % 5 === 0) {
      await page.requestGC();
      history.push(
        await page.evaluate(
          day => ({
            day,
            actors: people.length,
            cars: cars.length,
            bytes: performance.memory.usedJSHeapSize,
            events: eventSerial,
            dom: document.getElementsByTagName('*').length
          }),
          day + 1
        )
      );
    }
  }
  await page.close();
  return history;
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL,
    args: ['--enable-precise-memory-info']
  });
  try {
    report.browser = browser.version();
    if (process.argv[2]) {
      report.migration = await migration(browser, process.argv[2]);
      report.cafeMigration = await migrateCafe(browser, process.argv[2]);
      report.busMigration = await migrateBus(browser, process.argv[2]);
      report.carMigration = await migrateCars(browser, process.argv[2]);
      report.clubMigration = await migrateClub(browser, process.argv[2]);
    }
    for (const scene of [
      'standard',
      'light',
      'rain-drive',
      'cafe',
      'bus',
      'kite',
      'night-market',
      'launch'
    ]) {
      const page = await browser.newPage({ viewport: report.viewport });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(url(resolve(__dirname, '..')));
      await page.evaluate(scene => {
        preferences.light = scene === 'light';
        init(42);
        play();
        resize();
        if (scene === 'cafe') {
          const b = facilities.find(b => b.type === 'cafe');
          enterBuilding(b);
          careerHire(
            careers.find(c => c.id === 'cafe'),
            b
          );
          careerStart();
          Object.assign(p, shift.target);
          interact();
        }
        if (scene === 'bus') {
          Object.assign(p, busDepot.door);
          careerHire(
            careers.find(c => c.id === 'bus'),
            busDepot
          );
          careerStart();
          p.y += 10;
          enterExit();
          Object.assign(p, shift.target);
          Object.assign(p.car, shift.target);
        }
        if (scene === 'kite') {
          Object.assign(p, { x: kiteHill.x, y: kiteHill.y });
          interact();
          const loan = [...$('lifeBody').querySelectorAll('button')].find(b =>
            b.textContent.includes('赤い凧')
          );
          loan.click();
        }
        if (scene === 'launch') {
          time = 7;
          Object.assign(p, { x: pierBells[0].x, y: pierBells[0].y + 16 });
        }
        if (scene === 'night-market') {
          time = 80;
          const site = fairSites[1];
          scheduleFair(1, careerNow(), careerNow() + 360);
          p.x = site.x;
          p.y = site.y + 32;
          for (let i = 0; i < 460; i++) update(0.04);
          useFair({ f: 1 });
          [...$('lifeBody').querySelectorAll('button')]
            .find(b => b.textContent.includes('港の魚の提灯'))
            .click();
        }
        if (scene === 'rain-drive') {
          time = 50;
          enterExit();
          // Use a clear section of the northern road for a reproducible uninterrupted drive.
          p.y = p.car.y = 58;
          waypoint = { ...facilities.find(b => b.name === 'DOCK MART').door };
        }
      }, scene);
      if (scene === 'rain-drive') await page.keyboard.down('w');
      await page.waitForTimeout(800);
      const sample = await page.evaluate(fps);
      if (scene === 'rain-drive') {
        await page.keyboard.up('w');
        sample.travelPx = await page.evaluate(() => {
          if (!harborRain() || !p.car || !routeCache?.path.length) throw Error('Drive conditions missing');
          return Math.round(p.x - 530);
        });
        assert.ok(sample.travelPx > 1000);
      }
      if (scene === 'cafe') {
        assert.ok(await page.evaluate(() => scene.dining.some(t => t.phase === 'ready')));
      }
      if (scene === 'bus') {
        assert.ok(await page.evaluate(() => shift.bus.rider?.onBoard && shift.count === 0));
      }
      if (scene === 'kite') {
        assert.ok(await page.evaluate(() => p.kite && life.street.kite.soared));
      }
      if (scene === 'night-market')
        assert.ok(await page.evaluate(() => fairAt(1).pattern === 1 && guestsAt(fairAt(1)).length === 3));
      if (scene === 'launch')
        assert.ok(
          await page.evaluate(
            () => launchAt().moored && pierBellNear() === pierBells[0] && launchReadout().includes('低高低')
          )
        );
      report.samples.push({ scene, light: scene === 'light', ...sample });
      assert.deepEqual(errors, []);
      await page.close();
    }
    report.retainedHeap = await retainedHeap(browser);
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
