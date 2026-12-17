'use strict';

const BUILD_VERSION = 'REBUILD 06',
  FUEL_DISTANCE = 520,
  SHIFT_NOTICE = 60,
  SHIFT_LATE = 90,
  SHIFT_ABSENCE = 240,
  WAGE_TRADE_BASE = 72;

const $ = id => document.getElementById(id),
  canvas = $('game'),
  g = canvas.getContext('2d'),
  mini = $('mini'),
  mg = mini.getContext('2d'),
  map = $('map'),
  mapg = map.getContext('2d');

document.title = BUILD_VERSION + ' | LAST STOP — HARBOR CITY';

$('buildVersion').textContent = 'HARBOR CITY / ' + BUILD_VERSION;

const WW = 3000,
  WH = 2400,
  S = 600,
  R = 80,
  TAU = Math.PI * 2,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x),
  rand = (a, b) => a + randomUnit() * (b - a),
  choose = a => a[Math.floor(randomUnit() * a.length)],
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

let Vw = innerWidth,
  Vh = innerHeight,
  dpr = 1,
  zoom = 1,
  cam = { x: 0, y: 0 },
  keys = new Set(),
  mouse = { x: 0, y: 0, down: false, active: false },
  mode = 'title',
  p,
  people = [],
  cars = [],
  bullets = [],
  fx = [],
  drops = [],
  wanted = 0,
  heat = 0,
  lastCrime = -100,
  spawnTimer = 0,
  time = 0,
  cash = 250,
  mission = null,
  scene = null,
  notice = [],
  waypoint = null,
  stats = {},
  last = 0,
  audio = null,
  uiTimer = 0,
  shake = 0,
  missionIndex = 0;

const blocks = [],
  buildings = [],
  parks = [],
  parking = [],
  trees = [],
  streetProps = [],
  facilities = [];

const palette = ['#a0a59a', '#a2a090', '#858f90', '#a38f84', '#909b91', '#aaa89a'],
  carColors = ['#a6b4b2', '#914e4b', '#b0a477', '#486d84', '#506a60', '#bbb7ae', '#716b84'];

const names = ['NORTH YARDS', 'MIDTOWN', 'EAST MARKET', 'OLD HARBOR', 'SOUTH DOCKS'];

// Map generation has its own fixed seed. Rendering never consumes simulation randomness.
let seed = 7731,
  rngState = 0,
  entitySerial = 0;
function randomUnit() {
  rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
  return rngState / 4294967296;
}

function sr() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const rr = (a, b) => a + sr() * (b - a);

const facilityData = {
  '0,0,0': ['MART', '24H MART', 'shop'],
  '1,0,1': ['CLINIC', 'CLINIC', 'clinic'],
  '3,0,0': ['GARAGE', 'AUTO WORKS', 'garage'],
  '2,1,0': ['ARMS', 'SURPLUS', 'arms'],
  '0,2,1': ['HOME', 'SAFE HOUSE', 'home'],
  '3,2,1': ['JOB', 'DISPATCH', 'job'],
  '4,3,0': ['MART', 'DOCK MART', 'shop'],
  '1,3,0': ['BANK', 'HARBOR BANK', 'bank'],
  '4,1,1': ['CAFE', 'NIGHT CAFE', 'cafe'],
  '1,1,0': ['TAXI', 'CITY TAXI', 'taxi'],
  '3,1,1': ['BUS', 'BUS DEPOT', 'bus'],
  '2,2,0': ['POLICE', 'CITY POLICE', 'police']
};

