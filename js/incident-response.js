'use strict';

const responseTeams = {
  breakdown: {
    action: 'ロードサービスを呼ぶ',
    name: '整備士',
    color: '#f6ab41',
    delay: 14,
    line: 'エンジンを見ます。少し待って。',
    result: '整備士が故障車を修理した'
  },
  aid: {
    action: '救急に連絡する',
    name: '救急隊員',
    color: '#61c6ad',
    delay: 10,
    line: '救急です。ここから引き継ぎます。',
    result: '救急隊員が負傷者を救護した'
  },
  robbery: {
    action: '警察に通報する',
    name: '警察官',
    color: '#689ad5',
    delay: 12,
    line: '荷物を確保。持ち主に返します。',
    result: '警察官が被害者に荷物を返した'
  }
};

function needsResponse(e) {
  return (
    responseTeams[e.type] &&
    (e.stage === 'active' || e.stage === 'chase') &&
    !e.victim.dead &&
    !e.vehicle?.dead &&
    !e.thief?.dead
  );
}

function canReport(e) {
  return (
    !scene &&
    !e.dispatch &&
    shift?.eventId !== e.id &&
    needsResponse(e) &&
    (dist(p, e.victim) < 240 || dist(p, eventPosition(e)) < 240)
  );
}

function requestResponse(e, caller) {
  if (!cityEvents.includes(e) || !needsResponse(e) || e.dispatch || shift?.eventId === e.id) return false;
  if (caller === p && !canReport(e)) return false;
  const team = responseTeams[e.type];
  e.called = true;
  e.dispatch = {
    byPlayer: caller === p,
    caller: caller?.residentId,
    driver: !!caller?.traffic,
    at: time + team.delay
  };
  if (caller === p) {
    feed(team.name + 'に現場を伝えた。待っている間も手を貸せます。');
    tone('notice');
  }
  return true;
}

function incidentStatus(e) {
  if (e.stage === 'transport') return '病院へ搬送中';
  if (e.stage === 'return') return '持ち主へ届ける';
  if (e.stage === 'pickup') return '落とし物を探している';
  if (e.stage === 'courier') return (e.courier.residentId ? '住民' : '警察官') + 'が返却中';
  if (shift?.eventId === e.id) return 'あなたが勤務中に担当';
  const call = e.dispatch;
  if (!call) return '';
  const team = responseTeams[e.type];
  if (call.unit?.dead) return '現場での対応を中断';
  if (call.unit?.panic) return team.name + 'が一時退避中';
  if (call.started != null) return team.name + 'が対応中';
  const who = call.byPlayer ? 'あなた' : call.driver ? '後続車' : '住民';
  return who + 'が通報・' + team.name + 'が移動中';
}

function communityResult(e, reason) {
  e.community = true;
  if (e.type === 'aid') e.victim.hp = 65;
  finishCityEvent(e, true, reason);
}

function responseStep(e, dt) {
  // Calls made in older saves didn't have a responder or departure time.
  if (e.called && !e.dispatch) requestResponse(e);
  const call = e.dispatch;
  if (!call || time < call.at || !needsResponse(e)) return;
  if (shift?.eventId === e.id) {
    call.started = null;
    if (call.unit) call.unit.working = false;
    return;
  }
  const team = responseTeams[e.type];
  if (!call.unit) {
    const route = blockRoute(blocks[e.block]);
    const a = cityActor(route[2 + (e.id % 2)], -1, 'responder', e);
    a.color = team.color;
    a.serviceRole = e.type;
    call.unit = a;
  }
  const a = call.unit;
  if (a.dead) return;
  if (a.panic > 0) {
    a.panic = Math.max(0, a.panic - dt);
    call.started = null;
    a.working = false;
    return;
  }
  const q = e.thief || e.vehicle || e.victim;
  // Approach the bonnet from the pavement, clear of the warning triangle.
  const workSpot = e.vehicle ? { x: q.x + 22, y: q.y + (q.y < e.y ? 28 : -24) } : q;
  if (dist(a, workSpot) > (e.vehicle ? 7 : 25) || !los(a, q)) {
    citySteer(a, workSpot, e.thief ? 181 : 119, dt, true);
    return;
  }
  a.dir = ang(a, q);
  if (call.started == null) {
    call.started = time;
    talkBubble(a, team.line, 4);
    if (e.thief) {
      e.thief.arrested = true;
      e.thief.cityKind = 'caught';
      takeParcel(e, a);
      return;
    }
    a.working = true;
  }
  if (time - call.started >= (e.vehicle ? 9 : 6)) {
    talkBubble(e.victim, e.vehicle ? '助かった。路肩に寄せます。' : 'ありがとう、もう立てそうです。');
    communityResult(e, team.result);
  }
}

// A passer-by and the officer use the same physical handoff. The player can
// recover the item if the person carrying it has to flee.
function takeParcel(e, a) {
  e.stage = 'courier';
  e.courier = a;
  a.path = [];
  if (a.residentId) {
    a.attention.kind = 'deliver';
    talkBubble(a, 'これ、あなたのですか？');
  }
}

function dropParcel(e, a) {
  if (a.attention?.event === e.id) a.attention = null;
  e.item = { x: a.x, y: a.y };
  e.stage = 'pickup';
  e.courier = null;
  e.searchAt = time + 12;
}

function courierStep(e, dt) {
  const a = e.courier;
  if (a.dead || a.panic || (a.residentId && a.attention?.event !== e.id)) return dropParcel(e, a);
  if (dist(a, e.victim) > 29 || !los(a, e.victim)) {
    citySteer(a, e.victim, 96, dt, true);
    return;
  }
  a.dir = ang(a, e.victim);
  e.victim.dir = ang(e.victim, a);
  talkBubble(e.victim, 'それです！　ありがとう！');
  if (a.residentId) remember(a.residentId, '落とし物を持ち主に届けた');
  communityResult(e, a.residentId ? '通りがかりの住民が落とし物を届けた' : responseTeams.robbery.result);
}

function findParcel(e) {
  if (shift?.eventId === e.id) return;
  if (e.searchAt != null ? time < e.searchAt : e.duration - e.remaining < 20) return;
  const q = eventPosition(e);
  if (people.some(a => a.attention?.event === e.id && a.attention.kind === 'find' && !a.dead && !a.panic))
    return;
  const a = nearest(
    people.filter(n => availableWitness(n) && n.witnessed !== e.id && dist(n, q) < 165 && los(n, q)),
    165,
    q
  );
  if (!a) return;
  noticeStreet(a, 'find', q, 12, 'あれ、誰か落としたよ。');
  a.witnessed = e.id;
  a.attention.event = e.id;
}
