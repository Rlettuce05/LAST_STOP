'use strict';

function vehicle(x, y, dir, color, traffic = false) {
  return {
    x,
    y,
    dir,
    color,
    traffic,
    driver: traffic ? 'npc' : null,
    speed: traffic ? rand(70, 100) : 0,
    hp: 100,
    r: 23,
    route: [],
    idx: 0,
    dead: false,
    stolen: false,
    hit: 0,
    kind: 'sedan'
  };
}

function trafficRoute() {
  let y = choose([600, 1200, 1800]),
    x = choose([600, 1200, 1800, 2400]),
    y2 = y === 1800 ? 600 : y + 600,
    x2 = x === 2400 ? 600 : x + 600;
  let left = Math.min(x, x2),
    right = Math.max(x, x2),
    top = Math.min(y, y2),
    bottom = Math.max(y, y2);
  return [
    { x: left + 25, y: top + 25 },
    { x: right - 25, y: top + 25 },
    { x: right - 25, y: bottom - 25 },
    { x: left + 25, y: bottom - 25 }
  ];
}

function nearCar() {
  return !scene
    ? nearest(
        cars.filter(v => !v.dead && !v.eventLocked),
        52
      )
    : null;
}

function enterExit() {
  if (mode !== 'play' || scene) return;
  if (p.car) {
    let v = p.car;
    for (let s of [1, -1]) {
      let x = v.x + Math.cos(v.dir + Math.PI / 2) * 36 * s,
        y = v.y + Math.sin(v.dir + Math.PI / 2) * 36 * s;
      if (!blocked(x, y, 12)) {
        p.x = x;
        p.y = y;
        p.car = null;
        v.driver = null;
        v.traffic = false;
        v.speed = 0;
        return;
      }
    }
    feed('降りるスペースがない');
    return;
  }
  let v = nearCar();
  if (!v) return;
  if (v.driver === 'npc') {
    let a = actor(v.x + Math.cos(v.dir + Math.PI / 2) * 30, v.y + Math.sin(v.dir + Math.PI / 2) * 30);
    if (!blocked(a.x, a.y, a.r)) {
      a.panic = 10;
      people.push(a);
    }
    crime(2, '車両強奪');
  } else if (!v.stolen && !v.owned) crime(1, '車両窃盗');
  if (!v.stolen && !v.owned) stats.stolen++;
  if (!v.owned) v.stolen = true;
  v.driver = 'player';
  v.traffic = false;
  v.police = false;
  p.car = v;
  p.reload = 0;
}

function garageFuelTarget() {
  let b = facilities.find(b => b.type === 'garage');
  if (!b) return null;
  if (p.car) return !scene && dist(p.car, b.door) <= 130 && Math.abs(p.car.speed) < 22 ? p.car : null;
  if (scene?.b !== b) return null;
  return nearest(
    cars.filter(v => !v.dead && (v.owned || v.stolen) && Math.abs(v.speed) < 22),
    260,
    b.door
  );
}

function refuelVehicle(v) {
  if (!v) {
    feed('整備工場の近くに車を停めてください', true);
    return false;
  }
  if ((v.fuel ?? 100) >= 99.99) {
    feed('燃料は満タンです');
    return false;
  }
  if (!pay(25)) return false;
  v.fuel = 100;
  feed('給油完了：燃料100% / $25');
  tone('pickup');
  return true;
}

