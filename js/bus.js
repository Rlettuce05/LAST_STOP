'use strict';

// The loop follows the depot block's four pavement corners, in the same order as v0.11.
const busDepot = facilities.find(b => b.type === 'bus');
const busBlock = blockId(busDepot.door);
const busRoute = blockRoute(blocks[busBlock]).reverse();
const busStops = [
  ['百貨店口', 7, placeByBlock.get(7), '西へ渡ると、風見百貨店。夜警さんが屋上の観覧車を灯すんだ。'],
  ['食堂通り', 9, placeByBlock.get(9), '東の夜更け食堂、相席してもいいんだって。夕方から朝ごはんだよ。'],
  [
    '住宅口',
    2,
    { x: 2540, y: 472 },
    '公園を抜けて帰るところ。うちの子の赤い凧、凧の丘の街灯に引っかかったままでね。'
  ],
  [
    '工場通り',
    13,
    facilities.find(b => b.type === 'garage').door,
    '北の整備工場で待ち合わせなんだ。モール予定地の絵を見に行くよ。'
  ]
].map(([name, area, destination, line], i) => {
  const { x, y } = busRoute[i];
  const dx = i === 0 || i === 3 ? 1 : -1;
  const curb = y + (i < 2 ? -34 : 21);
  return {
    name,
    line,
    destination,
    x: x + dx * 52,
    y: curb,
    wait: { x: x + dx * 31, y: curb },
    place: placeByBlock.get(area)
  };
});
const busStop = (s, n = s.count) => busStops[(s.bus.first + n) % busStops.length];
const busDue = (s, n) => s.start + 45 * (n + 1);
const busOpen = s =>
  !scene && p.car === s.vehicle && dist(s.vehicle, s.target) < 60 && Math.abs(s.vehicle.speed) < 5;

function busNext(s) {
  // Older saves start west of the depot. New shifts head east with the vehicle.
  const bus = (s.bus ??= {
    first: busRoute.indexOf(nearest(busRoute, Infinity, s.route[0])),
    rider: null,
    waiting: null,
    trips: 0
  });
  if (busDue(s, s.count) > s.end) return requestReturn(s);
  s.target = s.route[s.count % s.route.length];
  s.due = busDue(s, s.count);
  s.label = busStop(s).name + ' ' + careerTime(s.due).split(' ')[1];
  s.stop = 0;
  bus.ready = false;
  // No new passengers on the final call. A neighboring walker can be busy helping someone.
  if (busDue(s, s.count + 1) > s.end) return;
  const candidates = people.filter(
    a =>
      localWalker(a) &&
      life.residents[a.residentId].block === busBlock &&
      canPause(a) &&
      !a.chat &&
      !(a.nextBus > time)
  );
  const a = nearest(candidates, 580, busStop(s).wait);
  if (a) {
    a.path = [];
    bus.waiting = a;
  }
}

function waitingForBus(a) {
  return shift?.bus?.waiting === a;
}

function busWalk(a, dt) {
  const s = shift,
    b = s.bus,
    v = s.vehicle;
  const stop = busStop(s);
  const boarding = b.ready && !b.rider && s.stop >= 0.35 && busOpen(s);
  if (boarding && dist(a, v) < 32 && los(a, v)) {
    b.waiting = null;
    b.rider = a;
    b.to = s.count + 1;
    b.crash = false;
    b.asked = b.saved = false;
    b.hit = v.hit;
    a.onBoard = true;
    a.rideId = v.id;
    a.x = v.x;
    a.y = v.y;
    talkBubble(a, busStop(s, b.to).name + 'までお願いします。');
    return;
  }
  const q = boarding ? (los(a, v) ? v : s.target) : stop.wait;
  if (dist(a, q) > 5) {
    steer(a, q, boarding ? 85 : 74, dt, true);
    return;
  }
  a.dir = ang(a, s.target);
  if (!b.ready) {
    b.ready = true;
    talkBubble(a, harborRain() ? '早くバス来ないかな。' : '次の便に間に合った。');
  }
}

function cancelBusWait(s) {
  const a = s.bus.waiting;
  if (!a) return;
  a.path = [];
  a.idx = a.route.indexOf(nearest(a.route, Infinity, a));
  s.bus.waiting = null;
}

