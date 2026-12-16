'use strict';

function actor(x, y, role = 'civil') {
  return {
    x,
    y,
    r: 11,
    hp: role === 'cop' ? 100 : 65,
    role,
    color:
      role === 'cop'
        ? '#456a90'
        : role === 'clerk'
        ? '#619b79'
        : choose(['#c69a73', '#8b9eaa', '#c1b7a0', '#a47f8e', '#748d7c', '#c3a66f']),
    dir: rand(0, TAU),
    state: 'walk',
    target: null,
    route: null,
    idx: 0,
    wait: rand(0, 2),
    cool: rand(0, 1),
    dead: false,
    path: [],
    pathT: rand(0, 1),
    panic: 0,
    step: 0
  };
}

function steer(a, b, s, dt, smart = false) {
  if (!b) return;
  let q = b;
  if (smart) {
    a.pathT -= dt;
    if (los(a, b)) {
      a.path = [];
    } else {
      if (a.pathT <= 0 || !a.path.length) {
        a.path = findPath(a, b);
        a.pathT = rand(0.8, 1.5);
      }
      while (a.path.length && dist(a, a.path[0]) < 14) a.path.shift();
      q = a.path[0] || b;
    }
  }
  let d = dist(a, q);
  if (d < 3) return;
  a.dir = ang(a, q);
  move(a, Math.cos(a.dir) * Math.min(d, s * dt), Math.sin(a.dir) * Math.min(d, s * dt));
  a.step += s * dt;
}

function freePoint() {
  let b = bounds();
  for (let k = 0; k < 40; k++) {
    let x = rand(25, b.w - 25),
      y = rand(25, b.h - 25);
    if (!blocked(x, y, 15)) return { x, y };
  }
  return { x: p.x, y: p.y };
}

function bindResident(a, id, block, job) {
  if (!life.residents[id]) {
    let hash = [...id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
    life.residents[id] = {
      name: firstNames[hash % 16] + ' ' + lastNames[Math.floor(hash / 16) % 12],
      job: job || ['配達員', '会社員', '整備士', '学生', '住民'][hash % 5],
      block,
      friend: 0,
      met: 0,
      dead: false,
      memories: []
    };
  }
  a.residentId = id;
  if (life.residents[id].dead) {
    a.dead = true;
    a.hp = 0;
  }
  return life.residents[id];
}

function remember(id, text, delta = 0) {
  let r = life.residents[id];
  if (!r || r.dead) return;
  r.friend = clamp(r.friend + delta, -100, 100);
  r.memories.unshift({ text, day: Math.floor(careerNow() / 1440) + 1 });
  r.memories = r.memories.slice(0, 5);
}

function nearResident() {
  return (
    !p.car &&
    nearest(
      worldPeople().filter(a => a.residentId && !a.dead && a.panic <= 0),
      65
    )
  );
}

function placeStaff(b) {
  scene.people = scene.people.filter(a => !a.enterpriseStaff);
  let a = empAt(facilities.indexOf(b));
  if (!a) return;
  let candidates = [
    { x: 500, y: 190 },
    { x: 700, y: 360 },
    { x: 420, y: 110 },
    { x: 65, y: 450 },
    { x: 700, y: 465 },
    { x: 460, y: 415 }
  ];
  for (let j = 0; j < a.staff; j++) {
    let q = candidates.find(q => !blocked(q.x, q.y, 14) && !scene.people.some(n => dist(n, q) < 45));
    if (!q) break;
    let n = actor(q.x, q.y, 'clerk');
    n.enterpriseStaff = true;
    n.state = 'work';
    n.color = '#77b6a0';
    scene.people.push(n);
  }
}

function hurt(a, n, byPlayer = false) {
  let alive = !a.dead,
    record = a.residentId,
    staffScene = alive && a.enterpriseStaff ? scene : null;
  if (byPlayer && record && alive)
    remember(record, accident ? '交通事故に遭った' : 'あなたから攻撃された', -35);
  applyActorDamage(a, n, byPlayer);
  if (alive && a.dead && record && life.residents[record]) {
    life.residents[record].dead = true;
    journal(life.residents[record].name + ' が死亡');
    districtImpact(life.residents[record].block, -4, -2);
  }
  if (staffScene && a.dead) {
    let o = empAt(facilities.indexOf(staffScene.b));
    if (o) {
      o.staff = Math.max(0, o.staff - 1);
      if (career.id === 'owner' && career.site === o.i) career.employees = o.staff;
      empLog('従業員を失い、営業能力が低下した');
    }
  }
  if (byPlayer && alive && a !== p) {
    impactFlash = 0.13;
    shake = Math.max(shake, a.dead ? 5 : 2);
  }
}
