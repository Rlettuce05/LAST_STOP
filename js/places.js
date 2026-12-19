'use strict';

// The existing economic columns and facility IDs remain stable. Quarters follow the streets.
const quarters = {
  old: { name: '旧市街', color: '#c6936a', lamp: '#ffbb69', peak: [9, 16], quiet: [1, 5], coat: '#a26d55' },
  homes: {
    name: '住宅地区',
    color: '#8da87c',
    lamp: '#f5dc8c',
    peak: [7, 18],
    quiet: [0, 5],
    coat: '#78976f'
  },
  city: {
    name: '中央商業地区',
    color: '#7298a4',
    lamp: '#b1d9d7',
    peak: [8, 17],
    quiet: [1, 6],
    coat: '#465d78'
  },
  works: {
    name: '再開発地区',
    color: '#d99150',
    lamp: '#ffae54',
    peak: [6, 16],
    quiet: [20, 24],
    coat: '#cd8b48'
  },
  pier: {
    name: '港湾地区',
    color: '#5c8897',
    lamp: '#f6b967',
    peak: [5, 14],
    quiet: [22, 24],
    coat: '#4d7783'
  },
  night: {
    name: '娯楽地区',
    color: '#9c8096',
    lamp: '#efb1a0',
    peak: [19, 22],
    quiet: [6, 11],
    coat: '#a05d76'
  }
};
const quarterKeys = [
  'old',
  'homes',
  'homes',
  'works',
  'homes',
  'night',
  'city',
  'city',
  'works',
  'night',
  'homes',
  'homes',
  'city',
  'works',
  'pier',
  'old',
  'city',
  'night',
  'pier',
  'pier'
];
const quarterAt = i => quarters[quarterKeys[i]];
const landmarks = [
  { i: 0, name: '潮待ち通り', x: 505, y: 454, link: 5 },
  {
    i: 2,
    name: '凧の丘',
    x: 1500,
    y: 397,
    link: 7,
    history: '高架道路の予定地だった緑地。測量の目印に結んだ布が、町内の凧大会の始まりだった。',
    day: '木陰でハルが風向きを調べている。商業地区のビル風で凧が南に流されるらしい。',
    night: '街灯に引っかかった赤い凧が一つ。朝、迎えに来ると紙に書いてある。'
  },
  {
    i: 5,
    name: '第八駐車場',
    x: 300,
    y: 1061,
    link: 9,
    history: 'フェリーを待つ車列のための大駐車場だった。今は毎晩、誰かの小さな自慢が並ぶ。',
    day: '19時からボンネット展覧会。優勝賞品はナイトカフェの空き瓶。',
    night: '今夜のお題は「一番古い車」。年式の分からない車が毎回優勝する。'
  },
  {
    i: 7,
    name: '風見百貨店',
    x: 1645,
    y: 1087,
    link: 13,
    history: '屋上遊園地の観覧車は試運転の一度しか回っていない。下の階では今も小さな店が営業している。',
    day: '掲示板に空き区画の募集。再開発用地の完成を待って家賃を決めるらしい。',
    night: '夜警のナギが屋上の電球をひとつずつ灯している。'
  },
  {
    i: 9,
    name: '夜更け食堂',
    x: 2750,
    y: 1091,
    link: 14,
    history: '貨物の到着が遅れた晩、店主が運転手に朝食を出した。それ以来、看板はずっと NIGHT CAFE。',
    day: '黒板に「朝食は夕方から」。港の作業員は本気でそう呼んでいる。',
    night: '今夜のリクエスト曲は、東の埠頭で聞こえる船の音。'
  },
  {
    i: 13,
    name: '青空モール予定地',
    x: 1960,
    y: 1683,
    link: 14,
    history: 'テープカット用の金のはさみだけ届いた。看板の完成予想図は地元の子どもたちが描き直している。',
    day: '昼間は仮設足場を点検中。物流センターから資材を運ぶ予定だけが何度も更新されている。',
    night: '保安灯が点滅する空き地。誰かが予想図の屋上に猫を描き足した。'
  },
  {
    i: 14,
    name: '潮見埠頭',
    x: 2798,
    y: 1687,
    link: 0,
    history: '客船を迎えるために造った岸壁。隣の大きな倉庫は今も半分が空いたまま。',
    day: '古い切符に「出航の合図は北西の時計塔」と印刷されている。',
    night: '水面が光っている。北西の時計屋が点けた明かりと同じ色だ。'
  }
];
const placeByBlock = new Map(landmarks.map(o => [o.i, o]));
const plazas = [
  ['bench', 870, 1482, '公園のベンチに座る'],
  ['bench', 2708, 1682, '埠頭でひと休み'],
  ['bench', 1382, 475, '凧の丘で休む'],
  ['arcade', 2475, 1005, '波止場キャッチで遊ぶ'],
  ['radio', 1679, 2294, '駐車場のラジオを聴く'],
  ['drink', 1745, 1043, '駅前の自販機を見る'],
  ['drink', 2295, 1486, '現場の自販機を見る'],
  ['bin', 1265, 880, '空き缶かごを押す']
];
// Walking routes stay on the public side of the shop frontage.
const hosts = [
  [
    2,
    '帆立 ハル',
    '凧職人',
    '#d79e4a',
    '#ae3c33',
    '凧を上げるなら午前中。夜は空にも休憩がいるよ。',
    'あれ、私の凧だ。明日でいいや。'
  ],
  [
    5,
    '小坂 レン',
    '夜の品評会の世話役',
    '#7c717e',
    '#de9671',
    '車、見に来た？ 夜のほうが賑やかだよ。',
    'この塗装、夕焼けみたいだろ。'
  ],
  [
    7,
    '真木 ナギ',
    '百貨店の夜警',
    '#596f8f',
    '#28314f',
    'あの観覧車、修理より撤去のほうが高いんだって。',
    '球切れは今夜であと三つ。'
  ],
  [
    9,
    '荻 ユウ',
    '夜更け食堂の常連',
    '#c75f6e',
    '#e5be91',
    'ここの朝食は夕方から。冗談じゃないよ。',
    'いつもの席、今夜は譲るよ。'
  ],
  [
    13,
    '吉岡 ケイ',
    '現場の測量担当',
    '#f0b449',
    '#f4edd4',
    '完成予定？ 看板に年を書かなくなって長いね。',
    '保安灯は今夜も絶好調。'
  ],
  [
    14,
    '岸 マリ',
    '港の検数員',
    '#56949e',
    '#f6da84',
    '箱の数なら、見ただけでわかる。',
    '街で一番静かな場所。波の音、聞こえる？'
  ]
];
for (const [i, name, job, color, accent, day, night] of hosts) {
  const b = blocks[i],
    x = b.i * S,
    y = b.j * S,
    o = placeByBlock.get(i);
  const person = {
    id: 'street-' + (i * 4 + 1),
    name,
    job,
    color,
    accent,
    day,
    night,
    place: o,
    route: [
      [o.x - 24, o.y, 12, 'host'],
      [o.x - 24, y + 493, 0],
      [x + 103, y + 493, 4, 'pause'],
      [x + 101, y + 115, 11, 'home'],
      [x + 101, y + 493, 0],
      [x + 402, y + 493, 6, 'pause'],
      [o.x - 24, y + 493, 0]
    ]
  };
  if (i === 2)
    person.route = [
      [1473, 401, 8, 'host'],
      [1450, 303, 5, 'pause'],
      [1290, 300, 5, 'home'],
      [1500, 300, 0]
    ];
  locals.push(person);
  localById.set(person.id, person);
}
function initPlaces() {
  const st = life.street;
  const add = (id, kind, x, y, label) => {
    if (!st.objects.some(o => o.id === id)) st.objects.push({ id, kind, x, y, label });
  };
  for (const o of landmarks.slice(1)) add('place-' + o.i, 'plaque', o.x, o.y, o.name + ' の案内を読む');
  for (const [kind, x, y, label] of plazas) add('spot-' + x + '-' + y, kind, x, y, label);
  for (const a of people) {
    const r = life.residents[a.residentId];
    if (r && !a.routine && !a.offDuty && a.id % 3 === 0) a.color = quarterAt(r.block).coat;
  }
}
function harborRain() {
  const hour = Math.floor(minuteOfDay() / 60);
  const front = [20, 6, 13, 22][dayNow() % 4];
  return hour >= front && hour < front + 2;
}
function weatherReport() {
  return harborRain()
    ? '港からにわか雨。傘の忘れ物にご注意を。'
    : isEvening()
    ? '今夜は海からの風が吹いています。'
    : '港は晴れ。海沿いに風が出ています。';
}
function partOfDay() {
  const hour = minuteOfDay() / 60;
  return hour < 5 || hour >= 20 ? 'night' : hour < 9 ? 'morning' : hour < 17 ? 'day' : 'dusk';
}
function trafficWeight(i) {
  const q = quarterAt(i),
    h = minuteOfDay() / 60;
  if (q.peak.some(t => Math.abs(t - h) <= 1.5)) return 3;
  return h >= q.quiet[0] && h < q.quiet[1] ? 0.36 : 1;
}
function hoursAt(b) {
  const hours =
    b.type === 'cafe' ? [16, 4] : b.type === 'garage' ? [6, 22] : b.name === 'DOCK MART' ? [5, 23] : null;
  if (!hours) return null;
  if (life.districts[blockId(b.door)].safety < 46) hours[1] -= 2;
  return hours;
}
function doorState(b) {
  const hours = hoursAt(b),
    h = minuteOfDay() / 60;
  if (!hours) return { open: true, label: '24H' };
  const [start, end] = hours;
  const open = start < end ? h >= start && h < end : h >= start || h < end;
  return { open, label: (open ? '営業中 ' : '閉店 ') + start + '時〜' + end + '時' };
}
function mayEnter(b) {
  return doorState(b).open || careerSite() === b || !!empAt(facilities.indexOf(b));
}
function placePanel(place, add, button) {
  $('lifeTitle').textContent = place.name;
  const d = life.districts[place.i];
  add(
    quarterAt(place.i).name +
      '　／　' +
      ['朝', '昼', '夕方', '夜'][['morning', 'day', 'dusk', 'night'].indexOf(partOfDay())]
  );
  add(place.history);
  if (place === kiteHill) {
    add(hillNews());
    kitePanel(add, button);
  } else add((place.i === 5 ? showNight() != null : isEvening()) ? place.night : place.day);
  if (place === kiteWheel) kiteWheelPanel(add, button);
  if (place.i === 5) exhibitionMenu(add, button);
  if (place === landing) pierGuide(add, button);
  if (place.i === 9) {
    const cafe = facilities.find(b => b.type === 'cafe');
    add('NIGHT CAFE　' + doorState(cafe).label);
    add('テーブルの右側は相席用です。注文せずに休んでも大丈夫。夜の配膳係も募集中。');
    button('食堂の入口を地図に記す', () => {
      waypoint = { ...cafe.door };
      closeLife();
    });
  }
  renewalGuide(place.i, button, closeLife);
  if (d.safety < 46) add('夜の早じまいにご注意ください。');
  const other = placeByBlock.get(place.link);
  button('次の手がかり　' + other.name + ' を地図に記す', () => {
    waypoint = { x: other.x, y: other.y };
    closeLife();
  });
}
function flagNearPlaces() {
  if (scene) return;
  for (const place of landmarks) {
    if (dist(place, p) < 120) {
      life.street.visitedAt ??= {};
      life.street.visitedAt[place.i] = time;
      const id = 'seen-' + place.i;
      if (!life.street.discoveries.includes(id)) {
        life.street.discoveries.push(id);
        feed(place.name + '　/　地図に記録 [M]');
        tone('discover');
      }
    }
  }
}
function drawLandmarks(ctx, w, h) {
  for (const place of landmarks) {
    if (!life.street.discoveries.includes('seen-' + place.i)) continue;
    const x = (place.x / WW) * w,
      y = (place.y / WH) * h;
    circ(x, y, 4, '#ffd480', ctx);
    txt(place.name, x, y + 27, '#ffe7b9', 15, 'center', 700, ctx);
  }
}

