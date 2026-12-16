'use strict';

// A reaction temporarily interrupts an actor's route. References use saved entity IDs.
function noticeStreet(a, kind, source, duration, line) {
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
  if (obstacle === p.car) talkBubble(v, 'そこ、通りたいんだけど！');
  else talkBubble(v, '今日は歩きが正解か…');
}

function respondToIncident(e) {
  if (e.type !== 'aid' && e.type !== 'breakdown' && e.type !== 'robbery') return;
  if (e.victim.dead || e.stage === 'transport') return;
  if (e.nextWitness > time) return;
  e.nextWitness = time + 1;
  const victim = e.victim,
    help = e.type === 'aid';
  if (help && e.rescueAt && time >= e.rescueAt && shift?.eventId !== e.id) {
    e.community = true;
    victim.hp = 65;
    finishCityEvent(e, true, '通りがかりの住民が救護を手伝った');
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
      : e.witnesses === 2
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
  if (action === 'call') e.called = true;
}
function reactionStep(a, dt) {
  const h = a.attention;
  if (!h) return false;
  const e = h.event != null && cityEvents.find(e => e.id === h.event);
  if (time >= h.until || (h.event != null && (!e || e.stage === 'transport'))) {
    settleDispute(a);
    a.attention = null;
    return false;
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
      talkBubble(a, e.called ? '救急、もう来るって。' : '救急車を呼びました！');
    }
    if (h.kind === 'mediate' && peer && time > h.until - 4) settleDispute(peer);
  }
  return true;
}
