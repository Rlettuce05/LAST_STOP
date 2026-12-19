'use strict';

// A reaction temporarily interrupts an actor's route. References use saved entity IDs.
function noticeStreet(a, kind, source, duration, line) {
  endChat(a);
  a.attention = { kind, x: source.x, y: source.y, until: time + duration };
  a.dir = ang(a, source);
  a.path = [];
  talkBubble(a, line);
}
function availableWitness(a) {
  return (
    a.residentId &&
    !a.dead &&
    !a.panic &&
    !a.onBoard &&
    !a.attention &&
    !a.goHome &&
    a.residentId !== life.company?.id
  );
}
function protest(a, source) {
  noticeStreet(a, 'protest', source, 10, '先に進めないよ！');
  const listener = people.find(n => n !== a && availableWitness(n) && dist(n, a) < 145);
  if (!listener) return;
  noticeStreet(listener, 'mediate', a, 10, '鳴らしても道は広がらないよ。');
  listener.attention.other = a.id;
  a.attention.other = listener.id;
}
function settleDispute(a, helped = false) {
  if (a.attention?.kind !== 'protest') return;
  const other = people.find(n => n.id === a.attention.other);
  if (other?.attention?.other === a.id) {
    other.attention = null;
    other.reply = { at: time + 1.8, text: '今度は自転車で来よう。' };
  }
  a.attention = null;
  talkBubble(a, helped ? '聞いてくれてありがとう。' : '大声出して、ごめん。');
  if (helped) {
    remember(a.residentId, '渋滞の時に話を聞いてくれた', 5);
    life.residents[a.residentId].met++;
  }
}

function driverComplaint(v, obstacle) {
  v.complaintAt = time + 24;
  streetSound('horn', v);
  reactToSound(v, 'queue');
  const incident = cityEvents.find(e => e.vehicle === obstacle);
  if (incident && requestResponse(incident, v)) talkBubble(v, '修理を呼んでおきましたよ！');
  else if (obstacle === p.car) talkBubble(v, 'そこ、通りたいんだけど！');
  else talkBubble(v, '今日は歩きが正解か…');
}

function respondToIncident(e, dt = 0) {
  if (e.victim.dead || e.stage === 'transport') return;
  if (e.stage === 'courier') return courierStep(e, dt);
  if (e.stage === 'return') return;
  if (e.duration - e.remaining < 1 && !e.intro) {
    e.intro = true;
    talkBubble(
      e.victim,
      e.type === 'cargo'
        ? 'あれ？　かばんがない…'
        : e.type === 'robbery'
        ? 'かばんを取られた！'
        : e.type === 'breakdown'
        ? '動かない…修理を頼めますか？'
        : '誰か、来てください！',
      5
    );
  }
  responseStep(e, dt);
  if (!cityEvents.includes(e) || e.stage === 'courier' || e.nextWitness > time) return;
  e.nextWitness = time + 1;
  if (e.stage === 'pickup') return findParcel(e);
  const victim = e.victim,
    help = e.type === 'aid';
  if (help && e.rescueAt && e.helperId != null) {
    const helper = people.find(n => n.id === e.helperId);
    if (
      !helper ||
      helper.dead ||
      helper.panic ||
      helper.attention?.event !== e.id ||
      dist(helper, victim) > 40
    ) {
      e.rescueAt = null;
      e.helperId = null;
    }
  }
  if (help && e.rescueAt && time >= e.rescueAt && shift?.eventId !== e.id) {
    communityResult(e, '通りがかりの住民が救護を手伝った');
    return;
  }
  const witnesses = people
    .filter(a => availableWitness(a) && dist(a, victim) < 220 && !(a.witnessed === e.id))
    .sort((a, b) => dist(a, victim) - dist(b, victim));
  if (!witnesses.length || (e.witnesses || 0) >= 3) return;
  const a = witnesses[0];
  e.witnesses = (e.witnesses || 0) + 1;
  a.witnessed = e.id;
  const action =
    help &&
    !e.rescueAt &&
    !people.some(n => n.attention?.event === e.id && n.attention.kind === 'help' && !n.dead)
      ? 'help'
      : e.witnesses === 2 && !e.called && shift?.eventId !== e.id
      ? 'call'
      : 'watch';
  noticeStreet(
    a,
    action,
    victim,
    action === 'help' ? 19 : 8,
    action === 'help'
      ? '大丈夫ですか？'
      : action === 'call'
      ? help
        ? '救急に連絡します！'
        : e.type === 'breakdown'
        ? '修理を頼んでみる。'
        : '警察に知らせるよ。'
      : '何があったんだろう？'
  );
  a.attention.event = e.id;
  if (action === 'call') requestResponse(e, a);
}
function reactionStep(a, dt) {
  const h = a.attention;
  if (!h) return false;
  const e = h.event != null && cityEvents.find(e => e.id === h.event);
  if (h.kind === 'deliver' && e?.courier === a) return true;
  if (time >= h.until || (h.event != null && (!e || e.stage === 'transport' || e.stage === 'return'))) {
    settleDispute(a);
    a.attention = null;
    return false;
  }
  if (h.kind === 'find') {
    if (e.stage !== 'pickup') {
      a.attention = null;
      return false;
    }
    const item = eventPosition(e);
    if (dist(a, item) > 18 || !los(a, item)) steer(a, item, 78, dt, true);
    else takeParcel(e, a);
    return true;
  }
  const peer = h.other && people.find(n => n.id === h.other && !n.dead);
  const q = peer || h,
    distance = dist(a, q);
  const stop = h.kind === 'help' ? 29 : peer ? 44 : 88;
  if (h.kind !== 'call' && distance > stop) steer(a, q, 76, dt, true);
  else {
    a.dir = ang(a, q);
    if (h.kind === 'help' && !e.rescueAt) {
      h.kneel = true;
      e.rescueAt = time + 38;
      e.helperId = a.id;
      h.until = e.rescueAt + 3;
      const reported = requestResponse(e, a);
      talkBubble(a, reported ? '救急に連絡しました！' : 'ここで一緒に待ちます。');
    }
    if (h.kind === 'mediate' && peer && time > h.until - 4) settleDispute(peer);
  }
  return true;
}
