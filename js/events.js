'use strict';

const eventTypes = [
  { id: 'clash', name: 'ギャング抗争', duration: 95 },
  { id: 'raid', name: '縄張り争い', duration: 105 },
  { id: 'robbery', name: 'ひったくり', duration: 75 },
  { id: 'breakdown', name: '故障車の救援', duration: 100 },
  { id: 'aid', name: '負傷者の救護', duration: 80 },
  { id: 'cargo', name: '落とし物の返却', duration: 110 }
];

let cityEvents = [],
  eventShots = [],
  territory = [],
  reputation = [],
  eventLog = [],
  eventNext = 0,
  eventSerial = 0,
  eventDeck = [],
  eventStats = {},
  eventClock = 0;

function cityInit() {
  gangInit();
  cityEvents = [];
  eventShots = [];
  territory = blocks.map(b => (b.i <= 1 ? 0 : b.i >= 3 ? 2 : 1));
  reputation = [0, 0, 0];
  eventLog = [];
  eventNext = 25;
  eventSerial = 0;
  eventDeck = ['breakdown', 'robbery', 'aid', 'cargo'];
  eventStats = { resolved: 0, helped: 0, wars: 0 };
  eventClock = 0;
  for (let i = 0; i < blocks.length; i += 2) {
    let b = blocks[i],
      route = blockRoute(b),
      q = route[0],
      a = cityActor(q, territory[i], 'patrol', null);
    a.route = route;
    a.idx = 1;
    a.blockIndex = i;
  }
}

function cityActor(q, faction, kind, e) {
  let a = actor(q.x, q.y, kind === 'patrol' || kind === 'fighter' ? 'gang' : 'event');
  a.cityKind = kind;
  a.faction = faction;
  a.eventId = e?.id ?? null;
  a.hp = kind === 'fighter' ? 85 : kind === 'patrol' ? 75 : 65;
  a.color =
    faction >= 0
      ? gangs[faction].color
      : kind === 'thief'
      ? '#c17b69'
      : kind === 'officer'
      ? '#79a8d5'
      : '#d8cba4';
  a.panic = 0;
  people.push(a);
  if (e) e.actors.push(a);
  return a;
}

function cityPoint(b) {
  return { x: b.i * S + 300, y: b.j * S + 96 };
}

function cityOutdoorFree(x, y, r = 15) {
  return (
    x > r &&
    y > r &&
    x < WW - r &&
    y < WH - r &&
    !buildings.some(a => {
      let dx = x - clamp(x, a.x, a.x + a.w),
        dy = y - clamp(y, a.y, a.y + a.h);
      return dx * dx + dy * dy < r * r;
    })
  );
}

function cityLog(s, bad = false, broadcast = true, eventId) {
  eventLog.unshift({ s, t: time, eventId });
  eventLog = eventLog.slice(0, 6);
  if (broadcast || hudFull) feed(s, bad);
}

function nextEventType() {
  if (!eventDeck.length) {
    eventDeck = eventTypes.map(t => t.id);
    for (let i = eventDeck.length - 1; i > 0; i--) {
      let j = Math.floor(rand(0, i + 1));
      [eventDeck[i], eventDeck[j]] = [eventDeck[j], eventDeck[i]];
    }
  }
  return eventDeck.shift();
}

