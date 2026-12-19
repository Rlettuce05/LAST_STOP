'use strict';

// The till, floor and shelves share the shift's counters. Only the front of a long line is drawn.
function retailShift() {
  return scene && scene.b === careerSite() && career.id === 'retail' && shift;
}

function deskClerk(room) {
  return room?.people.find(a => a.role === 'clerk' && !a.enterpriseStaff && !a.offDuty && !a.dead);
}

function shopFloor() {
  if (scene?.type !== 'shop') return;
  const s = retailShift(),
    site = facilities.indexOf(scene.b);
  const line = scene.people.filter(a => a.customer && !a.dead && !a.leaving && !a.panic);
  const desired = s ? Math.min(7, s.queue) : 0;
  if (line.length > desired) {
    for (const a of line.splice(0, line.length - desired)) {
      a.leaving = true;
      talkBubble(a, s ? 'どうも、また来るね！' : 'お先に。');
    }
  }
  // Reuse the regulars. Extra customers leave the room through the door after checkout.
  if (line.length < desired && !(scene.arrival > time)) {
    const a = scene.people.find(n => n.role === 'civil' && !n.customer && !n.dead && !n.panic);
    const customer = a || actor(400, 530);
    if (!a) {
      customer.visitor = true;
      scene.people.push(customer);
    }
    customer.customer = true;
    customer.order = [
      ['パン', '牛乳'],
      ['塩サイダー', '弁当'],
      ['切手', 'コーヒー']
    ][customer.id % 3];
    if (!a) talkBubble(customer, 'まだ開いてる？');
    scene.arrival = time + 0.7;
    line.push(customer);
  }
  line.forEach((a, i) => {
    if (a.lineIndex !== i) {
      a.lineIndex = i;
      a.path = [];
      a.spoke = false;
    }
  });
  scene.people = scene.people.filter(a => !a.finishedVisit);
  const clerk = deskClerk(scene);
  if (clerk && s && !s.greeted) {
    s.greeted = true;
    talkBubble(clerk, '混んだら声をかけて。 [T]', 5);
  }
  if (clerk && clerk.site !== site) {
    clerk.site = site;
    life.residents[clerk.residentId].site = site;
  }
}

function customerStep(a, dt) {
  if (!a.customer) return false;
  const q = a.leaving ? scene.exit : { x: 606, y: 187 + (a.lineIndex || 0) * 39 };
  if (dist(a, q) > 7) steer(a, q, a.leaving ? 108 : 86, dt, true);
  else if (a.leaving) {
    if (a.visitor) a.finishedVisit = true;
    else {
      a.customer = false;
      a.leaving = false;
      a.lineIndex = null;
      a.target = null;
      a.wait = 0;
    }
  } else {
    a.dir = -Math.PI / 2;
    if (!a.spoke && !a.lineIndex) {
      talkBubble(a, a.order.join('と') + '、お願いします。', 4);
      a.spoke = true;
    }
  }
  return true;
}

function serveCustomers(s, count) {
  const served = scene.people
    .filter(a => a.customer && !a.leaving && !a.dead && !a.panic)
    .sort((a, b) => a.lineIndex - b.lineIndex)
    .slice(0, count);
  for (const a of served) {
    a.leaving = true;
    a.path = [];
    talkBubble(a, 'ごちそうさま、夜勤に行ってくる！');
    if (a.residentId) remember(a.residentId, '店で顔を合わせた', 1);
  }
  s.queue = Math.max(0, s.queue - count);
}

// Directions are a personal tip. Only arriving at the landmark unlocks a meeting place.
const afterWorkStops = {
  '24H MART': [5, '値札を一日貼ったあと、値段のついてない車を見に行くんだ。第八駐車場、夜の七時から。'],
  CLINIC: [2, '凧の丘で空を見てる。風が強いと、空より木の枝のほうがにぎやかでね。'],
  'CITY TAXI': [9, '夜更け食堂で朝ごはん。夕方に食べるから、家族には説明がむずかしい。'],
  SURPLUS: [7, '風見百貨店の観覧車、試運転の日に乗りそこねたんだ。今もつい屋上を見上げちゃう。'],
  'BUS DEPOT': [13, '青空モール予定地の絵を見に行くよ。うちの子、バスの窓に家族全員描いてさ。'],
  'NIGHT CAFE': [14, '店を閉めたら潮見埠頭まで歩くよ。あの船の音が聞こえると、やっとお腹がすく。'],
  'CITY POLICE': [0, '潮待ち通りの時計塔の裏、ラジオが一台あるよ。あそこで聞くと不思議と落ち着く。'],
  DISPATCH: [14, '潮見埠頭で船を眺めるのが好き。積み荷の行き先を考えない練習をしてる。'],
  'HARBOR BANK': [5, '第八駐車場に集まる車、何台来たか数えてしまうんだ。休日なのにね。'],
  'DOCK MART': [9, '夜更け食堂まで足を延ばすよ。誰かに朝ごはんを作ってもらうの、いいもんだよ。']
};

