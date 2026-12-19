'use strict';

// A stand, one organiser and two neighbours. Coordinates are on the same block as the HQ.
// Persist only the programme and what people did, never live references to pedestrians.
const fairSites = [
  {
    x: 132,
    y: 478,
    name: '高架下の音楽室',
    near: '時計屋の西、マートの前',
    action: '空き缶ドラムを叩く',
    spots: [
      [32, 5],
      [-27, 14],
      [26, 30]
    ],
    welcome: ['空き缶と木箱で一曲、どう？', '時計の針と同じテンポだね。', 'その箱、僕が運んだやつ！'],
    memory: '空き缶ドラムで一緒に演奏した'
  },
  {
    x: 1620,
    y: 445,
    name: '丘の夜市',
    near: '凧の丘の東側',
    action: '夜市で提灯を飾る',
    spots: [
      [-34, 3],
      [34, 12],
      [-32, 33]
    ],
    welcome: [
      '夜市の明かり、ひとつ作っていかない？',
      '凧の骨を曲げて輪にするんだよ。',
      '丘からなら百貨店まで見えるよ。'
    ],
    memory: '夜市で一緒に提灯を飾った'
  },
  {
    x: 2560,
    y: 1676,
    name: '港の共同食堂',
    near: '潮見埠頭の西、倉庫前',
    action: '共同食堂の大鍋をのぞく',
    spots: [
      [-27, 6],
      [62, 22],
      [98, 22]
    ],
    welcome: [
      '大鍋いっぱいのあら汁だ。冷めないうちに！',
      '夜勤の人の分、まだあるかな。',
      '荷下ろしの後は、お腹が空くな。'
    ],
    memory: '共同食堂であら汁を運んでくれた'
  }
];
const fairPeople = new Map();
for (const [f, site] of fairSites.entries()) {
  site.spots.forEach(([x, y], slot) => {
    const id = 'street-' + (clubs[f].residents[0] + slot);
    fairPeople.set(id, { f, slot, id, x: site.x + x, y: site.y + y });
  });
}
const lanterns = [
  ['赤い凧', '#fc796c', 'これなら高い空でも見えるね。'],
  ['港の魚', '#72ded9', '魚が空を泳いでる！'],
  ['観覧車', '#ffd267', '百貨店の屋上とおそろいだね。']
];
function fairAt(f) {
  const fair = life.street?.fairs?.[f];
  return fair && careerNow() < fair.closes ? fair : null;
}
function fairHours(fair) {
  return careerNow() < fair.opens ? careerTime(fair.opens) + ' 開始' : careerTime(fair.closes) + ' まで';
}
function scheduleFair(f, opens, closes) {
  const fair = { f, opens, closes, visits: [], shared: [], lanterns: [] };
  life.street.fairs ??= [];
  life.street.fairs[f] = fair;
  return fair;
}
function restoreFairs() {
  const receipt = life.communityDay;
  // Earlier builds drew a row of lights until midnight. Honour that remaining time once.
  if (!life.street.fairs && receipt?.day === dayNow() && fairSites[receipt.f])
    scheduleFair(receipt.f, careerNow(), (receipt.day + 1) * 1440);
}
function mayFundFair(f) {
  return (
    member === f &&
    gangLevel(f) >= 2 &&
    emp.policyDay[f] !== dayNow() &&
    emp.gangFunds[f] >= 100 &&
    !fairAt(f)
  );
}
function fundFair(f) {
  if (!mayFundFair(f) || scene || p.car || dist(p, gangHQ[f]) >= 56) return;
  const club = clubs[f],
    site = fairSites[f],
    i = blockId(gangHQ[f]),
    now = careerNow();
  const opens = gathering(f) ? now : now + ((club.hours[0] * 60 - minuteOfDay() + 1440) % 1440);
  emp.gangFunds[f] -= 100;
  emp.policyDay[f] = dayNow();
  districtImpact(i, ...club.effects);
  life.communityDay = { i, day: dayNow(), f };
  const fair = scheduleFair(f, opens, opens + 360);
  cityLog(gangs[f].short + '　' + club.cause, false, false);
  for (const a of people)
    if (a.club === f && !a.dead) remember(a.residentId, site.name + 'の開催を支えた', 3);
  messageFrom(
    gangs[f].short,
    site.near + 'で「' + site.name + '」。' + fairHours(fair) + '。場所は街のニュースに載せておいたよ。'
  );
}
function fairNotice(f, desc, add) {
  const fair = fairAt(f),
    site = fairSites[f];
  if (!fair) return;
  desc.textContent += '　' + site.name + '　' + site.near + '　' + fairHours(fair);
  add(site.name + ' を地図に記す', () => {
    waypoint = { x: site.x, y: site.y };
    gangClose();
  });
}