function generateCity() {
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 5; i++) {
      let x = i * S,
        y = j * S,
        b = { x: x + R, y: y + R, w: S - 2 * R, h: S - 2 * R, i, j };
      blocks.push(b);
      let isPark = (i === 2 && j === 0) || (i === 1 && j === 2) || (i === 4 && j === 0);
      let isLot = (i === 2 && j === 3) || (i === 0 && j === 1);
      if (isPark) {
        parks.push({ x: x + 108, y: y + 108, w: 384, h: 384 });
        for (let k = 0; k < 24; k++) {
          let tx = x + 125 + sr() * 350,
            ty = y + 125 + sr() * 350;
          if (Math.abs(tx - (x + 300)) > 32 && Math.abs(ty - (y + 300)) > 32)
            trees.push({ x: tx, y: ty, r: rr(12, 23) });
        }
        continue;
      }
      if (isLot) {
        parking.push({ x: x + 115, y: y + 115, w: 370, h: 370 });
        continue;
      }
      for (let k = 0; k < 2; k++) {
        const passage = i === 0 && j === 0;
        let bx = x + 120 + k * 190 + (passage && k === 1 ? 16 : 0),
          by = y + 130,
          w = passage ? 154 : 170,
          h = 325;
        let d = facilityData[`${i},${j},${k}`],
          a = {
            x: bx,
            y: by,
            w,
            h,
            color: chooseSeed(palette),
            name: d ? d[1] : chooseSeed(['OFFICE', 'RESIDENCE', 'WAREHOUSE', 'STUDIOS', 'APARTMENTS']),
            type: d ? d[2] : null,
            roof: Math.floor(sr() * 3),
            door: { x: bx + w / 2, y: by + h + 15 }
          };
        buildings.push(a);
        if (d) {
          a.code = d[0];
          facilities.push(a);
        }
      }
      for (let k = 0; k < 3; k++) {
        trees.push({ x: x + 140 + k * 155, y: y + 490, r: rr(12, 17) });
      }
    }
  for (let x = 600; x < WW; x += 600)
    for (let y = 600; y < WH; y += 600) {
      streetProps.push({ x: x + 91, y: y + 91 });
      streetProps.push({ x: x - 91, y: y - 91 });
    }
}

function chooseSeed(a) {
  return a[Math.floor(sr() * a.length)];
}

generateCity();

function blockRoute(b) {
  let x = b.i * S,
    y = b.j * S;
  return [
    { x: x + 94, y: y + 94 },
    { x: x + 506, y: y + 94 },
    { x: x + 506, y: y + 506 },
    { x: x + 94, y: y + 506 }
  ];
}

function initWorld() {
  entitySerial = 0;
  roadClock = 0;
  uiTimer = 0;
  shake = 0;
  interiors.clear();
  scene = null;
  resize();
  p = {
    x: 565,
    y: 675,
    r: 12,
    hp: 100,
    dir: 0,
    weapon: 1,
    ammo: 12,
    reserve: 60,
    shotAmmo: 6,
    shotReserve: 18,
    cool: 0,
    reload: 0,
    car: null,
    step: 0,
    hurt: 0
  };
  people = [];
  cars = [];
  bullets = [];
  fx = [];
  drops = [];
  wanted = heat = 0;
  lastCrime = -100;
  spawnTimer = 0;
  time = 0;
  cash = 250;
  mission = null;
  missionIndex = 0;
  notice = [];
  waypoint = null;
  stats = { kills: 0, stolen: 0, jobs: 0, earned: 0 };
  for (let b of blocks) {
    let route = blockRoute(b);
    for (let j = 0; j < 4; j++) {
      let i = j % 4,
        a = route[i],
        z = route[(i + 1) % 4],
        f = rand(0.05, 0.85),
        n = actor(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f);
      n.route = route;
      n.idx = (i + 1) % 4;
      people.push(n);
    }
  }
  for (let i = 0; i < 21; i++) spawnTraffic(true);
  for (let b of blocks) {
    let x = b.i * S,
      y = b.j * S;
    for (let j = 0; j < 2; j++) {
      let v = vehicle(x + 170 + j * 145, y + 533, 0, choose(carColors));
      cars.push(v);
    }
  }
  for (let l of parking)
    for (let j = 0; j < 6; j++)
      cars.push(
        vehicle(l.x + 45 + (j % 3) * 103, l.y + 70 + Math.floor(j / 3) * 160, Math.PI / 2, choose(carColors))
      );
  let own = vehicle(520, 675, -Math.PI / 2, '#a4b6ac');
  own.owned = true;
  own.owner = 'player';
  cars.push(own);
  cam.x = p.x;
  cam.y = p.y;
  mouse.active = false;
  if (hudFull) feed('近くに自分の車があります [F]');
  impactFlash = 0;
}