// One exhibition spans midnight. Residents and vehicles keep their usual identities.
function showNight() {
  const m = minuteOfDay();
  return m >= 19 * 60 || m < 180 ? Math.floor((careerNow() - 180) / 1440) : null;
}
function inExhibition(v) {
  return (
    v &&
    !v.dead &&
    !v.driver &&
    !v.service &&
    !v.stolen &&
    !v.traffic &&
    Math.abs(v.speed) < 1 &&
    v.x > 115 &&
    v.x < 490 &&
    v.y > 720 &&
    v.y < 1100
  );
}
function exhibitedCar() {
  const entry = life.street.exhibit;
  if (!entry || entry.night !== showNight()) return null;
  const car = cars.find(v => v.id === entry.car);
  return inExhibition(car) ? car : null;
}
function exhibitionMenu(add, button) {
  const night = showNight();
  if (night == null) {
    add('展示は19時〜翌3時。自分の車を場内に停め、降りてこの掲示板で参加できます。');
    return;
  }
  const vehicle = nearest(
    cars.filter(v => v.owned && inExhibition(v)),
    Infinity,
    placeByBlock.get(5)
  );
  const entry = life.street.exhibit;
  if (!vehicle) {
    add('出展受付中。白線のある場内に所有車を停めてください。近くの車は L から塗装できます。');
    return;
  }
  if (exhibitedCar()) {
    add('出展中　No.' + entry.car + '　来場者 ' + entry.guests.length + '人');
    for (const note of entry.notes) add(note, 'muted');
    button('展示を終える', () => {
      life.street.exhibit = null;
      closeLife();
    });
    return;
  }
  button('No.' + vehicle.id + ' を今夜の品評会に出す', () => {
    const places = [];
    // Keep visitors clear of the message board, parked cars and each other.
    for (const degrees of [0, 180, 310, 70, 125, 230, 270, 30, 150]) {
      const angle = (degrees * Math.PI) / 180;
      const q = { x: vehicle.x + Math.cos(angle) * 65, y: vehicle.y + Math.sin(angle) * 65 };
      if (
        cityOutdoorFree(q.x, q.y, 18) &&
        dist(q, placeByBlock.get(5)) > 48 &&
        !cars.some(v => dist(v, q) < 39) &&
        !places.some(v => dist(v, q) < 44)
      )
        places.push(q);
      if (places.length === 3) break;
    }
    life.street.exhibit = { night, car: vehicle.id, guests: [], notes: [], places };
    together('show', '車を品評会に出した', '今度は二人で塗ろうよ。');
    closeLife();
    feed('出展しました。乗車すると展示を終えます。');
  });
}
function showStep(a, dt) {
  if (!['street-20', 'street-22', 'street-23'].includes(a.residentId)) return false;
  if (showNight() == null) {
    if (a.showReturn) {
      if (dist(a, a.showReturn) > 12) {
        steer(a, a.showReturn, 68, dt, true);
        return true;
      }
      a.showReturn = null;
    }
    return false;
  }
  a.showReturn ??= { x: a.x, y: a.y };
  const display = exhibitedCar(),
    k = a.residentId === 'street-20' ? 0 : a.residentId === 'street-22' ? 1 : 2;
  const car =
    display ||
    cars.find(v => inExhibition(v) && Math.abs(v.x - (160 + 103 * k)) < 25 && Math.abs(v.y - 945) < 30);
  const angle = ((k + 1) * Math.PI) / 4;
  const target = car
    ? (display && life.street.exhibit.places?.[k]) || {
        x: car.x + Math.cos(angle) * 49,
        y: car.y + Math.sin(angle) * 49
      }
    : { x: 170 + 103 * k, y: 998 };
  if (dist(a, target) > 9) {
    steer(a, target, 72, dt, true);
    return true;
  }
  if (!car) return true;
  a.dir = ang(a, car);
  const entry = life.street.exhibit,
    r = life.residents[a.residentId];
  if (display && !entry.guests.includes(a.residentId)) {
    const line = [
      car.stripe ? 'そのライン、潮の跡みたい。' : '一本ラインを引いてみたら？',
      car.hp < 65 ? 'ここの傷も旅の思い出かな。' : 'この車で埠頭まで行こうよ。',
      car.color === '#a4b6ac' ? 'その緑、昔の渡し船の色だ。' : '街灯の下だと色が変わるね。'
    ][k];
    entry.guests.push(a.residentId);
    entry.notes.push(r.name + '「' + line + '」');
    talkBubble(a, line, 4);
    if (r.lastExhibit !== entry.night) {
      remember(a.residentId, '第八駐車場であなたの車を見た');
      r.lastExhibit = entry.night;
    }
  } else if (!display && a.showComment !== showNight()) {
    talkBubble(a, ['何年式？', 'えっ、まだ現役？', '瓶は誰が持って帰るの？'][k]);
    a.showComment = showNight();
  }
  return true;
}
