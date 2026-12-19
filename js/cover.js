'use strict';

// Clip a segment against the same rotated 50 × 24 body that drawCar paints.
// A fraction along the segment lets a moving shot hit the first car, independent of list order.
function carEntry(v, from, to, pad) {
  const c = Math.cos(v.dir),
    s = Math.sin(v.dir);
  const x = from.x - v.x,
    y = from.y - v.y;
  const dx = to.x - from.x,
    dy = to.y - from.y;
  let near = 0,
    far = 1;
  function clip(start, step, radius) {
    if (Math.abs(step) < 1e-8) return Math.abs(start) <= radius;
    const a = (-radius - start) / step,
      b = (radius - start) / step;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    return near <= far;
  }
  return clip(x * c + y * s, dx * c + dy * s, 25 + pad) && clip(y * c - x * s, dy * c - dx * s, 12 + pad)
    ? near
    : Infinity;
}

function firstCover(from, to, ignore = null, pad = 1) {
  if (scene) return null;
  const reach = 28 + pad * 1.5;
  const left = Math.min(from.x, to.x) - reach,
    right = Math.max(from.x, to.x) + reach;
  const top = Math.min(from.y, to.y) - reach,
    bottom = Math.max(from.y, to.y) + reach;
  let first = null;
  for (const v of cars) {
    if (v.dead || v === ignore || v.x < left || v.x > right || v.y < top || v.y > bottom) continue;
    const t = carEntry(v, from, to, pad);
    if (t < (first?.t ?? Infinity)) first = { v, t };
  }
  return first;
}

const footRadius = 5;
function footContact(v, x, y) {
  if (Math.abs(v.x - x) > 34 || Math.abs(v.y - y) > 34) return null;
  const c = Math.cos(v.dir),
    s = Math.sin(v.dir);
  const u = (x - v.x) * c + (y - v.y) * s,
    w = (y - v.y) * c - (x - v.x) * s;
  const nx = u - clamp(u, -25, 25),
    ny = w - clamp(w, -12, 12);
  const d = Math.hypot(nx, ny);
  if (d >= footRadius - 1e-6) return null;
  return { dx: nx * c - ny * s, dy: nx * s + ny * c, d };
}

// Slide along bodywork, including during a dodge. A car left over the
// player by a service call or a legacy save must never trap them inside it.
function moveOnFoot(dx, dy) {
  // Use the feet, not the shoulders. You can lean over a door to board.
  // Each step must stay shorter than the contact radius to avoid tunnelling.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (footRadius * 0.8)));
  for (let i = 0; i < steps; i++) {
    let x = p.x + dx / steps,
      y = p.y + dy / steps;
    if (!scene)
      for (const v of cars) {
        if (v.dead || (!v.traffic && (v.driver || Math.abs(v.speed) > 1))) continue;
        if (v.traffic && steppingIntoTurn(v, p, x, y)) {
          x = p.x;
          y = p.y;
          break;
        }
        const contact = footContact(v, x, y);
        if (!contact?.d) continue;
        const adjust = (footRadius - contact.d) / contact.d;
        x += contact.dx * adjust;
        y += contact.dy * adjust;
      }
    move(p, x - p.x, y - p.y);
  }
}

// Keep normal navigation independent of moving traffic. At close range, try a clear
// corner or a point along the side of this particular car before approaching again.
function aroundCar(a, target, car) {
  const c = Math.cos(car.dir),
    s = Math.sin(car.dir);
  let best,
    cost = Infinity;
  for (const x of [-44, 0, 44])
    for (const y of [-31, 0, 31]) {
      if (!x && !y) continue;
      const q = { x: car.x + x * c - y * s, y: car.y + x * s + y * c };
      const walk = dist(a, q);
      if (walk < 4 || blocked(q.x, q.y, a.r) || !los(a, q)) continue;
      const obstacle = firstCover(a, q, null, a.r - 1);
      if (obstacle && obstacle.t > 0) continue;
      const clear = los(q, target) && !firstCover(q, target, target === p ? p.car : null);
      const score = walk + dist(q, target) + (clear ? 0 : 150);
      if (score < cost) {
        best = q;
        cost = score;
      }
    }
  return best;
}

const aimDelay = 0.5;
function lineUpAttack(a, target, range, speed, dt) {
  const player = target === p;
  const tracking = a.sight && a.alertUntil > time;
  if (player) a.alertUntil = time + 0.32;
  else if (a.alertUntil) a.alertUntil = 0;
  const d = dist(a, target);
  const visible = los(a, target);
  const obstacle = visible && firstCover(a, target, player ? p.car : null);
  // Circle nearby cars during pursuit too, before the target comes into range.
  const screen = obstacle && (d <= range || d * obstacle.t < 65) ? obstacle : null;
  a.sight = d <= range && visible && !screen;
  if (!a.sight) {
    if (!screen) {
      a.flank = null;
      steer(a, target, speed, dt, true);
    } else {
      const v = screen.v;
      a.dir = ang(a, target);
      // A passing car can interrupt a shot, but it is not a stationary obstacle to circle.
      if (Math.abs(v.speed) > 18) {
        a.flank = null;
        return false;
      }
      if (a.flank?.carId !== v.id || dist(a, a.flank) < 4 || time >= a.flank.until) {
        const next = aroundCar(a, target, v);
        a.flank = next && { ...next, carId: v.id, until: time + 0.75 };
      }
      if (a.flank) steer(a, a.flank, speed, dt);
    }
    return false;
  }
  a.flank = null;
  a.dir = ang(a, target);
  if (player && !tracking) a.cool = Math.max(a.cool, aimDelay);
  return a.cool <= 0;
}

function hitCar(v, b, outdoors) {
  v.hp = Math.max(0, v.hp - b.damage * 0.4);
  const angle = Math.atan2(b.y - v.y, b.x - v.x) - v.dir;
  const r = dist(v, b);
  v.impact = { at: time, x: r * Math.cos(angle), y: r * Math.sin(angle) };
  if (outdoors && dist(v, p) < 360) streetSound('metal', v);
  if (v.hp === 0) {
    v.dead = true;
    v.speed = 0;
    v.driver = null;
    if (b.owner === 'p') spark(v.x, v.y, '#e5a16a', 20);
  }
}

// One path for player, police and street-event shots. Include the muzzle segment
// and the last fraction of a frame, so close cover works even at low frame rates.
function advanceShot(b, dt, hitActor, inside = scene) {
  const step = Math.min(b.life, dt);
  if (step <= 0) return;
  b.life -= step;
  b.px = b.x;
  b.py = b.y;
  const seconds = step + (b.muzzle || 0);
  b.muzzle = 0;
  const dx = b.vx * seconds,
    dy = b.vy * seconds;
  const screen = firstCover(b, { x: b.x + dx, y: b.y + dy }, p.car);
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
  for (let i = 1; i <= steps; i++) {
    const t = Math.min(i / steps, screen?.t ?? 1);
    b.x = b.px + dx * t;
    b.y = b.py + dy * t;
    if (blocked(b.x, b.y, 1)) {
      if (b.owner) spark(b.x, b.y, '#c5c4b2', 3);
    } else if (screen && t >= screen.t) hitCar(screen.v, b, !inside);
    else if (!hitActor(b, inside)) continue;
    b.life = 0;
    break;
  }
}
