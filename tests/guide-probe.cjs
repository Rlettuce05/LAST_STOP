'use strict';
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');

// Place the player at each resident once. After the conversation, use only movement keys.
function walk({ seed, f, k }) {
  init(seed);
  play();
  time = 80 + (seed % 110);
  Object.assign(p, gangHQ[f]);
  for (let j = 0; j < seed % 287; j++) update(0.04);
  const a = contactActor('street-' + clubs[f].residents[k]),
    place = clubWalk(a).place;
  Object.assign(p, { x: a.x, y: a.y });
  openLife('social', a);
  const press = text =>
    [...$('lifeBody').querySelectorAll('button')]
      .find(b => !b.disabled && b.textContent.includes(text))
      .click();
  press('に紹介してもらう');
  if (dist(a, place) < 19) {
    if (!availableActions().some(action => action.label.includes(place.name)))
      throw Error('Unreachable place');
    closeLife();
    return { present: true };
  }
  press(place.name + ' へ案内');
  const start = life.company?.mode === 'guide';
  let contact = false,
    traffic = false;
  for (let ticks = 0; ticks < 700 && life.company?.mode === 'guide'; ticks++) {
    const x = a.x - p.x,
      y = a.y - p.y;
    keys.clear();
    if (Math.hypot(x, y) > (dist(a, place) < 19 ? 10 : 30)) {
      if (Math.abs(x) > 5) keys.add(x < 0 ? 'a' : 'd');
      if (Math.abs(y) > 5) keys.add(y < 0 ? 'w' : 's');
    }
    update(0.04);
    if (cars.some(v => !v.dead && (footContact(v, a.x, a.y) || footContact(v, p.x, p.y)))) contact = true;
    if (life.company?.guideWait === 'traffic') traffic = true;
  }
  keys.clear();
  const finished =
    start &&
    life.company?.mode === 'follow' &&
    availableActions().some(action => action.label.includes(place.name)) &&
    life.residents[a.residentId].memories.some(m => m.text.includes('案内してもらった'));
  return { finished, contact, traffic };
}
(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
    const result = { arrived: 0, present: 0, waited: 0, contact: 0, failures: [] };
    for (let i = 0; i < 40; i++)
      for (let f = 0; f < 3; f++)
        for (let k = 0; k < 2; k++) {
          const trial = { seed: i * 83 + 4, f, k };
          const data = await page.evaluate(walk, trial);
          if (data.present) result.present++;
          else if (data.finished) result.arrived++;
          else result.failures.push(trial);
          if (data.traffic) result.waited++;
          if (data.contact) result.contact++;
        }
    console.log(result);
    assert.equal(result.failures.length, 0);
    assert.equal(result.arrived + result.present, 240);
    assert.equal(result.contact, 0);
  } finally {
    await browser.close();
  }
})();