function walls() {
  return scene ? scene.solids : buildings;
}

function bounds() {
  return scene ? { w: 800, h: 570 } : { w: WW, h: WH };
}

function blocked(x, y, r) {
  let b = bounds();
  if (x - r < 0 || y - r < 0 || x + r > b.w || y + r > b.h) return true;
  return walls().some(a => {
    let dx = x - clamp(x, a.x, a.x + a.w),
      dy = y - clamp(y, a.y, a.y + a.h);
    return dx * dx + dy * dy < r * r;
  });
}

function move(a, dx, dy) {
  let hit = false;
  if (!blocked(a.x + dx, a.y, a.r)) a.x += dx;
  else hit = true;
  if (!blocked(a.x, a.y + dy, a.r)) a.y += dy;
  else hit = true;
  return hit;
}

function worldPeople() {
  return scene ? scene.people : people;
}

function worldDrops() {
  return scene ? scene.drops : drops;
}

function nearest(list, limit = Infinity, from = p) {
  let a = null,
    d = limit;
  for (let v of list) {
    let n = dist(v, from);
    if (n < d) {
      d = n;
      a = v;
    }
  }
  return a;
}

function los(a, b) {
  let d = dist(a, b),
    n = Math.ceil(d / 14);
  for (let i = 1; i < n; i++)
    if (blocked(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, 2)) return false;
  return true;
}

function addSolid(s, x, y, w, h, type = 'wall') {
  let a = { x, y, w, h, type };
  s.solids.push(a);
  return a;
}

function interior(b) {
  let s = { b, solids: [], people: [], drops: [], actions: [], exit: { x: 400, y: 525 }, type: b.type };
  addSolid(s, 0, 0, 800, 16);
  addSolid(s, 0, 0, 16, 570);
  addSolid(s, 784, 0, 16, 570);
  addSolid(s, 0, 554, 365, 16);
  addSolid(s, 435, 554, 365, 16);
  const solid = (x, y, w, h, t) => addSolid(s, x, y, w, h, t),
    action = (x, y, label, kind) => s.actions.push({ x, y, label, kind });
  if (['shop', 'arms', 'cafe', 'bank'].includes(b.type)) {
    solid(540, 100, 195, 55, 'counter');
    let clerk = actor(650, 75, 'clerk');
    clerk.state = 'work';
    s.people.push(clerk);
    action(
      635,
      190,
      b.type === 'shop'
        ? '商品を購入 $20'
        : b.type === 'arms'
        ? '弾薬を購入 $80'
        : b.type === 'bank'
        ? '口座から現金を引き出す'
        : '食事 $35',
      b.type === 'bank' ? 'bank' : b.type === 'arms' ? 'ammo' : 'food'
    );
    action(550, 180, 'レジを強奪', 'rob');
    if (b.type === 'arms') action(720, 195, '散弾銃を購入 $300', 'shot');
    if (b.type === 'shop') {
      for (let i = 0; i < 3; i++) solid(95 + i * 115, 195, 64, 200, 'shelf');
      solid(30, 35, 480, 58, 'cooler');
      action(180, 165, '商品を盗む', 'steal');
    } else if (b.type === 'cafe') {
      for (let i = 0; i < 4; i++) solid(95 + (i % 2) * 210, 200 + Math.floor(i / 2) * 145, 90, 65, 'table');
    } else if (b.type === 'bank') {
      solid(40, 80, 150, 90, 'counter');
      solid(290, 80, 160, 70, 'counter');
    } else {
      solid(50, 45, 420, 42, 'rack');
      solid(100, 210, 130, 75, 'rack');
      solid(100, 350, 130, 75, 'rack');
    }
    for (let i = 0; i < 4; i++) {
      let x = rand(40, 750),
        y = rand(180, 500);
      if (!s.solids.some(a => x > a.x - 12 && x < a.x + a.w + 12 && y > a.y - 12 && y < a.y + a.h + 12))
        s.people.push(actor(x, y));
    }
  } else if (b.type === 'clinic') {
    solid(60, 70, 210, 55, 'counter');
    for (let i = 0; i < 3; i++) solid(520, 65 + i * 130, 160, 72, 'bed');
    let n = actor(190, 45, 'clerk');
    n.state = 'work';
    s.people.push(n);
    action(190, 165, '治療 $80', 'heal');
  } else if (b.type === 'garage') {
    solid(55, 70, 200, 60, 'counter');
    solid(555, 70, 160, 70, 'rack');
    action(180, 160, '車両を修理 $100', 'repair');
    action(180, 265, '近くの車に給油 $25', 'refuel');
    action(550, 350, '新車を購入 $500', 'buycar');
  } else if (b.type === 'home') {
    solid(55, 60, 180, 95, 'bed');
    solid(530, 65, 180, 85, 'table');
    action(180, 195, '休息・回復（手配なし）', 'rest');
    action(600, 190, 'ゲームを保存', 'save');
  } else if (['job', 'taxi', 'bus', 'police'].includes(b.type)) {
    solid(545, 90, 190, 60, 'counter');
    let n = actor(640, 65, 'clerk');
    n.state = 'work';
    s.people.push(n);
    if (b.type === 'job') action(630, 195, '仕事を受ける', 'job');
  }
  s.people.forEach(
    (a, i) =>
      (bindResident(
        a,
        'site-' + facilities.indexOf(b) + '-' + i,
        blockId(b.door),
        a.role === 'clerk' ? '店員・職員' : '常連客'
      ).site = a.role === 'clerk' ? facilities.indexOf(b) : null)
  );
  return s;
}