function followBus(s) {
  const b = s.bus,
    a = b.rider,
    v = s.vehicle;
  if (!a) return;
  a.x = v.x;
  a.y = v.y;
  if (v.hit !== b.hit && !b.crash) {
    b.crash = true;
    talkBubble(a, 'わっ、ゆっくりでいいよ！');
  }
}

function leaveBus(s, arrived) {
  const b = s.bus,
    a = b.rider;
  if (!a) return;
  const inside = scene;
  try {
    scene = null;
    leaveRide(a, arrived ? busStop(s).destination : null);
  } finally {
    scene = inside;
  }
  a.path = [];
  a.idx = a.route.indexOf(nearest(a.route, Infinity, a));
  a.nextBus = time + 32;
  b.rider = null;
  if (arrived) {
    b.trips++;
    a.commute = { stop: busStops.indexOf(busStop(s)), until: time + 18 };
  }
  const memory = b.crash ? '乗ったバスが衝突した' : arrived ? 'バスで送ってくれた' : 'バスが途中で運休した';
  remember(a.residentId, memory);
  talkBubble(a, b.crash ? 'びっくりした……。' : arrived ? 'ありがとう、ここで降りるね。' : 'ここから歩くよ。');
}

// The walk continues across the street after the service ends or the player goes indoors.
function walkFromStop(a, dt) {
  const trip = a.commute;
  const stop = busStops[trip.stop];
  if (time >= trip.until) {
    a.commute = null;
    a.path = [];
    return false;
  }
  if (!trip.here && dist(a, stop.destination) > 16) {
    steer(a, stop.destination, 80, dt, true);
  } else if (!trip.here) {
    trip.here = true;
    trip.until = time + 6;
    const cafe = facilities.find(b => b.type === 'cafe');
    const line = [
      isEvening() ? '観覧車、灯ってる。' : '今日は屋上まで行けるかな？',
      doorState(cafe).open ? '今夜は何を食べよう。' : 'まだ開いてなかったか。',
      'もうすぐ家だ。',
      'ここで待ってよう。'
    ];
    talkBubble(a, line[trip.stop]);
  }
  return true;
}

function busTick(s, dt) {
  const b = s.bus;
  if (b.waiting && (b.waiting.dead || b.waiting.panic || b.waiting.attention)) cancelBusWait(s);
  if (!busOpen(s)) {
    s.stop = 0;
    return;
  }
  const wasOpen = s.stop >= 0.35;
  s.stop += dt;
  if (!wasOpen && s.stop >= 0.35) {
    streetSound('bell', s.vehicle);
    if (b.rider && b.to === s.count) leaveBus(s, true);
  }
  const n = careerNow();
  if (s.stop < 1.25 || n < s.due) return;
  // A blocked pedestrian cannot hold the timetable indefinitely.
  if (b.waiting) {
    if (s.stop < 4 || n < s.due + 5) return;
    cancelBusWait(s);
    feed('乗り場に着いた人はいません。次の停留所へ');
  }
  if (n > s.due + 20) {
    s.delays = (s.delays || 0) + 1;
    feed('バス：予定時刻より遅延', true);
  }
  careerTaskDone();
}

function busInstruction(s) {
  const remaining = Math.ceil((s.due - careerNow()) / 3);
  if (p.car !== s.vehicle) return '業務バスに乗る [F]';
  if (!busOpen(s)) {
    const distance = dist(s.vehicle, s.target);
    if (distance < 60) return 'ブレーキで停止';
    return Math.round(distance / 3) + 'm先で停車' + (s.bus.rider ? '・乗客1人' : '');
  }
  if (s.bus.waiting && !s.bus.ready) return '乗客が向かっています';
  if (s.bus.waiting || s.stop < 1.25) return '乗降中・そのまま停車';
  return remaining > 0 ? '発車まで ' + remaining + '秒' : '発車準備';
}

function busSchedule(s) {
  const stops = [];
  for (let n = s.count; n < s.count + busStops.length && busDue(s, n) <= s.end; n++)
    stops.push(busStop(s, n).name + ' ' + careerTime(busDue(s, n)).split(' ')[1]);
  return (
    stops.join(' → ') +
    '　／　送迎 ' +
    s.bus.trips +
    '人。各停留所で完全に停止し、次の案内が出るまで待ちます。'
  );
}

