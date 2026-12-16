'use strict';

function saveGame() {
  if (shift || mission || gangTask) {
    feed('勤務・依頼を完了または中止してから保存してください', true);
    return false;
  }
  try {
    localStorage.setItem(
      'laststop-city-v2',
      JSON.stringify({
        cash,
        hp: p.hp,
        reserve: p.reserve,
        ammo: p.ammo,
        shotReserve: p.shotReserve,
        shotAmmo: p.shotAmmo,
        hasShot: p.hasShot,
        stats,
        missionIndex,
        territory,
        reputation,
        eventStats,
        member,
        gangXP,
        gangJobs,
        gangCompleted,
        career,
        time,
        life,
        wanted,
        heat,
        lastCrime,
        ownedCars: cars
          .filter(v => v.owned && !v.workVehicle && !v.dead)
          .map(v => ({ x: v.x, y: v.y, dir: v.dir, color: v.color, hp: v.hp, fuel: v.fuel ?? 100 }))
      })
    );
    feed('セーブしました');
    return true;
  } catch {
    feed('保存できませんでした');
    return false;
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem('laststop-city-v2');
    if (!raw) return false;
    const data = JSON.parse(raw);
    for (const hook of onLoad) hook(data);
    return true;
  } catch {
    return false;
  }
}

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
      Object.assign(v, { owned: true, hp: c.hp, fuel: c.fuel });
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
    journal('v0.8へ移行：未記録の勤務実績は再評価が必要');
  }
  career.next = Math.max(career.next || 0, q.nextWork);
  if (q.detention > 0) journal('拘禁の残り時間を復元');
}
