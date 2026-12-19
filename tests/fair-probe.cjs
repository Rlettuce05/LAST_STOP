'use strict';
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

// Skip travel to people, work stops and venues. Run the rest of the world continuously.
// No injected cash, introductions, reputation, XP or promotion dates.
function simulateFairs({ seed, f }) {
  init(seed);
  play();
  const site = fairSites[f],
    club = clubs[f];
  const result = {
    seed,
    f,
    first: null,
    funded: 0,
    restored: 0,
    visits: 0,
    shared: 0,
    autoMeals: 0,
    missed: 0
  };
  const go = q => {
    p.x = q.x;
    p.y = q.y;
  };
  function until(end) {
    while (time < end) {
      if (mode === 'dead') play();
      if (mode !== 'play') throw Error('unexpected ' + mode);
      update(0.16);
    }
  }
  function select(id, text) {
    const action = [...$(id).querySelectorAll('button')].find(
      b => b.textContent.includes(text) && !b.disabled
    );
    if (!action) throw Error(text + ' ' + $(id).innerText);
    action.click();
  }
  for (const n of club.residents) {
    const a = contactActor('street-' + n);
    go(a);
    openLife('social', a);
    select('lifeBody', 'に紹介してもらう');
    closeLife();
    if (life.contacts[f] === 1) until(23);
  }
  go(gangHQ[f]);
  gangOpen(f);
  select('gangButtons', '加入する');
  for (let day = 0; day < 30; day++) {
    until(day * 480 + 27);
    if (career.hunger < 65 && cash >= 25) {
      const shop = facilities.find(b => b.type === 'shop' && mayEnter(b));
      go(shop.door);
      enterBuilding(shop);
      go(scene.actions.find(a => a.kind === 'food'));
      buyMeal();
      exitBuilding();
    }
    go(gangHQ[f]);
    if (!gangStartTask(day % 2)) throw Error('no job ' + day);
    for (let i = 0; i < 4 && gangTask; i++) {
      go(gangTask.target);
      gangInteract();
    }
    if (gangTask) throw Error('job unfinished');
    go(gangHQ[f]);
    if (!mayFundFair(f)) continue;
    const funds = emp.gangFunds[f],
      balance = cash,
      xp = gangXP[f];
    gangOpen(f);
    select('gangButtons', club.cause);
    gangClose();
    const fair = fairAt(f);
    if (!fair || emp.gangFunds[f] !== funds - 100 || cash !== balance || xp !== gangXP[f] || mayFundFair(f))
      throw Error('funds');
    result.first ??= day + 1;
    result.funded++;
    until((fair.opens - 1060) / 3 + 18);
    go(site);
    p.y += 32;
    const guests = guestsAt(fair);
    if (guests.length < 3) result.missed++;
    result.visits += guests.length;
    if (day % 2 === 0) {
      const act = availableActions().find(a => a.kind === 'fair');
      if (!act) throw Error('no action at venue');
      performAction(act);
      if (f === 1) select('lifeBody', 'の提灯を飾る');
      if (f === 2) {
        const guest = soupGuests(fair)[0];
        if (guest) {
          select('lifeBody', 'あら汁を運ぶ');
          go(guest.a);
          performAction(availableActions().find(a => a.kind === 'fair' && a.slot === guest.slot));
        } else closeLife();
      }
    }
    if (!saveGame() || !loadGame()) throw Error('save');
    const restored = fairAt(f);
    if (restored.closes !== fair.closes || restored.shared.length !== fair.shared.length)
      throw Error('restore');
    result.restored++;
    until((fair.opens - 1060) / 3 + 90);
    result.shared += restored.shared.length;
    if (f === 2) result.autoMeals += (restored.fed?.length || 0) - restored.shared.length;
    const current = people.filter(a => a.residentId).map(a => a.residentId);
    if (new Set(current).size !== current.length || life.street.fairs.length > 3) throw Error('duplication');
    if (restored.shared.length !== new Set(restored.shared).size || restored.shared.length > 3)
      throw Error('duplicate reward');
    go(gangHQ[f]);
  }
  until(30 * 480);
  return {
    ...result,
    member,
    rank: gangLevel(f),
    jobs: gangJobs[f],
    active: !!fairAt(f),
    funds: emp.gangFunds[f],
    debt: career.debt
  };
}
(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
    for (const f of [0, 1, 2]) {
      const r = await page.evaluate(simulateFairs, { f, seed: 42 });
      console.log(JSON.stringify(r));
      assert.deepEqual([r.member, r.jobs, r.first, r.rank, r.active], [f, 30, 5, 2, false]);
      assert.ok(r.funded > 0 && r.funded === r.restored && r.shared > 0 && r.funds >= 0);
      if (f === 2) assert.ok(r.autoMeals > 0);
    }
  } finally {
    await browser.close();
  }
})();