function spawnCityEvent(type = nextEventType(), blockIndex = null) {
  let q8 = progress();
  if (life.truceUntil > dayNow() && ['clash', 'raid'].includes(type)) return null;
  let war8 = ['clash', 'raid'].includes(type);
  if (war8 && (time - q8.lastWar < 190 || (q8.warDay === dayNow() && q8.warCount >= 1))) return null;
  let t = eventTypes.find(t => t.id === type);
  if (!t || cityEvents.length >= 3) return null;
  // Local demand and safety influence the site, independently of the player's camera.
  const candidates = blocks
    .map((b, i) => ({ b, i, q: cityPoint(b) }))
    .filter(o => !cityEvents.some(e => e.block === o.i));
  let loc = candidates.find(o => o.i === blockIndex);
  if (blockIndex === null) {
    const weights = candidates.map(({ i }) => {
      const d = life.districts[i];
      if (war8 || type === 'robbery') return 110 - d.safety;
      if (type === 'breakdown') return trafficWeight(i);
      return 30 + d.trade;
    });
    let draw = rand(
      0,
      weights.reduce((a, b) => a + b, 0)
    );
    loc = candidates.find((o, i) => (draw -= weights[i]) <= 0);
  }
  if (!loc || cityEvents.some(e => e.block === loc.i)) return null;
  // Never create a breakdown on top of approaching traffic. Reuse a recovered local car.
  let stranded, breakdownPoint;
  if (type === 'breakdown') {
    stranded = cars.find(v => v.incidentBlock === loc.i && !v.driver && !v.stolen && !v.dead);
    breakdownPoint =
      stranded ||
      [20, 115, -85, -165, 180]
        .map(dx => ({ x: loc.q.x + dx, y: loc.q.y - 37 }))
        .find(q => !cars.some(v => dist(v, q) < 80) && (scene || dist(p, q) > 55));
    if (!breakdownPoint) return null;
  }
  let e = {
    id: ++eventSerial,
    type,
    name: t.name,
    block: loc.i,
    x: breakdownPoint ? breakdownPoint.x - 20 : loc.q.x,
    y: loc.q.y,
    remaining: t.duration,
    duration: t.duration,
    actors: [],
    contribution: [0, 0, 0],
    stage: 'active',
    reward: 0,
    vehicle: null,
    officers: false
  };
  cityEvents.push(e);
  life.incidents.unshift({ id: e.id, day: dayNow(), i: e.block, label: e.name });
  life.incidents.length = Math.min(20, life.incidents.length);
  eventStats.byType ??= {};
  eventStats.byType[type] = (eventStats.byType[type] || 0) + 1;
  if (war8) {
    q8.lastWar = time;
    if (q8.warDay !== dayNow()) {
      q8.warDay = dayNow();
      q8.warCount = 0;
    }
    q8.warCount++;
  }
  let q = (dx, dy = 0) => ({ x: e.x + dx, y: e.y + dy });
  if (type === 'clash' || type === 'raid') {
    e.defender = territory[e.block];
    let adjacent = blocks
      .map((b, i) => ({ b, i }))
      .filter(
        o => Math.abs(o.b.i - loc.b.i) + Math.abs(o.b.j - loc.b.j) === 1 && territory[o.i] !== e.defender
      );
    e.attacker = adjacent.length
      ? territory[choose(adjacent).i]
      : choose([0, 1, 2].filter(i => i !== e.defender));
    for (let i = 0; i < 4; i++) {
      cityActor(q(-130 + i * 15, -24 + (i % 2) * 40), e.attacker, 'fighter', e);
      cityActor(q(130 - i * 15, -24 + (i % 2) * 40), e.defender, 'fighter', e);
    }
    e.reward = 180;
    e.warmup = 18;
    cityLog(t.name + '：' + gangs[e.attacker].short + ' vs ' + gangs[e.defender].short, true, false, e.id);
  } else if (type === 'robbery') {
    e.victim = cityActor(q(-25), -1, 'victim', e);
    e.thief = cityActor(q(45), -1, 'thief', e);
    e.thief.route = blockRoute(loc.b);
    e.thief.idx = 1;
    e.stage = 'chase';
    e.reward = 100;
    cityLog('ひったくり発生：被害者を助けられます', false, false, e.id);
  } else if (type === 'breakdown') {
    e.vehicle = stranded;
    if (!e.vehicle) {
      e.vehicle = vehicle(e.x + 20, e.y - 37, 0, '#bdb18f');
      e.vehicle.incidentBlock = e.block;
      cars.push(e.vehicle);
    }
    e.vehicle.pullOver = null;
    e.vehicle.hp = 28;
    e.vehicle.eventLocked = true;
    e.victim = cityActor(q(-18), -1, 'victim', e);
    e.reward = 75;
    cityLog('故障車：立ち往生している運転手がいます', false, false, e.id);
  } else if (type === 'aid') {
    e.victim = cityActor(q(0), -1, 'injured', e);
    e.victim.hp = 18;
    e.reward = 90;
    cityLog('救護要請：負傷者がいます', false, false, e.id);
  } else {
    e.victim = cityActor(q(165), -1, 'victim', e);
    e.stage = 'pickup';
    e.reward = 65;
    cityLog('落とし物：持ち主に届けられます', false, false, e.id);
  }
  return e;
}

