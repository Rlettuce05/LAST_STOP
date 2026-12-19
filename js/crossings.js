'use strict';

function inStreet(a) {
  const x = a.x % S,
    y = a.y % S;
  return x < R || x > S - R || y < R || y > S - R;
}

// Leave room for the tail to swing out during a turn. A person already
// inside this margin can still step away, or walk parallel to the doors.
function steppingIntoTurn(v, a, x, y) {
  if (!v.turn || v.stopped || Math.abs(v.x - x) > 48 || Math.abs(v.y - y) > 48) return false;
  const c = Math.cos(v.dir),
    s = Math.sin(v.dir);
  const gap = (dx, dy) => Math.max(Math.abs(dx * c + dy * s) - 25, Math.abs(dy * c - dx * s) - 12);
  const after = gap(x - v.x, y - v.y);
  return after < 13 && after < gap(a.x - v.x, a.y - v.y) - 1e-6;
}

// If a vehicle is already side-on, let it clear the crossing instead of
// walking into its doors. Keep following the same route once it passes.
function waitForPass(a, dx, dy) {
  if (scene || !inStreet(a)) return false;
  const q = { x: a.x + dx, y: a.y + dy };
  for (const v of cars) {
    if (!v.traffic || v.dead || Math.abs(v.x - q.x) > 80 || Math.abs(v.y - q.y) > 80) continue;
    if (steppingIntoTurn(v, a, q.x, q.y)) return true;
    // A queue on the neighbouring lane can sit beside the crossing for
    // the whole turn. Walk past its stopped noses with normal foot clearance.
    let t = carEntry(v, a, q, v.stopped > 0.3 ? footRadius : 13);
    // A turning car can enter the waiting margin. Keep the feet outside
    // its actual panel while allowing an actor already inside to move away.
    if (t === 0) t = carEntry(v, a, q, footRadius);
    if (t > 0 && t <= 1) {
      a.dir = ang(a, v);
      // If driver and walker are facing each other they can both be
      // waiting. Step towards the nearer corner, then resume the route.
      if (v.stopped > 0.7) {
        const c = Math.cos(v.dir),
          s = Math.sin(v.dir);
        const side = Math.sign((a.y - v.y) * c - (a.x - v.x) * s) || 1;
        const step = Math.min(15, Math.hypot(dx, dy));
        // A walker caught between opposing queues may hit a door of a
        // second car whose driver is waiting for the first. Follow that
        // side to the nearest end, instead of stepping back into the road.
        const along = (a.x - v.x) * c + (a.y - v.y) * s;
        const end = Math.sign(along) || 1;
        let detour =
          !v.yielding && Math.abs(along + t * (dx * c + dy * s)) < 25 + footRadius - 1e-6
            ? { x: a.x + c * end * step, y: a.y + s * end * step }
            : { x: a.x - s * side * step, y: a.y + c * side * step };
        if (firstCover(a, detour, v, footRadius)) {
          // Two noses can leave a diagonal way out while neither side is
          // clear. Try the forward diagonals without cutting either corner.
          const heading = Math.atan2(dy, dx);
          for (const sign of [-1, 1]) {
            const angle = heading + (sign * Math.PI) / 4;
            const q = { x: a.x + step * Math.cos(angle), y: a.y + step * Math.sin(angle) };
            if (!blocked(q.x, q.y, a.r) && !firstCover(a, q, null, footRadius)) {
              detour = q;
              break;
            }
          }
        }
        if (!blocked(detour.x, detour.y, a.r) && !firstCover(a, detour, v, footRadius)) {
          a.dir = ang(a, detour);
          a.x = detour.x;
          a.y = detour.y;
          a.step += step;
        }
      }
      return true;
    }
  }
  return false;
}

// The pavement paths are 94 px from the road centre. Share one short list
// across all drivers, including when the player is inside a building.
function roadWalkers() {
  const walkers = [];
  if (!scene && !p.car && inStreet(p)) walkers.push(p);
  for (const a of people) {
    if (!a.dead && !a.onBoard && inStreet(a)) walkers.push(a);
  }
  return walkers;
}

