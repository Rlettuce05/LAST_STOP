'use strict';

// One outdoor actor keeps their identity through conversations, rides and the walk home.
function companion() {
  const id = life.company?.id;
  return id && people.find(a => a.residentId === id && !a.dead);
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
  if (!people.includes(a) || a.dead || a.panic || !r?.contact || r.friend < 0 || companion()) return false;
  life.company = {
    id,
    mode: destination ? 'meet' : 'follow',
    destination,
    home: { x: a.x, y: a.y },
    next: time + 6
  };
  a.path = [];
  a.attention = null;
  a.goHome = null;
  a.lookUntil = 0;
  if (a.routine) Object.assign(a.routine, { until: 0, pose: 'walk' });
  talkBubble(a, 'たまには遠回りしよう。');
  remember(id, destination ? '待ち合わせの約束をした' : '一緒に散歩に出かけた');
  return true;
}

function groupCommand(command) {
  const a = companion();
  if (!a || a.onBoard) return false;
  const c = life.company;
  a.path = [];
  c.mode = command;
  c.destination = null;
  if (command === 'return') {
    a.goHome = c.home;
    life.company = null;
    talkBubble(a, 'じゃあ、またね！');
    remember(a.residentId, '散歩の帰りに別れた');
  } else talkBubble(a, command === 'wait' ? 'ここで待ってる。' : '行こう！');
  return true;
}

function leaveRide(a) {
  const v = cars.find(v => v.id === a.rideId) || a;
  for (const angle of [-Math.PI / 2, Math.PI / 2, Math.PI, 0]) {
    const dir = (v.dir || 0) + angle,
      x = v.x + Math.cos(dir) * 39,
      y = v.y + Math.sin(dir) * 39;
    if (blocked(x, y, 12) || (!p.car && dist(p, { x, y }) < 20)) continue;
    a.x = x;
    a.y = y;
    break;
  }
  a.onBoard = false;
  a.rideId = null;
  talkBubble(a, 'ここ、歩いてみよう。');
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
      return false;
    }
    steer(a, a.goHome, 94, dt, true);
    return true;
  }
  const c = life.company;
  if (c.mode === 'wait') return true;
  const q = c.destination || entrance || p.car || p,
    distance = dist(a, q);
  const boarding = q === p.car && !q.dead && Math.abs(q.speed) < 5;
  if (boarding && distance < 50 && los(a, q)) {
    a.onBoard = true;
    a.rideId = q.id;
    a.x = q.x;
    a.y = q.y;
    remember(c.id, '一緒にドライブした');
    talkBubble(a, '窓、開けていい？');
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

function groupPanel(a, add, button) {
  const ally = companion();
  if (ally) {
    const c = life.company,
      r = life.residents[c.id];
    add(
      r.name +
        '　' +
        (ally.onBoard
          ? '同乗中'
          : c.mode === 'wait'
          ? '待機中'
          : c.mode === 'meet'
          ? '待ち合わせに移動中'
          : '同行中')
    );
    if (!ally.onBoard) {
      const following = c.mode === 'follow';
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
  if (r.memories.length) {
    const event = r.memories.find(m => m.text !== '近況を話した');
    if (event) add('「' + (r.friend < 0 ? '忘れてないよ。' : '覚えてる？　') + event.text + 'よね」');
  }
  if (a.attention?.kind === 'protest')
    button('話を聞いてなだめる', () => {
      settleDispute(a, true);
      closeLife();
    });
  if (!people.includes(a) || ally === a) return;
  if (!r.contact)
    button('連絡先を交換する', () => {
      if (!r.met || r.friend < 0) {
        add('「まずは挨拶から、ね。」');
        return;
      }
      r.contact = true;
      remember(id, '連絡先を交換した');
      renderLife('social', a);
    });
  else if (!ally)
    button('散歩に誘う', () => {
      if (inviteResident(a)) closeLife();
      else add('「今はやめておくよ。」');
    });
}
