'use strict';

const enterpriseTypes = {
  shop: { price: 600, base: 125 },
  cafe: { price: 850, base: 155 },
  garage: { price: 1100, base: 200 },
  job: { price: 1450, base: 245 },
  taxi: { price: 1250, base: 210 }
};

const goalDefs = [
  { name: '最初の足場', text: '現金を用意し、最初の事業を取得する', ok: () => emp.assets.length > 0 },
  {
    name: '自分で働かなくても稼ぐ',
    text: '従業員を雇い、黒字の日次収支を得る',
    ok: () => emp.assets.some(a => a.staff && a.last > 0)
  },
  {
    name: '街に名前を残す',
    text: '2施設を所有し、合計3人以上を雇う',
    ok: () => emp.assets.length >= 2 && emp.assets.reduce((n, a) => n + a.staff, 0) >= 3
  },
  {
    name: '都市の有力者',
    text: '3施設かつ純資産$5000、または組織頭目になる',
    ok: () => (emp.assets.length >= 3 && empNet() >= 5000) || (member >= 0 && gangLevel(member) >= 4)
  }
];

let emp;

const empSites = () => facilities.map((b, i) => ({ b, i })).filter(o => enterpriseTypes[o.b.type]);

function empInit() {
  emp = {
    assets: [],
    loan: 0,
    arrears: 0,
    defaults: 0,
    lastDay: Math.floor(careerNow() / 1440),
    rivals: [
      { name: 'NORTHSTAR', color: '#a8b9ef', capital: 950, sites: [] },
      { name: 'MERIDIAN', color: '#d5a3cb', capital: 1100, sites: [] }
    ],
    milestones: [],
    gangFunds: [160, 160, 160],
    gangOrders: [],
    history: [],
    lastNotice: 0,
    policyDay: [-1, -1, -1],
    network: '',
    losses: 0
  };
  life.emp = emp;
}

function empLoad() {
  if (life.emp && Array.isArray(life.emp.assets)) {
    emp = life.emp;
    emp.assets = emp.assets.filter(a => enterpriseTypes[facilities[a.i]?.type]);
  } else empInit();
  if (
    life.store >= 0 &&
    !emp.assets.some(a => a.i === life.store) &&
    enterpriseTypes[facilities[life.store]?.type]
  )
    emp.assets.push({
      i: life.store,
      staff: career.employees || 0,
      level: 1,
      reserve: 0,
      last: 0,
      damage: 0
    });
  emp.lastDay = Math.floor(careerNow() / 1440);
  life.emp = emp;
}

const empAt = i => emp.assets.find(a => a.i === i),
  empRival = i => emp.rivals.find(r => r.sites.includes(i));

function empPrice(i) {
  return Math.round(enterpriseTypes[facilities[i].type].price * (empRival(i) ? 1.25 : 1));
}

function empNet() {
  return (
    cash +
    life.bank +
    emp.assets.reduce(
      (n, a) =>
        n +
        Math.max(
          0,
          Math.round(enterpriseTypes[facilities[a.i].type].price * (0.7 + 0.3 * a.level) - a.damage * 2)
        ) +
        a.reserve,
      0
    ) +
    (life.home ? 1200 : 0) -
    emp.loan -
    career.debt
  );
}

function empLog(s) {
  emp.history.unshift('D' + (Math.floor(careerNow() / 1440) + 1) + ' ' + s);
  emp.history = emp.history.slice(0, 12);
  journal(s);
  feed(s);
}

function empBuy(i) {
  let b = facilities[i];
  if (!b || !enterpriseTypes[b.type] || empAt(i) || !careerAt(b) || wanted || life.casePoints) return false;
  if (
    emp.assets.length &&
    (!emp.assets.some(a => (a.profitableDays || 0) >= 3) || cash < empPrice(i) + 100)
  ) {
    feed('拡張には3日分の黒字実績と運転資金$100が必要です', true);
    return false;
  }
  if (!pay(empPrice(i))) return false;
  let r = empRival(i);
  if (r) {
    let sale = empPrice(i);
    r.sites = r.sites.filter(x => x !== i);
    if (scene?.b === b) frontDesk();
    r.capital += sale;
  }
  emp.assets.push({
    i,
    staff: 0,
    level: 1,
    reserve: 0,
    last: 0,
    damage: 0,
    plan: 'steady',
    planUntil: dayNow() + 2,
    morale: 80,
    profitableDays: 0
  });
  if (life.store < 0) life.store = i;
  empLog(b.name + ' を取得。施設管理が解放された');
  return true;
}