// A visitor can still run for cover, help a bystander, catch a bus or leave with the player.
function fairRole(a) {
  if (!life.street.fairs) return;
  const role = fairPeople.get(a.residentId);
  if (!role) return;
  const fair = fairAt(role.f);
  if (fair && careerNow() >= fair.opens) return role;
}
function atFair(a, role) {
  return a && availableWitness(a) && !a.chat && !a.commute && !waitingForBus(a) && dist(a, role) < 8;
}
function guestsAt(fair) {
  const list = [];
  for (const role of fairPeople.values()) {
    if (role.f !== fair.f || fair.visits[role.slot] == null) continue;
    const a = contactActor(role.id);
    if (atFair(a, role)) list.push({ a, slot: role.slot });
  }
  return list;
}
function fairStep(a, dt) {
  const role = fairRole(a);
  if (!role || a.chat || !availableWitness(a)) return false;
  const { f, slot } = role,
    site = fairSites[f],
    fair = fairAt(f);
  if (a.routine && a.routine.until) Object.assign(a.routine, { until: 0, pose: 'walk' });
  a.atClub = false;
  if (f === 2 && slot && fair.collect?.slot === slot) {
    collectSoup(a, role, fair, dt);
    return true;
  }
  if (dist(a, role) > 5) {
    steer(a, role, 72, dt, true);
    return true;
  }
  a.dir = ang(a, f === 2 && slot ? { x: site.x + 80, y: site.y } : site);
  if (fair.visits[slot] == null) {
    fair.visits[slot] = time;
    if (!(a.speech?.until > time)) talkBubble(a, site.welcome[slot]);
    if (f === 1) fair.lanterns.push(slot);
  }
  return true;
}
function fairMemory(fair, a) {
  if (fair.shared.includes(a.residentId)) return;
  fair.shared.push(a.residentId);
  const r = life.residents[a.residentId];
  r.met = Math.max(1, r.met);
  remember(a.residentId, fairSites[fair.f].memory);
}
function drumBeat(fair, byPlayer) {
  if (fair.player && time - fair.beat < 0.28) return;
  fair.beat = time;
  fair.nextBeat = 0;
  fair.player = byPlayer;
  if (byPlayer) streetSound('drum', fairSites[0]);
}
function drumTick(fair) {
  if (fair.beat == null || time - fair.beat > 12) {
    if (guestsAt(fair).length) drumBeat(fair, false);
    return;
  }
  const k = fair.nextBeat;
  if (k >= 3 || time - fair.beat < (k + 1) * 0.38) return;
  fair.nextBeat++;
  const hit = guestsAt(fair).find(g => g.slot === k);
  if (!hit) return;
  fair.hits ??= [];
  fair.hits[k] = time;
  streetSound(['can', 'drum', 'metal'][k], hit.a);
  if (fair.player && !scene && dist(p, fairSites[0]) < 100) {
    fairMemory(fair, hit.a);
    if (k === 0 && !(fair.cheer > time)) {
      talkBubble(hit.a, 'いいね、次はそっちの番！', 2.4);
      fair.cheer = time + 9;
    }
  }
}
function soupGuests(fair) {
  return guestsAt(fair).filter(g => g.slot && !fair.fed?.includes(g.slot) && fair.collect?.slot !== g.slot);
}
function dishOut(fair, guest, helped) {
  fair.fed ??= [];
  fair.fed.push(guest.slot);
  if (helped) {
    delete fair.bowl;
    fairMemory(fair, guest.a);
    talkBubble(guest.a, guest.slot === 1 ? 'ありがとう。手まで温まる。' : 'おお、具が山盛りだ！');
  } else talkBubble(guest.a, 'いただきます。自分でよそってきたよ。');
  streetSound('metal', guest.a);
}
// People who have waited long enough take turns walking to the pot and back.
function collectSoup(a, role, fair, dt) {
  const trip = fair.collect,
    site = fairSites[2];
  const target = trip.full ? role : { x: site.x + 15, y: site.y + 18 };
  if (dist(a, target) > 5) steer(a, target, 64, dt, true);
  else if (!trip.full) {
    trip.full = true;
    streetSound('metal', site);
  } else {
    dishOut(fair, { a, slot: role.slot }, false);
    delete fair.collect;
  }
}
function carryingSoup() {
  const fair = fairAt(2);
  return (
    fair?.bowl > time &&
    !scene &&
    !p.car &&
    !p.seat &&
    !p.kite &&
    mode !== 'dead' &&
    dist(p, fairSites[2]) < 200
  );
}
function fairTick() {
  const fairs = life.street.fairs;
  if (!fairs) return;
  for (const fair of fairs) {
    if (!fair || careerNow() < fair.opens) continue;
    if (careerNow() >= fair.closes) {
      fairs[fair.f] = null;
      cityLog(fairSites[fair.f].name + ' が店じまい。', false, false);
      continue;
    }
    if (fair.f === 0) drumTick(fair);
    if (fair.f !== 2) continue;
    if (fair.bowl && (!carryingSoup() || !soupGuests(fair).length)) {
      if (mode === 'play' && !scene && !p.car && dist(p, fairSites[2]) < 200)
        feed('お椀を鍋のそばに戻した。');
      delete fair.bowl;
    }
    if (fair.collect) {
      const a = contactActor(fair.collect.id);
      if (!a || !availableWitness(a) || a.commute || waitingForBus(a)) delete fair.collect;
    }
    if (fair.bowl || fair.collect || (fair.nextMeal ?? 0) > time) continue;
    fair.nextMeal = time + 1;
    const guest = soupGuests(fair).find(g => time - fair.visits[g.slot] > 32 + g.slot * 10);
    if (guest) fair.collect = { slot: guest.slot, id: guest.a.residentId };
  }
}

