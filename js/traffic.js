'use strict';

function vehicle(x, y, dir, color, traffic = false) {
  return {
    id: ++entitySerial,
    owner: traffic ? 'commuter' : 'private',
    permit: null,
    fuel: 100,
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

// Each directed edge starts and ends at a stop line. Opposite lanes are 48px apart.
const junctions = Array.from({ length: 12 }, (_, id) => ({
  x: ((id % 4) + 1) * S,
  y: (1 + Math.floor(id / 4)) * S,
  exits: []
}));
const lanes = [];
for (const [from, a] of junctions.entries())
  for (const [to, b] of junctions.entries()) {
    if (dist(a, b) !== S) continue;
    const dx = (b.x - a.x) / S,
      dy = (b.y - a.y) / S;
    a.exits.push(lanes.length);
    lanes.push({ from, to, dx, dy, x: a.x + dx * 80 - dy * 24, y: a.y + dy * 80 + dx * 24, length: S - 160 });
  }
function lanePoint(lane, s) {
  return { x: lane.x + lane.dx * s, y: lane.y + lane.dy * s };
}
let roadClock = 0;
function spawnTraffic(initial = false) {
  const offset = Math.floor(rand(0, lanes.length));
  for (let i = 0; i < lanes.length; i++) {
    const edge = (offset + i) % lanes.length,
      l = lanes[edge],
      s = initial ? rand(50, l.length - 70) : 0;
    const q = lanePoint(l, s);
    if ((!initial && !scene && dist(p, q) < 700) || cars.some(v => dist(v, q) < 100)) continue;
    const v = vehicle(q.x, q.y, Math.atan2(l.dy, l.dx), choose(carColors), true);
    Object.assign(v, { edge, along: s, destination: null, stopped: 0, cruise: rand(88, 117) });
    cars.push(v);
    return;
  }
}
function roadCosts() {
  const cost = lanes.map(() => 1);
  for (const v of cars) {
    if (v.traffic && !v.dead) {
      cost[v.edge] += 0.12 + Math.min(4, v.stopped * 0.7);
      continue;
    }
    if (Math.abs(v.speed) > 4) continue;
    lanes.forEach((l, i) => {
      const x = v.x - l.x,
        y = v.y - l.y,
        s = x * l.dx + y * l.dy;
      if (s >= -40 && s <= l.length + 40 && Math.abs(x * l.dy - y * l.dx) < 39) cost[i] += 25;
    });
  }
  return cost;
}
// Dijkstra stores the first edge of each least-cost route. Replan at every junction.
function chooseExit(v) {
  const current = lanes[v.edge],
    start = current.to;
  if (v.destination == null || v.destination === start) {
    const options = junctions.map((_, i) => i).filter(i => i !== start && i !== current.from);
    const weights = options.map(i => trafficWeight(blockId(junctions[i])));
    let draw = rand(
      0,
      weights.reduce((a, b) => a + b, 0)
    );
    v.destination = options.find((_, i) => (draw -= weights[i]) <= 0) ?? options.at(-1);
  }
  const costs = roadCosts(),
    best = junctions.map(() => Infinity),
    first = [],
    seen = new Set();
  best[start] = 0;
  while (seen.size < junctions.length) {
    let u = -1;
    for (let i = 0; i < best.length; i++) if (!seen.has(i) && (u < 0 || best[i] < best[u])) u = i;
    if (u === v.destination) return first[u];
    seen.add(u);
    for (const e of junctions[u].exits) {
      const l = lanes[e],
        price = best[u] + costs[e] + (u === start && l.to === current.from ? 3 : 0);
      if (price < best[l.to]) {
        best[l.to] = price;
        first[l.to] = u === start ? e : first[u];
      }
    }
  }
}
function turnPoint(t, u) {
  const inv = 1 - u;
  const pos = k =>
    inv ** 3 * t.start[k] + 3 * inv ** 2 * u * t.a[k] + 3 * inv * u ** 2 * t.b[k] + u ** 3 * t.end[k];
  return { x: pos('x'), y: pos('y') };
}
function turnPath(v, next, along = 0) {
  const l = lanes[v.edge],
    out = lanes[next],
    end = lanePoint(out, along),
    bend = along > 0 ? 8 : l.from === out.to ? 33 : 54;
  return {
    next,
    along,
    start: { x: v.x, y: v.y },
    a: v.turn
      ? { x: v.x + 18 * Math.cos(v.dir), y: v.y + 18 * Math.sin(v.dir) }
      : { x: v.x + bend * l.dx, y: v.y + bend * l.dy },
    b: { x: end.x - bend * out.dx, y: end.y - bend * out.dy },
    end,
    u: 0,
    length: Math.max(78, dist(v, end) + 18)
  };
}
function beginTurn(v, path) {
  v.turn = path;
  v.waitSince = null;
  v.next = null;
}
// The painted crossing ends 73 px from the junction centre. Keep the
// 25 px nose outside the stripes, plus room for a pedestrian's feet.
const stopBack = 30;
function yieldJunction(v, l) {
  const ahead = lanes[v.next];
  for (const o of cars) {
    if (o === v) continue;
    if (o.traffic && !o.dead) {
      if (o.turn && !o.turn.along && lanes[o.edge].to === l.to) return true;
      if (o.turn?.next === v.next && o.turn.along < 80) return true;
      if (
        !o.turn &&
        !o.yielding &&
        lanes[o.edge].to === l.to &&
        o.waitSince != null &&
        o.along >= lanes[o.edge].length - stopBack - 8 &&
        (o.waitSince < v.waitSince || (o.waitSince === v.waitSince && o.id < v.id))
      )
        return true;
    }
    if (dist(o, ahead) < 44 || (ahead.to !== l.from && !o.traffic && dist(o, junctions[l.to]) < 70))
      return true;
  }
  return false;
}
function advanceTraffic(v, dt, walkers = roadWalkers()) {
  const l = lanes[v.edge];
  let yielding = null;
  let travel = Infinity,
    target = (v.cruise * districts[blockId(v) % 5].traffic) / 100;
  if (!v.turn) {
    const left = l.length - v.along;
    let obstacle = null;
    for (const other of cars) {
      if (other === v || Math.abs(other.x - v.x) > 165 || Math.abs(other.y - v.y) > 165) continue;
      const x = other.x - v.x,
        y = other.y - v.y,
        forward = x * l.dx + y * l.dy;
      if (forward > 0 && forward < Math.min(left + 18, travel + 46) && Math.abs(x * l.dy - y * l.dx) < 39) {
        travel = forward - 46;
        obstacle = other;
      }
    }
    const crossing = walkerAhead(v, l, left, walkers);
    if (crossing && crossing.gap < travel) {
      travel = crossing.gap;
      yielding = crossing.person;
      obstacle = null;
    }
    if (left < 120) {
      v.waitSince ??= time;
      v.next ??= chooseExit(v);
      if (left <= stopBack + 1 && !yieldJunction(v, l)) {
        let plan = turnPath(v, v.next);
        const blocked = turnCrossing(plan, walkers);
        if (blocked) {
          yielding = blocked.person;
          plan = v.yielding >= 2.5 && alternateTurn(v, v.next, walkers);
          if (plan) v.replans = (v.replans || 0) + 1;
        }
        if (plan) beginTurn(v, plan);
      }
      if (!v.turn) {
        travel = Math.min(travel, Math.max(0, left - stopBack));
        target = Math.min(target, 64);
      }
    }
    if (obstacle && !obstacle.yielding && v.stopped >= 2.5 && !(v.complaintAt > time))
      driverComplaint(v, obstacle);
    if (v.stopped >= 4 && !v.turn) {
      // A safe gap can pass between route searches. Recheck clearance every
      // traffic tick, keeping the same braking distance for oncoming cars.
      const reverse = junctions[l.to].exits.find(i => lanes[i].to === l.from);
      const point = lanePoint(lanes[reverse], left);
      // On the opposite lane the merge point is at distance "left" from its start.
      // Once a car is past that point, only its tail needs to clear the turn.
      if (
        ((obstacle && (!obstacle.traffic || obstacle.dead) && left > 65) || (yielding && left > 1)) &&
        !turnCrossing(turnPath(v, reverse, left), walkers) &&
        !cars.some(o => {
          if (o === v) return false;
          const gap = dist(o, point);
          if (!o.traffic) return gap < 39;
          // A driver already committed to this exit needs the whole merge
          // zone even if its current edge is still inside the junction.
          if (o.turn?.next === reverse && Math.abs(o.turn.along - left) < 175) return true;
          if (o.edge !== reverse) return gap < 45;
          const passed = !o.turn && o.along > left;
          return gap < (passed ? 55 : 175);
        })
      ) {
        beginTurn(v, turnPath(v, reverse, left));
        v.destination = null;
        v.replans = (v.replans || 0) + 1;
      } else if (time - (v.replanAt ?? -10) > 2) {
        v.next =
          left <= stopBack + 1 && cars.some(o => !o.traffic && dist(o, junctions[l.to]) < 70)
            ? reverse
            : chooseExit(v);
        // Rerouting must not send a waiting car to the back of the junction queue.
        if (left > stopBack + 1) v.waitSince = null;
        v.replanAt = time;
        v.replans = (v.replans || 0) + 1;
      }
    }
  }
  if (v.turn) {
    target = 64;
    const crossing = turnCrossing(v.turn, walkers);
    travel = crossing?.gap ?? Infinity;
    yielding = crossing?.person;
    if (yielding && !v.turn.along && v.yielding >= 2.5 && v.stopped >= 2) {
      const plan = alternateTurn(v, v.turn.next, walkers);
      if (plan) {
        beginTurn(v, plan);
        v.replans = (v.replans || 0) + 1;
        travel = Infinity;
        yielding = null;
      }
    }
  }
  const desired = Math.min(target, Math.sqrt(2 * 135 * Math.max(0, travel)));
  v.braking = desired < v.speed - 1 || travel < 2;
  v.speed += clamp(desired - v.speed, -210 * dt, 105 * dt);
  let step = Math.max(0, Math.min(travel, v.speed * dt)),
    q;
  if (v.turn) {
    const t = v.turn,
      u = Math.min(1, t.u + step / t.length);
    q = turnPoint(t, u);
    if (cars.some(o => o !== v && dist(o, q) < 38 && dist(o, q) < dist(o, v))) step = 0;
    else {
      t.u = u;
      if (u === 1) {
        v.edge = t.next;
        v.along = t.along;
        v.turn = null;
      }
    }
  } else {
    v.along += step;
    q = lanePoint(l, v.along);
  }
  if (step > 0) {
    // End a curve aligned with the new lane. Keeping the last chord's
    // angle until the next step would sweep the tail over waiting feet.
    v.dir = v.turn ? ang(v, q) : Math.atan2(lanes[v.edge].dy, lanes[v.edge].dx);
    v.x = q.x;
    v.y = q.y;
  } else v.speed = 0;
  v.stopped = v.speed < 2 ? v.stopped + dt : 0;
  signalYield(v, yielding, dt);
}
function trafficTick(dt) {
  let active = 0;
  const walkers = roadWalkers();
  roadClock += dt;
  for (const v of cars) {
    if (v.pullOver) {
      if (time < v.pullOver.at) continue;
      v.dir = Math.PI / 2;
      v.y += Math.min(35 * dt, Math.max(0, v.pullOver.y - v.y));
      if (v.y >= v.pullOver.y) {
        v.eventLocked = false;
        v.hp = Math.max(v.hp, 50);
        v.dead = false;
        v.pullOver = null;
        v.dir = 0;
      }
      continue;
    }
    if (v.trial && v !== p.car) endDemo(v);
    if (v.service) {
      finishService(v);
      continue;
    }
    if (v.traffic) active++;
    if (v.dead) {
      // Public roadside repairs take time. Private, mission and work vehicles have their own recovery.
      if (v.traffic) {
        v.repairAt ??= time + 18;
        if (time >= v.repairAt) {
          v.dead = false;
          v.hp = 65;
          v.driver = 'npc';
          v.repairAt = null;
        }
      }
      continue;
    }
    if (v.traffic) {
      v.pending = (v.pending || 0) + dt;
      if (v.pending >= 0.16 || (!scene && dist(p, v) < 610)) {
        advanceTraffic(v, v.pending, walkers);
        v.pending = 0;
      }
    } else if (!scene || !v.police) carUpdate(v, dt);
  }
  if (roadClock >= 5) {
    roadClock %= 5;
    if (active < 21) spawnTraffic();
  }
}

function canDrive(v) {
  return (
    v.owned ||
    (member >= 0 && member === v.club && gangLevel(member) >= 1) ||
    v.owner === 'player' ||
    v.trial != null ||
    (v.permit === 'shift' && v === shift?.vehicle) ||
    (v.permit === 'dispatch' && v === mission?.vehicle)
  );
}

function nearCar() {
  if (scene) return null;
  // Passing traffic must not take the F key away from a permitted vehicle.
  let closest = null,
    permitted = null;
  let distance = 52,
    permittedDistance = distance;
  for (const v of cars) {
    if (v.dead || v.eventLocked || Math.abs(v.x - p.x) >= 52 || Math.abs(v.y - p.y) >= 52) continue;
    const d = dist(p, v);
    if (d < distance) {
      closest = v;
      distance = d;
    }
    if (d < permittedDistance && canDrive(v)) {
      permitted = v;
      permittedDistance = d;
    }
  }
  return closest?.traffic && permitted ? permitted : closest;
}

function enterExit() {
  if (mode !== 'play' || scene) return;
  if (p.car) {
    let v = p.car;
    const c = Math.cos(v.dir),
      sn = Math.sin(v.dir);
    // Step away from the same end of the car where we got in when there is room.
    const preferred = p.boardSide || 1;
    const ends = p.boardEnd ? [p.boardEnd, 0, -p.boardEnd] : [0, 35, -35];
    for (const side of [preferred, -preferred])
      for (const end of ends) {
        const offset = end ? 28 : 36;
        const x = v.x + end * c - side * offset * sn,
          y = v.y + end * sn + side * offset * c;
        const q = { x, y };
        if (!blocked(x, y, p.r) && !firstCover(q, q, v, footRadius)) {
          p.boardSide = 0;
          p.boardEnd = 0;
          p.x = x;
          p.y = y;
          p.car = null;
          clearControls();
          v.driver = null;
          v.traffic = false;
          v.speed = 0;
          endDemo(v);
          updateRide();
          updateStreetHud();
          return;
        }
      }
    feed('降りるスペースがない');
    return;
  }
  const v = nearCar();
  if (v) boardCar(v);
}

function boardCar(v) {
  const theft = !canDrive(v) && !v.stolen;
  if (theft) {
    const note = v.dealer != null ? '値札を調べると試乗できます。' : '';
    if (!confirm(note + 'この車の使用許可はありません。乗ると犯罪になります。続けますか？')) return;
  }
  if (p.kite) foldKite();
  p.seat = null;
  v.travelDir = v.dir;
  if (v.driver === 'npc' && theft) {
    let a = actor(v.x + Math.cos(v.dir + Math.PI / 2) * 30, v.y + Math.sin(v.dir + Math.PI / 2) * 30);
    if (!blocked(a.x, a.y, a.r)) {
      a.panic = 10;
      people.push(a);
    }
    crime(2, '車両強奪');
  } else if (theft) crime(1, '車両窃盗');
  if (theft) stats.stolen++;
  if (theft) v.stolen = true;
  const approach = (p.x - v.x) * Math.cos(v.dir) + (p.y - v.y) * Math.sin(v.dir);
  p.boardSide = (p.y - v.y) * Math.cos(v.dir) - (p.x - v.x) * Math.sin(v.dir) < 0 ? -1 : 1;
  p.boardEnd = Math.abs(approach) > 25 ? Math.sign(approach) * 35 : 0;
  delete v.yielding;
  v.driver = 'player';
  v.traffic = false;
  v.police = false;
  if (life.street.exhibit?.car === v.id) life.street.exhibit = null;
  p.evade = null;
  p.car = v;
  clearControls();
  p.x = v.x;
  p.y = v.y;
  p.reload = 0;
  updateStreetHud();
}

function garageFuelTarget() {
  let b = facilities.find(b => b.type === 'garage');
  if (!b) return null;
  if (p.car?.trial) return null;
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

function groundAt(q) {
  if (parks.some(b => q.x > b.x && q.y > b.y && q.x < b.x + b.w && q.y < b.y + b.h)) return 'grass';
  const x = q.x % S,
    y = q.y % S;
  return x >= 80 && x <= 520 && y >= 80 && y <= 520 ? 'paving' : 'road';
}
const handling = {
  相乗りクーペ: [320, 3.32, 338],
  送迎セダン: [267, 3.05, 328],
  荷役ワゴン: [225, 2.56, 271],
  バス: [185, 2.05, 236],
  配送車: [220, 2.42, 274],
  救急車: [285, 2.89, 328],
  タクシー: [310, 3.21, 338],
  sedan: [300, 3.08, 350]
};
// Sweep the painted body against a pedestrian's circle. A single centre radius
// overreached onto both pavements and missed the front corners during turns.
function struckByCar(a, v, lastX, lastY, lastDir) {
  const dx = v.x - lastX,
    dy = v.y - lastY;
  if (Math.abs(a.x - v.x) > 28 + a.r + Math.abs(dx) || Math.abs(a.y - v.y) > 28 + a.r + Math.abs(dy))
    return false;
  const angle = v.dir - lastDir;
  const steps = Math.max(1, Math.ceil((Math.hypot(dx, dy) + 28 * Math.abs(angle)) / 4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      dir = lastDir + t * angle;
    const x = a.x - lastX - t * dx,
      y = a.y - lastY - t * dy;
    const c = Math.cos(dir),
      s = Math.sin(dir);
    const side = Math.max(0, Math.abs(y * c - x * s) - 12);
    const end = Math.max(0, Math.abs(x * c + y * s) - 25);
    if (side * side + end * end < a.r * a.r) return true;
  }
  return false;
}

function carUpdate(v, dt) {
  if (v.dead) return;
  let player = v === p.car;
  const lastX = v.x,
    lastY = v.y,
    lastDir = v.dir;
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
    const { x: turn, y } = movementInput();
    const gas = v.fuel > 0 ? Math.max(0, -y) : 0;
    const back = v.fuel > 0 ? Math.max(0, y) : 0;
    const [power, steering, limit] = handling[v.kind] || handling.sedan;
    const condition = 0.62 + 0.38 * clamp(v.hp / 100, 0, 1);
    const surface = groundAt(v),
      traction = surface === 'grass' ? 0.56 : surface === 'paving' ? 0.86 : 1;
    const brake = keys.has('space') || v.trial?.left === 0;
    if (gas && !brake) v.speed += gas * power * condition * traction * dt;
    if (back && !brake)
      v.speed -=
        v.speed > 0 ? Math.min(v.speed, back * 460 * dt * traction) : back * power * 0.56 * dt * traction;
    v.speed *= Math.pow(brake ? 0.012 : gas || back ? 0.85 : 0.24, dt);
    if (brake && Math.abs(v.speed) < 4) v.speed = 0;
    const max = keys.has('shift') ? 55 : limit * condition * traction;
    if (v.speed > max) v.speed = Math.max(max, v.speed - dt * 340);
    v.speed = Math.max(-100, v.speed);
    if (v.trial && dt > 0) {
      // Slow to a stop within the test distance, also when driving in reverse.
      const limit = Math.min(Math.sqrt(2 * 420 * v.trial.left), v.trial.left / dt);
      v.speed = clamp(v.speed, -limit, limit);
    }
    const grip = clamp(1.15 - Math.abs(v.speed) / 700, 0.62, 1) * Math.sqrt(traction);
    v.steer = (v.steer || 0) + (turn - (v.steer || 0)) * Math.min(1, dt * 11);
    v.slip = brake && Math.abs(v.speed) > 44 && Math.abs(v.steer) > 0.28;
    v.dir +=
      v.steer *
      steering *
      dt *
      clamp(Math.abs(v.speed) / 52, 0, 1) *
      grip *
      Math.sign(v.speed) *
      (v.slip ? 1.72 : 1);
    v.travelDir ??= v.dir;
    v.travelDir += wrap(v.dir - v.travelDir) * (1 - Math.exp(-(v.slip ? 3.1 : 18) * traction * dt));
    v.braking = brake || (back > 0 && v.speed > 0);
    if (!v.fuel && !v.warned) {
      v.warned = true;
      feed('ガス欠 / [L] 車両・ロードサービス', true);
    }
    if (v.fuel) v.warned = false;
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
  } else {
    if (!v.speed) return;
    v.speed *= Math.pow(0.06, dt);
    if (Math.abs(v.speed) < 1) v.speed = 0;
  }
  if (Math.abs(v.speed) < 0.1) return;
  const heading = player ? v.travelDir : v.dir;
  let vx = Math.cos(heading) * v.speed * dt,
    vy = Math.sin(heading) * v.speed * dt;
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
      v.hit = time;
      if (shift?.vehicle === v && old > 85) shift.delays = (shift.delays || 0) + 1;
      feed('衝突 / 車両 HP ' + Math.max(0, Math.round(v.hp)), true);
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
    if (player) recordDrive(v, Math.hypot(vx, vy));
    v.x = nx;
    v.y = ny;
  }
  if (player) {
    p.x = v.x;
    p.y = v.y;
    p.dir = v.dir;
    if (old > 75)
      for (let a of people) {
        if (
          !a.dead &&
          !a.onBoard &&
          time - (a.lastVehicleHit ?? -100) > 1.2 &&
          struckByCar(a, v, lastX, lastY, lastDir)
        ) {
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
      endDemo(v);
      clearControls();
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

const services = {
  fuel: { cost: 35, delay: 5, label: '出張給油 +50%' },
  repair: { cost: 95, delay: 10, label: '応急復旧 HP 65' },
  tow: { cost: 65, delay: 12, label: '整備工場へレッカー搬送' }
};
function orderService(v, kind) {
  const item = services[kind];
  if (
    !item ||
    !cars.includes(v) ||
    !v.owned ||
    v.service ||
    Math.abs(v.speed) > 1 ||
    (v.driver && v !== p.car)
  )
    return false;
  if ((kind === 'fuel' && v.fuel >= 100) || (kind === 'repair' && v.hp >= 65 && !v.dead)) return false;
  if (!pay(item.cost)) return false;
  if (p.car === v) {
    p.car = null;
    clearControls();
    v.driver = null;
  }
  v.speed = 0;
  v.eventLocked = true;
  v.service = { kind, due: time + item.delay };
  feed(item.label + ' / 到着まで ' + item.delay + '秒');
  return true;
}
function finishService(v) {
  const job = v.service;
  if (time < job.due) return;
  if (job.kind === 'collection') return collectDemo(v);
  if (job.kind === 'tow' || job.kind === 'depot') {
    const base = job.target || facilities.find(b => b.type === 'garage').door;
    const spots = [0, 58, -58, 116, -116, 174, -174].map(dx => ({
      x: base.x + dx,
      y: base.y + (job.target ? 0 : 56)
    }));
    const q = spots.find(q => cityOutdoorFree(q.x, q.y, v.r) && !cars.some(o => v !== o && dist(q, o) < 48));
    if (!q) {
      job.due = time + 2;
      return;
    }
    Object.assign(v, q, { dir: 0, travelDir: 0, steer: 0 });
    if (job.kind === 'depot') v.stored = true;
    else {
      waypoint = { ...q };
      if (v.dead) {
        v.dead = false;
        v.hp = 5;
      }
    }
  } else if (job.kind === 'repair') {
    v.dead = false;
    v.hp = 65;
  } else v.fuel = Math.min(100, v.fuel + 50);
  v.eventLocked = !!v.stored;
  v.service = null;
  if (v.owned) feed('ロードサービス完了 / ' + services[job.kind].label);
}
function fleetMenu(add, button) {
  button('生活・資産に戻る', () => renderLife('overview'));
  const owned = cars.filter(v => v.owned);
  add('所有 ' + owned.length + '台 / 停車中に依頼できます。受付時に降車します。');
  for (const v of owned) {
    add(
      carLabel(v) +
        '　No.' +
        v.id +
        ' ・ ' +
        Math.round(dist(position(), v) / 3) +
        'm / ' +
        (v.dead ? '大破' : 'HP ' + Math.round(v.hp)) +
        ' / 燃料 ' +
        Math.round(v.fuel) +
        '%　／　走行 ' +
        ((v.mileage || 0) / 1000).toFixed(2) +
        ' km'
    );
    button('地図で追う', () => {
      waypoint = { x: v.x, y: v.y };
      closeLife();
    });
    if (v.usedFrom != null) {
      const lot = lotByBlock.get(v.usedFrom),
        place = placeByBlock.get(lot.host);
      button(lot.name + ' のメモ　' + place.name + ' へ', () => {
        waypoint = { x: place.x, y: place.y };
        closeLife();
      });
    }
    if (v.service) {
      add('作業中 / 残り ' + Math.ceil(v.service.due - time) + '秒');
      continue;
    }
    if (!v.dead && !scene && dist(p, v) < 85 && Math.abs(v.speed) < 1) {
      button('車体の色とラインを選ぶ', () => renderLife('paint', v));
    }
    for (const [kind, item] of Object.entries(services))
      button(
        item.label + ' / $' + item.cost + ' ・ ' + item.delay + '秒',
        () => {
          if (orderService(v, kind)) closeLife();
        },
        cash < item.cost ||
          Math.abs(v.speed) > 1 ||
          (kind === 'fuel' && v.fuel >= 100) ||
          (kind === 'repair' && v.hp >= 65 && !v.dead)
      );
    const price = v.dead ? 30 : Math.floor(70 + Math.max(0, v.hp) * 2);
    const label = (v.dead ? '廃車' : '売却') + ' +$' + price;
    button(
      label,
      () => {
        if (!v.driver && cars.includes(v) && confirm(label + ' で手放しますか？')) {
          cars = cars.filter(o => o !== v);
          cash += price;
          renderLife('fleet');
        }
      },
      !!v.driver
    );
  }
}

function paintMenu(v, add, button) {
  if (
    !v?.owned ||
    !cars.includes(v) ||
    v.service ||
    v.dead ||
    scene ||
    dist(v, p) > 85 ||
    Math.abs(v.speed) >= 1
  )
    return;
  $('lifeTitle').textContent = '車体のカスタマイズ';
  const paint = carPreview(v);
  add('所有車 No.' + v.id + '　塗装とラインの変更は無料です。');
  for (const [name, color] of [
    ['潮風', '#a4b6ac'],
    ['茜', '#e26d4b'],
    ['深海', '#366986'],
    ['山吹', '#e9b440'],
    ['すみれ', '#9b87c9']
  ]) {
    button(name, () => {
      v.color = color;
      paint();
    });
  }
  button('ラインの切替', () => {
    v.stripe = !v.stripe;
    paint();
  });
  button('仕上げて戻る', () => renderLife('fleet'));
}