function carUpdate(v, dt) {
  if (v.dead) return;
  let player = v === p.car;
  if (v.police && !player) {
    if (!wanted) {
      v.police = false;
      v.driver = null;
      v.speed = 0;
      return;
    }
    if (!p.car && dist(p, v) < 140) {
      let a = actor(
        v.x + Math.cos(v.dir + Math.PI / 2) * 30,
        v.y + Math.sin(v.dir + Math.PI / 2) * 30,
        'cop'
      );
      if (blocked(a.x, a.y, a.r)) {
        a.x = v.x;
        a.y = v.y;
      }
      people.push(a);
      v.police = false;
      v.driver = null;
      v.speed = 0;
      return;
    }
  }
  if (player) {
    v.fuel ??= 100;
    v.fuel = Math.max(0, v.fuel - (Math.abs(v.speed) * dt) / FUEL_DISTANCE);
    let gas = v.fuel > 0 && (keys.has('w') || keys.has('arrowup')),
      back = v.fuel > 0 && (keys.has('s') || keys.has('arrowdown')),
      turn =
        (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (gas) v.speed += 300 * dt;
    if (back) v.speed -= v.speed > 0 ? 440 * dt : 175 * dt;
    v.speed *= Math.pow(keys.has('space') ? 0.009 : gas || back ? 0.85 : 0.24, dt);
    v.speed = clamp(v.speed, -100, keys.has('shift') ? 55 : 350);
    v.dir += turn * 2.9 * dt * clamp(Math.abs(v.speed) / 55, 0.28, 1) * Math.sign(v.speed || 1);
  } else if (v.police) {
    v.pathT -= dt;
    let direct = los(v, p);
    if (v.pathT <= 0) {
      v.path = direct ? [] : findPath(v, p);
      v.pathT = 0.7;
    }
    while (v.path.length && dist(v, v.path[0]) < 45) v.path.shift();
    let q = direct ? p : v.path[0] || p,
      d = wrap(ang(v, q) - v.dir);
    v.dir += clamp(d, -3.4 * dt, 3.4 * dt);
    let target = Math.abs(d) > 0.7 ? 55 : Math.min(280, 145 + 25 * wanted);
    if (dist(v, p) < 65) target = 45;
    v.speed += (target - v.speed) * Math.min(1, dt * 3.5);
  } else if (v.traffic) {
    let q = v.route[v.idx];
    if (dist(v, q) < 20) {
      v.idx = (v.idx + 1) % v.route.length;
      q = v.route[v.idx];
    }
    let d = wrap(ang(v, q) - v.dir);
    v.dir += clamp(d, -3 * dt, 3 * dt);
    let ahead = cars.some(
      o => o !== v && !o.dead && dist(o, v) < 72 && Math.abs(wrap(ang(v, o) - v.dir)) < 0.6
    );
    let target = ahead ? 0 : Math.abs(d) > 0.6 ? 55 : 105;
    v.speed += (target - v.speed) * Math.min(1, dt * 3);
  } else {
    v.speed *= Math.pow(0.06, dt);
    if (Math.abs(v.speed) < 1) v.speed = 0;
  }
  if (Math.abs(v.speed) < 0.1) return;
  let vx = Math.cos(v.dir) * v.speed * dt,
    vy = Math.sin(v.dir) * v.speed * dt;
  let old = Math.abs(v.speed),
    nx = v.x + vx,
    ny = v.y + vy;
  let collision =
    blocked(nx, ny, v.r) ||
    cars.some(
      o => o !== v && !o.dead && dist(o, { x: nx, y: ny }) < 39 && dist(o, v) >= dist(o, { x: nx, y: ny })
    );
  if (collision) {
    if (player && old > 45) {
      v.hp -= old * 0.035;
      shake = Math.min(9, old / 35);
      spark(v.x + Math.cos(v.dir) * 23, v.y + Math.sin(v.dir) * 23, '#e9c78b', 8);
      tone('hit');
    }
    if (v.police && p.car && dist(v, p.car) < 60 && old > 40) {
      p.car.hp -= old * 0.025;
      shake = 3;
    }
    v.speed *= player ? -0.25 : v.police ? -0.12 : 0;
  } else {
    v.x = nx;
    v.y = ny;
  }
  if (player) {
    p.x = v.x;
    p.y = v.y;
    p.dir = v.dir;
    if (old > 75)
      for (let a of people) {
        if (!a.dead && dist(a, v) < 31 && time - (a.lastVehicleHit ?? -100) > 1.2) {
          a.lastVehicleHit = time;
          accident = true;
          try {
            hurt(a, old * 0.42, true);
          } finally {
            accident = false;
          }
          v.speed *= 0.82;
        }
      }
    if (v.hp <= 0) {
      v.dead = true;
      v.driver = null;
      v.speed = 0;
      p.car = null;
      p.x = clamp(v.x + 35, 15, WW - 15);
      p.y = v.y;
      if (blocked(p.x, p.y, p.r)) {
        p.x = v.x;
        p.y = v.y;
      }
      spark(v.x, v.y, '#f1a261', 30);
      hurt(p, 40);
      feed('車両が大破した', true);
    }
  }
}