// The centre line is 24 px from either lane. An actor there must not
// block every possible exit once the driver reaches the stop line.
const crossingWidth = 23;
function walkerAhead(v, lane, left, walkers) {
  let nearest = null,
    limit = Math.min(146, left + 48);
  for (const a of walkers) {
    const x = a.x - v.x,
      y = a.y - v.y;
    if (Math.abs(x) > 150 || Math.abs(y) > 150) continue;
    const forward = x * lane.dx + y * lane.dy;
    if (forward <= 0 || forward >= limit) continue;
    const across = y * lane.dx - x * lane.dy;
    if (forward < 25 && Math.abs(across) >= 17 - 1e-5) continue;
    if (Math.abs(across) >= crossingWidth) {
      // Start braking before a running player enters the lane.
      if (a !== p || Math.abs(across) > 63) continue;
      const { x: dx, y: dy, walk } = movementInput();
      if ((dy * lane.dx - dx * lane.dy) * Math.sign(across) * walk >= 0) continue;
    }
    nearest = a;
    limit = forward;
  }
  return nearest && { person: nearest, gap: Math.max(0, limit - 46) };
}

// Follow the actual Bezier curve, including the nose swinging across the
// outgoing zebra stripes. Distances here use the same parameter as advanceTraffic.
function turnCrossing(t, walkers) {
  if (!walkers.length) return null;
  // Reserve a little more room at the stop line than while already
  // turning, so changing the sampling origin cannot strand a driver mid-turn.
  const planning = t.u === 0 && !t.along;
  const radius = planning ? 42 : 36,
    width = planning ? crossingWidth : crossingWidth - 1;
  let gap = Infinity,
    person = null;
  for (const a of walkers) {
    if (Math.abs(a.x - t.start.x) > 250 || Math.abs(a.y - t.start.y) > 250) continue;
    const remaining = (1 - t.u) * t.length;
    let last = turnPoint(t, t.u);
    for (let step = 6; step < gap + 6; step += 6) {
      const q = turnPoint(t, Math.min(1, t.u + step / t.length));
      const dx = q.x - last.x,
        dy = q.y - last.y,
        d = Math.hypot(dx, dy);
      const x = a.x - last.x,
        y = a.y - last.y;
      const front = x * dx + y * dy,
        side = Math.abs(x * dy - y * dx);
      if (
        d > 0 &&
        x * x + y * y < radius * radius &&
        front > 0 &&
        side < width * d &&
        (front > 25 * d || side < 16.99 * d)
      ) {
        gap = step - 6;
        person = a;
        break;
      }
      if (step >= remaining) break;
      last = q;
    }
  }
  return person && { person, gap };
}

function alternateTurn(v, next, walkers) {
  const incoming = lanes[v.edge];
  let best = null,
    cost = Infinity;
  for (const edge of junctions[incoming.to].exits) {
    if (edge === next) continue;
    const plan = turnPath(v, edge);
    if (turnCrossing(plan, walkers)) continue;
    if (cars.some(o => o !== v && dist(o, plan.end) < 50)) continue;
    const price = plan.length + (lanes[edge].to === incoming.from ? 200 : 0);
    if (price < cost) {
      best = plan;
      cost = price;
    }
  }
  return best;
}

function signalYield(v, walker, dt) {
  if (!walker) {
    if (v.yielding) delete v.yielding;
    return;
  }
  v.yielding = (v.yielding || 0) + dt;
  if (v.speed > 4 || v.yielding < 0.25 || v.crossTalk > time || scene || dist(v, p) > 255) return;
  v.crossTalk = time + 14;
  if (!(v.speech?.until > time)) talkBubble(v, ['どうぞ。', '先に渡って。', 'お先に！'][v.id % 3], 1.7);
  if (walker !== p && !walker.panic && walker.residentId && !walker.chat && !(walker.speech?.until > time)) {
    walker.thankedAt = time;
    if (walker.id % 2) talkBubble(walker, 'ありがとう！', 1.4);
  }
}