function empRemove(a, forced = false) {
  if (!emp.assets.includes(a)) return;
  life.offers = life.offers.filter(o => !(o.subject === a.i && ['staff', 'sale'].includes(o.kind)));
  let b = facilities[a.i];
  if (career.id === 'owner' && career.site === a.i) {
    if (shift) careerEnd('店舗所有権喪失', true);
    career.id = null;
    career.site = -1;
    career.owner = false;
    career.employees = 0;
  }
  emp.assets = emp.assets.filter(x => x !== a);
  syncStaff(a.i);
  if (life.store === a.i) life.store = emp.assets[0]?.i ?? -1;
  if (forced) {
    emp.losses++;
    offer(
      'training',
      'recovery',
      '再就職支援',
      '競合企業が元従業員を受け入れます。研修で勤務ミスを1件免除。',
      '研修に参加',
      0
    );
    emp.rivals[0].capital += a.staff * 60;
    empLog(b.name + ' が差し押さえられた');
  } else {
    cash += Math.max(0, Math.round(enterpriseTypes[b.type].price * 0.55 - a.damage * 2)) + a.reserve;
    empLog(b.name + ' を売却した');
  }
}

function empLoan(n) {
  if (
    n <= 0 ||
    emp.loan + n > creditLimit() ||
    emp.defaults ||
    wanted ||
    life.casePoints ||
    career.debt ||
    !careerAt(facilities.find(b => b.type === 'bank'))
  )
    return false;
  cash += n;
  emp.loan += n;
  empLog('事業融資 $' + n + ' / 日次利息2%');
  return true;
}

function empRepay(n) {
  let v = Math.min(cash, emp.loan, n);
  if (v <= 0) return;
  cash -= v;
  emp.loan -= v;
  if (!emp.loan) {
    emp.arrears = 0;
    emp.defaults = 0;
  }
  empLog('融資返済 $' + v);
}

// A buyout changes who gets paid. It does not create another pool of customers.
function marketOverlap(a) {
  const b = facilities[a.i],
    sector = type => (['shop', 'cafe'].includes(type) ? 'food' : 'transport');
  const sites = [...emp.assets.filter(o => o.staff).map(o => o.i), ...emp.rivals.flatMap(r => r.sites)];
  return sites.reduce((weight, i) => {
    if (i === a.i) return weight;
    const other = facilities[i];
    if (b.type === other.type || blockId(b.door) === blockId(other.door)) return weight + 1;
    if (sector(b.type) !== sector(other.type)) return weight;
    return weight + (dist(b.door, other.door) < 1150 ? 0.8 : 0.4);
  }, 0);
}
function empForecast(a) {
  let b = facilities[a.i],
    d = life.districts[blockId(b.door)],
    near = emp.rivals.reduce(
      (n, r) =>
        n +
        r.sites.filter(i => blockId(facilities[i].door) === blockId(b.door) || facilities[i].type === b.type)
          .length,
      0
    );
  const overlap = marketOverlap(a);
  let sales = Math.round(
    ((enterpriseTypes[b.type].base *
      1.3 *
      (0.35 + (0.65 * d.trade) / 100) *
      (0.55 + (0.45 * d.safety) / 100) *
      (1 + 0.4 * (a.level - 1)) *
      Math.min(1.2, a.staff * 0.58)) /
      (1 + overlap * 0.18)) *
      (1 - a.damage / 120) *
      businessFactor(a)
  );
  let wages = a.staff * 28;
  return { sales, wages, net: sales - wages - 12, near, overlap };
}