const interiors = new Map();

function enterBuilding(b) {
  if (p.car || !mayEnter(b)) return;
  p.seat = null;
  streetSound('bell', b.door);
  p.evade = null;
  scene = interiors.get(b) || interior(b);
  interiors.set(b, scene);
  p.x = 400;
  p.y = 500;
  bullets = [];
  fx = [];
  cam.x = 400;
  cam.y = 285;
  resize();
  feed(b.name + ' に入った');
  placeStaff(b);
  frontDesk();
}

function exitBuilding() {
  p.evade = null;
  let b = scene.b;
  scene = null;
  p.x = b.door.x;
  p.y = b.door.y + 23;
  bullets = [];
  fx = [];
  cam.x = p.x;
  cam.y = p.y;
  resize();
}

function pay(n) {
  if (cash < n) {
    feed('所持金が不足しています');
    return false;
  }
  cash -= n;
  return true;
}

const jobs = [
  {
    name: 'COURIER / 夜間配送',
    type: 'delivery',
    reward: 220,
    pick: { x: 1300, y: 695 },
    drop: { x: 2470, y: 1900 }
  },
  {
    name: 'HOT WHEELS / 車両回収',
    type: 'car',
    reward: 260,
    pick: { x: 1560, y: 1733 },
    drop: { x: 2020, y: 533 }
  },
  {
    name: 'CROSS TOWN / 特急便',
    type: 'delivery',
    reward: 200,
    pick: { x: 520, y: 1300 },
    drop: { x: 2500, y: 100 }
  }
];

function cancelMission() {
  const vehicle = mission?.vehicle;
  if (vehicle) {
    if (p.car === vehicle) {
      vehicle.driver = null;
      vehicle.speed = 0;
      p.car = null;
    }
    cars = cars.filter(car => car !== vehicle);
  }
  mission = null;
}

