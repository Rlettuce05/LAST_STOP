'use strict';

// A contact can be behind the counter, on the way out, or already in the street.
function contactActor(id) {
  const site = life.residents[id]?.site;
  const matches = a => a.residentId === id && !a.dead;
  return people.find(matches) || interiors.get(facilities[site])?.people.find(matches);
}

function companion() {
  return life.company && contactActor(life.company.id);
}

function residentLocation(a) {
  if (a.role === 'clerk') return facilities[life.residents[a.residentId].site]?.door || position();
  return scene?.people.includes(a) ? scene.b.door : a;
}

function outingLimit(a) {
  if (waitingForBus(a) || shift?.bus?.rider === a) return 'バスで出かけるところ。降りてから誘って。';
  const r = life.residents[a.residentId];
  if (r?.site == null) return '';
  if (shift && career.site === r.site) return '一緒のシフトが終わったら、また誘って。';
  if (r.friend < 14) return 'もう少し仲良くなったら、休憩に出よう。';
  if (interiors.get(facilities[r.site])?.relief?.dead) return '今日は交代できる人がいないんだ。';
  return '';
}

function handOverDesk(a, site) {
  const room = interiors.get(facilities[site]);
  a.offDuty = { site, x: a.x, y: a.y };
  if (!room.relief) {
    const cover = actor(a.x - 44, a.y, 'clerk');
    cover.state = 'work';
    cover.relief = true;
    bindResident(cover, 'relief-' + site, blockId(room.b.door), '交代要員');
    room.relief = cover;
  }
  room.people.push(room.relief);
  frontDesk(room);
  life.company.leaving = site;
  talkBubble(a, '交代ありがとう。外で会おう！');
}

// Run the short walk to the exit even when invited over the phone.
function leaveWork(dt) {
  const c = life.company,
    room = interiors.get(facilities[c.leaving]);
  const a = companion();
  if (!a || !room) {
    life.company = null;
    return;
  }
  scene = room;
  if (a.panic || life.residents[c.id].friend < 0) {
    groupCommand('return');
    return;
  }
  if (dist(a, room.exit) > 12) {
    steer(a, room.exit, 132, dt, true);
    return;
  }
  room.people = room.people.filter(n => n !== a);
  Object.assign(a, c.home, { role: 'civil', state: 'walk', path: [], pending: 0 });
  people.push(a);
  delete c.leaving;
  c.next = time + 6;
}

function returnToDesk(a) {
  const { site, x, y } = a.offDuty;
  const room = interiors.get(facilities[site]);
  people = people.filter(n => n !== a);
  room.people = room.people.filter(n => n !== room.relief && n !== a);
  Object.assign(a, { x, y, role: 'clerk', state: 'work', path: [], goHome: null, pending: 0 });
  delete a.offDuty;
  room.people.unshift(a);
  frontDesk(room);
  talkBubble(a, 'ただいま。交代ありがとう！');
}

function relationship(r) {
  const roles = [];
  if (r.employer != null) roles.push('従業員');
  else if (r.site != null && r.site === career.site && career.id) roles.push('同僚');
  if (r.partner) roles.push('取引相手');
  if (r.competitor && emp.assets.length) roles.push('競合 ' + r.competitor);
  if (r.gang != null && member >= 0) roles.push(r.gang === member ? '組織の仲間' : '競争相手');
  if (r.friend < -10) roles.push('敵対');
  else if (r.friend >= 14) roles.push('友人');
  else if (r.met) roles.push('顔見知り');
  return roles.join('・') || '初対面';
}

function inviteResident(a, destination = null) {
  const id = a.residentId,
    r = life.residents[id];
  if (a.dead || a.panic || !r?.contact || r.friend < 0 || companion() || outingLimit(a)) return false;
  const atWork = a.role === 'clerk' && !a.relief && a === deskClerk(interiors.get(facilities[r.site]));
  if (!atWork && !people.includes(a)) return false;
  endChat(a);
  const door = facilities[r.site]?.door;
  life.company = {
    id,
    mode: destination ? 'meet' : 'follow',
    destination,
    home: door ? { x: door.x, y: door.y + 23 } : { x: a.x, y: a.y },
    next: time + 6
  };
  a.path = [];
  a.attention = null;
  a.goHome = null;
  a.commute = null;
  a.lookUntil = 0;
  if (a.routine) Object.assign(a.routine, { until: 0, pose: 'walk' });
  if (atWork) handOverDesk(a, r.site);
  else talkBubble(a, 'たまには遠回りしよう。');
  remember(id, destination ? '待ち合わせの約束をした' : '一緒に散歩に出かけた');
  return true;
}

