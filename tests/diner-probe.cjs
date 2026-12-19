'use strict';
// Isolate café pay and repeat visits. Travel to the next marked task is scripted.
// The room, ordering, service, closing time and settlement all use production code.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');

function dinerMonth(seed) {
  init(seed);
  play();
  const b = facilities.find(b => b.type === 'cafe');
  enterBuilding(b);
  if (
    !careerHire(
      careers.find(c => c.id === 'cafe'),
      b
    )
  )
    throw Error('hire');
  const ids = scene.dining.map(t => t.guest.id);
  const list = [];
  let days = 0,
    saves = 0,
    meals = 0,
    max = 0,
    min = Infinity,
    elapsed = 0;
  while (time < 30 * 480) {
    if (!shift && career.next <= careerNow()) careerStart();
    if (shift && !shift.waiting && shift.count < 6 && time >= elapsed) {
      p.x = shift.target.x;
      p.y = shift.target.y;
      if (actionNear()?.kind !== 'dinerWork')
        throw Error('missing work ' + JSON.stringify([time, shift, actionNear()]));
      interact();
      elapsed = time + 3;
    }
    if (!shift && doorState(b).open && career.hunger < 57) {
      p.x = 635;
      p.y = 190;
      const old = cash;
      interact();
      if (cash < old) meals++;
    }
    update(0.16);
    if (mode !== 'play' || !career.id || career.debt) throw Error(JSON.stringify([time, mode, career, cash]));
    if (career.shifts > days) {
      days++;
      list.push([days, life.slips[0].count, life.slips[0].pay, cash]);
      if (!saveGame() || !loadGame()) throw Error('reload failed');
      saves++;
      max = Math.max(max, snapshotWorld().length);
      min = Math.min(min, cash);
    }
    if (
      scene.dining.some((t, i) => t.guest.id !== ids[i] || scene.people.filter(a => a === t.guest).length > 1)
    )
      throw Error('guest changed');
  }

  return {
    seed,
    days,
    saves,
    minimumAfterPay: min,
    cash,
    meals,
    missed: career.missed,
    maxSnapshotChars: max,
    counts: [...new Set(list.map(a => a[1]))],
    work: workRecord('cafe').tasks,
    good: workRecord('cafe').good,
    pay: career.income
  };
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => 0;
    });
    await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
    for (const seed of [7, 42]) {
      const row = await page.evaluate(dinerMonth, seed);
      assert.deepEqual(errors, []);
      assert.deepEqual(row.counts, [6]);
      assert.deepEqual([row.days, row.saves, row.missed, row.work, row.good], [30, 30, 0, 180, 30]);
      assert.ok(row.pay > 0 && row.cash > 0 && row.meals > 0);
      console.log(JSON.stringify(row));
    }
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