function empDaily(day) {
  for (let r of emp.rivals) {
    rivalInvestment(r);
    r.capital += r.sites.reduce(
      (n, i) =>
        n +
        Math.round(
          ((enterpriseTypes[facilities[i].type].base * life.districts[blockId(facilities[i].door)].trade) /
            100) *
            0.48
        ),
      45
    );
    let target = empSites()
      .filter(o => !empAt(o.i) && !empRival(o.i))
      .sort((a, b) => rivalInterest(r, b) - rivalInterest(r, a))[0];
    if (target && day % 3 === 0 && r.capital >= enterpriseTypes[target.b.type].price && r.sites.length < 2) {
      r.capital -= enterpriseTypes[target.b.type].price;
      r.sites.push(target.i);
      if (scene?.b === target.b) frontDesk();
      empLog(r.name + ' が ' + target.b.name + ' を買収');
    }
  }
  for (let a of [...emp.assets]) {
    if (a.delegatedUntil >= day && a.staff) {
      a.plan = businessDemand(a, day) >= 75 ? 'expand' : 'steady';
      a.planUntil = day;
    }
    let f = empForecast(a);
    a.ledger = [...(a.ledger || []), { day, sales: f.sales, wages: f.wages, net: f.net }].slice(-10);
    a.last = f.net;
    a.profitableDays = (a.profitableDays || 0) + (f.net > 0 ? 1 : 0);
    a.morale = clamp((a.morale ?? 80) + (f.net > 0 ? 1 : -4), 25, 100);
    if (f.net >= 0) {
      cash += f.net;
      stats.earned += f.net;
    } else {
      let cost = -f.net,
        paid = Math.min(cash, cost);
      cash -= paid;
      career.debt += cost - paid;
    }
    empLog(facilities[a.i].name + ' 営業収支 ' + (f.net >= 0 ? '+' : '') + '$' + f.net);
    if (a.staff && life.districts[blockId(facilities[a.i].door)].safety < 48 && a.damage < 60) {
      a.damage = Math.min(60, a.damage + (a.securityUntil >= day ? 2 : 6));
    }
  }
  if (emp.loan) {
    emp.loan += Math.ceil(emp.loan * 0.02);
    let due = Math.min(emp.loan, Math.max(45, Math.ceil(emp.loan * 0.12)));
    if (cash >= due) {
      cash -= due;
      emp.loan -= due;
      emp.arrears = 0;
      empLog('融資の定期返済 $' + due);
    } else {
      emp.arrears++;
      empLog('返済遅延 ' + emp.arrears + '/3');
      if (emp.arrears >= 3) {
        let a = emp.assets.at(-1);
        if (a) {
          emp.loan = Math.max(0, emp.loan - Math.round(enterpriseTypes[facilities[a.i].type].price * 0.5));
          empRemove(a, true);
        }
        emp.defaults++;
        emp.arrears = 0;
        if (!emp.loan) emp.defaults = 0;
      }
    }
  }
  for (let f = 0; f < 3; f++)
    emp.gangFunds[f] = Math.min(2000, emp.gangFunds[f] + territory.filter(x => x === f).length * 12);
}

function empTick() {
  let day = Math.floor(careerNow() / 1440);
  while (emp.lastDay < day) {
    emp.lastDay++;
    empDaily(emp.lastDay);
    strategyDay(emp.lastDay);
  }
  for (let i = 0; i < goalDefs.length; i++)
    if (!emp.milestones.includes(i) && goalDefs[i].ok()) {
      emp.milestones.push(i);
      empLog('達成：' + goalDefs[i].name);
    }
}

function prepareStore(site) {
  if (!empAt(site)) {
    if (life.store >= 0 && life.store !== site) {
      feed('追加店舗は経営メニュー [B] から取得できます');
      return false;
    }
    if (!empBuy(site)) return false;
  }
  career.owner = true;
  life.store = site;
  return true;
}

function syncOwnerStaff(c, site) {
  if (c.id === 'owner') career.employees = empAt(site).staff;
}

function addSupervisorAction(btn) {
  if (!careerDef() || careerRank() < 2 || shift || !careerAt(careerSite())) return;
  btn('主任業務：同僚に業務を割り当てる', () => {
    const record = workRecord(career.id);
    if (careerNow() < (emp.supervisorNext || 0) || !record.days.includes(dayNow())) {
      feed('本日の勤務を完了するか、翌日まで待ってください');
      return;
    }
    emp.supervisorNext = careerNow() + 1440;
    cash += 55;
    record.leadDays++;
    career.xp[career.id] = (career.xp[career.id] || 0) + 6;
    empLog('業務割り当てを完了 / 管理手当 $55');
  });
}

function empHire(a) {
  if (a.staff >= 3 || !pay(120)) return false;
  a.staff++;
  syncStaff(a.i);
  empLog(facilities[a.i].name + ' にスタッフを雇用');
  return true;
}

function applyEnterpriseEffects(e, success, reason, winner) {
  if (['clash', 'raid'].includes(e.type)) {
    for (let a of emp.assets.filter(a => blockId(facilities[a.i].door) === e.block)) {
      a.damage = Math.min(65, a.damage + (a.securityUntil >= dayNow() ? 3 : 10));
      empLog(facilities[a.i].name + ' が抗争の影響で営業損失・損傷');
    }
    if (winner !== null) emp.gangFunds[winner] = Math.min(2000, emp.gangFunds[winner] + 75);
  }
}

let empTab = 'business';
for (const button of $('empTabs').querySelectorAll('button')) {
  button.onclick = () => {
    empTab = button.dataset.tab;
    empRender();
    $('empOverlay').querySelector('.modal').scrollTop = 0;
  };
}
function empOpen() {
  if (mode !== 'play') return;
  mode = 'emp';
  empTab = 'business';
  keys.clear();
  mouse.down = false;
  $('empOverlay').classList.remove('hidden');
  empRender();
}

