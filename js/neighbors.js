'use strict';

const clubs = [
  {
    residents: [0, 3],
    names: ['陸', 'ニコ'],
    hours: [16, 22],
    base: '高架下のたまり場',
    car: '相乗りクーペ',
    roots: '工場の採用が止まった年、行き場のない若者が集まった。仲間を支えた者ほど発言力がある。',
    talk: ['今日こそ波止場キャッチ、三連勝。', 'その前に自販機のおつり返せよ。'],
    cause: '若者向けの居場所をつくる',
    effects: [6, 2]
  },
  {
    residents: [8, 11],
    names: ['ユリア', '真木'],
    hours: [19, 3],
    base: '劇場裏のラウンジ',
    car: '送迎セダン',
    roots: '劇場の客引きから商店の仲介まで手を広げた。稼ぎと顔の広さがものをいう。',
    talk: ['今夜の席、まだ空いてる？', '満席って書くと急に売れるの。'],
    cause: '商店の夜市を開く',
    effects: [1, 7]
  },
  {
    residents: [56, 59],
    names: ['永井', 'サキ'],
    hours: [4, 11],
    base: '荷役組合の詰所',
    car: '荷役ワゴン',
    roots: '港湾労働者の互助組織が港を仕切るようになった。地元への忠誠と結束を重んじる。',
    talk: ['岸壁の弁当、二つ余ったぞ。', '夜勤帰りの連中を呼ぼう。'],
    cause: '港の共同食堂を支える',
    effects: [4, 4]
  }
];
function initNeighbors() {
  for (const [f, c] of clubs.entries()) {
    c.residents.forEach((n, k) => {
      const id = 'street-' + n,
        a = people.find(n => n.residentId === id),
        r = life.residents[id];
      if (!a || !r) return;
      if (r.gang == null && !r.met && !r.memories.length) {
        r.name = c.names[k];
        r.job = ['工場の臨時工', '劇場スタッフ', '港湾作業員'][f];
      }
      r.gang = f;
      a.club = f;
      a.partnerIndex = k;
      a.color = gangs[f].color;
    });
    if (!cars.some(v => v.club === f)) {
      const h = gangHQ[f],
        v = cars.find(v => v.owner === 'private' && !v.owned && !v.stolen && !v.driver && dist(v, h) < 40);
      if (v) Object.assign(v, { club: f, owner: 'club', kind: c.car, color: gangs[f].color });
    }
  }
}
function gathering(f) {
  const [from, to] = clubs[f].hours,
    hour = minuteOfDay() / 60;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}
function clubStep(a, dt) {
  if (a.club == null) return false;
  const f = a.club,
    k = a.partnerIndex,
    h = gangHQ[f];
  if (!gathering(f)) {
    if (a.atClub) {
      a.atClub = false;
      a.path = [];
    }
    // Rejoin the perimeter via the pavement, avoiding the building's corners.
    if (a.route && dist(a, a.route[a.idx]) > 20) {
      steer(a, a.route[a.idx], 54, dt, true);
      return true;
    }
    return false;
  }
  const q = { x: h.x + (k ? 37 : -28), y: h.y - 3 };
  if (dist(a, q) > 6) {
    steer(a, q, 75, dt, true);
    return true;
  }
  a.atClub = true;
  a.dir = k ? Math.PI : 0;
  const partner = people.find(
    other =>
      other !== a &&
      other.club === f &&
      other.residentId !== life.company?.id &&
      !other.dead &&
      !other.panic &&
      !other.onBoard &&
      dist(a, other) < 100
  );
  if (!k && partner && !(a.nextChat > time) && !(partner.speech?.until > time)) {
    a.nextChat = time + 55;
    talkBubble(a, clubs[f].talk[0]);
    partner.reply = { at: time + 2.6, text: clubs[f].talk[1] };
  }
  return true;
}
function clubMemberNear(a, atBase = false) {
  if (a?.club == null || scene || p.car || a.dead || a.onBoard || a.panic || a.attention || outingLimit(a))
    return false;
  const h = gangHQ[a.club];
  return (atBase ? dist(p, h) < 56 && dist(a, h) < 105 && dist(a, p) < 105 : canTalkTo(a)) && los(p, a);
}