function favoriteStop(r) {
  const tip = afterWorkStops[facilities[r.site]?.name];
  if (tip && r.met && r.friend >= 0) return { place: placeByBlock.get(tip[0]), line: tip[1] };
}

function workplaceChat(a, add, button) {
  const s = retailShift();
  if (s && a.role === 'clerk' && !a.offDuty && scene.people.includes(a)) {
    const d = life.districts[blockId(scene.b.door)];
    add('「レジは' + s.queue + '人待ち。棚に残っているのは' + d.stock + '%。」');
    button(
      'レジの応援を頼む（勤務中に一度）',
      () => {
        if (s.covered || !s.queue || d.stock < 9) return;
        s.covered = true;
        serveCustomers(s, 1);
        d.stock -= 9;
        remember(a.residentId, '混雑したレジを二人で切り盛りした', 4);
        closeLife();
        talkBubble(a, '次のお客さん、こちらへ！');
      },
      !!s.covered || s.queue <= 1 || d.stock < 9
    );
  }
  if (a.enterpriseStaff && scene?.people.includes(a)) {
    const owner = empAt(a.employer);
    if (!owner) return;
    add(
      '「' +
        (owner.morale < 60
          ? 'このままじゃ、みんな疲れ切るよ。'
          : owner.last > 0
          ? '今の売れ筋、もっと仕入れたいな。'
          : '通りで試食会でもしない？') +
        '」'
    );
    button(
      '次のシフトを一緒に相談する',
      () => {
        if (owner.listened === dayNow()) return;
        owner.listened = dayNow();
        owner.morale = Math.min(100, owner.morale + 4);
        remember(a.residentId, 'シフトの相談に乗ってくれた', 4);
        closeLife();
        talkBubble(a, '聞いてくれて助かった！');
      },
      owner.listened === dayNow()
    );
  }
}

function drawFloor() {
  const s = retailShift();
  if (!s) return;
  const d = life.districts[blockId(scene.b.door)];
  rect(262, 20, 275, 28, '#17363a');
  txt(
    'レジ ' + s.queue + ' 人　 棚 ' + d.stock + '%　 床 ' + s.needClean + '/4',
    400,
    39,
    '#ffdc8a',
    13,
    'center',
    800
  );
  for (let n = 0; n < Math.min(s.needClean, 4); n++) {
    circ(425 + n * 12, 453 + Math.sin(n * 2) * 11, 7, '#78533a83');
    circ(430 + n * 12, 449 + Math.sin(n * 2) * 11, 3, '#78533a96');
  }
  for (const a of scene.people)
    if (a.customer && !a.dead && !a.leaving) {
      rect(a.x + 8, a.y + 8, 13, 9, '#a05c36');
      rect(a.x + 10, a.y + 9, 9, 4, '#ecd187');
    }
}
function passengerBoard(s) {
  const rider = s.passenger;
  s.rider = { id: rider.id, hp: s.vehicle.hp, started: time, quiet: false };
  talkBubble(
    s.vehicle,
    ['この通り、昔は海だったんです。', '商店街の時計、まだ動いてる？', '船が来る前に着けるかな。'][
      rider.id % 3
    ],
    5
  );
}
function passengerTick() {
  const s = shift;
  if (!s?.rider || !s.vehicle || s.stage !== 1 || s.returning) return;
  const v = s.vehicle,
    r = s.rider;
  if (v.hp < r.hp - 3) {
    r.hp = v.hp;
    talkBubble(v, 'ゆっくりでいいですから！');
  } else if (time > r.started + 8 && !r.spoke && !r.quiet) {
    const jam = cars.find(a => a.stopped > 2 && dist(a, v) < 200);
    const near = cityEvents.find(e => dist(e, v) < 260);
    talkBubble(
      v,
      near
        ? 'あそこ、何かあったのかな。'
        : jam
        ? '混んでるね、別の道はどう？'
        : isEvening()
        ? '夜の港、きれいですね。'
        : '窓を開けてもいいですか？',
      4
    );
    r.spoke = true;
  }
}
function passengerChat(add, button) {
  const r = shift?.rider;
  if (!r || !p.car || p.car !== shift.vehicle || shift.stage !== 1) return;
  add('後部座席の乗客');
  button('街のおすすめを聞く', () => {
    r.quiet = false;
    const spot = landmarks[r.id % landmarks.length];
    closeLife();
    talkBubble(p.car, spot.name + '。今度、歩いてみて。', 5);
  });
  button('静かに走る', () => {
    r.quiet = true;
    closeLife();
    talkBubble(p.car, '少し眠りますね。');
  });
}

