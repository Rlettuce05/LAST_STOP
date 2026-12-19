'use strict';

const firstNames = [
  'Mika',
  'Alex',
  'Rin',
  'Noah',
  'Sara',
  'Kai',
  'Maya',
  'Leo',
  'Nina',
  'Sam',
  'Emi',
  'Jules',
  'Ari',
  'Luca',
  'June',
  'Robin'
];

const lastNames = [
  'Park',
  'Mori',
  'Reed',
  'Chen',
  'Vale',
  'Sato',
  'Bell',
  'Lee',
  'Rivera',
  'Stone',
  'Kim',
  'West'
];

let life,
  workChallenge = null,
  lifeTab = 'overview',
  accident = false;

const blockId = q => clamp(Math.floor(q.y / S), 0, 3) * 5 + clamp(Math.floor(q.x / S), 0, 4);

const position = () => (scene ? scene.b.door : p);

function lifeInit() {
  life = {
    residents: {},
    districts: blocks.map((b, i) => ({
      safety: i % 5 === 4 ? 63 : 78,
      trade: i % 5 === 2 ? 86 : 72,
      stock: 80
    })),
    journal: [],
    queue: [],
    bank: 0,
    home: 0,
    casePoints: 0,
    convictions: 0,
    accidents: 0,
    contacts: [0, 0, 0],
    lastDay: 0,
    store: -1,
    propertyDay: 0,
    relationsVersion: 1
  };
  workChallenge = null;
  $('lifeOverlay').classList.add('hidden');
  $('workOverlay').classList.add('hidden');
  people.filter(a => !a.cityKind).forEach((a, i) => bindResident(a, 'street-' + i, blockId(a)));
  let own = cars.find(v => v.owned);
  if (own) {
    own.x = 530;
    own.y = 650;
    own.dir = 0;
  }
}

function journal(text) {
  life.journal.unshift({ text, day: Math.floor(careerNow() / 1440) + 1 });
  life.journal = life.journal.slice(0, 30);
}

function districtImpact(i, s, t) {
  let d = life.districts[i];
  d.safety = clamp(d.safety + s, 0, 100);
  d.trade = clamp(d.trade + t, 10, 100);
}

// Ordinary recovery can undo local damage. It cannot turn repeated call-outs
// into permanent improvements to a healthy district.
function recoverDistrict(i, safetyGain, tradeGain) {
  const a = life.districts[i];
  const safety = i % 5 === 4 ? 72 : 84,
    trade = i % 5 === 2 ? 86 : 78;
  if (a.safety < safety) a.safety = Math.min(safety, a.safety + safetyGain);
  if (a.trade < trade) a.trade = Math.min(trade, a.trade + tradeGain);
}

function applyDistrictEffects(e, success, reason) {
  let war = ['raid', 'clash'].includes(e.type),
    i = e.block;
  if (war) {
    districtImpact(i, -12, -14);
    journal(reason + '：周辺店舗の売上が低下');
    life.queue.push({ type: 'aid', block: i, at: time + 8, reason: '抗争後の救護要請' });
    life.queue = life.queue.slice(-8);
  } else if (success) {
    journal(reason);
    if (e.community) {
      recoverDistrict(i, 1, 1);
      return;
    }
    districtImpact(i, 4, 3);
    for (let [id, r] of Object.entries(life.residents))
      if (r.block === i && !r.dead && r.met) remember(id, '地区の救援活動を知った', 5);
  } else {
    districtImpact(i, -2, -2);
  }
}

function tickDistrictRecovery() {
  let d = Math.floor(careerNow() / 1440);
  if (d > life.lastDay) {
    let days = d - life.lastDay;
    life.lastDay = d;
    for (const i of life.districts.keys()) recoverDistrict(i, days * 3, days * 2);
    let poor = life.districts
      .map((a, i) => ({ a, i }))
      .filter(o => o.a.safety < 60)
      .sort((a, b) => a.a.safety - b.a.safety)[0];
    if (poor && !life.queue.some(q => q.block === poor.i)) {
      life.queue.push({ type: 'robbery', block: poor.i, at: time + 12, reason: '治安悪化による新たな事件' });
    }
    if (life.home) journal('持ち家により住居費を軽減');
  }
}

