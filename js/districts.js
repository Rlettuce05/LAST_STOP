'use strict';
// Each column is a neighbourhood, with separate conditions and histories for its four blocks.
const districts = [
  {
    industry: '倉庫・小売',
    wage: 98,
    price: 95,
    demand: 5,
    traffic: 90,
    color: '#aecb9a',
    special: '倉庫直売の食料'
  },
  {
    industry: '金融・旅客',
    wage: 112,
    price: 115,
    demand: 9,
    traffic: 78,
    color: '#95cbe1',
    special: '融資相談・乗務員募集'
  },
  {
    industry: '市場・公共',
    wage: 105,
    price: 105,
    demand: 7,
    traffic: 82,
    color: '#e9bb84',
    special: '市場の食堂'
  },
  {
    industry: '物流・整備',
    wage: 108,
    price: 100,
    demand: 2,
    traffic: 95,
    color: '#b8aedb',
    special: '整備済み中古車'
  },
  {
    industry: '飲食・港湾',
    wage: 95,
    price: 88,
    demand: -4,
    traffic: 105,
    color: '#79cbbd',
    special: '港のまかない'
  }
];
const areaName = i => names[i % 5] + ' / ' + ['NORTH', 'CENTRAL', 'SOUTH', 'DOCK'][Math.floor(i / 5)];
const localPrice = (value, i = blockId(position())) => Math.round((value * districts[i % 5].price) / 100);
function districtInit() {
  life.visits ??= [];
  life.offers ??= [];
  life.cooldowns ??= {};
  life.incidents ??= [];
  life.projects ??= [];
  life.districts.forEach((d, i) => {
    d.history ??= [];
    d.outlook ??= 0;
    if (!d.history.length) recordConditions(d, i, dayNow());
  });
  visitDistrict();
}
function visitDistrict() {
  const i = blockId(position());
  if (life.visits.includes(i)) return;
  life.visits.push(i);
  if (life.visits.length > 1 && hudFull) {
    feed(areaName(i) + ' / ' + districts[i % 5].special + ' [B]');
    tone('discover');
  }
}
function demandIndex(i, day) {
  const d = life.districts[i];
  return clamp(
    Math.round(
      0.8 * d.trade +
        0.2 * d.safety +
        districts[i % 5].demand +
        Math.sin(day * 1.7 + i * 2.3) * 14 +
        (day === dayNow() ? d.outlook : 0)
    ),
    30,
    115
  );
}
function recordConditions(d, i, day) {
  d.history.push({
    day,
    safety: Math.round(d.safety),
    trade: Math.round(d.trade),
    demand: demandIndex(i, day)
  });
  d.history = d.history.slice(-7);
}
function growthStage() {
  if (goalDefs[3].ok()) return '都市の有力者';
  if (emp.assets.length >= 2) return '複数施設の経営者';
  if (emp.assets.length) return '小規模経営者';
  return careerRank() >= 1 ? '熟練労働者' : '一般市民';
}
function gangLevelSafe() {
  return member < 0 ? -1 : gangLevel(member);
}
function offer(kind, subject, title, detail, choice, cost) {
  const key = kind + '-' + subject;
  if (life.offers.some(a => a.key === key) || life.cooldowns[key] > dayNow()) return;
  life.offers.push({ key, kind, subject, title, detail, choice, cost, due: dayNow() + 2 });
  feed('相談 / ' + title + ' [B]');
  tone('discover');
}
function resolveOffer(o, accept) {
  if (!life.offers.includes(o)) return;
  const a = empAt(o.subject),
    r = life.residents[o.subject];
  if (
    (['staff', 'sale'].includes(o.kind) && !a) ||
    (o.kind === 'friend' && (!r || r.dead)) ||
    (o.kind === 'peace' && member !== o.subject)
  )
    accept = false;
  if (o.kind === 'friend' && r && renewalPlan(r.block)) {
    clearRenewalOffers(r.block);
    return;
  }
  if (accept && o.kind === 'friend') {
    if (!beginRenewal(r.block, o.cost)) return;
  } else if (accept && o.cost && !pay(o.cost)) return;
  life.offers = life.offers.filter(x => x !== o);
  life.cooldowns[o.key] = dayNow() + 5;
  let result = '見送り';
  if (o.kind === 'staff' && a) {
    if (accept) {
      a.morale = 98;
      a.trainingDay = dayNow();
      result = '待遇改善・士気98';
    } else if (a.staff) {
      a.staff--;
      syncStaff(a.i);
      result = '1人が独立し、競合の資金が増加';
      emp.rivals[0].capital += 120;
    }
  } else if (o.kind === 'sale' && a && accept) {
    const buyer = emp.rivals[0],
      amount = Math.round(enterpriseTypes[facilities[a.i].type].price * 0.9);
    const balance = cash;
    empRemove(a);
    cash = balance + amount;
    buyer.sites.push(a.i);
    if (scene?.b === facilities[a.i]) frontDesk();
    buyer.capital -= amount;
    result = buyer.name + ' に譲渡 +$' + amount;
  } else if (o.kind === 'friend' && r && !r.dead) {
    remember(o.subject, accept ? '商店街の相談に応じた' : '相談を見送った', accept ? 14 : -4);
    if (accept) {
      life.contacts[territory[r.block]]++;
      result = '復興計画と地元の紹介を獲得';
    }
  } else if (o.kind === 'peace' && accept) {
    life.truceUntil = dayNow() + 3;
    changeRep(member, -6);
    for (let i = 0; i < 3; i++) if (i !== member) changeRep(i, 10);
    result = '3日間休戦・他組織と関係改善';
  } else if (o.kind === 'training' && accept) {
    life.trainingUntil = dayNow() + 4;
    result = '次の4日間、勤務で1回のミスを免除';
  } else if (o.kind === 'contract' && accept) {
    career.contract = { site: o.subject, until: dayNow() + 5 };
    waypoint = { ...facilities[o.subject].door };
    result = '契約先を地図に登録 / 転職は現地で [J]';
  }
  journal(o.title + ' / ' + result);
  feed(result);
}
function strategyDay(day) {
  for (const o of [...life.offers]) if (o.due <= day) resolveOffer(o, false);
  finishRenewals(day);
  for (const [i, d] of life.districts.entries()) {
    d.outlook = Math.round(rand(-6, 6));
    d.stock = Math.min(100, d.stock + 15);
    recordConditions(d, i, day);
  }
  for (const a of emp.assets) {
    const name = facilities[a.i].name;
    if (a.staff && (a.morale < 60 || a.planUntil < day))
      offer(
        'staff',
        a.i,
        name + ' 待遇改善要求',
        '放置すると1人が退職し、競合と取引を始める。',
        '研修と待遇改善',
        65
      );
    else if (a.profitableDays >= 4 && emp.rivals[0].capital >= enterpriseTypes[facilities[a.i].type].price)
      offer(
        'sale',
        a.i,
        name + ' 買収提案',
        '経営権を競合に譲り、資金を次の投資に回せる。',
        '譲渡 +$' + Math.round(enterpriseTypes[facilities[a.i].type].price * 0.9),
        0
      );
  }
  const friend = Object.entries(life.residents).find(
    ([, r]) =>
      r.met && r.friend >= 10 && !r.dead && !renewalPlan(r.block) && life.districts[r.block].trade < 90
  );
  if (friend)
    offer(
      'friend',
      friend[0],
      friend[1].name + ' の相談',
      areaName(friend[1].block) +
        ' で「' +
        restAreaName(friend[1].block) +
        '」の工事を支援。2日後に景気と治安が回復する。',
      '商店街を支援',
      85
    );
  if (gangLevelSafe() >= 2 && !(life.truceUntil > day))
    offer(
      'peace',
      member,
      '他組織からの休戦案',
      '3日間、新たな抗争が止まる。自組織の信頼は6低下する。',
      '交渉をまとめる',
      0
    );
  if (careerRank() >= 1 && !(career.contract?.until > day)) {
    const i = facilities.findIndex((b, i) => b.type === 'shop' && i !== career.site);
    if (i >= 0)
      offer(
        'contract',
        i,
        facilities[i].name + ' からの誘い',
        '現地で就職すると5日間、給与が20%増える。次回勤務の制限は継続する。',
        '契約を予約',
        0
      );
  }
}
function renderDistricts(head, text, btn) {
  const here = blockId(position()),
    profile = districts[here % 5];
  head(areaName(here) + ' ・ ' + profile.industry);
  text('賃金指数 ' + profile.wage + ' / 物価 ' + profile.price + ' / 交通速度 ' + profile.traffic + '%');
  text('現地情報 ・ ' + profile.special);
  if (here % 5 === 3) {
    btn(
      '中古車を購入 $320 / HP 72・燃料60%',
      () => {
        const q = cityPoint(blocks[here]);
        if (!cars.some(v => dist(v, q) < 52) && confirm('中古車を $320 で購入しますか？') && pay(320)) {
          const v = vehicle(q.x, q.y, 0, choose(carColors));
          Object.assign(v, { hp: 72, fuel: 60, owned: true, owner: 'player' });
          cars.push(v);
          waypoint = q;
          life.usedDay = dayNow();
          empLog('中古車の引き渡し場所を地図に表示');
        }
      },
      cash < 320 || life.usedDay === dayNow() || cars.some(v => dist(v, cityPoint(blocks[here])) < 52)
    );
  } else if (here % 5 !== 1) {
    const price = localPrice(16, here);
    btn(
      '地元の軽食 $' + price + ' / 満腹 +30%',
      () => {
        if (pay(price)) {
          career.hunger = Math.min(100, career.hunger + 30);
          life.snackDay = dayNow();
        }
      },
      life.snackDay === dayNow() || cash < price || career.hunger >= 100
    );
  }
  for (const [i, d] of life.districts.entries()) {
    if (!life.visits.includes(i)) continue;
    head(areaName(i) + '  /  ' + gangs[territory[i]].short);
    const sites = facilities.filter(b => blockId(b.door) === i);
    text(sites.map(b => b.name).join(' ・ ') || '住宅・公共用地');
    const jobs = careers.filter(c => sites.some(b => b.type === c.site));
    if (jobs.length) text('求人 / ' + jobs.map(c => c.name).join(' ・ '));
    text(
      '景気 ' +
        d.history.map(v => v.trade).join(' → ') +
        ' / 治安 ' +
        d.history.map(v => v.safety).join(' → ')
    );
    text('需要 ' + demandIndex(i, dayNow()) + ' / 明日の予測 ' + demandIndex(i, dayNow() + 1) + ' ±6');
    renewalGuide(i, btn, empClose);
    if (!renewalPlan(i) && (emp.assets.length >= 2 || gangLevelSafe() >= 2))
      btn(
        (renewalSite(i) ? '再整備を支援' : '復興を支援') +
          ' $180　' +
          restAreaName(i) +
          ' / 2日後に治安+12・景気+16',
        () => beginRenewal(i, 180),
        cash < 180
      );
  }
  head('事件記録');
  for (const e of life.incidents)
    text('D' + (e.day + 1) + ' ' + areaName(e.i) + ' / ' + (e.outcome || e.label));
}
function renderStrategy(head, text, btn) {
  head('相談と交渉');
  if (!life.offers.length)
    text('保留中の相談はありません。勤務実績、住民との交流、事業の状況によって相談が届きます。');
  for (const o of life.offers) {
    head(o.title + ' / D' + (o.due + 1) + 'まで');
    text(o.detail);
    btn(
      o.choice + (o.cost ? ' $' + o.cost : ''),
      () => {
        if (o.kind === 'sale' && !confirm(o.title + '　' + o.choice + ' で手放しますか？')) return;
        resolveOffer(o, true);
      },
      cash < o.cost
    );
    btn('見送る', () => resolveOffer(o, false));
  }
  head('運営記録');
  for (const a of emp.assets) {
    text(facilities[a.i].name + ' / ' + a.staff + '人・士気 ' + a.morale);
    text('日次利益 ' + (a.ledger?.map(x => '$' + x.net).join(' → ') || '未決算'));
    if (emp.assets.length >= 2)
      btn(
        '店長に3日間委任 $75 / 需要に応じて計画を更新',
        () => {
          if (pay(75)) a.delegatedUntil = dayNow() + 3;
        },
        cash < 75 || a.delegatedUntil > dayNow() || !a.staff
      );
  }
  for (const rival of emp.rivals)
    text(
      rival.name +
        ' ・ 資本 $' +
        rival.capital +
        ' / ' +
        (rival.sites.map(i => facilities[i].name).join('、') || '進出準備中')
    );
  for (const entry of emp.history) text(entry);
}