const tradingStyles = [
  { label: '地元仕入れ・地域雇用', product: '市場弁当', cost: -3, staff: '地元採用の店員', color: '#6f927c' },
  {
    label: '外部資本・駅前の高需要店を優先',
    product: '限定デリセット',
    cost: 6,
    staff: '本社からの派遣員',
    color: '#76557a'
  }
];
const tradingStyle = rival => tradingStyles[emp.rivals.indexOf(rival)];
function rivalInterest(rival, offer) {
  const i = blockId(offer.b.door),
    d = life.districts[i];
  return rival === emp.rivals[0]
    ? 100 - d.trade + (offer.b.type === 'shop' ? 22 : 0)
    : d.trade + districts[i % 5].demand;
}
function rivalInvestment(rival) {
  for (const site of rival.sites) {
    const i = blockId(facilities[site].door);
    if (rival === emp.rivals[0]) {
      districtImpact(i, 1, 1);
      life.districts[i].stock = Math.min(100, life.districts[i].stock + 7);
    } else districtImpact(i, -1, 2);
  }
}
function frontDesk(room = scene) {
  if (!room) return;
  const site = facilities.indexOf(room.b),
    rival = empRival(site),
    clerk = deskClerk(room);
  if (!clerk) return;
  const r = life.residents[clerk.residentId];
  if (!r) return;
  r.site = site;
  const style = tradingStyle(rival);
  if (style) {
    r.job = style.staff;
    r.competitor = rival.name;
    clerk.color = style.color;
  } else if (r.competitor) {
    r.job = '店員・職員';
    clerk.color = '#619b79';
    r.competitor = null;
  }
}
function localMeal() {
  const i = facilities.indexOf(scene.b),
    style = tradingStyle(empRival(i));
  return {
    name: style?.product || (scene.type === 'cafe' ? '夜勤定食' : '軽食'),
    price: localPrice((scene.type === 'cafe' ? 35 : 20) + (style?.cost || 0))
  };
}
function regularVisit() {
  const a = deskClerk(scene),
    id = a?.residentId,
    r = life.residents[id];
  if (!r || r.dead || r.lastMeal === dayNow()) return;
  r.lastMeal = dayNow();
  r.meals = (r.meals || 0) + 1;
  r.met++;
  r.partner = true;
  remember(id, '店で' + localMeal().name + 'を注文した', 3);
  talkBubble(
    a,
    r.meals > 2
      ? 'いつもの席、空いてるよ！'
      : r.meals === 2
      ? 'また来てくれたね。'
      : 'お腹をすかせたら、また来て。'
  );
}
function shopFront(b, asset, style) {
  const x = b.x + 12,
    y = b.y + b.h - 48,
    w = b.w - 24;
  const color = style?.color || '#326960';
  const striped = style === tradingStyles[0] || asset;
  for (let j = 0; j < 10; j++) {
    rect(x + (w * j) / 10, y, w / 10 + 1, 14, striped && j % 2 ? '#edd6a1' : color);
    if (striped) circ(x + (w * (j + 0.5)) / 10, y + 14, w / 20, j % 2 ? '#e3c795' : color);
    else rect(x + (w * j) / 10, y + 12, w / 10 + 1, 3, '#eba2d4');
  }
  if (asset) {
    for (let k = 0; k < asset.level; k++) circ(x + 6 + k * 12, y - 7, 4, '#ffcd6b');
    if (asset.damage > 0) {
      rect(x, y + 21, 26, 16, '#543829');
      line(x, y + 21, x + 26, y + 37, '#bf8559', 4);
    }
  }
}