function groupCommand(command) {
  const a = companion();
  if (!a || a.onBoard) return false;
  const c = life.company;
  if (c.leaving != null) {
    if (command !== 'return') return false;
    returnToDesk(a);
    life.company = null;
    remember(a.residentId, '外出の予定を取りやめた');
    return true;
  }
  const canceled = c.mode === 'meet';
  if (command === 'guide' && (a.club == null || a.panic || p.car || scene)) return false;
  c.pausedGuide = command === 'wait' && c.mode === 'guide';
  delete c.guideWait;
  walkRoutes.delete(c);
  a.path = [];
  c.mode = command;
  c.destination = null;
  if (command === 'return') {
    a.goHome = c.home;
    life.company = null;
    talkBubble(a, 'じゃあ、またね！');
    remember(a.residentId, canceled ? '待ち合わせを取りやめた' : '散歩の帰りに別れた');
  } else if (command === 'guide') {
    a.reply = null;
    talkBubble(a, guideLine(a, c));
  } else talkBubble(a, command === 'wait' ? 'ここで待ってる。' : '行こう！');
  return true;
}

function leaveRide(a, destination = null) {
  const v = cars.find(v => v.id === a.rideId) || a;
  const angles = [-Math.PI / 2, Math.PI / 2, Math.PI, 0].map(angle => (v.dir || 0) + angle);
  if (destination) angles.unshift(ang(v, destination));
  for (const dir of angles) {
    const x = v.x + Math.cos(dir) * 39,
      y = v.y + Math.sin(dir) * 39;
    const q = { x, y };
    if (blocked(x, y, 12) || (!p.car && dist(p, q) < 20) || firstCover(q, q, v, footRadius)) continue;
    a.x = x;
    a.y = y;
    break;
  }
  a.onBoard = false;
  a.rideId = null;
  talkBubble(a, 'ここ、歩いてみよう。');
}

function rideComment(a, v) {
  const c = life.company;
  const ride = (c.ride ??= { hit: v.hit, next: time + 5 });
  // A collision takes priority over sightseeing, but a single pile-up is one memory.
  if (v.hit != null && v.hit !== ride.hit) {
    ride.hit = v.hit;
    if (!ride.crash) {
      ride.crash = true;
      remember(c.id, 'ドライブ中に車をぶつけた');
    }
    if (!(v.speech?.until > time) && !(ride.warnedUntil > time)) {
      talkBubble(a, '大丈夫？　いったん停めよう。');
      ride.warnedUntil = time + 10;
    }
    ride.next = time + 14;
  }
  if (time < ride.next || v.speech?.until > time || a.speech?.until > time) return;
  const station = life.street.station;
  if (v.slip && !ride.slip) {
    ride.slip = true;
    talkBubble(a, 'わっ、カーブはゆっくり！');
  } else if (station && ride.station !== station) {
    ride.station = station;
    talkBubble(a, station === 1 ? 'この曲、波止場でよく聴いたよ。' : '夜勤明けはいつもこの声だ。');
  } else if (harborRain() && !ride.rain) {
    ride.rain = true;
    talkBubble(a, '雨だ。窓、閉めるね。');
  } else if (Math.abs(v.speed) > 30 && isEvening() && !ride.night) {
    ride.night = true;
    talkBubble(
      a,
      v.lamps ?? isEvening() ? '夜道を走ると、遠くまで来た気がする。' : '暗くなったね。ライト、つける？'
    );
  } else return;
  ride.next = time + 18;
}

