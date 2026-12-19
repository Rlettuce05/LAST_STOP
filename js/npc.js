'use strict';

function actor(x, y, role = 'civil') {
  return {
    id: ++entitySerial,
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
    // Seeing a doorway past the corner does not mean shoulders fit there.
    if (los(a, b, scene ? 2 : a.r)) {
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
  const length = Math.min(d, s * dt);
  const dx = Math.cos(a.dir) * length,
    dy = Math.sin(a.dir) * length;
  if (waitForPass(a, dx, dy)) return true;
  const hit = move(a, dx, dy);
  a.step += length;
  return hit;
}

// After a fright or a detour to help someone, the next pavement corner can be behind a wall.
// Only search on contact. Regular sidewalk movement never needs a grid search.
function returnToRoute(a, goal, dt) {
  if (a.detour) {
    while (a.detour.length && dist(a, a.detour[0]) < 6) a.detour.shift();
    if (!a.detour.length || dist(a, a.detour[0]) > 70) a.detour = null;
  }
  const hit = steer(a, a.detour?.[0] || passRestArea(a, goal), 54, dt);
  if (hit && !(a.retryRouteAt > time)) {
    a.detour = !scene && inStreet(a) ? streetRoute(a, goal, null, true) : findPath(a, goal);
    a.retryRouteAt = time + 1;
  }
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
  life.residents[id].actorId = a.id;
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

function canTalkTo(a) {
  if (!a.residentId || a.dead || a.onBoard || a.panic) return false;
  if (dist(p, a) < 65 || tableNeighbor()?.guest === a) return true;
  // The customer and the clerk must face the same counter.
  return (
    scene &&
    a.role === 'clerk' &&
    !a.offDuty &&
    scene.solids.some(
      c =>
        c.type === 'counter' &&
        a.x >= c.x &&
        a.x <= c.x + c.w &&
        a.y <= c.y &&
        a.y >= c.y - 40 &&
        p.x >= c.x &&
        p.x <= c.x + c.w &&
        p.y >= c.y + c.h &&
        p.y < c.y + c.h + 60
    )
  );
}

function nearResident() {
  if (p.car) return null;
  const neighbor = tableNeighbor();
  if (neighbor) return neighbor.guest;
  const nearby = worldPeople().filter(canTalkTo);
  return (
    nearby.find(a => a.role === 'clerk' && !a.offDuty) ||
    nearest(nearby.filter(a => a.chat && los(p, a))) ||
    nearest(nearby)
  );
}

// Keep the shop roster in sync even when an offer expires while the player is away.
function syncStaff(i) {
  const b = facilities[i],
    room = interiors.get(b),
    count = empAt(i)?.staff || 0;
  if (career.id === 'owner' && career.site === i) career.employees = count;
  if (!room) return;
  let employed = 0;
  room.people = room.people.filter(n => {
    if (!n.enterpriseStaff || n.dead || ++employed <= count) return true;
    const r = life.residents[n.residentId];
    if (r) {
      r.job = '元従業員';
      r.employer = null;
      remember(n.residentId, '店を離れた', -4);
    }
    return false;
  });
  if (room === scene && employed < count) placeStaff(b);
}
function placeStaff(b) {
  const previous = scene.people.filter(n => n.enterpriseStaff && !n.dead);
  scene.people = scene.people.filter(n => !n.enterpriseStaff);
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
    let n = previous[j] || actor(q.x, q.y, 'clerk');
    n.employer = a.i;
    bindResident(n, 'staff-' + n.id, blockId(b.door), '従業員').employer = a.i;
    n.enterpriseStaff = true;
    n.state = 'work';
    n.color = '#77b6a0';
    scene.people.push(n);
  }
}

function hurt(a, n, byPlayer = false) {
  if (a === p && mode === 'jail') return;
  let alive = !a.dead,
    record = a.residentId,
    staffScene = alive && a.enterpriseStaff ? scene : null;
  if (byPlayer && record && alive)
    remember(record, accident ? '交通事故に遭った' : 'あなたから攻撃された', -35);
  if (a.chat) endChat(a);
  applyActorDamage(a, n, byPlayer);
  if (alive && a.dead && record && life.residents[record]) {
    life.residents[record].dead = true;
    life.residents[record].employer = null;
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
  if (alive && a === p) p.damageAt = time;
  if (byPlayer && alive && a !== p) {
    p.lastHit = a.dead ? 'KO' : 'HIT';
    impactFlash = 0.13;
    shake = Math.max(shake, a.dead ? 5 : 2);
  }
}

function pedestrianTick(elapsed) {
  dinerTick(elapsed);
  const inside = scene;
  try {
    if (life.company?.leaving != null) leaveWork(elapsed);
    scene = null;
    updateRide();
    if (shift?.bus) followBus(shift);
    walkPeople(people, elapsed, inside?.b.door);
    streetEncounters();
    if (inside) {
      scene = inside;
      shopFloor();
      walkPeople(inside.people, elapsed, false);
    }
  } finally {
    scene = inside;
  }
}
// A walker already on the pavement should never dodge across the driver's path.
// Predict along the direction of travel, including reversing and handbrake slides.
function giveWay(a, v, dt) {
  const speed = Math.abs(v.speed);
  if (speed <= 40 || dist(a, v) > 48 + speed * 0.42) return false;
  const heading = v.travelDir ?? v.dir;
  const dx = Math.cos(heading) * Math.sign(v.speed),
    dy = Math.sin(heading) * Math.sign(v.speed);
  const forward = (a.x - v.x) * dx + (a.y - v.y) * dy;
  const lateral = (a.y - v.y) * dx - (a.x - v.x) * dy;
  const clearance = 12 + a.r + 25 * Math.abs(Math.sin(heading - v.dir));
  if (forward < -34 || forward > 34 + speed * 0.42 || Math.abs(lateral) > clearance + 3) return false;
  const side = Math.sign(lateral) || Math.sign(Math.sin(a.dir) * dx - Math.cos(a.dir) * dy) || 1;
  const step = Math.min(108 * dt, clearance + 7 - Math.abs(lateral));
  const q = { x: a.x - dy * side * step, y: a.y + dx * side * step };
  if (a.chat) endChat(a);
  if (!blocked(q.x, q.y, a.r) && !firstCover(a, q, v, footRadius)) {
    a.dir = ang(a, q);
    a.step += step;
    a.x = q.x;
    a.y = q.y;
  } else a.dir = ang(a, v);
  if (speed > 105 && forward > 25 && Math.abs(lateral) < clearance && !(a.closeCall > time)) {
    a.closeCall = time + 12;
    if (!(a.speech?.until > time))
      talkBubble(a, ['危ない！', 'ちょっと、見てよ！', 'うわっ！'][a.id % 3], 1.5);
  }
  return true;
}

function walkPeople(list, elapsed, outside) {
  for (let a of list) {
    if (a.dead || a.cityKind || a.onBoard) continue;
    a.pending = (a.pending || 0) + elapsed;
    if (
      a.pending < 0.22 &&
      (!life.company || a.residentId !== life.company.id) &&
      (outside || dist(a, p) > 680)
    )
      continue;
    const dt = a.pending;
    a.pending = 0;
    a.cool -= dt;
    a.panic = Math.max(0, a.panic - dt);
    if (a.role === 'cop') {
      if (outside) continue;
      if (!wanted) {
        a.state = 'leave';
        continue;
      }
      if (lineUpAttack(a, p, 165, 140 + 10 * wanted, dt)) {
        a.cool = rand(0.8, 1.4);
        fire(a, a.dir, 'cop', 12 + wanted, 0.12);
        tone('shot');
      }
      continue;
    }
    if (a.panic > 0) {
      if (!a.target || dist(a, a.target) < 20 || a.pathT < -0.8) {
        let dir = ang(a.fearPoint || (outside ? a : p), a) + rand(-0.7, 0.7),
          q = {
            x: clamp(a.x + Math.cos(dir) * 190, 20, bounds().w - 20),
            y: clamp(a.y + Math.sin(dir) * 190, 20, bounds().h - 20)
          };
        a.target = blocked(q.x, q.y, 15) ? freePoint() : q;
      }
      steer(a, a.target, 175, dt, true);
      continue;
    }
    if (a.state === 'flee') {
      a.state = 'walk';
      a.target = null;
      a.fearPoint = null;
    }
    if (a.role === 'clerk' || a.dining) continue;
    if (scene && customerStep(a, dt)) continue;
    if (!scene && p.car && giveWay(a, p.car, dt)) continue;
    if (a.lookUntil > time) continue;
    if (!scene && (companyStep(a, dt, outside) || reactionStep(a, dt))) continue;
    if (!scene && a.commute && walkFromStop(a, dt)) continue;
    if (!scene && waitingForBus(a)) {
      busWalk(a, dt);
      continue;
    }
    if (!scene && (fairStep(a, dt) || clubStep(a, dt) || showStep(a, dt))) continue;
    if (a.chat || routineStep(a, dt)) continue;
    if (a.route) {
      let q = a.route[a.idx];
      if (dist(a, q) < 12) {
        a.detour = null;
        a.idx = (a.idx + (a.reverseRoute ? a.route.length - 1 : 1)) % a.route.length;
        q = a.route[a.idx];
      }
      returnToRoute(a, q, dt);
    } else {
      a.wait -= dt;
      if (!a.target || dist(a, a.target) < 15 || a.wait < 0) {
        a.target = freePoint();
        a.wait = rand(3, 8);
      }
      steer(a, a.target, 42, dt, true);
    }
  }
}