function closeLife() {
  if (mode !== 'life') return;
  cabinet = null;
  mode = 'play';
  $('lifeOverlay').classList.add('hidden');
  clearControls();
  updateUI();
}

function openLife(tab = 'overview', target = null) {
  if (mode !== 'play') return;
  mode = 'life';
  clearControls();
  lifeTab = tab;
  $('lifeOverlay').classList.remove('hidden');
  renderLife(tab, target);
}

function renderLife(tab, target, reply) {
  let body = $('lifeBody');
  body.replaceChildren();
  $('lifeTitle').textContent = {
    select: '行動を選択',
    fleet: '車両・ロードサービス',
    overview: '生活と資産',
    social: '住民との会話',
    crime: '行動の確認',
    purchase: '購入の確認',
    law: '刑事手続き'
  }[tab];
  let add = (t, cls = '') => {
    let e = document.createElement('p');
    e.textContent = t;
    e.className = cls;
    body.append(e);
  };
  let button = (t, fn, off = false) => {
    let e = document.createElement('button');
    e.textContent = t;
    e.disabled = off;
    e.onclick = fn;
    body.append(e);
  };
  let d = life.districts[blockId(position())];
  if (tab === 'fair') return fairPanel(target, add, button);
  if (tab === 'bus') return busPanel(target, add, button);
  if (tab === 'street') return streetPanel(target, add, button);
  if (tab === 'select') {
    if (target.every(o => o.kind === 'job') && !mission) {
      $('lifeTitle').textContent = 'DISPATCH　単発の依頼';
      add('受ける仕事を選んでください。車両回収には指定の車を使います。');
      add(
        '報酬は受注時に確定します。納品後は地域の需要に応じて単価が下がり、24時間かけて戻ります。',
        'muted'
      );
    }
    for (const a of target)
      button(a.label, () => {
        closeLife();
        performAction(a);
      });
    return;
  }
  if (tab === 'diner') return dinerPanel(target, add, button);
  if (tab === 'fleet') return fleetMenu(add, button);
  if (tab === 'usedCar') return salePanel(target, add, button);
  if (tab === 'paint') return paintMenu(target, add, button);
  if (tab === 'purchase') {
    const price = counterPrices[target.kind];
    add(target.label);
    add(
      '所持金 $' +
        cash +
        (cash < price ? '　あと $' + (price - cash) + ' 必要です' : '　購入後 $' + (cash - price))
    );
    add(
      target.kind === 'buycar'
        ? '車は店の外でお渡しします。満車のときは代金がかかりません。'
        : '購入するとその場で装備します。',
      'muted'
    );
    button('購入をやめる', closeLife);
    button(
      '$' + price + ' を支払う',
      () => {
        if (mode !== 'life' || lifeTab !== tab) return;
        closeLife();
        if (!availableActions().some(a => a.kind === target.kind)) return;
        if (target.kind === 'buycar') buyNewCar();
        else if (!p.hasShot && pay(price)) {
          p.hasShot = true;
          equip(3);
          feed('散弾銃を購入');
        }
        updateUI();
      },
      cash < price
    );
    return;
  }
  if (tab === 'crime') {
    add('この行動は犯罪として記録されます。勤務・住民との関係・周辺店舗にも影響します。');
    button(target.label + '（実行）', () => {
      closeLife();
      commitCrime(target);
    });
    return;
  }
  if (tab === 'law') {
    add(
      '未処理の事件 ' + life.casePoints + ' / 交通事故 ' + life.accidents + ' / 有罪歴 ' + life.convictions
    );
    add('出頭すると犯罪収益の没収、累犯加算の罰金と拘禁が発生します。これは架空都市の簡略化した制度です。');
    button(
      '出頭して処分を受ける',
      () => {
        closeLife();
        lifeSurrender();
      },
      !life.casePoints && !wanted
    );
    return;
  }
  if (tab === 'social') {
    const onBus = busChat(add, button);
    passengerChat(add, button);
    let a = target || nearResident() || companion(),
      r = a && life.residents[a.residentId];
    if (!r) {
      if (onBus || (shift?.rider && p.car === shift.vehicle && shift.stage === 1)) return;
      const g =
        !scene &&
        !p.car &&
        nearest(
          people.filter(
            a =>
              a.faction >= 0 &&
              !a.dead &&
              a.cityKind === 'patrol' &&
              !(a.angryUntil > time) &&
              reputation[a.faction] > -30 &&
              los(p, a)
          ),
          65
        );
      if (g) {
        const f = g.faction;
        add(gangs[f].name + ' の構成員');
        button('挨拶する', () => {
          if (member === f || introducedBy(g, f) || life.contacts[f] >= 2) return add('「また会ったね。」');
          if (introductionWait()) return add('「少し時間をおいてから話そう。」');
          if (creditIntroduction(g, f)) {
            life.lastContact = time;
            add('仲間を紹介してくれた。紹介 ' + life.contacts[f] + '/2');
          }
        });
      } else add('近くに会話できる住民がいません。');
      return;
    }
    d = life.districts[blockId(residentLocation(a))];
    add(r.name + ' / ' + r.job + ' / ' + relationship(r) + ' ' + r.friend);
    const line = reply?.line || recallOuting(r, a);
    if (line) add('「' + line + '」', 'conversation');
    if (reply?.place) {
      const q = reply.place;
      button(q.name + ' を地図に記す', () => {
        waypoint = { x: q.x, y: q.y };
        closeLife();
      });
    }
    body.closest('.modal').scrollTop = 0;
    if (waitingForBus(a))
      add('「' + busStop(shift, shift.count + 1).name + 'まで、環状線に乗るんだ。」', 'conversation');
    tableChat(a, add, button);
    streetConversation(a, add, button);
    groupPanel(a, add, button);
    workplaceChat(a, add, button);
    neighborChat(a, add, button);
    localChat(a, add, button);
    const tip = favoriteStop(r);
    if (tip && !reply?.place && !a.relief)
      button('仕事帰りの寄り道を聞く', () => renderLife('social', a, tip));
    if (!p.car)
      for (const other of worldPeople()) {
        if (other === a || !canTalkTo(other)) continue;
        button(life.residents[other.residentId].name + ' に話しかける', () => renderLife('social', other));
      }
    button('挨拶・近況を話す', () => {
      if (time - (r.lastTalk ?? -100) < 30)
        return renderLife('social', a, { line: '少し時間をおいてから話そう。' });
      r.lastTalk = time;
      r.met++;
      remember(a.residentId, '近況を話した', 7);
      renderLife('social', a, {
        line:
          d.trade < 65
            ? '最近、店の客足が減ってね。'
            : d.safety < 60
            ? 'この辺、夜は物騒だよ。'
            : '仕事は順調？'
      });
    });
    button('仕事について相談する', () => {
      add(
        r.friend >= 14
          ? '「困ったら職場に来なよ。街で仕事を続ければ昇進できる。」'
          : '「まだよく知らないからね。」'
      );
      if (r.friend >= 14 && d.trade < 65) {
        let f = territory[r.block];
        if (!r.introduced && creditIntroduction(r, f)) {
          r.introduced = true;
          journal(r.name + ' から組織の知人を紹介された');
          add('「別の仕事を紹介できる人も知ってる。」');
        }
      }
    });
    for (const m of r.memories) add('D' + m.day + '：' + m.text, 'muted');
    return;
  }
  add(
    '現金 $' +
      cash +
      ' / 預金 $' +
      life.bank +
      ' / 住居 ' +
      (life.home ? '持ち家' : '賃貸') +
      ' / 店舗 ' +
      (life.store < 0 ? 'なし' : facilities[life.store].name)
  );
  add(
    '地区の治安 ' +
      Math.round(d.safety) +
      ' / 景気 ' +
      Math.round(d.trade) +
      ' / 未処理事件 ' +
      life.casePoints +
      ' / 有罪歴 ' +
      life.convictions
  );
  button('車両・ロードサービス', () => renderLife('fleet'));
  button('進行状況を保存 [K]', () => {
    closeLife();
    saveGame();
  });
  let at = facilities.find(b => careerAt(b));
  if (at?.type === 'bank') {
    button(
      '$100 預金',
      () => {
        if (pay(100)) life.bank += 100;
        renderLife(tab);
      },
      cash < 100
    );
    button(
      '$100 引き出す',
      () => {
        life.bank -= 100;
        cash += 100;
        renderLife(tab);
      },
      life.bank < 100
    );
  }
  if (at?.type === 'home') {
    button(
      '持ち家を購入 $1200（住居費軽減）',
      () => {
        if (!life.home && confirm('住居を $1200 で購入しますか？') && pay(1200)) {
          life.home = 1;
          journal('持ち家を購入');
        }
        renderLife(tab);
      },
      !!life.home || cash < 1200
    );
  }
  if (at?.type === 'police' || wanted) button('刑事手続き', () => renderLife('law'));
  if (at?.type === 'police' && career.record && !life.casePoints && !wanted) {
    let cleanDays = Math.floor(careerNow() / 1440) - (life.lastCrimeDay ?? 0);
    button(
      '社会復帰審査（無事件3日、未払なし）',
      () => {
        career.record = 0;
        journal('社会復帰審査を通過。過去の有罪歴は記録に残る');
        renderLife(tab);
      },
      cleanDays < 3 || career.debt > 0
    );
  }
  let known = Object.values(life.residents).filter(r => r.met || r.friend || r.dead);
  add('知人・記録 ' + known.length + '人');
  for (let r of known.slice(0, 8))
    add(r.name + ' / ' + r.job + ' / ' + (r.dead ? '死亡' : r.friend), 'muted');
  add('生活記録');
  for (let j of life.journal.slice(0, 10)) add('D' + j.day + ' ' + j.text, 'muted');
  if (tab === 'overview') renderLivingCosts(body, button);
}