function introductionWait() {
  return Math.max(0, Math.ceil((life.lastContact ?? -100) + 20 - time));
}
function introducedBy(r, f) {
  return r.introductions?.includes(f) || (r.introduced && !r.introductions && territory[r.block] === f);
}
// A resident may know somebody at work and belong to a different club.
function creditIntroduction(r, f) {
  if (life.contacts[f] >= 2 || introducedBy(r, f)) return false;
  r.introductions ??= r.introduced ? [territory[r.block]] : [];
  r.introductions.push(f);
  life.contacts[f]++;
  return true;
}
function clubContact(f, a = people.find(n => n.club === f && clubMemberNear(n, true)), atBase = true) {
  if (a?.club !== f || !clubMemberNear(a, atBase)) return false;
  const r = life.residents[a.residentId];
  if (!r || r.dead || r.friend < 0) return false;
  if (member !== f) {
    if (introductionWait() || !creditIntroduction(r, f)) return false;
    life.lastContact = time;
    journal(r.name + ' が ' + gangs[f].short + ' に紹介してくれた');
  } else if (r.contact) return false;
  r.met++;
  r.contact = true;
  remember(a.residentId, atBase ? clubs[f].base + 'で知り合った' : '通りで仲間を紹介してくれた', 5);
  const walk = clubWalk(a);
  messageFrom(r.name, walk.invite, walk.place.i);
  return true;
}

function introductionButton(a, button, atBase) {
  const f = a.club,
    r = life.residents[a.residentId];
  if (member === f || life.contacts[f] >= 2 || r.friend < 0 || introducedBy(r, f)) return;
  const wait = introductionWait();
  const text =
    (atBase ? r.name + ' に紹介を頼む' : gangs[f].short + ' に紹介してもらう') +
    (wait ? '　あと' + wait + '秒' : '');
  button(
    text,
    () => {
      if (!clubContact(f, a, atBase)) return;
      if (!atBase) renderLife('social', a, { line: 'みんなに話しておくよ。' });
    },
    wait > 0
  );
}

