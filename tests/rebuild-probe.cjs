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
  await next.close();
  return 'v0.11 retail + indoor + aid + resident memory';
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
    if (process.argv[2]) report.migration = await migration(browser, process.argv[2]);
    for (const scene of ['standard', 'light', 'rain-drive']) {
      const page = await browser.newPage({ viewport: report.viewport });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(url(resolve(__dirname, '..')));
      await page.evaluate(scene => {
        preferences.light = scene === 'light';
        init(42);
        play();
        resize();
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