function progress() {
  return (life.progress ??= {
    nextWork: 0,
    discipline: {},
    work: {},
    goodDays: [],
    legalIncome: 0,
    illicit: 0,
    sites: {},
    detention: 0,
    homeless: false,
    lastWar: -500,
    warDay: -1,
    warCount: 0,
    gang: [{}, {}, {}],
    lastDebtDay: -1
  });
}

function tickHousing() {
  let q = progress(),
    day = dayNow();
  if (day > q.lastDebtDay) {
    q.lastDebtDay = day;
    if (!life.home && career.debt >= 135 && !q.homeless) {
      q.homeless = true;
      journal('家賃滞納により賃貸契約を失った');
      feed('住居喪失：生活メニューで再契約', true);
    }
  }
}

function renderLivingCosts(root, button) {
  const q = progress();
  const line = document.createElement('p');
  line.textContent =
    '信用：有効勤務 ' +
    q.goodDays.length +
    '日 / 融資上限 $' +
    creditLimit() +
    ' / 住居 ' +
    (life.home ? '持ち家' : q.homeless ? '住居なし' : '賃貸') +
    ' / 未精算の犯罪収益 $' +
    q.illicit;
  root.append(line);
  if (q.homeless && !life.home && careerAt(facilities.find(b => b.type === 'home'))) {
    button(
      '賃貸契約を再開（未払解消・$45）',
      () => {
        if (!career.debt && pay(45)) {
          q.homeless = false;
          renderLife('overview');
        }
      },
      career.debt > 0 || cash < 45
    );
  }
  if (career.debt && cash) {
    button('未払金を部分返済 $' + Math.min(cash, career.debt, 50), () => {
      const amount = Math.min(cash, career.debt, 50);
      cash -= amount;
      career.debt -= amount;
      renderLife('overview');
    });
  }
  if (
    careerAt(facilities.find(b => b.type === 'clinic')) &&
    career.hunger < 35 &&
    cash < 35 &&
    q.reliefDay !== dayNow()
  ) {
    button('生活支援：無料の食事（1日1回）', () => {
      q.reliefDay = dayNow();
      career.hunger = Math.min(100, career.hunger + 45);
      renderLife('overview');
    });
  }
}