function fairOptions() {
  const opts = [];
  if (!life.street.fairs || p.seat) return opts;
  for (const [f, site] of fairSites.entries()) {
    const fair = fairAt(f);
    if (!fair || careerNow() < fair.opens || dist(p, site) > 175) continue;
    if (f === 2 && carryingSoup()) {
      for (const { a, slot } of soupGuests(fair))
        if (dist(a, p) < 42)
          opts.push({
            x: a.x,
            y: a.y,
            kind: 'fair',
            f,
            slot,
            label: life.residents[a.residentId].name + ' にあら汁を渡す'
          });
    }
    if (dist(p, site) < 48) opts.push({ x: site.x, y: site.y, kind: 'fair', f, label: site.action });
  }
  return opts;
}
function useFair(action) {
  const { f, slot } = action,
    fair = fairAt(f);
  if (!fair || scene || p.car || p.seat || p.kite || careerNow() < fair.opens) return;
  if (f === 2 && slot) {
    const guest = soupGuests(fair).find(g => g.slot === slot);
    if (guest && carryingSoup() && dist(p, guest.a) < 42) dishOut(fair, guest, true);
    return;
  }
  if (dist(p, fairSites[f]) >= 48) return;
  if (f === 0) drumBeat(fair, true);
  else openLife('fair', fair);
}
function fairPanel(fair, add, button) {
  const f = fair.f,
    site = fairSites[f];
  $('lifeTitle').textContent = site.name;
  add(site.near + '　／　' + fairHours(fair), 'muted');
  const choose = (text, action, off = false) =>
    button(
      text,
      () => {
        if (mode !== 'life' || lifeTab !== 'fair' || fairAt(f) !== fair || dist(p, site) >= 48) return;
        closeLife();
        action();
      },
      off
    );
  if (f === 1) {
    add('染めた紙を竹の輪に貼って、丘に渡した綱につるそう。明かりは閉店まで残る。');
    if (fair.pattern != null) add('飾った提灯　' + lanterns[fair.pattern][0]);
    for (const [i, [name, , line]] of lanterns.entries())
      choose(
        name + 'の提灯を飾る',
        () => {
          fair.pattern = i;
          fair.lit = time;
          streetSound('bell', site);
          const guests = guestsAt(fair);
          for (const { a } of guests) fairMemory(fair, a);
          if (guests.length) talkBubble(guests[i % guests.length].a, line);
        },
        fair.pattern === i
      );
    return;
  }
  const waiting = soupGuests(fair);
  add(
    waiting.length
      ? '東の長机で湯気の印が出ている人に、20秒以内にあら汁を届けよう。相手のそばで「調べる」と渡せます。'
      : '今は配膳を待っている人はいません。'
  );
  if (carryingSoup()) choose('お椀を鍋のそばに戻す', () => delete fair.bowl);
  else
    choose(
      'あら汁を運ぶ',
      () => {
        fair.bowl = time + 20;
        streetSound('metal', site);
      },
      !waiting.length
    );
  choose(
    fair.ate ? 'ごちそうさま' : '自分も一杯いただく　満腹 +18',
    () => {
      fair.ate = true;
      career.hunger = Math.min(100, career.hunger + 18);
      streetSound('bell', site);
      together('soup', '港であら汁を飲んだ', 'これで夜勤も頑張れそう。');
      feed('温かいあら汁をごちそうになった。');
    },
    fair.ate === true || career.hunger >= 100 || !!fair.bowl
  );
}
