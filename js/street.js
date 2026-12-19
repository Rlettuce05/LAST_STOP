'use strict';

// Objects stay in the saved world. Actions refer to them by id, including a seat in use.
const tideRow = [
  ['board', 505, 454, '潮待ち通りの掲示板を読む'],
  ['bench', 411, 491, 'ベンチに座る'],
  ['drink', 108, 449, '自販機の商品を見る'],
  ['radio', 300, 307, '路地のラジオを聴く'],
  ['arcade', 500, 294, '波止場キャッチで遊ぶ'],
  ['bin', 501, 379, '空き缶かごを押す']
];
const locals = [
  {
    id: 'street-1',
    name: '波多野 ミナ',
    job: '時計修理',
    color: '#ed9858',
    accent: '#783f2d',
    route: [
      [360, 486, 16, 'watch'],
      [399, 488, 8, 'sit'],
      [302, 468, 0],
      [300, 314, 7, 'listen'],
      [300, 475, 0],
      [224, 482, 6, 'shop']
    ]
  },
  {
    id: 'street-2',
    name: '浦 ソウ',
    job: '夜勤明けの配達員',
    color: '#64bac5',
    accent: '#274c63',
    route: [
      [512, 337, 6, 'play'],
      [511, 488, 1],
      [445, 495, 13, 'chat'],
      [226, 480, 5, 'shop'],
      [130, 477, 9, 'drink'],
      [510, 491, 0]
    ]
  }
];
const localById = new Map(locals.map(person => [person.id, person]));
const minuteOfDay = () => careerNow() % 1440;
const isEvening = () => minuteOfDay() >= 1080 || minuteOfDay() < 360;
function initStreet(restoring = false) {
  life.street ??= { objects: [], discoveries: [], chime: -1 };
  const st = life.street;
  for (const [kind, x, y, label] of tideRow) {
    const id = 'row-' + kind;
    if (!st.objects.some(o => o.id === id)) st.objects.push({ id, kind, x, y, label });
  }
  initPlaces();
  initNeighbors();
  openMotorRow();
  for (const profile of locals) {
    const a = people.find(n => n.residentId === profile.id);
    if (!a) continue;
    const r = life.residents[profile.id];
    // Preserve the identity of anyone already known in an older save.
    if (!r.met && !r.memories.length && !r.dead) {
      r.name = profile.name;
      r.job = profile.job;
    }
    a.color = profile.color;
    if (!a.routine && !a.dead) {
      const [x, y] = profile.route[0];
      if (!restoring) {
        a.x = x;
        a.y = y;
      }
      a.routine = { point: 0, until: 0, pose: 'walk' };
    }
  }
  initWalkers();
  restoreFairs();
  // Rebuild physical sites for projects already funded in older saves.
  life.projects ??= [];
  life.offers ??= [];
  for (const plan of life.projects) {
    ensureRenewalSite(plan.i);
    clearRenewalOffers(plan.i);
  }
}
function streetOptions() {
  if (scene || p.car) return [];
  if (p.seat) return [{ kind: 'rise', x: p.x, y: p.y, label: '立ち上がる' }];
  const bell = pierBellNear();
  if (bell) return [{ kind: 'pierBell', ...bell, ref: bell }];
  return life.street.objects
    .filter(o => dist(o, p) < 49)
    .map(o => ({
      x: o.x,
      y: o.y,
      kind: 'street',
      object: o,
      label: o.label
    }));
}
function talkBubble(a, text, seconds = 3) {
  if (a && !a.dead) a.speech = { text, until: time + seconds };
}
function discoverStreet(id) {
  const st = life.street;
  if (!st.discoveries.includes(id)) {
    st.discoveries.push(id);
    tone('discover');
  }
}
function routineStep(a, dt) {
  const profile = localById.get(a.residentId);
  if (!profile || !a.routine) return false;
  const s = a.routine;
  if (s.until > time) {
    // A fright or a trip with the player can pull a resting resident
    // away from home. Walk back before taking up the old pose again.
    const [x, y] = profile.route[s.point];
    if (Math.hypot(a.x - x, a.y - y) < 16) return true;
    s.until = 0;
    s.pose = 'walk';
  }
  if (s.until) {
    s.point = (s.point + 1) % profile.route.length;
    s.until = 0;
    s.pose = 'walk';
  }
  const [x, y, wait, pose] = profile.route[s.point];
  const q = { x, y };
  if (dist(a, q) > 5) {
    steer(a, q, 55, dt, true);
    return true;
  }
  const visitor = profile.place && (profile.place.i === 5 || profile.place.i === 9);
  const onDuty = visitor
    ? minuteOfDay() >= 1140 || minuteOfDay() < 240
    : minuteOfDay() >= 300 && minuteOfDay() < 1200;
  s.until = time + (pose === 'home' && !onDuty ? 65 : pose === 'host' && onDuty ? 23 : wait) + 0.01;
  s.pose = pose || 'walk';
  a.dir = pose === 'shop' || pose === 'watch' ? -Math.PI / 2 : pose === 'play' ? Math.PI : Math.PI / 2;
  if (pose === 'host') talkBubble(a, localQuote(profile), 4);
  else if (pose === 'sit' && p.seat === 'row-bench' && !scene) {
    s.pose = 'chat';
    a.dir = ang(a, p);
    talkBubble(a, 'お隣、いいですか？');
  } else if (pose === 'chat') {
    const friend = people.find(n => n !== a && n.routine && availableWitness(n) && dist(a, n) < 115);
    if (friend) {
      a.dir = ang(a, friend);
      talkBubble(a, 'また時計、早くない？');
      friend.reply = { at: time + 2.6, text: '早いのは君の配達。' };
    } else talkBubble(a, 'ここで始発まで……');
  } else if (pose === 'listen') talkBubble(a, 'この局、ここの路地だけ入る。');
  else if (pose === 'drink') talkBubble(a, '今日は塩サイダー。');
  else if (pose === 'watch' && isEvening()) talkBubble(a, '明かり、よし。');
  else if (pose === 'play') talkBubble(a, 'あと一個だったのに！');
  return true;
}
function reactToSound(source, kind) {
  for (const a of people) {
    if (!a.residentId || a.dead || a.panic || a.onBoard || dist(a, source) > 145 || a.respondAt > time)
      continue;
    a.respondAt = time + 5;
    const r = life.residents[a.residentId];
    const reaction = a.id % 4;
    if (kind === 'queue' || kind === 'horn') {
      if (!availableWitness(a)) continue;
      if (reaction === 2 && r.friend <= 0) {
        protest(a, source);
        continue;
      }
      if (kind === 'queue') {
        if (reaction === 3) noticeStreet(a, 'watch', source, 6, 'あそこ、詰まってる。');
        continue;
      }
    }
    if (kind === 'horn' && reaction === 0 && !r.met) continue;
    endChat(a);
    a.dir = ang(a, source);
    a.lookUntil = time + 1.1;
    if (kind === 'horn' && reaction === 1 && r.friend <= 0) {
      a.panic = 2;
      a.fearPoint = { x: source.x, y: source.y };
      a.target = null;
    }
    if (kind === 'chime') {
      if (a.residentId === locals[0].id) talkBubble(a, '今日もぴったり。');
      else if (a.residentId === locals[1].id) a.reply = { at: time + 2.6, text: '本当に？ もうこんな時間？' };
      else if (reaction === 2) talkBubble(a, 'いい音。');
      continue;
    }
    talkBubble(
      a,
      kind === 'horn'
        ? r.friend > 0
          ? 'おーい！'
          : ['ん？', 'びっくりした…', '聞こえてるよ！', '知り合いかな？'][reaction]
        : ['足元、気をつけて！', '缶、こぼれるよ。', 'ん？', '派手な音だね。'][reaction]
    );
  }
}
function pushBasket(o, actor, power) {
  let dir = dist(o, actor) > 0.5 ? ang(actor, o) : actor.dir;
  o.vx = Math.cos(dir) * power;
  o.vy = Math.sin(dir) * power;
  if (!(o.noiseAt > time)) {
    o.noiseAt = time + 1.5;
    reactToSound(o, 'bin');
    streetSound('can', o);
  }
}
function streetTick(dt) {
  fairTick();
  launchTick(dt);
  const st = life.street;
  if (p.car?.usedFrom != null) spotLocalCar(p.car);
  const mark = Math.floor(careerNow() / 60);
  if (st.chime !== mark) {
    st.chime = mark;
    if (minuteOfDay() % 60 < 2 && minuteOfDay() >= 420 && minuteOfDay() <= 1260) {
      const clock = { x: 397, y: 390 };
      st.rangAt = time;
      streetSound('chime', clock);
      reactToSound(clock, 'chime');
    }
  }
  for (const a of people) {
    if (a.reply && a.reply.at <= time) {
      if (!a.panic && time - a.reply.at < 2) talkBubble(a, a.reply.text);
      a.reply = null;
    }
    if (!a.routine || !availableWitness(a) || scene || dist(a, p) > 68 || a.greetAt > time || fairRole(a))
      continue;
    const r = life.residents[a.residentId];
    if (r.met && !(a.speech?.until > time)) {
      talkBubble(
        a,
        r.friend < 0 ? '今日は、そっとしておいて。' : r.friend >= 14 ? '来てくれたんだ！' : 'あ、こないだの。'
      );
      a.greetAt = time + 50;
    }
  }
  for (const o of st.objects) {
    if (o.kind !== 'bin') continue;
    if (!scene && dist(o, p) < (p.car ? 31 : 19) && (p.car ? Math.abs(p.car.speed) > 3 : p.moving)) {
      pushBasket(o, p, p.car ? Math.min(300, 80 + Math.abs(p.car.speed)) : 86);
    }
    if (!o.vx && !o.vy) continue;
    const decay = Math.exp(-3.4 * dt);
    const x = o.x + (o.vx * (1 - decay)) / 3.4,
      y = o.y + (o.vy * (1 - decay)) / 3.4;
    const clear = (x, y) =>
      cityOutdoorFree(x, y, 9) &&
      (scene || Math.hypot(p.x - x, p.y - y) >= Math.min(dist(p, o), 9 + (p.car?.r || p.r)));
    if (clear(x, o.y)) o.x = x;
    else o.vx *= -0.45;
    if (clear(o.x, y)) o.y = y;
    else o.vy *= -0.45;
    o.vx *= decay;
    o.vy *= decay;
    if (Math.hypot(o.vx, o.vy) < 2) o.vx = o.vy = 0;
  }
}
function sitDown(o) {
  const alongCurb = o.kind === 'commons';
  p.seat = o.id;
  p.x = o.x + (alongCurb ? 0 : 10);
  p.y = o.y;
  p.dir = alongCurb ? 0 : Math.PI / 2;
  p.moving = false;
  clearControls();
  together('rest', 'ベンチで休憩した', 'ここ、風が通っていいね。');
  feed('腰を下ろした。移動か [E] で立つ');
}
function streetAction(action) {
  if (action.kind === 'pierBell') {
    ringPierBell(action.ref);
    return true;
  }
  if (action.kind === 'rise') {
    p.seat = null;
    return true;
  }
  if (action.kind !== 'street') return false;
  const o = action.object;
  if (p.car || scene || !life.street.objects.includes(o) || dist(o, p) > 55) return true;
  if (o.kind !== 'commons' || o.finishedDay != null) discoverStreet(o.id);
  if (o.kind === 'bench') sitDown(o);
  else if (o.kind === 'bin') pushBasket(o, p, 205);
  else openLife('street', o);
  return true;
}
function localChat(a, add, button) {
  const profile = localById.get(a.residentId);
  if (!profile) return;
  if (profile.place) {
    add('「' + localQuote(profile) + '」');
    const here = !scene && !p.car && canTalkTo(a) && !a.panic;
    if (profile.place === kiteHill) {
      if (here && onKiteHill()) kitePanel(add, button);
      else kiteGuide(button, kiteHill, '凧の丘を地図に記す');
      if (life.street.kite?.soared) kiteGuide(button, kiteWheel, '風見百貨店の案内板を地図に記す');
    } else if (profile.place === kiteWheel && here && dist(p, kiteWheel) < 130) kiteWheelPanel(add, button);
    if (here) carAdvice(a, button);
    button('近くの話を聞く', () =>
      add(profile.place === kiteHill ? hillNews() : isEvening() ? profile.place.night : profile.place.day)
    );
    return;
  }
  const mina = profile === locals[0],
    r = life.residents[a.residentId];
  if (mina && r.friend >= 0 && life.street.launch?.broadcast)
    add('「父の送信機から港の汽笛が聞こえたよ。あの合図、あなたが鳴らしたの？」');
  const text =
    r.friend < 0
      ? '今は話したくない。'
      : mina
      ? life.street.discoveries.includes('row-radio')
        ? 'あの放送、父が時計塔で始めたの。今じゃ路地しか届かないけど。'
        : '18時の鐘、聞いた？ 船が来るはずだった頃の合図。'
      : life.street.best
      ? 'その記録、見たよ。夜勤前に抜いてやる。'
      : '時計屋の東側に古いゲーム機がある。夜勤の前はあそこで勝負だよ。';
  add('「' + text + '」');
  button(mina ? '時計塔の裏について聞く' : 'おすすめの飲み物を聞く', () => {
    add(
      mina
        ? '「店と塔の間を北に。狭いけど通れるよ。赤いラジオが目印」'
        : '「店の左の自販機。塩サイダーがうまい。ミナさんは苦手だってさ」'
    );
  });
}
let cabinet = null;
function streetPanel(o, add, button) {
  if (o.kind === 'commons') return commonsPanel(o, add, button);
  if (o.kind === 'plaque') return placePanel(placeByBlock.get(blockId(o)), add, button);
  $('lifeTitle').textContent = {
    board: '潮待ち通りの掲示板',
    drink: '自動販売機',
    radio: '路地のラジオ',
    arcade: '波止場キャッチ'
  }[o.kind];
  if (o.kind === 'board') {
    add('潮待ち通り　｜　商店会だより');
    add('客船ターミナル開業式は延期になりました。記念の大時計は毎日7時から21時の正時に鳴ります。');
    add('時計屋の脇に「波止場キャッチ」復活。電源を抜くのはご遠慮ください。　ソウ');
    add(
      isEvening()
        ? '夜の投書　裏路地から、誰もいないのに古い放送が聞こえます。'
        : '夕方から時計塔の灯りを点けます。　ミナ'
    );
    renewalGuide(0, button, closeLife);
    button('裏通りのゲーム機を地図に記す', () => {
      waypoint = { x: 500, y: 294 };
      closeLife();
    });
    button('第八駐車場の夜の集まりを地図に記す', () => {
      waypoint = { x: 300, y: 1061 };
      closeLife();
    });
  } else if (o.kind === 'drink') {
    add('潮待ち商店会　｜　所持金 $' + cash);
    for (const [name, price, restore, line] of [
      ['塩サイダー', 4, 6, '王冠の裏に「時計の裏で会おう」'],
      ['缶入りコーンスープ', 9, 16, '最後の一粒が出てこない。']
    ]) {
      button(
        name + '　$' + price + ' / 満腹 +' + restore,
        () => {
          if (mode !== 'life' || !pay(price)) return;
          career.hunger = Math.min(100, career.hunger + restore);
          closeLife();
          streetSound('can', o);
          feed(line);
        },
        cash < price || career.hunger >= 100
      );
    }
  } else if (o.kind === 'radio') {
    add('潮待ち放送室　｜　路地の小さな送信所');
    add('「客船は来なくても、電波くらいは届けたい。今日も商店街からお送りします」');
    for (const [i, label] of ['受信をやめる', '波止場 FM', '夜勤便 AM'].entries())
      button(label, () => {
        tuneRadio(i);
        closeLife();
        feed(i ? label + ' に合わせた' : 'ラジオを切った');
      });
    if (o.id === 'row-radio') alleyBroadcast(add, button);
  } else if (o.kind === 'arcade') {
    $('lifeTitle').textContent = '波止場キャッチ';
    add('白いクレーンが黄色い荷物の上に来たら、3回続けてつかもう。');
    const track = document.createElement('div');
    track.className = 'catchTrack';
    const target = document.createElement('i'),
      claw = document.createElement('b'),
      status = document.createElement('p');
    track.append(target, claw);
    $('lifeBody').append(track, status);
    const game = (cabinet = {
      target,
      claw,
      status,
      t: performance.now(),
      tries: 0,
      score: 0,
      goal: 0.68,
      position: 0
    });
    const reset = () => {
      game.tries = game.score = 0;
      game.goal = 0.68;
      status.textContent = 'ベスト ' + (life.street.best || 0) + ' / 3';
    };
    reset();
    button('つかむ', () => {
      if (cabinet !== game) return;
      if (game.tries === 3) {
        reset();
        catchButton.textContent = 'つかむ';
        return;
      }
      const hit = Math.abs(game.position - game.goal) <= 0.09;
      game.score += Number(hit);
      game.tries++;
      game.goal = [0.68, 0.26, 0.53, 0.53][game.tries];
      status.textContent = (hit ? 'つかんだ！' : '海に落ちた…') + '　成功 ' + game.score + ' / ' + game.tries;
      tone(hit ? 'pickup' : 'hit');
      if (game.tries === 3) {
        const ally = together(
          'arcade',
          'ゲーム機で遊んだ',
          game.score > 1 ? '次は負けないよ！' : 'もう一回やろうか。'
        );
        if (ally) {
          const rival = (ally.id + dayNow()) % 4;
          status.textContent +=
            ' ／ ' +
            life.residents[ally.residentId].name +
            ' は ' +
            rival +
            '個 ' +
            (game.score > rival ? '勝ち！' : game.score === rival ? '引き分け' : 'もう一勝負？');
        }
        life.street.best = Math.max(life.street.best || 0, game.score);
        catchButton.textContent = 'もう一度遊ぶ';
      }
    });
    const catchButton = $('lifeBody').lastElementChild;
    catchButton.focus();
    tickCabinet();
  }
}
function tickCabinet() {
  const game = cabinet;
  if (!game || game.tries === 3) return;
  const phase = ((performance.now() - game.t) / 1000) * (2.3 + game.tries * 0.47);
  game.position = 0.5 - 0.46 * Math.cos(phase);
  game.claw.style.left = 100 * game.position + '%';
  game.target.style.left = 100 * game.goal + '%';
}