// Deliveries share demand across the depot. Let it recover gradually over 24 game hours.
function recentDeliveries(now = careerNow()) {
  return (life.dispatch?.receipts || []).filter(item => now - item.at < 1440);
}
function dispatchReward(job) {
  const now = careerNow();
  // Older saves only recorded a calendar day and count. Use their posted rate until a new delivery or day.
  const legacy = life.dispatch?.day === dayNow() ? life.dispatch.completed : 0;
  const last = life.dispatch?.receipts?.[0];
  const demand = demandIndex(blockId(job.drop), dayNow()) / 100;
  if (legacy && !last) return Math.max(10, Math.round((job.reward * demand) / (1 + 2.2 * legacy * legacy)));
  if (!last || now - last.at >= 1440) return job.reward;
  // Pay a handling fee plus the demand accumulated since the most recent delivery.
  // Charging for every earlier receipt again made a busy day pay less than one trip.
  const recovered = clamp((now - last.at) / 1440, 0, 1);
  const local = demand + (1 - demand) * recovered;
  return Math.round(10 + (job.reward - 10) * recovered * local);
}
function dispatchOffers() {
  return jobs.map((_, offset) => {
    const index = (missionIndex + offset) % jobs.length;
    const job = jobs[index];
    const from = quarterAt(blockId(job.pick)).name,
      to = quarterAt(blockId(job.drop)).name;
    const side = q => (q.x < WW / 2 ? '西の' : '東の');
    const route = from === to ? side(job.pick) + from + ' → ' + side(job.drop) + to : from + ' → ' + to;
    return {
      index,
      label: job.name.split(' / ')[1] + '　$' + dispatchReward(job) + '　' + route
    };
  });
}
function startMission(index = missionIndex % jobs.length) {
  if (mission) {
    if (confirm('進行中の仕事を中止しますか？ 報酬はありません。')) {
      cancelMission();
      feed('仕事を中止しました');
    }
    return;
  }
  const job = jobs[index];
  if (!job) return;
  mission = { ...job, index, reward: dispatchReward(job), stage: 'pickup', target: job.pick, vehicle: null };
  if (job.type === 'car') {
    mission.vehicle = vehicle(job.pick.x, job.pick.y, 0, '#d0a264');
    mission.vehicle.owner = 'dispatch';
    mission.vehicle.permit = 'dispatch';
    cars.push(mission.vehicle);
  }
  feed('仕事開始：' + job.name + ' / $' + mission.reward);
}

function missionAdvance() {
  if (!mission || scene) return;
  if (mission.type === 'car') return;
  if (mission.stage === 'pickup') {
    mission.stage = 'drop';
    mission.target = mission.drop;
    feed('荷物を回収した');
  } else finishMission();
}

function finishMission() {
  if (!mission) return;
  const receipt = { at: careerNow(), name: mission.name, pay: mission.reward };
  life.dispatch ??= {};
  life.dispatch.receipts = [receipt, ...recentDeliveries(receipt.at)];
  // Older builds advanced the index on acceptance. Keep their next job when loading mid-route.
  if (mission.index != null) missionIndex = (mission.index + 1) % jobs.length;
  cash += mission.reward;
  stats.jobs++;
  stats.earned += mission.reward;
  feed('仕事完了 +$' + mission.reward);
  cancelMission();
  tone('pickup');
}

const CELL = 32;

let navCache = new WeakMap();

function nav(outdoor = false) {
  let key = outdoor ? buildings : scene || buildings;
  if (navCache.has(key)) return navCache.get(key);
  let b = outdoor ? { w: WW, h: WH } : bounds(),
    w = Math.ceil(b.w / CELL),
    h = Math.ceil(b.h / CELL),
    grid = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) * CELL,
        y = (j + 0.5) * CELL;
      grid[j * w + i] = outdoor ? +!cityOutdoorFree(x, y, 14) : +blocked(x, y, 14);
    }
  let n = { w, h, grid };
  navCache.set(key, n);
  return n;
}

function findPath(a, b, outdoor = false) {
  let { w, h, grid } = nav(outdoor);
  const near = q => {
    let x = clamp(Math.floor(q.x / CELL), 0, w - 1),
      y = clamp(Math.floor(q.y / CELL), 0, h - 1),
      id = y * w + x;
    if (!grid[id]) return id;
    for (let r = 1; r <= 3; r++)
      for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++)
        for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++)
          if (!grid[j * w + i]) return j * w + i;
    return -1;
  };
  let s = near(a),
    t = near(b);
  return gridPath({ w, h, grid }, s, t).map(z => ({
    x: ((z % w) + 0.5) * CELL,
    y: (Math.floor(z / w) + 0.5) * CELL
  }));
}