function empClose() {
  if (mode !== 'emp') return;
  mode = 'play';
  $('empOverlay').classList.add('hidden');
  keys.clear();
  updateUI();
}

function empRender() {
  let root = $('empBody');
  root.replaceChildren();
  const text = (s, cls = '') => {
    let e = document.createElement('p');
    e.textContent = s;
    e.className = cls;
    root.append(e);
  };
  const head = s => {
    let e = document.createElement('h3');
    e.textContent = s;
    root.append(e);
  };
  const btn = (s, fn, off = false) => {
    let b = document.createElement('button');
    b.textContent = s;
    b.disabled = off;
    b.onclick = () => {
      fn();
      if (mode === 'emp') empRender();
    };
    root.append(b);
  };
  text(
    '現金 $' + cash + ' / 純資産 $' + empNet() + ' / 融資残高 $' + emp.loan + ' / 生活費未払 $' + career.debt,
    'empLead'
  );
  for (const b of $('empTabs').children) b.setAttribute('aria-pressed', String(b.dataset.tab === empTab));
  $('empTabs').lastElementChild.textContent = '相談・記録 (' + life.offers.length + ')';
  text(growthStage() + ' / 訪問 ' + life.visits.length + '地区', 'empLead');
  if (empTab === 'district') return renderDistricts(head, text, btn);
  if (empTab === 'strategy') return renderStrategy(head, text, btn);
  head('次の目標');
  for (let [i, d] of goalDefs.entries())
    text((emp.milestones.includes(i) ? '達成済 ✓ ' : '未達成 · ') + d.name + '：' + d.text);
  head('事業・資産');
  if (!emp.assets.length) text('最初の店舗を取得し、スタッフを雇うと毎日収支が発生します。');
  for (let a of emp.assets) {
    let b = facilities[a.i],
      f = empForecast(a);
    text(
      b.name +
        ' / Lv' +
        a.level +
        ' / 従業員 ' +
        a.staff +
        '/3 / 損傷 ' +
        a.damage +
        '% / 前日 ' +
        a.last +
        ' / 予測 ' +
        f.net +
        'ドル（日商 ' +
        f.sales +
        '・人件費 ' +
        f.wages +
        '・固定費12） / 商圏の重なりによる売上減 ' +
        Math.round(100 - 100 / (1 + 0.18 * f.overlap)) +
        '%'
    );
    btn('雇用 $120', () => empHire(a), a.staff >= 3 || cash < 120);
    btn(
      '解雇 1人',
      () => {
        if (!confirm('従業員を1人解雇しますか？')) return;
        a.staff--;
        syncStaff(a.i);
      },
      !a.staff
    );
    btn(
      '設備増強 $' + a.level * 280,
      () => {
        if (pay(a.level * 280)) a.level++;
      },
      a.level >= 3 || cash < a.level * 280
    );
    btn(
      '修復 $' + a.damage * 3,
      () => {
        if (pay(a.damage * 3)) a.damage = 0;
      },
      !a.damage || cash < a.damage * 3
    );
    btn('売却（資産を手放す）', () => {
      if (confirm(b.name + ' を売却しますか？')) empRemove(a);
    });
  }
  head('売却中の施設・競合');
  for (let { b, i } of empSites()) {
    if (empAt(i)) continue;
    let r = empRival(i);
    btn(
      b.name +
        ' / $' +
        empPrice(i) +
        (r ? ' / ' + r.name : ' / 売却中') +
        (careerAt(b) ? ' / 購入' : ' / 現地へ'),
      () => {
        if (careerAt(b)) {
          if (confirm(b.name + ' を $' + empPrice(i) + ' で購入しますか？')) empBuy(i);
        } else {
          waypoint = { ...b.door };
          empClose();
        }
      },
      careerAt(b) && (wanted > 0 || cash < empPrice(i))
    );
  }
  for (let r of emp.rivals)
    text(r.name + ' / ' + tradingStyle(r).label + ' / 資本 $' + r.capital + ' / ' + r.sites.length + '施設');
  head('金融');
  text('融資は日次利息2%、残高の12%（最低$45）を自動返済。3回の遅延で資産が差し押さえられます。');
  let bank = facilities.find(b => b.type === 'bank'),
    at = careerAt(bank);
  if (!at)
    btn('銀行を目的地に設定', () => {
      waypoint = { ...bank.door };
      empClose();
    });
  else {
    btn(
      '融資 $' + Math.min(500, Math.max(0, creditLimit() - emp.loan)),
      () => {
        const amount = Math.min(500, Math.max(0, creditLimit() - emp.loan));
        if (confirm('日次利息2%で $' + amount + ' 借りますか？')) empLoan(amount);
      },
      !!emp.defaults || wanted > 0 || !!life.casePoints || !!career.debt || emp.loan >= creditLimit()
    );
    btn('繰上返済 $100', () => empRepay(100), !emp.loan || !cash);
    btn('全額返済', () => empRepay(emp.loan), !emp.loan || cash < emp.loan);
  }
  if (emp.loan) text('遅延 ' + emp.arrears + '/3 / 債務不履行 ' + emp.defaults + '回');
  head('事業グループ');
  if (emp.network) text('グループ名：' + emp.network);
  else
    btn(
      '事業グループを設立（2施設・$200）',
      () => {
        if (pay(200)) {
          emp.network = 'HARBOR HOLDINGS';
          empLog('事業グループを設立');
        }
      },
      emp.assets.length < 2 || cash < 200
    );
  if (emp.network)
    btn(
      '全施設を一括修復 $' + emp.assets.reduce((n, a) => n + a.damage * 3, 0),
      () => {
        let n = emp.assets.reduce((n, a) => n + a.damage * 3, 0);
        if (pay(n)) for (let a of emp.assets) a.damage = 0;
      },
      !emp.assets.some(a => a.damage)
    );
  head('経営記録');
  for (let s of emp.history) text(s, 'muted');
  renderBusinessPlans(head, text, btn);
}