function changeRep(f, delta) {
  if (f >= 0) reputation[f] = clamp(reputation[f] + delta, -100, 100);
}

function finishCityEvent(e, success, reason, winner = null) {
  if (!cityEvents.includes(e)) return;
  let paid = 0;
  if (success) {
    eventStats.resolved++;
    if (e.community) {
      eventStats.community = (eventStats.community || 0) + 1;
    } else if (winner === null) {
      eventStats.helped++;
      paid = e.reward;
    } else {
      eventStats.wars++;
      if (e.type === 'raid' && winner === e.attacker) {
        territory[e.block] = winner;
        for (let a of people)
          if (a.cityKind === 'patrol' && a.blockIndex === e.block) {
            a.faction = winner;
            a.color = gangs[winner].color;
            a.angryUntil = 0;
          }
      }
      if (e.contribution[winner] > 0) {
        paid = e.reward + Math.min(120, Math.round(e.contribution[winner] * 0.35));
        changeRep(winner, 12);
      }
    }
  }
  gangWarResult(e, winner);
  if (winner === member && member >= 0 && e.contribution[winner] > 0) gangEarn(winner, 25);
  if (paid) {
    cash += paid;
    stats.earned += paid;
    cityLog(reason + ' / +$' + paid, false, true, e.id);
    tone('pickup');
  } else cityLog(reason, !success, dist(position(), e) < 260 || e.block === blockId(position()), e.id);
  const report = life.incidents.find(n => n.id === e.id);
  if (report) report.outcome = reason;
  else {
    // A v0.11 incident may have no linked article.
    life.incidents.unshift({ id: e.id, day: dayNow(), i: e.block, label: e.name, outcome: reason });
    life.incidents.length = Math.min(20, life.incidents.length);
  }
  if (success && e.dispatch?.caller) remember(e.dispatch.caller, '通報した現場に助けが来た');
  if (e.dispatch?.byPlayer) messageFrom('街の連絡窓口', quarterAt(e.block).name + '　' + reason);
  for (const a of people) {
    if (a.attention?.event === e.id) a.attention = null;
  }
  for (let a of e.actors) {
    a.working = false;
    a.onBoard = false;
    a.retireAt = time + (a.dead ? 16 : 5);
    a.cityKind = 'retiring';
  }
  if (e.vehicle) {
    e.vehicle.pullOver = { at: time + (success ? 1 : 12), y: e.y + 14 };
    if (success) e.vehicle.hp = 100;
  }
  cityEvents = cityEvents.filter(x => x !== e);
  for (const hook of onCityEventEnd) hook(e, success, reason, winner);
}

function eventPosition(e) {
  if (e.stage === 'pickup') return e.item || e;
  if (e.stage === 'courier') return e.courier;
  if (e.stage === 'transport' && shift?.eventId === e.id) return shift.vehicle;
  if (e.stage === 'chase') return e.thief;
  if (e.stage === 'return') return e.victim;
  return e;
}

