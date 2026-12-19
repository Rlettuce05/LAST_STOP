'use strict';

// The project owns the due date. The site survives it, including later rounds of upkeep.
const restAreas = {
  old: ['時守りのベンチ', '時計屋の余った歯車を、風鈴の短冊に。', '風鈴を鳴らす', '時計屋さんの音だ。'],
  homes: [
    'みんなの花壇',
    '一軒ずつ持ち寄った苗。じょうろは誰が使ってもいい。',
    '花壇に水をやる',
    'もう一輪、咲いたよ。'
  ],
  city: ['街角の新聞棚', '朝刊の束をほどいたら、一部はここに残しておく。', '地元紙を読む'],
  works: [
    '造船所の壁画',
    '船底用のペンキが二色。看板の絵は上から塗り直せる。',
    '壁画を塗り替える',
    '今度の絵もいいな。'
  ],
  pier: [
    '出航ベル',
    '引退した連絡船の鐘。出航の合図を、今でも覚えている人がいる。',
    '出航ベルを鳴らす',
    'おーい、乗せてくれ！'
  ],
  night: ['深夜の試聴席', '閉店したレコード店のスピーカー。ダイヤルを回すと、港の放送が入る。', '選局する']
};
const restAreaName = i => restAreas[quarterKeys[i]][0];
const renewalPlan = i => life.projects.find(plan => plan.i === i);
const renewalSite = i => life.street.objects.find(o => o.id === 'commons-' + i);

function ensureRenewalSite(i) {
  let o = renewalSite(i);
  if (!o) {
    const b = blocks[i];
    o = { id: 'commons-' + i, kind: 'commons', i, x: b.x + b.w - 27, y: b.y + 104 };
    life.street.objects.push(o);
  }
  o.label = o.finishedDay == null ? '復興工事の工程表' : restAreaName(i);
  return o;
}
// Pedestrians using the east pavement keep to the curb past the seat.
function passRestArea(a, goal) {
  if (Math.abs(a.x - goal.x) > 32 || goal.x % S !== S - 94) return goal;
  const site = renewalSite(blockId(goal));
  if (!site) return goal;
  const direction = Math.sign(goal.y - a.y);
  const ahead = direction * (site.y - a.y);
  if (ahead < -64 || ahead > 88) return goal;
  return { x: site.x + 23, y: a.y + direction * 16 };
}
function clearRenewalOffers(i) {
  life.offers = life.offers.filter(o => o.kind !== 'friend' || life.residents[o.subject]?.block !== i);
}
function beginRenewal(i, cost) {
  if (renewalPlan(i) || !pay(cost)) return false;
  life.projects.push({ i, day: dayNow() + 2 });
  ensureRenewalSite(i);
  clearRenewalOffers(i);
  return true;
}
function finishRenewals(day) {
  for (const plan of life.projects) {
    if (plan.day > day) continue;
    const o = ensureRenewalSite(plan.i);
    o.finishedDay = plan.day;
    o.label = restAreaName(plan.i);
    districtImpact(plan.i, 12, 16);
    empLog(areaName(plan.i) + ' 復興工事が完了　' + o.label);
  }
  life.projects = life.projects.filter(p => p.day > day);
}
function renewalGuide(i, button, close) {
  const site = renewalSite(i);
  if (!site) return;
  const plan = renewalPlan(i);
  const name = restAreaName(i) + (plan ? '（D' + (plan.day + 1) + ' 完成予定）' : '');
  button(name + ' を地図に記す', () => {
    waypoint = { x: site.x, y: site.y };
    close();
  });
}
function commonsPanel(o, add, button) {
  const key = quarterKeys[o.i],
    [name, story, action, reply] = restAreas[key],
    plan = renewalPlan(o.i);
  $('lifeTitle').textContent = name;
  add(areaName(o.i) + '　／　商店会');
  if (plan) {
    add(
      '復興工事の工程表　D' +
        (plan.day - 1) +
        ' 着工 → D' +
        plan.day +
        ' 組み立て → D' +
        (plan.day + 1) +
        ' 完成'
    );
    add(
      '完成時に治安 +12・景気 +16。' +
        (o.finishedDay == null ? 'ここに休憩所ができます。' : '整備中もご利用いただけます。')
    );
  }
  if (o.finishedDay == null) return;
  add(story);
  button('ベンチでひと休み', () => {
    closeLife();
    sitDown(o);
  });
  const watered = key === 'homes' && o.watered === dayNow();
  const ringing = o.rangAt != null && time - o.rangAt < 2;
  button(
    watered ? '今日は水やり済み' : ringing ? '余韻が響いている' : action,
    () => {
      closeLife();
      if (key === 'city' || key === 'night') return openPhone(key === 'city' ? 'news' : 'radio');
      if (key === 'homes') {
        o.watered = dayNow();
        feed('鉢いっぱいに花が開いた。');
      } else if (key === 'works') {
        o.sunset = !o.sunset;
        feed(o.sunset ? '夕焼けの造船所を描いた。' : '青い海に白い帆を描いた。');
      } else {
        o.rangAt = time;
        streetSound(key === 'old' ? 'bell' : 'ship', o);
        feed(key === 'old' ? '風鈴が涼しく鳴った。' : '低い鐘の音が岸壁に響いた。');
      }
      const a = people.find(
        n => availableWitness(n) && !n.chat && !n.reply && !(n.speech?.until > time) && dist(n, o) < 110
      );
      if (a) {
        a.dir = ang(a, o);
        a.lookUntil = time + 1.1;
        talkBubble(a, reply);
      }
    },
    watered || ringing
  );
}