function updateRide() {
  if (!life.company) return;
  const a = companion();
  if (!a) {
    life.company = null;
    return;
  }
  if (a.onBoard) {
    if (!p.car || p.car.id !== a.rideId || p.car.dead) leaveRide(a);
    else {
      a.x = p.car.x;
      a.y = p.car.y;
      rideComment(a, p.car);
    }
  }
  if (!a.onBoard && life.residents[a.residentId].friend < 0) {
    groupCommand('return');
    talkBubble(a, '今日はもう帰る。');
  }
}

function companyStep(a, dt, entrance) {
  if (a.residentId !== life.company?.id || !a.residentId) {
    if (!a.goHome) return false;
    if (dist(a, a.goHome) < 16) {
      a.goHome = null;
      if (a.offDuty) {
        returnToDesk(a);
        return true;
      }
      return false;
    }
    steer(a, a.goHome, 94, dt, true);
    return true;
  }
  const c = life.company;
  if (c.mode === 'wait') return true;
  if (c.mode === 'guide') {
    if (!p.car) {
      guideStep(a, c, dt, entrance);
      return true;
    }
    groupCommand('follow');
    talkBubble(a, '車で行く？ 乗せてね。');
  }
  const q = c.destination || entrance || p.car || p,
    distance = dist(a, q);
  const boarding = q === p.car && !q.dead && Math.abs(q.speed) < 5;
  if (boarding && distance < 50 && los(a, q)) {
    a.onBoard = true;
    a.rideId = q.id;
    c.ride = { hit: q.hit, next: time + 5 };
    a.x = q.x;
    a.y = q.y;
    remember(c.id, '一緒にドライブした');
    talkBubble(a, harborRain() ? '乗れてよかった、雨だね。' : '窓、開けていい？');
    return true;
  }
  if (distance > (c.mode === 'meet' ? 22 : 36)) {
    steer(a, q, Math.min(228, 94 + distance * 0.95), dt, true);
  } else if (c.mode === 'meet') {
    c.mode = 'wait';
    feed(life.residents[c.id].name + ' が待ち合わせ場所に着いた');
  } else {
    a.dir = ang(a, q);
    if (!entrance && time >= c.next) {
      c.next = time + 24;
      const incident = cityEvents.find(e => dist(e, a) < 240);
      const spot = landmarks.find(o => dist(o, a) < 155);
      talkBubble(
        a,
        incident
          ? 'あれ、誰か困ってる？'
          : p.seat
          ? 'いいね、ひと休み。'
          : spot
          ? spot.name + '、寄っていく？'
          : isEvening()
          ? '灯りが水面まで続いてる。'
          : '気持ちのいい風だね。'
      );
      if (spot && c.visited !== spot.i) {
        c.visited = spot.i;
        remember(c.id, spot.name + ' を一緒に歩いた', 2);
      }
    }
  }
  return true;
}