function cityOptions() {
  if (scene || p.car) return [];
  let opts = [];
  for (let e of cityEvents) {
    if (!e.victim || e.victim.dead || e.stage === 'courier' || e.stage === 'transport') continue;
    if (e.stage === 'pickup') {
      opts.push({ ...eventPosition(e), kind: 'cityevent', ref: e, label: '落とし物を拾う' });
    } else if (e.type === 'robbery') {
      if (e.stage === 'chase')
        opts.push({
          x: e.thief.x,
          y: e.thief.y,
          kind: 'cityevent',
          ref: e,
          label: 'ひったくり犯から荷物を取り戻す'
        });
      else opts.push({ ...e.victim, kind: 'cityevent', ref: e, label: '被害者に荷物を返す' });
    } else if (e.type === 'breakdown')
      opts.push({ ...e.victim, kind: 'cityevent', ref: e, label: '故障車を応急修理する' });
    else if (e.type === 'aid')
      opts.push({ ...e.victim, kind: 'cityevent', ref: e, label: '負傷者を救護する' });
    else opts.push({ ...e.victim, kind: 'cityevent', ref: e, label: '持ち主に返す' });
  }
  return opts;
}

function cityInteract(e) {
  if (!cityEvents.includes(e) || e.victim?.dead || e.vehicle?.dead) return;
  if (e.type === 'robbery' && e.stage === 'chase') {
    e.stage = 'return';
    e.thief.cityKind = 'retiring';
    e.thief.retireAt = time + 4;
    cityLog('荷物を回収。被害者の元へ戻ろう');
    return;
  }
  if (e.stage === 'pickup') {
    e.stage = 'return';
    cityLog('落とし物を回収。持ち主の元へ');
    return;
  }
  if (e.stage === 'transport' || e.stage === 'courier') return;
  if (e.type === 'aid') e.victim.hp = 65;
  finishCityEvent(e, true, e.name + '：解決');
}

function cityPlayerHit(a, n) {
  if (!a.cityKind || a.dead) return;
  n = Math.min(a.hp, n);
  if (a.faction >= 0) {
    let e = cityEvents.find(e => e.id === a.eventId);
    changeRep(a.faction, -Math.max(2, Math.round(n * (a.faction === member ? 0.35 : 0.1))));
    if (a.faction === member) {
      cityLog('味方を攻撃：組織からの信頼が低下', true);
    }
    a.angryUntil = time + 25;
    if (e && (e.type === 'clash' || e.type === 'raid')) {
      let other = a.faction === e.attacker ? e.defender : e.attacker;
      e.contribution[other] += Math.min(a.hp, n);
      changeRep(other, Math.max(1, Math.round(n * 0.04)));
    }
  }
  if (a.cityKind === 'thief' && a.hp <= n) {
    let e = cityEvents.find(e => e.id === a.eventId);
    if (e && e.stage === 'chase') {
      e.stage = 'return';
      cityLog('荷物を回収。被害者の元へ戻ろう');
    }
  }
}

function cityShoot(a, target, indoors = false) {
  let dir = ang(a, target) + rand(-0.07, 0.07);
  eventShots.push({
    x: a.x + Math.cos(dir) * 16,
    y: a.y + Math.sin(dir) * 16,
    px: a.x,
    py: a.y,
    vx: Math.cos(dir) * 720,
    vy: Math.sin(dir) * 720,
    life: 0.65,
    source: a,
    damage: a.cityKind === 'officer' ? 17 : 13
  });
  for (let n of people)
    if (!n.dead && !n.cityKind && n.role === 'civil' && dist(n, a) < 160) {
      n.panic = Math.max(n.panic, 5);
      n.state = 'flee';
      n.fearPoint = { x: a.x, y: a.y };
      if (n.fearRefresh === undefined || n.fearRefresh < time) {
        n.target = null;
        n.fearRefresh = time + 1.5;
      }
    }
  if (!indoors && dist(a, p) < 550) {
    spark(a.x + Math.cos(dir) * 17, a.y + Math.sin(dir) * 17, '#f5d28a', 3);
    if (dist(a, p) < 360) tone('shot');
  }
}

