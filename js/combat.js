'use strict';

function spark(x, y, c, n = 8) {
  for (let i = 0; i < n; i++) {
    let a = rand(0, TAU),
      v = rand(30, 140);
    fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.15, 0.45), max: 0.45, c });
  }
}

function applyActorDamage(a, n, byPlayer = false) {
  if (a.dead) return;
  if (a === p) {
    if (p.car && p.car.hp > 0) n *= 0.35;
    p.hp = Math.max(0, p.hp - n);
    p.hurt = 0.2;
    shake = 4;
    if (p.hp <= 0) death();
    return;
  }
  if (byPlayer) cityPlayerHit(a, n);
  a.hp -= n;
  a.struckAt = time;
  a.panic = 9;
  a.state = 'flee';
  spark(a.x, a.y, '#c3b5a1', 4);
  if (a.hp <= 0) {
    a.dead = true;
    a.state = 'dead';
    if (byPlayer) {
      stats.kills++;
      crime(a.role === 'cop' ? 3 : 2, a.role === 'cop' ? '警察官を殺害' : 'NPCを殺害');
    }
    if (a.role !== 'cop' && randomUnit() < 0.7)
      worldDrops().push({ x: a.x, y: a.y, n: Math.floor(rand(12, 80)), kind: 'money', illicit: byPlayer });
  } else if (byPlayer) crime(a.role === 'cop' ? 3 : 1);
}

function fire(a, dir, owner, damage = 28, spread = 0) {
  let a2 = dir + rand(-spread, spread),
    x = a.x + Math.cos(a2) * 17,
    y = a.y + Math.sin(a2) * 17;
  bullets.push({
    x: a.x,
    y: a.y,
    px: a.x,
    py: a.y,
    muzzle: 17 / 870,
    vx: Math.cos(a2) * 870,
    vy: Math.sin(a2) * 870,
    life: 0.65,
    owner,
    damage
  });
  spark(x, y, '#f5d28a', 4);
}

function hitLocalActor(b) {
  if (b.owner === 'p') {
    const a = worldPeople().find(a => !a.dead && !a.onBoard && dist(a, b) < a.r + 2);
    if (!a) return false;
    hurt(a, b.damage, true);
  } else {
    if (dist(p, b) >= (p.car ? 23 : p.r)) return false;
    hurt(p, b.damage);
  }
  return true;
}

function shotSpread() {
  return p.weapon === 3 ? 0.22 : 0.022;
}

function clearShot(target, list) {
  const length = dist(p, target);
  if (length < 5) return false;
  const dx = (target.x - p.x) / length,
    dy = (target.y - p.y) / length;
  const spread = Math.tan(shotSpread());
  // Check the whole firing cone, including pellets that could pass the target.
  function inPath(a, radius, limit) {
    if (a.dead || a.onBoard || a === target) return false;
    const x = a.x - p.x,
      y = a.y - p.y;
    const along = x * dx + y * dy;
    if (along + radius < 0 || along - radius > limit) return false;
    return Math.abs(x * dy - y * dx) <= radius + Math.max(0, along) * spread;
  }
  if (firstCover(p, target, null, 1 + length * spread)) return false;
  return !list.some(a => inPath(a, a.r + 2, p.weapon === 3 ? 585 : length) && los(p, a));
}

function assistAttack(first = false) {
  if (p.car || p.evade) return false;
  if (!first && (p.cool > 0 || p.reload > 0)) return true;
  const list = worldPeople();
  const target = nearest(
    list.filter(
      a =>
        !a.dead &&
        !a.onBoard &&
        a.alertUntil > time &&
        a.sight &&
        (a.role !== 'cop' || wanted) &&
        (member < 0 || a.faction !== member) &&
        (!life.company || a.residentId !== life.company.id) &&
        dist(p, a) < (p.weapon === 1 ? 45 : 240) &&
        los(p, a) &&
        (p.weapon === 1 ? !firstCover(p, a) : clearShot(a, list))
    )
  );
  if (!target) {
    if (first) feed('自動で狙える敵がいません。街をタップして直接狙えます。');
    return false;
  }
  mouse.active = false;
  p.dir = ang(p, target);
  p.seat = null;
  attack(target);
  return true;
}

function attack(target = null) {
  if (mode !== 'play' || p.car || p.kite || p.cool > 0 || p.reload > 0) return;
  p.attackAt = time;
  if (p.weapon === 1) {
    p.cool = 0.37;
    const a =
      target ||
      nearest(
        worldPeople().filter(
          a =>
            !a.dead &&
            !a.onBoard &&
            Math.abs(wrap(ang(p, a) - p.dir)) < 1.15 &&
            los(p, a) &&
            !firstCover(p, a)
        ),
        45
      );
    if (a) {
      hurt(a, 24, true);
      tone('hit');
    }
    return;
  }
  let shotgun = p.weapon === 3,
    k = shotgun ? 'shotAmmo' : 'ammo';
  if (!p[k]) {
    reload();
    return;
  }
  p[k]--;
  p.cool = shotgun ? 0.7 : 0.23;
  for (let i = 0; i < (shotgun ? 6 : 1); i++) fire(p, p.dir, 'p', shotgun ? 15 : 34, shotSpread());
  crime(1, wanted ? '' : '銃声が響いた');
  tone('shot');
  shake = shotgun ? 6 : 2;
}

function reload() {
  if (p.weapon === 1 || p.reload > 0 || p.car) return;
  let shot = p.weapon === 3;
  if (p[shot ? 'shotAmmo' : 'ammo'] < (shot ? 6 : 12) && p[shot ? 'shotReserve' : 'reserve'] > 0)
    p.reload = shot ? 1.5 : 1;
}

function equip(n) {
  if (n === 3 && !p.hasShot) {
    feed('散弾銃は武器店で購入できます。');
    return;
  }
  if (p.kite && n !== 1) foldKite();
  if (p.weapon !== n) stopAttack();
  p.weapon = n;
  p.reload = 0;
}

let impactFlash = 0;

function tickImpact(dt) {
  impactFlash = Math.max(0, impactFlash - dt);
}

function evade() {
  if (mode !== 'play' || p.car || time < p.evadeUntil) return;
  if (p.kite) foldKite();
  const { x, y } = movementInput();
  p.seat = null;
  p.evade = { dir: x || y ? Math.atan2(y, x) : p.dir + Math.PI, left: 0.2 };
  p.evadeUntil = time + 1.25;
  stopAttack();
  streetSound('step', p);
}
function stepEvade(dt) {
  const dash = p.evade;
  const step = Math.min(dt, dash.left),
    length = 315 * step;
  const x = p.x,
    y = p.y;
  moveOnFoot(Math.cos(dash.dir) * length, Math.sin(dash.dir) * length);
  const advance = Math.hypot(p.x - x, p.y - y);
  p.moving = advance > 0;
  p.running = true;
  p.step += advance;
  dash.left -= step;
  if (dash.left < 0.0001 || !advance) p.evade = null;
}
function pressAttack() {
  if (mode !== 'play' || p.car || p.evade) return;
  if (mouse.active)
    p.dir = Math.atan2(cam.y + (mouse.y - Vh / 2) / zoom - p.y, cam.x + (mouse.x - Vw / 2) / zoom - p.x);
  p.seat = null;
  attack();
}