function recallOuting(r, a) {
  const lines = {
    おすすめの車で会いに来た: 'あの値札に書いたメモ、読んでくれたんだね。乗り心地はどう？',
    ドライブ中に車をぶつけた: '次はゆっくり行こう。あの時はびっくりしたよ。',
    混雑したレジを二人で切り盛りした: 'あの行列、二人でさばいたね。今度も声をかけて。',
    二人で軽食を分けた: 'また半分こしよう。今度は何を食べようか。',
    落とし物を持ち主に届けた: 'この前、道にかばんが落ちててさ。持ち主がすぐ見つかってよかったよ。',
    通報した現場に助けが来た: 'この前、通りで人を呼んだんだ。間に合ってほっとしたよ。',
    空き缶ドラムで一緒に演奏した: 'この前のリズム、まだ耳に残ってるよ。',
    夜市で一緒に提灯を飾った: 'あの夜市の灯り、風に揺れてきれいだったね。',
    共同食堂であら汁を運んでくれた: 'あの日のあら汁、あったかかった。今度は私が運ぶよ。',
    港であら汁を飲んだ: 'あの大鍋、次は何を作るのかな。',
    ゲーム機で遊んだ: '時計塔のゲーム、また勝負しない？',
    ベンチで休憩した: 'またあのベンチでのんびりしたいね。',
    丘で赤い凧を上げた: 'あの高さまで上がると、港からでも見えるかもね。',
    観覧車の灯りを選んだ: '選んでくれた灯り、夕方になると屋上に点くよ。',
    埠頭の鐘で船に返事をした: 'この前の汽笛、まだ耳に残ってる。また手を振りに行こうよ。',
    一緒に凧を上げた: 'また凧を上げよう。今度は私が糸を持つ番ね。',
    バスで送ってくれた: 'この前のバスの運転手さんだ。あのあと、ちゃんと間に合ったよ。',
    乗ったバスが衝突した: 'この前みたいにぶつかったら怖いよ。次はゆっくり走ってね。',
    バスが途中で運休した: 'この前は途中から歩いたよ。次は最後まで乗れるといいね。',
    一緒にドライブした: 'また助手席、空けておいてよ。',
    一緒に勤務した: 'またシフトが重なるといいね。',
    渋滞の時に話を聞いてくれた: 'あのときは道の真ん中で怒鳴ってごめんね。',
    第八駐車場であなたの車を見た: '第八駐車場に来てたでしょ。あの車、すぐ分かったよ。',
    シフトの相談に乗ってくれた: 'この前はシフトのこと、聞いてくれてありがとう。',
    地区の救援活動を知った: 'ここの人たち、助けに来てくれた話を今でもしてるよ。'
  };
  if (r.friend < 0) return 'あのこと、まだ気にしてるんだ。';
  for (const m of r.memories) {
    if (m.text === '一緒にドライブした' && a.onBoard) continue;
    if (lines[m.text]) return lines[m.text];
    if (m.text.endsWith(' まで案内してもらった')) return m.text.split(' ')[0] + '、あのあとまた行った？';
    if (m.text.endsWith(' を一緒に歩いた')) return m.text.split(' ')[0] + '、今度は違う道で行ってみようよ。';
  }
}

function groupPanel(a, add, button) {
  const ally = companion();
  if (ally) {
    const c = life.company,
      r = life.residents[c.id];
    add(
      r.name +
        '　' +
        (c.leaving != null
          ? '交代して店を出るところ'
          : ally.onBoard
          ? '同乗中'
          : c.mode === 'wait'
          ? '待機中'
          : c.mode === 'meet'
          ? '待ち合わせに移動中'
          : c.mode === 'guide'
          ? clubWalk(ally).place.name + ' へ案内中'
          : '同行中')
    );
    if (!ally.onBoard) {
      const following = c.mode === 'follow' || c.mode === 'guide';
      if (c.pausedGuide && !scene && !p.car && !ally.panic)
        button(clubWalk(ally).place.name + ' への案内を再開', () => {
          if (groupCommand('guide')) closeLife();
        });
      if (c.mode === 'guide')
        button('案内をやめて一緒に歩く', () => {
          groupCommand('follow');
          closeLife();
        });
      if (c.leaving == null)
        button(following ? 'ここで待ってもらう' : '一緒に歩く', () => {
          groupCommand(following ? 'wait' : 'follow');
          closeLife();
        });
      button('帰ってもらう', () => {
        groupCommand('return');
        closeLife();
      });
    } else add('降車すると、待機や帰還を頼めます。');
    if (a !== ally) button('同行者と話す', () => renderLife('social', ally));
  }
  if (!a) return;
  const id = a.residentId,
    r = life.residents[id];
  if (a.attention?.kind === 'protest')
    button('話を聞いてなだめる', () => {
      settleDispute(a, true);
      closeLife();
    });
  if (ally === a || (!people.includes(a) && (r.site == null || a.relief))) return;
  if (!r.contact) {
    if (!r.met || r.friend < 0) return;
    button('連絡先を交換する', () => {
      r.contact = true;
      remember(id, '連絡先を交換した');
      renderLife('social', a, { line: 'それじゃ、あとで電話してね。' });
    });
  } else if (!ally) {
    const reason = outingLimit(a);
    if (reason) return add('「' + reason + '」');
    button('散歩に誘う', () => {
      if (inviteResident(a)) closeLife();
      else add('「今はやめておくよ。」');
    });
  }
}
