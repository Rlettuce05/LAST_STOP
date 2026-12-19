'use strict';

const SAVE_KEY = 'laststop-city-v2';
const SAVE_SCHEMA = 11;

// Entity IDs are shared by jobs, cars, actors, events and the player. Emit each object
// once, preserving aliases without relying on the order of arrays across versions.
function snapshotWorld() {
  const snapshot = {
    schema: SAVE_SCHEMA,
    time,
    rngState,
    entitySerial,
    roadClock,
    cash,
    stats,
    p,
    people,
    cars,
    bullets,
    drops,
    fx,
    rooms: [...interiors].map(([b, s]) => [facilities.indexOf(b), s]),
    room: scene ? facilities.indexOf(scene.b) : -1,
    wanted,
    heat,
    lastCrime,
    spawnTimer,
    missionIndex,
    mission,
    waypoint,
    career,
    shift,
    life,
    territory,
    reputation,
    member,
    gangXP,
    gangJobs,
    gangTask,
    gangCompleted,
    cityEvents,
    eventShots,
    eventLog,
    eventNext,
    eventSerial,
    eventDeck,
    eventStats,
    eventClock,
    cam,
    shake,
    impactFlash
  };
  const seen = new Set();
  return JSON.stringify(snapshot, (k, v) => {
    if (v && typeof v === 'object' && Number.isInteger(v.id) && (v.role || (v.kind && 'driver' in v))) {
      if (seen.has(v.id)) return { entityRef: v.id };
      seen.add(v.id);
    }
    return v;
  });
}

function parseSnapshot(raw) {
  const entities = new Map();
  return JSON.parse(raw, (key, v) => {
    if (!v || typeof v !== 'object') return v;
    if (v.entityRef != null) {
      const entity = entities.get(v.entityRef);
      if (!entity) throw Error('Missing entity');
      return entity;
    }
    if (Number.isInteger(v.id) && (v.role || (v.kind && 'driver' in v))) entities.set(v.id, v);
    return v;
  });
}

function saveGame() {
  if (mode === 'work' || mode === 'dead') {
    feed('作業または入院の処理後に保存してください', true);
    return false;
  }
  try {
    localStorage.setItem(SAVE_KEY, snapshotWorld());
    feed('セーブしました');
    return true;
  } catch {
    feed('保存できませんでした', true);
    return false;
  }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = parseSnapshot(raw);
    if (!Number.isFinite(data?.cash)) return false;
    if (data.schema === SAVE_SCHEMA) restoreSnapshot(data);
    else if (!data.schema) for (const hook of onLoad) hook(data);
    else return false;
    clearControls();
    notice = [];
    resize();
    uiTimer = 0;
    return true;
  } catch (error) {
    console.warn('セーブデータを復元できませんでした', error);
    init();
    return false;
  }
}
function restoreSnapshot(data) {
  if (
    !data.life?.emp ||
    data.life.districts?.length !== blocks.length ||
    !Array.isArray(data.people) ||
    !Array.isArray(data.cars) ||
    (data.p.car && !data.cars.includes(data.p.car)) ||
    (data.shift?.vehicle && !data.cars.includes(data.shift.vehicle)) ||
    (data.mission?.vehicle && !data.cars.includes(data.mission.vehicle))
  )
    throw Error('Invalid snapshot');
  ({
    time,
    rngState,
    entitySerial,
    roadClock,
    cash,
    stats,
    p,
    people,
    cars,
    bullets,
    drops,
    fx,
    wanted,
    heat,
    lastCrime,
    spawnTimer,
    missionIndex,
    mission,
    waypoint,
    career,
    shift,
    life,
    territory,
    reputation,
    member,
    gangXP,
    gangJobs,
    gangTask,
    gangCompleted,
    cityEvents,
    eventShots,
    eventLog,
    eventNext,
    eventSerial,
    eventDeck,
    eventStats,
    eventClock,
    cam,
    shake,
    impactFlash
  } = data);
  routeCache = null;
  emp = life.emp;
  interiors.clear();
  for (const [index, room] of data.rooms) {
    room.b = facilities[index];
    interiors.set(room.b, room);
  }
  scene = interiors.get(facilities[data.room]) || null;
  initStreet(true);
  const cafe = interiors.get(facilities.find(b => b.type === 'cafe'));
  prepareDiner(cafe, true);
  if (shift?.id === 'cafe') suggestTable(shift, cafe);
  if (shift?.id === 'bus' && !shift.returning && !shift.bus) busNext(shift);
  navCache = new WeakMap();
}