// Four-way A* for street guidance and pedestrians. Walking keeps unit costs and its original tie order.
function gridPath({ w, h, grid }, s, t, weight) {
  if (s < 0 || t < 0 || s === t) return [];
  let tx = t % w,
    ty = Math.floor(t / w),
    cost = new Float32Array(w * h),
    prev = new Int32Array(w * h),
    closed = new Uint8Array(w * h);
  cost.fill(Infinity);
  prev.fill(-1);
  cost[s] = 0;
  const score = i => cost[i] + Math.abs((i % w) - tx) + Math.abs(Math.floor(i / w) - ty);
  // Road costs are positive integers. A step costs at least the possible drop in
  // Manhattan distance, so the lowest occupied score can only move forward.
  const open = [],
    buckets = weight ? [] : null;
  let lowest = score(s);
  if (buckets) buckets[lowest] = [s];
  else open.push(s);
  while (true) {
    let id;
    if (buckets) {
      while (lowest < buckets.length && !buckets[lowest]?.length) lowest++;
      if (lowest >= buckets.length) break;
      id = buckets[lowest].pop();
    } else {
      if (!open.length) break;
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (score(open[k]) < score(open[bi])) bi = k;
      id = open[bi];
      open[bi] = open.at(-1);
      open.pop();
    }
    if (closed[id]) continue;
    closed[id] = 1;
    if (id === t) {
      let path = [];
      for (let z = t; z !== s && z >= 0; z = prev[z]) path.unshift(z);
      return path;
    }
    let x = id % w,
      y = Math.floor(id / w);
    for (let [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0]
    ]) {
      let X = x + dx,
        Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      let z = Y * w + X;
      if (grid[z] || closed[z]) continue;
      const next = cost[id] + (weight ? weight(z, dx, dy) : 1);
      if (next < cost[z]) {
        cost[z] = next;
        prev[z] = id;
        if (buckets) (buckets[score(z)] ??= []).push(z);
        else open.push(z);
      }
    }
  }
  return [];
}

function death() {
  if (mode !== 'play') return;
  p.seat = null;
  mode = 'dead';
  keys.clear();
  mouse.down = false;
  stats.deaths = (stats.deaths || 0) + 1;
  showOverlay(
    'WASTED / HARBOR CITY',
    'WASTED.',
    '今回の記録：NPC死亡 ' +
      stats.kills +
      ' 人、車両取得 ' +
      stats.stolen +
      ' 台、仕事完了 ' +
      stats.jobs +
      ' 件。病院で復帰すると所持金の一部を失います。',
    '病院で復帰'
  );
}

function respawn() {
  if (shift) careerEnd('入院により勤務終了', true);
  if (gangTask) gangFinish(false, '組織の依頼：入院により失敗');
  if (p.car) {
    p.car.driver = null;
    p.car.speed = 0;
    p.car = null;
  }
  scene = null;
  resize();
  let b = facilities.find(b => b.type === 'clinic');
  p.x = b.door.x;
  p.y = b.door.y + 25;
  p.hp = 100;
  p.hurt = 0;
  cash = Math.max(0, cash - Math.min(150, Math.floor(cash * 0.25)));
  wanted = heat = 0;
  lastCrime = -100;
  people = people.filter(a => a.role !== 'cop');
  for (let v of cars)
    if (v.police) {
      v.police = false;
      v.driver = null;
      v.speed = 0;
    }
  for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop');
  bullets = [];
  cancelMission();
  cam.x = p.x;
  cam.y = p.y;
  feed('病院から退院した');
}