function busPanel(i, add, button) {
  const stop = busStops[i];
  $('lifeTitle').textContent = '環状線　' + stop.name;
  const s = shift?.bus && !shift.returning ? shift : null;
  add(
    'BUS DEPOT 発　' + [...busStops.slice(1), busStops[0]].map(z => z.name).join(' → ') + '　／　2周で入庫'
  );
  if (s) add(busSchedule(s));
  else add('運転手募集中。車庫の入口で [J] を開いて応募できます。');
  add('「' + kiteTip(stop) + '」', 'conversation');
  const guide = (label, q) =>
    button(label + ' を地図に記す', () => {
      waypoint = { x: q.x, y: q.y };
      closeLife();
    });
  guide(stop.place.name, stop.place);
  guide('BUS DEPOT', busDepot.door);
}

function busChat(add, button) {
  const s = shift;
  if (!s?.bus?.rider || p.car !== s.vehicle) return false;
  const b = s.bus,
    r = life.residents[b.rider.residentId],
    stop = busStop(s, b.to);
  add(r.name + '　／　' + (s.returning ? '車庫まで乗車中' : stop.name + 'で下車'));
  add(
    '「' +
      (b.crash
        ? '次の角はゆっくり曲がってね。'
        : s.returning
        ? '車庫からなら歩いて帰れるよ。'
        : '次で降ります。') +
      '」',
    'conversation'
  );
  if (!b.asked)
    button('この辺りの話を聞く', () => {
      b.asked = true;
      renderLife('social');
    });
  else {
    add('「' + kiteTip(stop) + '」', 'conversation');
    button(
      b.saved ? 'メッセージに保存済み' : stop.place.name + ' をメッセージに残す',
      () => {
        messageFrom(r.name, kiteTip(stop), stop.place.i);
        b.saved = true;
        closeLife();
      },
      b.saved
    );
  }
  return true;
}

function drawBusStops() {
  for (const [i, stop] of busStops.entries()) {
    const { x, y } = stop;
    if (Math.abs(x - cam.x) > Vw / (2 * zoom) + 140 || Math.abs(y - cam.y) > Vh / (2 * zoom) + 100) continue;
    const next = shift?.bus && !shift.returning && busStop(shift) === stop;
    const ink = '#20464b',
      paper = next ? '#ffdc83' : '#f9edd1';
    const q = busRoute[i];
    if (next) {
      g.save();
      g.setLineDash([10, 6]);
      g.strokeStyle = '#ffdd84';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(q.x, q.y, 60, 0, TAU);
      g.stroke();
      g.restore();
    }
    rect(x - 6, y - 3, 16, 6, '#273b3c77');
    rect(x - 2, y - 24, 4, 24, ink);
    rect(x - 6, y - 15, 12, 10, paper);
    for (let k = 0; k < 3; k++) rect(x - 4, y - 13 + 3 * k, 8, 1, ink);
    rect(x - 19, y - 32, 38, 16, ink);
    outline(x - 19, y - 32, 38, 16, paper, 1.5);
    txt('B0' + (i + 1), x, y - 20, paper, 11, 'center', 900);
    if (next || dist(stop, p) < 135 || hudFull) {
      rect(x - 32, y - 49, 64, 16, ink);
      txt(stop.name, x, y - 37, paper, 11, 'center', 800);
    }
  }
}
function drawCityBus(v) {
  const open = shift?.vehicle === v && !shift.returning && shift.stop >= 0.35;
  rect(-23, -11, 44, 22, '#f4e6c7');
  rect(-22, -10, 41, 20, '#357b82');
  rect(14, -9, 6, 18, '#1b4249');
  rect(-21, -8, 4, 16, '#24474b');
  for (const side of [-1, 1]) {
    for (let i = -16; i < 13; i += 6) rect(i, side * 8 - 1.5, 5, 3, open ? '#fff6ae' : '#17353c');
    if (open) rect(6, side * 12 - 1, 6, 2, '#ffe58c');
  }
  rect(-16, -6, 27, 12, '#ecdbac');
  txt('BUS', -3, 3.5, '#1e454a', 9, 'center', 900);
}
