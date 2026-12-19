'use strict';
// Scenario tests use the production update loop. Only travel and answering job prompts
// are scripted. No money, XP, job counters, event outcomes or promotions are injected.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const fs = require('node:fs');
const strategies = ['labor', 'business', 'loans', 'crime', 'gang', 'mixed', 'idle', 'efficient', 'selective'];
const seeds = [7, 42];
function scenario({ policy, seed, days }) {
  init(seed);
  play();
  const is = (...modes) => modes.includes(policy);
  const site = type => facilities.find(b => b.type === type);
  const daily = [],
    log = [],
    samples = [];
  const start = performance.now(),
    initial = performance.memory?.usedJSHeapSize;
  let frames = 0,
    stopped = 0,
    long = 0,
    total = 0,
    velocity = 0,
    worstStop = 0,
    peak = 0,
    updateMs = 0;
  let dispatchIncome = 0,
    crimeIncome = 0,
    crimeLoss = 0,
    firstAsset = null,
    firstPromotion = null,
    borrowed = 0,
    previous = cash;
  let shiftsAtFailure = 0,
    lastState = '',
    nextAction = 0,
    decisionDay = -1,
    nextReport = 480,
    afterFailure = false,
    recovered = false;
  const go = q => {
    p.x = q.x;
    p.y = q.y;
  };
  function inside(b) {
    if (scene?.b === b) return;
    if (scene) exitBuilding();
    go(b.door);
    // Trading from the doorway is allowed after hours. Do not enter closed shops.
    if (mayEnter(b)) enterBuilding(b);
  }
  function leave() {
    if (scene) exitBuilding();
  }
  const average = items => items.reduce((a, b) => a + b, 0) / items.length;
  function work() {
    inside(site('shop'));
    if (!career.id)
      careerHire(
        careers.find(c => c.id === 'retail'),
        site('shop')
      );
    if (!shift) careerStart();
    if (!shift) return;
    if (shift.count >= 6) {
      careerEnd('退勤');
      return;
    }
    go(shift.target);
    careerAct();
    for (let i = 0; workChallenge && i < 10; i++) {
      const t = workChallenge,
        answer = t.remaining.length ? t.remaining[0] : t.choices.findIndex(c => c.correct && !c.done);
      if (answer < 0) throw Error('No valid choice');
      $('workChoices').children[answer].click();
    }
  }
  function invest() {
    if (!is('business', 'loans', 'efficient', 'selective')) return;
    if (is('loans') && creditLimit() >= 200 && emp.assets.length < 3 && emp.loan === 0) {
      inside(site('bank'));
      const amount = Math.min(600, creditLimit());
      if (empLoan(amount)) borrowed += amount;
    }
    const target = empSites()
      .filter(o => !empAt(o.i))
      .sort((a, b) => empPrice(a.i) - empPrice(b.i))[0];
    if (target && cash >= empPrice(target.i) + 280) {
      inside(target.b);
      empBuy(target.i);
    }
    for (const a of emp.assets) {
      if (a.staff < 2 && cash >= 180) empHire(a);
      if (a.planUntil <= dayNow() && cash > 100)
        businessPlan(a, businessDemand(a) >= 75 ? 'expand' : 'steady');
    }
    for (const o of [...life.offers]) if (o.kind === 'staff' && cash > 150) resolveOffer(o, true);
  }
  function faction() {
    leave();
    go(gangHQ[0]);
    if (member < 0) {
      gangOpen(0);
      const intro = [...$('gangButtons').children].find(
        b => !b.disabled && b.textContent.includes('紹介を頼む')
      );
      intro?.click();
      gangClose();
      // The mixed route can visit only once a day, outside the evening gathering.
      if (!intro && life.contacts[0] < 2 && !introductionWait()) {
        const actor = people.find(
          a => a.club === 0 && !a.dead && !introducedBy(life.residents[a.residentId], 0)
        );
        if (actor) {
          go(actor);
          openLife('social', actor);
          [...$('lifeBody').children].find(b => b.textContent.includes('に紹介してもらう'))?.click();
          closeLife();
          go(gangHQ[0]);
        }
      }
      gangJoin(0);
    }
    if (member !== 0) return;
    if (!gangTask) gangStartTask(dayNow() % 2);
    for (let i = 0; i < 4 && gangTask; i++) {
      go(gangTask.target);
      gangInteract();
    }
  }
  function decide() {
    if (is('idle')) return;
    if (shift) {
      work();
      return;
    }
    if (decisionDay !== dayNow()) {
      decisionDay = dayNow();
      if (career.hunger < 65 && cash >= 25) {
        inside(site('shop'));
        const act = scene.actions.find(o => o.kind === 'food');
        go(act);
        handleWorldAction(act);
      }
      if (is('crime') || (is('mixed') && dayNow() % 5 === 2)) {
        inside(site('bank'));
        const act = scene.actions.find(o => o.kind === 'rob');
        go(act);
        const before = cash;
        commitCrime(act);
        crimeIncome += cash - before;
        if (wanted) {
          const net = empNet();
          lifeSurrender();
          crimeLoss += net - empNet();
          return;
        }
      }
      if (is('gang', 'mixed')) faction();
      invest();
    }
    if (is('gang') && member < 0) faction();
    // Compare taking every request to waiting for a full-price vehicle recovery.
    const selective = is('selective') && !recentDeliveries().length;
    if ((is('efficient') || selective) && !mission && !shift && !wanted && career.next > careerNow() + 100) {
      inside(site('job'));
      const completed = stats.jobs;
      startMission(selective ? jobs.findIndex(j => j.type === 'car') : undefined);
      const quote = mission.reward;
      leave();
      go(mission.pick);
      if (mission.vehicle) {
        enterExit();
        if (p.car !== mission.vehicle) {
          if (p.car) enterExit();
          cancelMission();
          return;
        }
        update(0.04);
        if (mission) {
          Object.assign(p.car, mission.drop);
          go(mission.drop);
          update(0.04);
        }
      } else {
        missionAdvance();
        go(mission.drop);
        missionAdvance();
      }
      if (stats.jobs === completed + 1) dispatchIncome += quote;
    }
    if (is('labor', 'business', 'loans', 'efficient', 'selective', 'mixed') && careerNow() >= career.next)
      work();
  }
  function observe() {
    const active = cars.filter(v => v.traffic);
    for (const v of active) {
      stopped += v.speed < 2;
      long += v.stopped >= 10;
      velocity += v.speed;
      total++;
      worstStop = Math.max(worstStop, v.stopped);
    }
    if (frames % 30 !== 0) return;
    if (active.length !== 21 || active.some(v => !Number.isFinite(v.stopped)))
      throw Error('Missing traffic: ' + policy + ' ' + time);
    if (
      !Number.isFinite(cash + empNet()) ||
      cash < 0 ||
      career.debt < 0 ||
      emp.loan < 0 ||
      !Number.isFinite(p.x + p.y) ||
      cars.some(v => !Number.isFinite(v.x + v.y + v.speed) || v.fuel < 0) ||
      new Set(cars.map(v => v.id)).size !== cars.length ||
      new Set(people.map(a => a.id)).size !== people.length ||
      cityEvents.length > 3 ||
      (p.car && !cars.includes(p.car)) ||
      (shift?.vehicle && !cars.includes(shift.vehicle)) ||
      people.some(a => a.dead && a.residentId && !life.residents[a.residentId]?.dead)
    )
      throw Error('Invariant failure ' + policy + ' ' + time);
    if (emp.assets.length) firstAsset ??= time;
    if (careerRank() || gangLevelSafe() > 0) firstPromotion ??= time;
    const state = [
      mode,
      career.id,
      careerRank(),
      emp.assets.length,
      member,
      gangLevelSafe(),
      career.debt > 0
    ].join('/');
    if (state !== lastState) {
      log.push([Math.round(time), state]);
      lastState = state;
    }
    if (!afterFailure && (career.debt || life.convictions || stats.dismissals || emp.losses)) {
      afterFailure = true;
      shiftsAtFailure = career.shifts;
    }
    if (afterFailure && !career.debt && cash >= 100 && mode === 'play' && career.shifts > shiftsAtFailure)
      recovered = true;
    peak = Math.max(peak, performance.memory?.usedJSHeapSize || 0);
  }
  while (time < days * 480) {
    if (mode === 'dead' || mode === 'pause') play();
    if (mode === 'play' && time >= nextAction) {
      decide();
      nextAction = time + (shift ? 15 : is('efficient', 'selective') ? 50 : 24);
    }
    const t = performance.now();
    if (mode === 'jail') jailTick(0.16);
    else if (mode === 'play') update(0.16);
    else if (!['pause', 'dead'].includes(mode)) throw Error('unexpected ' + mode);
    updateMs += performance.now() - t;
    frames++;
    observe();
    if (frames % 500 === 0) {
      const b = performance.now();
      render(0.16);
      samples.push(performance.now() - b);
    }
    if (time >= nextReport) {
      const residents = Object.values(life.residents),
        dead = residents.filter(a => a.dead).length;
      daily.push({
        playerHP: p.hp,
        hunger: career.hunger,
        convictions: life.convictions,
        deaths: stats.deaths || 0,
        dismissals: stats.dismissals || 0,
        foreclosures: emp.losses,
        dispatches: stats.jobs,
        day: daily.length + 1,
        cash,
        delta: cash - previous,
        net: empNet(),
        debt: emp.loan + career.debt,
        staff: emp.assets.reduce((n, a) => n + a.staff, 0),
        assets: emp.assets.length,
        alive: residents.length - dead,
        dead,
        deathRatio: dead / residents.length,
        traffic: cars.filter(v => v.traffic).length,
        actors: people.length + [...interiors.values()].reduce((n, r) => n + r.people.length, 0),
        saveBytes: new TextEncoder().encode(snapshotWorld()).length,
        safety: average(life.districts.map(d => d.safety)),
        trade: average(life.districts.map(d => d.trade)),
        districts: life.districts.map(d => [d.trade, d.safety]),
        events: eventSerial,
        rivalSites: emp.rivals.map(r => r.sites.length),
        territory: gangs.map((_, i) => territory.filter(f => f === i).length)
      });
      previous = cash;
      nextReport += 480;
    }
  }
  return {
    policy,
    seed,
    dispatchIncome,
    dispatches: stats.jobs,
    days,
    cash,
    net: empNet(),
    debt: career.debt + emp.loan,
    borrowed,
    firstPromotion,
    firstAsset,
    crimeIncome,
    crimeLoss,
    arrests: life.convictions,
    deaths: stats.deaths || 0,
    dismissals: stats.dismissals || 0,
    foreclosures: emp.losses,
    recovered: afterFailure ? recovered : null,
    shifts: career.shifts,
    rank: careerRank(),
    gangRank: gangLevelSafe(),
    meanSpeed: velocity / total,
    stopped: stopped / total,
    longStops: long / total,
    worstStop,
    events: eventStats.byType,
    communityResolutions: eventStats.community || 0,
    playerResolutions: eventStats.helped,
    updates: frames,
    updateMs: updateMs / frames,
    renderMs: average(samples),
    maxRenderMs: Math.max(...samples),
    heapStart: initial,
    heapPeak: peak,
    elapsedMs: performance.now() - start,
    daily,
    log
  };
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL,
    args: ['--enable-precise-memory-info']
  });
  const rows = [];
  try {
    const pages = await Promise.all(seeds.map(() => browser.newPage()));
    await Promise.all(
      pages.map(async (page, i) => {
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(() => {
          window.requestAnimationFrame = () => 0;
        });
        await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
        for (const policy of strategies) {
          const row = await page.evaluate(scenario, { seed: seeds[i], policy, days: 30 });
          if (errors.length) throw Error(errors.join(','));
          if (
            row.daily.length !== 30 ||
            (policy === 'selective' && (row.dispatches === 0 || row.dispatches > row.days)) ||
            row.stopped > 0.3 ||
            row.longStops > 0.05 ||
            (policy === 'crime' && row.crimeIncome > row.crimeLoss) ||
            (policy === 'idle' && row.net >= 250)
          )
            throw Error('Scenario regression ' + policy + ' ' + row.seed);
          rows.push(row);
          console.log(
            row.policy,
            row.seed,
            row.net,
            row.shifts,
            row.stopped.toFixed(3),
            row.worstStop.toFixed(1),
            Math.round(row.elapsedMs)
          );
        }
      })
    );
    rows.sort((a, b) => a.policy.localeCompare(b.policy) || a.seed - b.seed);
    fs.writeFileSync(process.argv[2] || 'simulation.json', JSON.stringify(rows, null, 2) + '\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