function updateWorld(dt) {
  p.cool = Math.max(0, p.cool - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  shake = Math.max(0, shake - dt * 22);
  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) {
      let shot = p.weapon === 3,
        k = shot ? 'shotAmmo' : 'ammo',
        r = shot ? 'shotReserve' : 'reserve',
        n = Math.min((shot ? 6 : 12) - p[k], p[r]);
      p[k] += n;
      p[r] -= n;
      tone('pickup');
    }
  }
  if (!p.car) {
    let dx =
        (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
      dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
      d = Math.hypot(dx, dy);
    p.moving = false;
    if (p.evade) stepEvade(dt);
    else if (d) {
      p.seat = null;
      let s = (keys.has('shift') ? 230 : 150) * (career.hunger < 15 ? 0.63 : career.hunger < 35 ? 0.82 : 1);
      const oldX = p.x,
        oldY = p.y,
        step = p.step;
      move(p, (dx / d) * s * dt, (dy / d) * s * dt);
      p.step += Math.hypot(p.x - oldX, p.y - oldY);
      p.moving = p.step > step;
      p.running = keys.has('shift');
      const stride = p.running ? 39 : 33;
      if (Math.floor(step / stride) !== Math.floor(p.step / stride)) streetSound('step', p);
      if (!mouse.active) p.dir += wrap(Math.atan2(dy, dx) - p.dir) * (1 - Math.exp(-19 * dt));
    }
    if (mouse.active)
      p.dir = Math.atan2(cam.y + (mouse.y - Vh / 2) / zoom - p.y, cam.x + (mouse.x - Vw / 2) / zoom - p.x);
    if (!p.evade && (mouse.down || keys.has('fire'))) {
      p.seat = null;
      attack();
    }
  }
  let list = worldPeople();
  for (let b of bullets) {
    b.life -= dt;
    if (b.life <= 0) continue;
    b.px = b.x;
    b.py = b.y;
    let n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 7));
    for (let i = 0; i < n; i++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      if (blocked(b.x, b.y, 1)) {
        b.life = 0;
        spark(b.x, b.y, '#c5c4b2', 3);
        break;
      }
      if (b.owner === 'p') {
        let a = list.find(a => !a.dead && !a.onBoard && dist(a, b) < a.r + 2);
        if (a) {
          hurt(a, b.damage, true);
          b.life = 0;
          break;
        }
        if (!scene) {
          let v = cars.find(v => !v.dead && dist(v, b) < 21);
          if (v) {
            v.hp -= b.damage * 0.4;
            if (v.hp <= 0) {
              v.dead = true;
              v.speed = 0;
              v.driver = null;
              spark(v.x, v.y, '#e5a16a', 20);
            }
            b.life = 0;
            break;
          }
        }
      } else if (dist(p, b) < (p.car ? 23 : p.r)) {
        hurt(p, b.damage);
        b.life = 0;
        break;
      }
    }
  }
  bullets = bullets.filter(b => b.life > 0);
  for (let f of fx) {
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
  }
  fx = fx.filter(f => f.life > 0);
  if (wanted) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCop();
      spawnTimer = clamp(8 - wanted, 2.5, 7);
    }
    let visible =
      (!scene && cars.some(v => v.police && !v.dead && dist(v, p) < 280 && los(v, p))) ||
      list.some(a => a.role === 'cop' && !a.dead && dist(a, p) < 290 && los(a, p));
    if (visible) lastCrime = Math.max(lastCrime, time - 9);
    if (time - lastCrime > 15) {
      heat = Math.max(0, heat - dt * 0.12);
      let w = Math.ceil(heat);
      if (w !== wanted) {
        wanted = w;
        if (!wanted) {
          feed('手配解除');
          people = people.filter(a => a.role !== 'cop' || a.dead);
          for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop' || a.dead);
        }
      }
    }
  }
  if (!scene && mission?.type === 'car') {
    if (mission.vehicle.dead) {
      feed('仕事失敗：車両が大破', true);
      cancelMission();
    } else if (p.car === mission.vehicle && mission.stage === 'pickup') {
      mission.stage = 'drop';
      mission.target = mission.drop;
      feed('指定車両を回収');
    } else if (
      mission.stage === 'drop' &&
      p.car === mission.vehicle &&
      dist(p, mission.drop) < 65 &&
      Math.abs(p.car.speed) < 35
    )
      finishMission();
  }
  if (waypoint && !scene && dist(p, waypoint) < 35) waypoint = null;
  let b = bounds(),
    cw = Vw / (2 * zoom),
    ch = Vh / (2 * zoom),
    cx = b.w <= cw * 2 ? b.w / 2 : clamp(p.x, cw, b.w - cw),
    cy = b.h <= ch * 2 ? b.h / 2 : clamp(p.y, ch, b.h - ch);
  cam.x += (cx - cam.x) * Math.min(1, dt * 9);
  cam.y += (cy - cam.y) * Math.min(1, dt * 9);
}
