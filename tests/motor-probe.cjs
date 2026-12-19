'use strict';
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');

// Vary who is passing the car on the sidewalk at the moment of departure.
function departures() {
  let hits = 0,
    crashes = 0,
    attempts = 0;
  for (const seed of [1, 7, 17, 42, 51, 97, 152, 203, 311, 404])
    for (const lot of motorRow)
      for (const start of [0, 0.72, 3, 12, 29]) {
        init(seed);
        play();
        const v = listedCar(lot);
        Object.assign(p, salePoint(v));
        for (let j = 0; j < Math.round(start / 0.04); j++) update(0.04);
        openLife('usedCar', v);
        startDemo(v);
        if (p.car !== v) throw Error('Could not start test drive');
        keys.add('w');
        for (let j = 0; j < 42 && p.car && v.x < 2300; j++) update(0.04);
        if (v.x < 2300) throw Error('Short departure');
        if (people.some(a => a.lastVehicleHit != null)) hits++;
        if (v.hp < 72) crashes++;
        attempts++;
      }
  return { attempts, hits, crashes };
}

// After placement at the car use driving input, independently integrating the distance traveled.
function circuit({ seed, i }) {
  init(seed);
  play();
  const lot = lotByBlock.get(i),
    v = listedCar(lot);
  Object.assign(p, salePoint(v));
  interact();
  startDemo(v);
  const y = lot.y - 533;
  const route = [
    [2323, 527],
    [2323, 79],
    [1877, 79],
    [1877, 490],
    [2323, 490],
    [2323, 79],
    [1877, 79],
    [1877, 490]
  ].map(([x, dy]) => ({ x, y: y + dy }));
  const path = [];
  let index = 0,
    meters = 0,
    ticks = 0;
  while (p.car && v.trial && (v.trial.left || Math.abs(v.speed) > 0) && ticks++ < 2200) {
    const old = { x: v.x, y: v.y };
    // Pass a stranded car on the building side of the northern road.
    const waypoint = route[index];
    const detour =
      waypoint.x === 1877 &&
      waypoint.y === y + 79 &&
      cars.some(
        o =>
          o !== v &&
          o.incidentBlock === i &&
          o.x > waypoint.x &&
          o.x < v.x + 45 &&
          Math.abs(o.y - waypoint.y) < 40
      );
    const target = detour ? { x: Math.max(waypoint.x, v.x - 80), y: y + 103 } : waypoint;
    const angle = wrap(ang(v, target) - v.dir) - (v.steer || 0) * 0.12;
    keys.clear();
    keys.add('shift');
    if (Math.abs(angle) > 0.04) keys.add(angle > 0 ? 'd' : 'a');
    if (v.speed < 52) keys.add('w');
    update(0.04);
    meters += dist(old, v) / 3;
    if (dist(v, waypoint) < 29) {
      path.push([Math.round(v.x), Math.round(v.y)]);
      index++;
    }
  }
  keys.clear();
  const summary = {
    seed,
    i,
    meters,
    hp: v.hp,
    wanted,
    fuel: v.fuel,
    speed: v.speed,
    x: v.x,
    y: v.y,
    ticks,
    path
  };
  enterExit();
  for (let n = 0; n < 400; n++) update(0.04);
  return {
    ...summary,
    recovered: !!(listedCar(lot) === v && !v.trial && !v.service && dist(v, lot) < 140),
    cash
  };
}

// Isolate the stock refresh, save and resale rules from daily living costs and income.
function sales(seed) {
  init(seed);
  play();
  cash = 10000;
  const count = cars.length;
  const sold = new Set();
  for (let day = 0; day < 30; day++) {
    const lot = motorRow[day % motorRow.length];
    const v = listedCar(lot);
    Object.assign(p, salePoint(v));
    if (!buyUsed(v) || sold.has(v.id)) throw Error('Missing or duplicate purchase');
    sold.add(v.id);
    if (!saveGame() || !loadGame() || life.usedDay !== dayNow()) throw Error('Purchase history');
    const other = listedCar(motorRow[(day + 1) % motorRow.length]);
    Object.assign(p, salePoint(other));
    if (buyUsed(other)) throw Error('Duplicate payment');
    openLife('fleet');
    const sell = [...$('lifeBody').querySelectorAll('button')].find(b => b.textContent === '売却 +$214');
    sell.click();
    closeLife();
    if (cars.some(c => c.id === v.id)) throw Error('Vehicle still in fleet');
    time += 480;
    stockMotorRow();
    if (cars.length !== count || !motorRow.every(l => carForSale(listedCar(l)))) throw Error('Stock drift');
  }
  return { seed, sold: sold.size, cash, stock: cars.filter(carForSale).length, cars: cars.length };
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    await page.goto(pathToFileURL(resolve(__dirname, '../last_stop_city.html')).href);
    const first = await page.evaluate(departures);
    console.log(first);
    assert.deepEqual(first, { attempts: 200, hits: 0, crashes: 0 });
    for (const seed of [1, 7, 42]) {
      for (const i of [3, 8, 13, 18]) {
        const row = await page.evaluate(circuit, { seed, i });
        const { path, ...summary } = row;
        console.log(JSON.stringify(summary));
        assert.ok(path.length >= 7 && Math.abs(row.meters - 1000) < 0.001);
        assert.deepEqual([row.wanted, row.hp, row.speed, row.recovered, row.cash], [0, 72, 0, true, 250]);
      }
      const row = await page.evaluate(sales, seed);
      console.log(row);
      assert.deepEqual([row.sold, row.cash, row.stock], [30, 6820, 4]);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
