'use strict';
// Usage: node tests/crossing-probe.cjs [unpacked prior REBUILD directory].
// Isolate a single approaching car for timed crossings. Use the complete
// traffic simulation for the stationary and start-position checks.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
function probe() {
  // Measure the painted rectangle independently of the game's steering code.
  function overlaps(v, a) {
    const dx = a.x - v.x,
      dy = a.y - v.y;
    if (Math.abs(dx) > 34 || Math.abs(dy) > 34) return false;
    const c = Math.cos(v.dir),
      s = Math.sin(v.dir);
    const end = Math.max(0, Math.abs(dx * c + dy * s) - 25);
    const side = Math.max(0, Math.abs(dy * c - dx * s) - 12);
    return end * end + side * side < (5 - 1e-6) ** 2;
  }
  const start = [7, 42, 173, 119, 777].map(seed => {
    init(seed);
    play();
    let touches = 0,
      previous = new Set();
    for (let j = 0; j < 2700; j++) {
      update(0.04);
      const next = new Set();
      for (const v of cars)
        if (v.traffic && !v.dead && overlaps(v, p)) {
          if (!previous.has(v.id)) touches++;
          next.add(v.id);
        }
      previous = next;
    }
    return { seed, touches };
  });
  function trials() {
    const report = {};
    for (const who of ['foot', 'sprint', 'resident'])
      for (const x of [900, 1135, 1265]) {
        const counts = { completed: 0, overlap: 0, waited: 0, halted: 0 };
        const examples = [];
        for (let offset = 0; offset < 24; offset++)
          for (const reverse of [false, true]) {
            init(42);
            play();
            const edge = lanes.findIndex(l => l.from === 0 && l.to === 1),
              l = lanes[edge],
              next = lanes.findIndex(l => l.from === 1 && l.to === 2);
            const q = lanePoint(l, Math.min(x - 28 - offset * 5 - l.x, l.length - 32));
            const v = Object.assign(vehicle(q.x, q.y, 0, 'gray', true), {
              edge,
              along: q.x - l.x,
              stopped: 0,
              cruise: 105,
              speed: 96,
              destination: 2,
              next
            });
            people = [];
            cars = [v];
            for (let k = 0; k < 180 && v.x < x - 28 - offset * 5; k++) advanceTraffic(v, 0.02);
            const start = reverse ? 696 : 504,
              end = reverse ? 504 : 696;
            const a = who === 'resident' ? actor(x, start) : p;
            if (a !== p) {
              people.push(a);
              a.route = [
                { x, y: end },
                { x: x + 100, y: end }
              ];
              a.idx = 0;
              Object.assign(p, { x: x - 140, y: start });
            } else {
              Object.assign(p, { x, y: start });
              keys.add(reverse ? 'w' : 's');
              if (who === 'sprint') keys.add('shift');
            }
            let contact = false,
              yielded = false,
              stopped = false;
            for (let j = 0; j < 122; j++) {
              update(0.04);
              if (v.yielding) yielded = true;
              if (v.speed < 2) stopped = true;
              if (overlaps(v, a) && !contact) {
                contact = true;
                if (!examples.length)
                  examples.push([offset, reverse, j, v.x | 0, v.y | 0, a.x | 0, a.y | 0, v.speed | 0]);
              }
              if (Math.abs(a.y - end) < 12 || (reverse ? a.y < end : a.y > end)) {
                counts.completed++;
                break;
              }
            }
            if (contact) counts.overlap++;
            if (yielded) counts.waited++;
            if (stopped) counts.halted++;
          }
        report[who + '-' + x] = [counts, examples];
      }
    return report;
  }
  // Keep the crossing times independent of random events. Count contact both
  // after each car step (including its tail) and after each pedestrian step.
  function junctionTrials() {
    init(42);
    play();
    const edge = lanes.findIndex(l => l.from === 4 && l.to === 5),
      l = lanes[edge],
      outcomes = {};
    people = [];
    for (const to of [1, 6, 9])
      for (const side of ['enter', 'exit'])
        for (const who of ['foot', 'sprint', 'resident']) {
          const next = lanes.findIndex(l => l.from === 5 && l.to === to);
          const lane = side === 'enter' ? l : lanes[next];
          const stripe =
            side === 'enter' ? { x: 1135, y: 1200 } : { x: 1200 + lane.dx * 65, y: 1200 + lane.dy * 65 };
          const res = { total: 0, hits: 0, failed: 0, stuck: 0 };
          for (const dir of [1, -1])
            for (let wait = 0; wait < 120; wait++) {
              keys.clear();
              time = 0;
              Object.assign(p, { x: 1110, y: 1100 });
              people = [];
              const v = Object.assign(vehicle(1010, 1224, 0, 'grey', true), {
                edge,
                along: 330,
                stopped: 0,
                cruise: 98,
                speed: 96,
                destination: to,
                next
              });
              cars = [v];
              for (let j = 0; j < wait; j++) {
                time += 0.04;
                advanceTraffic(v, 0.04);
              }
              const a = who === 'resident' ? actor(0, 0) : p;
              if (a !== p) people = [a];
              const dx = -lane.dy * dir,
                dy = lane.dx * dir;
              Object.assign(a, { x: stripe.x - dx * 96, y: stripe.y - dy * 96 });
              const end = { x: stripe.x + dx * 96, y: stripe.y + dy * 96 };
              if (a === p) {
                keys.add(dx > 0 ? 'd' : dx < 0 ? 'a' : dy > 0 ? 's' : 'w');
                if (who === 'sprint') keys.add('shift');
              }
              let hit = false;
              for (let j = 0; j < 230; j++) {
                time += 0.04;
                advanceTraffic(v, 0.04);
                const contact = overlaps(v, a);
                if (a === p) {
                  const s = who === 'sprint' ? 230 : 150;
                  moveOnFoot(dx * s * 0.04, dy * s * 0.04);
                } else steer(a, end, 54, 0.04);
                if (!hit && (contact || overlaps(v, a))) {
                  hit = true;
                  res.hits++;
                  res.ex ??= [wait, dir, j, v.x | 0, v.y | 0, +v.dir.toFixed(2), a.x | 0, a.y | 0, contact];
                }
                if ((end.x - a.x) * dx + (end.y - a.y) * dy < 9) break;
                if (j === 229) {
                  res.failed++;
                  res.fail ??= [wait, dir, v.x | 0, v.y | 0, a.x | 0, a.y | 0];
                  if (v.stopped > 3) res.stuck++;
                }
              }
              res.total++;
            }
          outcomes[[to, side, who].join('-')] = res;
        }

    return outcomes;
  }

  // A walker may pause on the centre line. Each driver must clear the
  // junction, including when the requested exit has to change.
  function standingAtJunction() {
    init(42);
    play();
    people = [];
    const edge = lanes.findIndex(l => l.from === 4 && l.to === 5);
    const stats = { attempts: 0, hit: 0, stuck: 0, maxStop: 0, maxElapsed: 0, example: [], waiting: [] };
    for (const to of [1, 6, 9])
      for (let x = 1070; x <= 1330; x += 10)
        for (let y = 1070; y <= 1330; y += 10) {
          time = 0;
          Object.assign(p, { x, y });
          const next = lanes.findIndex(l => l.from === 5 && l.to === to);
          const v = Object.assign(vehicle(960, 1224, 0, 'grey', true), {
            edge,
            along: 280,
            stopped: 0,
            cruise: 98,
            speed: 96,
            destination: to,
            next
          });
          cars = [v];
          let hit = false;
          // Allow 20 s for an exit blocked beyond the stripes: a driver
          // can have to turn back and traverse the intersection twice.
          for (let j = 0; j < 250; j++) {
            time += 0.08;
            advanceTraffic(v, 0.08);
            stats.maxStop = Math.max(stats.maxStop, v.stopped);
            if (overlaps(v, p)) hit = true;
            if (j > 30 && dist(v, { x: 1200, y: 1200 }) > 290) break;
          }
          if (hit) {
            stats.hit++;
            if (stats.example.length < 5) stats.example.push([x, y, to]);
          }
          if (dist(v, { x: 1200, y: 1200 }) <= 290) {
            stats.stuck++;
            if (stats.waiting.length < 9) stats.waiting.push([x, y, to, v.x | 0, v.y | 0, v.turn?.u]);
          }
          stats.maxElapsed = Math.max(stats.maxElapsed, time);
          stats.attempts++;
        }

    return stats;
  }

  const points = [
    [565, 675],
    [900, 624],
    [900, 576],
    [740, 624],
    [690, 624],
    [1100, 624],
    [1100, 576],
    [1135, 624],
    [1135, 576],
    [1175, 576],
    [1120, 600],
    [1200, 600],
    [1180, 620],
    [1176, 665],
    [1176, 690],
    [1176, 740],
    [1224, 520],
    [1260, 576],
    [1100, 659],
    [1100, 670]
  ];

  const stationary = points.map(([x, y]) => {
    init(42);
    play();
    Object.assign(p, { x, y });
    let frames = 0,
      overlap = 0,
      stopped = 0,
      long = 0,
      worst = 0;
    for (let j = 0; j < 2800; j++) {
      update(0.04);
      for (const v of cars) {
        if (!v.traffic || v.dead) continue;
        frames++;
        if (overlaps(v, p)) overlap++;
        if (v.speed < 2) stopped++;
        if (v.stopped > 10) long++;
        worst = Math.max(worst, v.stopped);
      }
    }
    return { x, y, overlap, stopped: stopped / frames, long: long / frames, worst };
  });
  return { start, crossings: trials(), stationary, junctions: junctionTrials(), grid: standingAtJunction() };
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => (window.requestAnimationFrame = () => 0));
    const reference = process.argv[2];
    await page.goto(
      pathToFileURL(resolve(reference || resolve(__dirname, '..'), 'last_stop_city.html')).href
    );
    const report = await page.evaluate(probe);
    console.log(JSON.stringify(report));
    assert.deepEqual(errors, []);
    if (reference) return;
    for (const item of report.start) assert.equal(item.touches, 0, 'seed ' + item.seed);
    for (const [name, [counts, examples]] of Object.entries(report.crossings)) {
      assert.equal(counts.completed, 48, name);
      assert.equal(counts.overlap, 0, name + ' ' + JSON.stringify(examples));
    }
    for (const [name, result] of Object.entries(report.junctions)) {
      assert.equal(result.total, 240, name);
      assert.equal(result.hits, 0, name + ' ' + JSON.stringify(result.ex));
      assert.equal(result.failed, 0, name + ' ' + JSON.stringify(result.fail));
    }
    assert.equal(report.grid.attempts, 2187);
    assert.equal(report.grid.hit, 0, JSON.stringify(report.grid.example));
    assert.ok(report.grid.maxStop < 6, JSON.stringify(report.grid));
    assert.equal(report.grid.stuck, 0, JSON.stringify(report.grid.waiting));
    for (const site of report.stationary) {
      assert.equal(site.overlap, 0, JSON.stringify(site));
      assert.ok(site.stopped < 0.3 && site.long < 0.03, JSON.stringify(site));
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
