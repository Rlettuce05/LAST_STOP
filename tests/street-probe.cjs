'use strict';
// Compare the same scene against an unpacked reference build. No personal save or input is read.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

function sample() {
  init(42);
  play();
  function run(seconds) {
    for (let i = 0; i < Math.round(seconds * 50); i++) update(0.02);
  }
  run(9);
  render();
  const elements = [
    ...document.querySelectorAll(
      '#hud .panel,#miniwrap,#prompt,#feed > *,#hud #streetStatus,#hud .street-tools'
    )
  ];
  const boxes = elements
    .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
    .map(el => el.getBoundingClientRect());
  let count = 0;
  for (let x = 2; x < innerWidth; x += 4)
    for (let y = 2; y < innerHeight; y += 4)
      if (boxes.some(r => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) count++;
  const kinds = new Set();
  const start = { ...p };
  // Sample interaction affordances without triggering them or advancing time.
  for (let x = 70; x < 530; x += 12)
    for (let y = 70; y < 520; y += 12) {
      if (blocked(x, y, p.r)) continue;
      p.x = x;
      p.y = y;
      for (const a of availableActions()) kinds.add(a.object?.kind || a.kind);
    }
  Object.assign(p, start);
  const meters = {};
  for (const sprint of [false, true]) {
    init(42);
    play();
    keys.clear();
    keys.add('w');
    if (sprint) keys.add('shift');
    const y = p.y;
    run(1);
    meters[sprint ? 'sprintPx' : 'walkPx'] = Math.round(y - p.y);
    keys.clear();
  }
  init(42);
  play();
  enterExit();
  keys.add('w');
  run(0.8);
  meters.speedAfter800ms = Math.round(p.car.speed);
  keys.clear();
  keys.add('space');
  run(0.5);
  meters.speedAfter500msBrake = Math.round(p.car.speed);
  keys.clear();
  init(42);
  play();
  run(120);
  const incidents = eventSerial,
    byType = eventStats.byType;
  init(42);
  play();
  run(9);
  render();
  return {
    build: document.title,
    hudPercent: +((count * 1600) / innerWidth / innerHeight).toFixed(2),
    interactions: [...kinds].sort(),
    ...meters,
    incidents,
    byType
  };
}

async function sampleBoarding(page) {
  const turns = await page.evaluate(() =>
    [42, 5, 123, 119, 777].map(seed => {
      init(seed);
      play();
      const own = nearCar();
      let previous = own,
        changes = 0,
        other = 0;
      for (let i = 0; i < 1500; i++) {
        update(0.04);
        const current = nearCar();
        if (current !== previous) changes++;
        if (current !== own) other++;
        previous = current;
      }
      return { seed, changes, otherSeconds: other / 25 };
    })
  );
  await page.evaluate(() => {
    init(42);
    play();
    for (let i = 0; i < 25; i++) update(0.04);
    updateUI();
    render();
  });
  // Click by screen coordinates. Locator.click() would wait for an older
  // non-interactive prompt to become clickable instead of detecting the attack.
  const box = await page.locator('#prompt').boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const click = await page.evaluate(() => ({ own: !!p.car?.owned, attacked: p.cool > 0 }));
  return { turns, click: box ? click : null };
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
    });
    await page.goto(pathToFileURL(resolve(process.argv[2] || '.', 'last_stop_city.html')).href);
    const report = await page.evaluate(sample);
    if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
    report.boarding = await sampleBoarding(page);
    console.log(JSON.stringify(report));
    if (errors.length) throw Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