function citySteer(a, q, s, dt, smart = false) {
  let d = dist(a, q);
  if (d < 3) return;
  if (smart) {
    steer(a, q, s, dt, true);
    return;
  }
  a.dir = ang(a, q);
  let dx = Math.cos(a.dir) * Math.min(d, s * dt),
    dy = Math.sin(a.dir) * Math.min(d, s * dt);
  if (cityOutdoorFree(a.x + dx, a.y, a.r)) a.x += dx;
  if (cityOutdoorFree(a.x, a.y + dy, a.r)) a.y += dy;
  a.step += s * dt;
}

function cityUpdate(dt) {
  eventClock += dt;
  eventNext -= dt;
  if (eventNext <= 0 && cityEvents.length < 3) {
    spawnCityEvent();
    eventNext = rand(55, 90);
  }
  let inside = scene;
  scene = null;
  try {
    for (let a of people) {
      if (!a.cityKind || a.dead) continue;
      a.cool -= dt;
      if (a.cityKind === 'retiring') {
        if (a.retireAt - time > 0) {
          a.retireTarget ||= { x: clamp(a.x + 90, 20, WW - 20), y: clamp(a.y - 120, 20, WH - 20) };
          citySteer(a, a.retireTarget, 65, dt);
        }
        continue;
      }
      if (a.cityKind === 'injured' || a.cityKind === 'victim') continue;
      let e = cityEvents.find(e => e.id === a.eventId);
      if (a.cityKind === 'thief') {
        if (a.route) {
          let q = a.route[a.idx];
          if (dist(a, q) < 15) {
            a.idx = (a.idx + 1) % a.route.length;
            q = a.route[a.idx];
          }
          citySteer(a, q, 108, dt, true);
        }
        continue;
      }
      let target = null;
      if (a.cityKind === 'fighter' || a.cityKind === 'officer') {
        let foes = (e?.actors || []).filter(
          b =>
            !b.dead &&
            b !== a &&
            (a.cityKind === 'officer'
              ? b.cityKind === 'fighter'
              : b.cityKind === 'officer' || (b.cityKind === 'fighter' && b.faction !== a.faction))
        );
        target = e?.warmup > 0 ? null : nearest(foes, 650, a);
      }
      let hostile =
        !inside &&
        a.faction >= 0 &&
        (a.angryUntil > time ||
          (a.faction !== member &&
            (reputation[a.faction] <= -30 ||
              (member >= 0 &&
                a.cityKind === 'fighter' &&
                e &&
                (e.attacker === member || e.defender === member))))) &&
        dist(a, p) < 340;
      if (hostile && (!target || dist(a, p) < dist(a, target))) target = p;
      if (target) {
        let d = dist(a, target);
        a.sight = d <= 155 && los(a, target);
        if (target === p) a.alertUntil = time + 0.32;
        if (!a.sight) citySteer(a, target, 87, dt, true);
        else {
          a.dir = ang(a, target);
          if (a.cool <= 0) {
            a.cool = rand(0.65, 1.35);
            cityShoot(a, target, !!inside);
          }
        }
      } else if (a.route) {
        let q = a.route[a.idx];
        if (dist(a, q) < 15) {
          a.idx = (a.idx + 1) % a.route.length;
          q = a.route[a.idx];
        }
        citySteer(a, q, 50, dt, true);
      }
    }
    for (let b of eventShots) {
      b.life -= dt;
      if (b.life <= 0) continue;
      b.px = b.x;
      b.py = b.y;
      let n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6));
      for (let i = 0; i < n; i++) {
        b.x += (b.vx * dt) / n;
        b.y += (b.vy * dt) / n;
        if (!cityOutdoorFree(b.x, b.y, 1)) {
          b.life = 0;
          break;
        }
        let a = people.find(
          a =>
            !a.dead &&
            !a.onBoard &&
            a !== b.source &&
            dist(a, b) < a.r + 1 &&
            !(a.faction >= 0 && a.faction === b.source.faction) &&
            !(a.cityKind === 'officer' && b.source.cityKind === 'officer')
        );
        if (a) {
          hurt(a, b.damage, false);
          b.life = 0;
          break;
        }
        if (
          !inside &&
          !(member >= 0 && b.source.faction === member && !(b.source.angryUntil > time)) &&
          dist(p, b) < (p.car ? 23 : p.r)
        ) {
          hurt(p, b.damage);
          b.life = 0;
          break;
        }
      }
    }
    eventShots = eventShots.filter(b => b.life > 0);
    for (let e of [...cityEvents]) {
      // The scene deadline is for pickup. A loaded patient travels on the medic's shift clock.
      if (e.stage === 'transport' && shift?.eventId === e.id && !e.victim.dead) {
        e.victim.x = shift.vehicle.x;
        e.victim.y = shift.vehicle.y;
        continue;
      }
      e.remaining -= dt;
      if (e.warmup > 0) e.warmup = Math.max(0, e.warmup - dt);
      if (e.type === 'raid' || e.type === 'clash') {
        let a = e.actors.filter(x => !x.dead && x.cityKind === 'fighter' && x.faction === e.attacker).length,
          d = e.actors.filter(x => !x.dead && x.cityKind === 'fighter' && x.faction === e.defender).length;
        if (!a || !d || e.remaining <= 0) {
          let win = a > d ? e.attacker : d > a ? e.defender : null;
          if (win === null) finishCityEvent(e, false, e.name + '：両勢力が撤退');
          else
            finishCityEvent(
              e,
              true,
              gangs[win].short +
                ' が' +
                (e.type === 'raid' && win === e.attacker ? '縄張りを奪取' : '抗争に勝利'),
              win
            );
          continue;
        }
        if (e.type === 'clash' && !e.officers && e.remaining < e.duration - 24) {
          e.officers = true;
          for (let i = 0; i < 2; i++) cityActor({ x: e.x - 30 + i * 60, y: e.y - 75 }, -1, 'officer', e);
          cityLog('抗争現場に警察が到着');
        }
      } else if (e.victim?.dead || e.vehicle?.dead) {
        finishCityEvent(e, false, e.name + '：救援できなかった');
      } else if (e.type === 'robbery' && e.stage === 'chase' && e.thief.dead) {
        dropParcel(e, e.thief);
      } else if (e.remaining <= 0) {
        finishCityEvent(e, false, e.name + '：現場は解散した');
      } else respondToIncident(e, dt);
    }
    people = people.filter(a => !a.retireAt || time < a.retireAt);
    if (eventClock > 12) {
      eventClock = 0;
      for (let i = 0; i < blocks.length; i += 2) {
        if (!people.some(a => a.cityKind === 'patrol' && a.blockIndex === i && !a.dead)) {
          let q = blockRoute(blocks[i])[0];
          if (dist(q, inside ? inside.b.door : p) > 350) {
            people = people.filter(a => !(a.cityKind === 'patrol' && a.blockIndex === i && a.dead));
            let a = cityActor(q, territory[i], 'patrol', null);
            a.blockIndex = i;
            a.route = blockRoute(blocks[i]);
            a.idx = 1;
          }
        }
      }
    }
  } finally {
    scene = inside;
  }
}

function tickEventQueue() {
  let q = life.queue.find(q => q.at <= time && !cityEvents.some(e => e.block === q.block));
  if (q && cityEvents.length < 3) {
    let e = spawnCityEvent(q.type, q.block);
    if (e) {
      life.queue = life.queue.filter(x => x !== q);
      cityLog(q.reason);
    }
  }
}