// v0.8–0.9 saved aggregate state only. Rebuild absent entities in the initialized world.
function restoreWorld(a) {
  cash = a.cash;
  if (a.life?.districts?.length === blocks.length) {
    life = { ...life, ...a.life };
    for (let n of people)
      if (n.residentId && life.residents[n.residentId]?.dead) {
        n.dead = true;
        n.hp = 0;
      }
  }
  if (Array.isArray(a.ownedCars)) {
    cars = cars.filter(v => !v.owned);
    for (let c of a.ownedCars) {
      if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
      let v = vehicle(c.x, c.y, c.dir, c.color);
      Object.assign(v, { owned: true, owner: 'player', hp: c.hp ?? 100, fuel: c.fuel ?? 100 });
      cars.push(v);
    }
  }
  if (a.career && typeof a.career === 'object') {
    career = { ...career, ...a.career };
    if (!careerDef() || !careerSite()) {
      career.id = null;
      career.site = -1;
    }
    if (Number.isFinite(a.time) && a.time >= 0) time = a.time;
  }
  for (let k of ['hp', 'reserve', 'ammo', 'shotReserve', 'shotAmmo', 'hasShot'])
    if (a[k] !== undefined) p[k] = a[k];
  wanted = clamp(a.wanted || 0, 0, 5);
  heat = clamp(a.heat || 0, 0, 5);
  lastCrime = Number.isFinite(a.lastCrime) ? a.lastCrime : time;
  stats = a.stats || stats;
  missionIndex = a.missionIndex || 0;
  if (
    Array.isArray(a.territory) &&
    a.territory.length === blocks.length &&
    a.territory.every(x => Number.isInteger(x) && x >= 0 && x < 3)
  )
    territory = a.territory;
  if (Array.isArray(a.reputation) && a.reputation.length === 3) reputation = a.reputation;
  if (a.eventStats) eventStats = { ...eventStats, ...a.eventStats };
  if (Number.isInteger(a.member) && a.member >= -1 && a.member < 3) member = a.member;
  for (let k of ['gangXP', 'gangJobs'])
    if (Array.isArray(a[k]) && a[k].length === 3 && a[k].every(v => Number.isFinite(v) && v >= 0)) {
      if (k === 'gangXP') gangXP = a[k];
      else gangJobs = a[k];
    }
  if (Number.isFinite(a.gangCompleted)) gangCompleted = a.gangCompleted;
  for (let n of people)
    if (n.cityKind === 'patrol') {
      n.faction = territory[n.blockIndex];
      n.color = gangs[n.faction].color;
    }
  let b = facilities.find(b => b.type === 'home');
  p.x = b.door.x;
  p.y = b.door.y + 20;
  cam.x = p.x;
  cam.y = p.y;
}

function restoreProgress(data) {
  const q = progress();
  if (!data.life?.progress) {
    q.nextWork = Math.max(career.next || 0, careerNow());
    if (career.id) q.discipline[career.id] = career.strikes || 0;
    for (const a of emp.assets) {
      a.plan = 'steady';
      a.planUntil = dayNow() + 1;
    }
    journal('旧セーブから移行：未記録の勤務実績は再評価が必要');
  }
  career.next = Math.max(career.next || 0, q.nextWork);
  if (q.detention > 0) journal('拘禁の残り時間を復元');
}