function creditLimit() {
  let q = progress();
  if (q.goodDays.length < 3 || q.legalIncome < 220) return 0;
  return Math.min(
    3000,
    Math.floor(
      (q.legalIncome * 0.55 +
        emp.assets.reduce((n, a) => n + enterpriseTypes[facilities[a.i].type].price * 0.35, 0)) /
        50
    ) * 50
  );
}

function businessFactor(a) {
  let day = dayNow(),
    d = life.districts[blockId(facilities[a.i].door)],
    demand = businessDemand(a, day),
    fit =
      a.plan === 'expand'
        ? demand >= 75
          ? 1.23
          : 0.83
        : a.plan === 'steady'
        ? demand >= 50
          ? 1.08
          : 0.92
        : a.plan === 'lean'
        ? demand < 60
          ? 1.08
          : 0.76
        : 0.88;
  return fit * (0.65 + (0.35 * (a.morale ?? 80)) / 100) * (a.planUntil >= day ? 1 : 0.55) * (demand / 85);
}

function businessDemand(a, day = dayNow()) {
  return demandIndex(blockId(facilities[a.i].door), day);
}

function businessPlan(a, plan) {
  let cost = { lean: 8, steady: 22, expand: 48 }[plan];
  if (a.planDay === dayNow() || !pay(cost)) return false;
  a.plan = plan;
  a.planDay = dayNow();
  a.planUntil = dayNow() + 3;
  empLog(facilities[a.i].name + ' / 営業計画を更新 ($' + cost + ')');
  return true;
}

function renderBusinessPlans(head, text, btn) {
  head('営業計画・運営判断');
  for (let a of emp.assets) {
    text(
      facilities[a.i].name +
        ' / 本日の需要 ' +
        businessDemand(a) +
        ' / 明日の予測 ' +
        businessDemand(a, dayNow() + 1) +
        ' / 士気 ' +
        (a.morale ?? 80) +
        ' / 黒字 ' +
        (a.profitableDays || 0) +
        '日 / 計画 ' +
        (a.planUntil >= dayNow() ? 'D' + (a.planUntil + 1) + 'まで' : '期限切れ')
    );
    for (let [id, name, cost] of [
      ['lean', '節約営業', 8],
      ['steady', '標準営業', 22],
      ['expand', '需要に合わせて拡販', 48]
    ])
      btn(name + ' $' + cost, () => businessPlan(a, id), a.planDay === dayNow() || cash < cost);
    btn(
      '安全対策 $65（3日）',
      () => {
        if (pay(65)) {
          a.securityUntil = dayNow() + 3;
          empLog('安全対策を実施');
        }
      },
      a.securityUntil >= dayNow() || cash < 65
    );
    btn(
      '研修・待遇改善 $45',
      () => {
        if (pay(45)) {
          a.morale = Math.min(100, (a.morale ?? 80) + 20);
          a.trainingDay = dayNow();
        }
      },
      a.trainingDay === dayNow() || cash < 45
    );
  }
  text(
    '信用枠 $' +
      creditLimit() +
      ' / 3日以上の有効勤務・合法収入$220以上が必要。事業拡張には黒字実績3日が必要。'
  );
}
