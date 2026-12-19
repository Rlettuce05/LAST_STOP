'use strict';

// Neighbours talk about places they know. Hearing directions never unlocks the destination.
const streetStories = {
  clock: {
    place: 0,
    lines: ['あの鐘、今日も早くない？', '君の時計、昨日から止まってるよ。'],
    tip: '潮待ち通りの時計屋さん、夕方に塔の明かりを見に来るよ。オレンジの上着が目印。',
    again: '塔を見上げてた？　私もつい腕時計と見比べちゃう。'
  },
  radio: {
    place: 0,
    lines: ['昨日の放送、聞いた？', '路地を出たら砂嵐だった。'],
    tip: '潮待ち通りの店と時計塔の間を北に入ってみて。赤いラジオ、まだ鳴るよ。',
    again: 'あの路地、二人で通るとどっちかが壁に貼りつくんだよね。'
  },
  kite: {
    place: 2,
    lines: ['凧、返してもらえた？', 'まだ木と交渉中。'],
    tip: '凧の丘に赤い凧が引っかかってる。ハルはあれを風見鶏だって言い張るんだ。',
    again: 'あの丘、手ぶらでも風の音だけで一日過ごせそうだよね。'
  },
  kiteFree: {
    place: 2,
    lines: ['赤い凧、街灯から外れたよ。', 'あっ、また飛んでる！'],
    tip: '凧の丘の案内板で糸巻きを借りられるよ。風に向かって走ってみて。',
    again: 'あの凧の尾、どこかで見た布だと思ったら、百貨店の屋上だ！'
  },
  parking: {
    place: 5,
    lines: ['うちの車、今夜こそ優勝だ。', 'まずエンジンかけてよ。'],
    tip: '第八駐車場の品評会、夜の七時からだよ。レンに聞いてみて。見物だけでも歓迎だって。',
    again: 'あそこ、車が古いほどみんな楽しそうに話すんだ。'
  },
  wheel: {
    place: 7,
    lines: ['屋上、また光ってたよ。', '観覧車は一周した？　まだ？'],
    tip: '風見百貨店の屋上に観覧車があるよ。ナギが夜になると電球をつけて回ってる。',
    again: '見上げると、ちょっとだけ回りそうに見えるんだよね。'
  },
  breakfast: {
    place: 9,
    lines: ['朝食、いっしょにどう？', '夕方の四時に集合ね。'],
    tip: '夜更け食堂の朝食は夕方から。港の夜勤に合わせたんだって。黒板を見てみて。',
    again: '夕方に「おはよう」って言われると、もう一日もらった気がしない？'
  },
  roof: {
    place: 13,
    lines: ['モール、もう入居者がいるよ。', 'ああ、完成予想図の猫ね。'],
    tip: '青空モール予定地の看板に、誰かが猫を描き足したんだ。建物より先に屋上が埋まりそう。',
    again: '次はあの猫のために日陰も描いてほしいね。'
  },
  pier: {
    place: 14,
    lines: ['次の船、何時だっけ？', 'ベンチに座ると毎回忘れる。'],
    tip: '潮見埠頭のベンチから港が見渡せるよ。忙しいときほど、あそこで休むことにしてる。',
    again: 'あそこでぼんやりしてると、船より雲のほうが速いことに気づくよ。'
  },
  rain: {
    place: 7,
    lines: ['傘、一本しかないよ。', 'じゃあ百貨店まで半分ずつ。'],
    tip: '風見百貨店の上、雨でも観覧車の電球を替える人がいるんだ。夜警のナギさんだよ。',
    again: '今度は晴れた晩に、あそこの灯りを数えてみよう。'
  }
};
const districtStories = {
  old: ['radio', 'clock'],
  homes: ['kite', 'parking'],
  city: ['wheel', 'breakfast'],
  works: ['roof', 'pier'],
  pier: ['pier', 'breakfast'],
  night: ['parking', 'breakfast']
};

function localWalker(a) {
  return (
    a.role === 'civil' &&
    a.route?.length === 4 &&
    a.residentId?.startsWith('street-') &&
    !a.routine &&
    a.club == null
  );
}

function initWalkers() {
  for (const a of people) {
    if (!localWalker(a) || a.reverseRoute != null) continue;
    // On migration, turn towards the previous corner on the same stretch of pavement.
    a.reverseRoute = Number(a.residentId.slice(7)) % 4 >= 2;
    if (a.reverseRoute) a.idx = (a.idx + 3) % 4;
  }
}