function clubActions(f, desc, add, own) {
  const c = clubs[f],
    [a, b] = c.hours;
  desc.textContent += '　' + c.base + '（' + a + '〜' + b + '時）　' + c.roots;
  const here = people.filter(n => n.club === f && clubMemberNear(n, true));
  if (!here.length) desc.textContent += '　今は誰もいない。通りで見かけたら話しかけてみよう。';
  if (!own && life.contacts[f] < 2 && introductionWait() && here.length)
    desc.textContent += '　拠点を閉じると時間が進みます。';
  for (const actor of here) {
    const r = life.residents[actor.residentId];
    introductionButton(actor, add, true);
    add(r.name + ' と話す' + (!own && introducedBy(r, f) ? '　紹介済み' : ''), () => {
      gangClose();
      openLife('social', actor);
    });
    guideButton(actor, add, true);
    if (own && !companion())
      add(
        r.name + ' を誘う',
        () => {
          if (!clubMemberNear(actor, true)) return;
          r.contact = true;
          r.met = Math.max(1, r.met);
          if (inviteResident(actor)) gangClose();
        },
        r.friend < 0
      );
  }
  if (!own) return;
  const rank = gangLevel(f);
  const v = cars.find(v => v.club === f && !v.stolen && !v.dead);
  if (v && rank >= 1)
    add(c.car + ' の場所を確認', () => {
      waypoint = { x: v.x, y: v.y };
      gangClose();
    });
  if (rank >= 2)
    add(
      c.cause + '　組織資金 $100',
      () => {
        if (emp.policyDay[f] === dayNow() || emp.gangFunds[f] < 100) return;
        emp.gangFunds[f] -= 100;
        emp.policyDay[f] = dayNow();
        const i = blockId(gangHQ[f]);
        districtImpact(i, ...c.effects);
        life.communityDay = { i, day: dayNow(), f };
        cityLog(gangs[f].short + '　' + c.cause, false, false);
        for (const a of people)
          if (a.club === f && !a.dead) remember(a.residentId, c.cause + '計画に協力した', 3);
      },
      emp.policyDay[f] === dayNow() || emp.gangFunds[f] < 100
    );
}
function together(event, words, line) {
  const a = companion();
  if (
    !a ||
    scene ||
    a.panic ||
    life.company.leaving != null ||
    dist(a, position()) > 96 ||
    life.company.mode !== 'follow'
  )
    return;
  const r = life.residents[a.residentId];
  if (!r.shared) r.shared = {};
  if (r.shared[event] !== dayNow()) {
    r.shared[event] = dayNow();
    remember(a.residentId, words, 3);
  }
  talkBubble(a, line);
  return a;
}
function neighborChat(a, add, button) {
  const r = life.residents[a.residentId];
  if (a.club != null) {
    const c = clubs[a.club],
      other = life.residents['street-' + c.residents[1 - a.partnerIndex]];
    add('「' + c.roots + '」');
    if (life.company?.id !== a.residentId && r.contact && !a.panic && r.friend >= 0)
      add('「' + clubWalk(a).invite + '」', 'conversation');
    if (clubMemberNear(a)) {
      introductionButton(a, button, false);
      guideButton(a, button, false);
    }
    button(gangs[a.club].short + ' の近況を聞く', () => {
      const hours = c.hours;
      add(
        '「' +
          c.base +
          'なら' +
          hours[0] +
          '時からだよ。' +
          (!other || other.dead ? '今は少し寂しいけどね。' : other.name + 'も顔を出すよ」')
      );
    });
    if (member === a.club && life.company?.id === a.residentId && !scene && dist(p, a) < 75) {
      const funds = emp.gangFunds[member];
      button('地元の相談を聞く', () => {
        add('「' + c.cause + 'のはどうかな。幹部なら拠点で組織資金を使えるよ。今は $' + funds + ' ある」');
      });
    }
  }
  if (
    a === companion() &&
    life.company.leaving == null &&
    !scene &&
    !p.car &&
    !a.onBoard &&
    dist(p, a) < 80
  ) {
    button(
      '軽食を分ける　$12',
      () => {
        if (!pay(12)) return;
        career.hunger = Math.min(100, career.hunger + 18);
        closeLife();
        together('meal', '二人で軽食を分けた', '半分こって、なぜかおいしいね。');
      },
      cash < 12 || career.hunger >= 100 || life.company.mode !== 'follow'
    );
  }
  if (r.met && r.friend >= 0 && r.site == null && !a.chat && !r.heard) {
    const role = growthStage();
    add(
      emp.assets.length
        ? '「自分の店を持ったんだってね。どんな店？」'
        : careerRank() > 0
        ? '「仕事、任されることが増えたでしょ？」'
        : member >= 0
        ? '「' + gangs[member].short + 'で見かけたよ」'
        : '「今は' + role + 'か。焦らずいこうよ」'
    );
  }
}
function drawClubLife() {
  for (const [f, q] of gangHQ.entries()) {
    const c = clubs[f],
      active = gathering(f);
    rect(q.x - 49, q.y - 4, 98, 8, '#192d30a6');
    if (f === 0) {
      for (let k = 0; k < 4; k++) rect(q.x - 49 + k * 24, q.y - 4, 13, 8, '#e89f56');
    } else if (f === 1) {
      for (let k = -2; k <= 2; k++) circ(q.x + k * 22, q.y, 4, active ? '#ffb1d9' : '#624d74');
    } else {
      for (let k of [-1, 1]) {
        rect(q.x + k * 46 - 8, q.y - 8, 16, 16, '#957254');
        outline(q.x + k * 46 - 8, q.y - 8, 16, 16, '#e4be82');
      }
    }
    if (active && dist(q, p) < 220) txt(c.base, q.x, q.y + 21, '#f8e8cc', 11, 'center', 750);
    if (life.communityDay?.f === f && life.communityDay.day === dayNow()) {
      txt(c.cause, q.x, q.y - 66, '#ffe39c', 13, 'center', 800);
      for (let i = -3; i <= 3; i++) circ(q.x + i * 19, q.y - 55, 4, i % 2 ? '#e5a855' : '#ffe69e');
    }
  }
}
