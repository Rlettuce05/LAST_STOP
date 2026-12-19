'use strict';
// Travel to BUS DEPOT is scripted. From the depot door through return, use normal driving controls.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
function busLoop(seed) {
  init(seed);
  play();
  Object.assign(p, busDepot.door);
  careerHire(
    careers.find(c => c.id === 'bus'),
    busDepot
  );
  careerStart();
  const s = shift,
    v = s.vehicle;
  keys.add('s');
  for (let n = 0; n < 12 && nearCar() !== v; n++) update(0.04);
  keys.clear();
  enterExit();
  if (p.car !== v) throw Error('Could not reach bus');
  const arrivals = new Set();
  const log = [];
  const peopleBefore = people.filter(localWalker).map(a => a.id);
  let riderId = null;
  const path = [
    [2303, 1085],
    [2314, 707],
    [1898, 689],
    [1884, 1059],
    [2290, 1086],
    [2314, 707],
    [1898, 689],
    [1884, 1059],
    [2195, 1086],
    [s.depot.x, s.depot.y]
  ].map(([x, y]) => ({ x, y }));
  let stage = 0;
  for (let i = 0; i < 3700 && p.car && shift && mode === 'play'; i++) {
    const old = s.count;
    const q = path[stage];
    const left = dist(q, v),
      turn = wrap(ang(v, q) - v.dir) - (v.steer || 0) * 0.17;
    keys.clear();
    if (left < 17 || atDepot()) keys.add('space');
    else {
      keys.add('shift');
      if (Math.abs(turn) > 0.04) keys.add(turn > 0 ? 'd' : 'a');
      if (v.speed < 50) keys.add('w');
    }
    if (atDepot()) {
      interact();
      break;
    }
    update(0.04);
    for (const a of people) if (a.commute?.here) arrivals.add(a.commute);
    if (s.bus.rider) {
      const a = s.bus.rider;
      if (!a.onBoard || !peopleBefore.includes(a.id) || a.rideId !== v.id || dist(a, v) > 0.001)
        throw Error('Passenger identity');
      riderId = a.id;
    }
    if (old !== s.count) {
      log.push([s.count, careerNow() - s.start, riderId, s.bus.trips]);
      riderId = null;
      stage = s.count;
    }
    if (stage === 8 && dist(v, path[stage]) < 45) stage++;
  }
  keys.clear();
  return {
    seed,
    log,
    stops: s.count,
    late: Math.max(...log.map(([n, t]) => t - n * 45)),
    passengers: s.bus.trips,
    visits: arrivals.size,
    health: v.hp,
    returned: !!v.stored && !shift && !p.car,
    tasks: career.tasks,
    riders: people.filter(a => a.rideId === v.id).length,
    balance: cash
  };
}
// For the longer run, place the driver at each stop. Keep the actual timetables, residents and pay.
function busMonth(seed) {
  init(seed);
  play();
  Object.assign(p, busDepot.door);
  careerHire(
    careers.find(c => c.id === 'bus'),
    busDepot
  );
  const riders = people
    .filter(a => localWalker(a) && life.residents[a.residentId].block === busBlock)
    .map(a => a.id);
  const fleet = new Set();
  let trips = 0,
    saves = 0,
    meals = 0,
    onBoardSaves = 0;
  const go = q => {
    p.x = q.x;
    p.y = q.y;
    if (p.car) {
      p.car.x = q.x;
      p.car.y = q.y;
    }
  };
  while (time < 30 * 480) {
    if (!shift && career.next <= careerNow()) {
      if (career.hunger < 60) {
        enterBuilding(facilities.find(b => b.type === 'shop'));
        const before = cash;
        go(scene.actions.find(o => o.kind === 'food'));
        interact();
        exitBuilding();
        if (cash < before) meals++;
      }
      go(busDepot.door);
      if (!careerStart()) throw Error('Missed shift ' + dayNow());
      fleet.add(shift.vehicle.id);
      go(shift.vehicle);
      enterExit();
    }
    if (shift) {
      if (p.car !== shift.vehicle) throw Error('Lost vehicle');
      go(shift.target);
      if (shift.returning) {
        if (shift.count !== 8 || shift.bus.rider) throw Error('Incomplete route ' + shift.count);
        trips += shift.bus.trips;
        interact();
        if (shift || p.car || people.some(a => fleet.has(a.rideId))) throw Error('Return failed');
      } else if (shift.count === 2 && saves === career.shifts) {
        if (!saveGame() || !loadGame()) throw Error('Cannot reload');
        saves++;
        const passenger = shift.bus.rider;
        if (passenger) {
          if (!people.includes(passenger) || !riders.includes(passenger.id) || !passenger.onBoard)
            throw Error('Missing passenger');
          onBoardSaves++;
        }
      }
    }
    update(0.16);
    if (mode !== 'play' || career.id !== 'bus' || career.debt) throw Error('Cannot continue ' + time);
  }
  for (const id of riders)
    if (people.filter(a => a.id === id).length !== 1) throw Error('Resident count changed');
  return {
    seed,
    days: career.shifts,
    fleet: fleet.size,
    trips,
    saves,
    onBoardSaves,
    meals,
    credited: workRecord('bus').tasks,
    calls: career.tasks,
    missed: career.missed,
    pay: career.income,
    cash
  };
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
    for (const seed of [7, 42, 17, 587, 154, 327, 2, 34, 98, 901]) {
      const result = await page.evaluate(busLoop, seed);
      const { log, ...summary } = result;
      console.log(JSON.stringify(summary));
      assert.equal(result.stops, 8);
      assert.equal(result.tasks, 8);
      assert.equal(result.health, 100);
      assert.ok(result.returned);
      assert.equal(result.riders, 0);
      assert.ok(result.passengers >= 4 && result.passengers <= 7);
      assert.ok(result.visits > 0 && result.visits <= result.passengers);
      for (const [n, elapsed] of log) assert.ok(elapsed >= 45 * n && elapsed <= 45 * n + 20);
    }
    for (const seed of [7, 42]) {
      const row = await page.evaluate(busMonth, seed);
      console.log(JSON.stringify(row));
      assert.deepEqual(
        [row.days, row.fleet, row.saves, row.credited, row.calls, row.missed],
        [30, 1, 30, 120, 240, 0]
      );
      assert.ok(row.meals > 0 && row.onBoardSaves > 0 && row.pay > 0 && row.cash > 0);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