function canPause(a) {
  return (
    availableWitness(a) &&
    !waitingForBus(a) &&
    !a.commute &&
    !a.showReturn &&
    !fairRole(a) &&
    !a.detour &&
    !(a.lookUntil > time) &&
    !(a.reply?.at > time) &&
    !(life.residents[a.residentId].block === 5 && showNight() != null)
  );
}

function chatPeer(a) {
  return a.chat && people.find(b => b.id === a.chat.other && b.chat?.other === a.id);
}

function endChat(a) {
  if (!a.chat) return;
  const peer = chatPeer(a);
  for (const n of [a, peer]) {
    if (!n) continue;
    n.chat = null;
    if (n.speech?.casual) n.speech = null;
  }
}

function startChat(a, b, block) {
  const choices = districtStories[quarterKeys[block]];
  let topic = harborRain() ? 'rain' : choices[(a.id + (a.chats || 0) + dayNow()) % choices.length];
  if (dist(a, placeByBlock.get(streetStories[topic].place)) < 200)
    topic = choices.find(k => streetStories[k].place !== streetStories[topic].place) || 'kite';
  if (topic === 'kite' && life.street.kite?.freed) topic = 'kiteFree';
  for (const n of [a, b]) {
    const other = n === a ? b : a;
    n.chat = { other: other.id, at: time, topic, lead: n === a };
    n.chats = (n.chats || 0) + 1;
    n.nextChat = time + 75 + (n.id % 24);
    n.dir = ang(n, other);
  }
  talkBubble(a, streetStories[topic].lines[0], 2.8);
  a.speech.casual = true;
}

// Check passing walkers in their own block, even when the player is indoors.
function streetEncounters() {
  const st = life.street;
  if (st.nextChatCheck > time) return;
  st.nextChatCheck = time + 0.25;
  const walkers = new Map();
  for (const a of people) {
    if (a.chat) {
      const peer = chatPeer(a);
      const age = time - a.chat.at;
      if (!peer || age >= 8 || !canPause(a) || !canPause(peer) || dist(a, peer) > 95) endChat(a);
      else if (!a.chat.lead && age >= 3 && !a.chat.spoke) {
        a.chat.spoke = true;
        talkBubble(a, streetStories[a.chat.topic].lines[1], 3.6);
        a.speech.casual = true;
      }
      continue;
    }
    if (!localWalker(a) || a.nextChat > time || a.speech?.until > time || !canPause(a)) continue;
    const block = life.residents[a.residentId].block;
    if (blockId(a) !== block || st.chatAfter?.[block] > time) continue;
    if (!walkers.has(block)) walkers.set(block, []);
    const candidates = walkers.get(block);
    const peer = candidates.find(b => {
      if (a.reverseRoute === b.reverseRoute) return false;
      const distance = dist(a, b);
      return (
        distance >= 34 &&
        distance < 74 &&
        los(a, b) &&
        Math.cos(a.dir - ang(a, b)) > 0.45 &&
        Math.cos(b.dir - ang(b, a)) > 0.45
      );
    });
    if (peer) {
      startChat(peer, a, block);
      st.chatAfter ??= {};
      st.chatAfter[block] = time + 43;
    } else candidates.push(a);
  }
}

function streetConversation(a, add, button) {
  if (scene || p.car || !canTalkTo(a) || !los(p, a)) return;
  const r = life.residents[a.residentId];
  if (r.friend < 0) return;
  const peer = chatPeer(a);
  if (peer && canPause(a) && canPause(peer)) {
    const other = life.residents[peer.residentId];
    const story = streetStories[a.chat.topic];
    const place = placeByBlock.get(story.place);
    add(other.name + ' と立ち話をしている。');
    if (!a.chat.joined && other.friend >= 0)
      button('立ち話に加わる', () => {
        for (const n of [a, peer]) {
          n.chat.joined = true;
          const record = life.residents[n.residentId];
          record.met++;
          record.heard = { topic: n.chat.topic, at: time };
          remember(n.residentId, place.name + 'のことを三人で話した');
        }
        renderLife('social', a, { line: story.tip, place });
      });
  }
  const heard = r.heard?.topic;
  const story = streetStories[heard === 'kite' && life.street.kite?.freed ? 'kiteFree' : heard];
  if (!story) return;
  const place = placeByBlock.get(story.place);
  if (life.street.visitedAt?.[place.i] > r.heard.at)
    button(place.name + ' に行ったと伝える', () => {
      r.heard = null;
      remember(a.residentId, place.name + 'に行った感想を聞いた');
      renderLife('social', a, { line: story.again });
    });
  else if (!a.chat?.joined)
    button(place.name + ' の話をもう一度聞く', () => renderLife('social', a, { line: story.tip, place }));
}
