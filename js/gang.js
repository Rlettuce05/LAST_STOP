'use strict';

const gangs = [
  { name: 'IRON JACKALS', short: 'JACKALS', color: '#df9660' },
  { name: 'VIOLET CREW', short: 'VIOLET', color: '#bca2ee' },
  { name: 'DOCK UNION', short: 'UNION', color: '#76cbbf' }
];

const gangHQ = [
  { x: 300, y: 506 },
  { x: 1500, y: 506 },
  { x: 2700, y: 1706 }
];

const gangRanks = [
  { name: '新人', xp: 0 },
  { name: '構成員', xp: 60 },
  { name: '幹部', xp: 180 },
  { name: '副頭目', xp: 360 },
  { name: '頭目', xp: 540 }
];

let member = -1,
  gangXP = [0, 0, 0],
  gangJobs = [0, 0, 0],
  gangTask = null,
  gangMenu = -1,
  gangCompleted = 0;

function gangRank(f = member) {
  return f < 0 ? null : gangRanks[gangLevel(f)];
}

function gangInit() {
  member = -1;
  gangXP = [0, 0, 0];
  gangJobs = [0, 0, 0];
  gangTask = null;
  gangMenu = -1;
  gangCompleted = 0;
  $('gangOverlay').classList.add('hidden');
}

function gangEarn(f, xp) {
  if (f !== member) return;
  let old = gangRank()?.name,
    r = gangRecord(f);
  if (r.xpDay !== dayNow()) {
    r.xpDay = dayNow();
    r.dailyXP = 0;
  }
  let gain = Math.min(xp, Math.max(0, 75 - r.dailyXP));
  r.dailyXP += gain;
  gangXP[f] += gain;
  let rank = gangRank().name;
  if (old !== rank) cityLog(gangs[f].short + ' / ' + rank + ' に昇格');
}

function gangLeave(expelled = false) {
  if (member < 0) return;
  let f = member;
  member = -1;
  gangTask = null;
  changeRep(f, expelled ? -25 : -15);
  if (expelled) {
    life.contacts[f] = 0;
    for (const [id, r] of Object.entries(life.residents)) {
      if (r.met && territory[r.block] === f) remember(id, '組織からの除名を知った', -15);
    }
    offer(
      'training',
      'exile',
      '住民組合からの誘い',
      '元の縄張りで知人の信頼を失った。職業研修で再出発できる。',
      '研修に参加',
      0
    );
  }
  cityLog(gangs[f].short + (expelled ? ' から除名された' : ' から脱退した'), true);
}

function gangJoin(f) {
  if (life.contacts[f] < 2 && reputation[f] < 15) {
    feed('紹介が必要です。構成員と話すか、組織から信頼を得てください。');
    return false;
  }
  if (member !== -1 || reputation[f] < 0 || wanted) return false;
  member = f;
  changeRep(f, 15);
  for (let i = 0; i < gangs.length; i++) if (i !== f) changeRep(i, -15);
  cityLog(gangs[f].name + ' に加入 / ' + gangRank().name);
  journal(gangs[f].short + ' に加入');
  const c = clubs[f];
  messageFrom(gangs[f].short, c.base + 'に集まるのは' + c.hours[0] + '時。顔を出してね。');
  return true;
}

function gangOpen(f) {
  if (mode !== 'play') return;
  gangMenu = f;
  mode = 'gang';
  keys.clear();
  mouse.down = false;
  $('gangOverlay').classList.remove('hidden');
  gangMenuRender();
}

function gangClose() {
  if (mode !== 'gang') return;
  $('gangOverlay').classList.add('hidden');
  gangMenu = -1;
  mode = 'play';
  keys.clear();
  updateUI();
}

function gangMenuRender() {
  let f = gangMenu;
  if (f < 0) return;
  let own = member === f,
    el = $('gangTitle');
  el.textContent = gangs[f].name;
  el.style.color = gangs[f].color;
  let desc = $('gangDescription'),
    buttons = $('gangButtons');
  buttons.replaceChildren();
  function add(label, fn, disabled = false) {
    let b = document.createElement('button');
    b.textContent = label;
    b.disabled = !!disabled;
    b.onclick = () => {
      fn();
      if (mode === 'gang') gangMenuRender();
    };
    buttons.append(b);
    return b;
  }
  if (!own) {
    desc.textContent = '評判 ' + reputation[f] + ' / 紹介 ' + life.contacts[f] + '/2（会話または評判15以上）';
    clubActions(f, desc, add, false);
    add('拠点の構成員と話す', () => {
      if (life.lastContact !== undefined && time - life.lastContact < 20) {
        feed('別の機会に話しましょう');
        return;
      }
      life.lastContact = time;
      life.contacts[f] = Math.min(2, life.contacts[f] + 1);
      clubContact(f);
      journal(gangs[f].short + ' の構成員と面識を得た');
    });
    add(
      member >= 0 ? '他組織に所属中' : '加入する',
      () => {
        if (gangJoin(f)) gangClose();
      },
      member >= 0 || reputation[f] < 0 || wanted > 0 || (life.contacts[f] < 2 && reputation[f] < 15)
    );
    return;
  }
  let r = gangRecord(f),
    rank = gangLevel(f);
  desc.textContent =
    '所属：' +
    gangRank().name +
    ' / XP ' +
    gangXP[f] +
    ' / 組織資金 $' +
    emp.gangFunds[f] +
    ' / 支配 ' +
    territory.filter(x => x === f).length +
    '地区 / 貢献日 ' +
    r.days.length +
    ' / 依頼種別 ' +
    Object.keys(r.types).length +
    '/3 / 信頼 ' +
    reputation[f];
  if (gangTask) {
    desc.textContent += ' / 進行中：' + gangTask.name;
    add('依頼を取り消す（報酬なし）', () => {
      gangTask = null;
      cityLog('組織の依頼を取り消した');
    });
  } else {
    let done = r.jobDay === dayNow();
    if (done) desc.textContent += ' / 本日の依頼は完了済み';
    for (let [kind, label] of [
      [0, '組織依頼 / 連絡便（違法行為の指示なし）'],
      [1, '巡回を選ぶ'],
      [2, '非合法 / 抗争支援（犯罪歴のリスク）']
    ])
      add(
        label,
        () => {
          if (gangStartTask(kind)) gangClose();
        },
        done
      );
  }
  if (rank >= 1) {
    let i = territory[blockId(position())] === f ? blockId(position()) : territory.findIndex(x => x === f);
    let org = emp.gangFunds[f] >= 60;
    add(
      '仲間に巡回を委任（' + (org ? '組織資金 $60' : '自費 $40') + '）',
      () => {
        if (i < 0) return;
        if (org) {
          if (emp.gangFunds[f] < 60) return;
          emp.gangFunds[f] -= 60;
        } else if (!pay(40)) return;
        let a = cityActor(cityPoint(blocks[i]), f, 'patrol', null);
        a.route = blockRoute(blocks[i]);
        a.idx = 1;
        a.blockIndex = i;
        a.retireAt = time + 60;
        districtImpact(i, 3, 0);
        empLog('巡回を委任した');
      },
      i < 0 || (!org && cash < 40)
    );
  }
  if (rank >= 2)
    add(
      '地区の復旧に組織資金 $140 を投入',
      () => {
        let i = life.districts
          .map((d, i) => ({ d, i }))
          .filter(x => territory[x.i] === f)
          .sort((a, b) => a.d.safety - b.d.safety)[0]?.i;
        if (i == null || emp.gangFunds[f] < 140) return;
        emp.gangFunds[f] -= 140;
        districtImpact(i, 12, 8);
        empLog('組織が地区の復旧を支援した');
      },
      emp.gangFunds[f] < 140 || !territory.includes(f)
    );
  if (rank >= 3)
    add(
      '副頭目：地区の安定を優先する（$180）',
      () => {
        let day = dayNow();
        if (emp.policyDay[f] === day || emp.gangFunds[f] < 180) return;
        emp.gangFunds[f] -= 180;
        emp.policyDay[f] = day;
        for (let i = 0; i < territory.length; i++) if (territory[i] === f) districtImpact(i, 4, 3);
        empLog('組織方針：支配地区の安定を優先');
      },
      emp.gangFunds[f] < 180 || emp.policyDay[f] === dayNow()
    );
  if (rank >= 4)
    add(
      '頭目：組織報酬 $120（1日1回）',
      () => {
        let day = dayNow();
        emp.salaryDay ??= [-1, -1, -1];
        if (emp.salaryDay[f] === day || emp.gangFunds[f] < 120) return;
        emp.salaryDay[f] = day;
        emp.gangFunds[f] -= 120;
        cash += 120;
        empLog('頭目として組織報酬を受け取った');
      },
      emp.gangFunds[f] < 120 || emp.salaryDay?.[f] === dayNow()
    );
  clubActions(f, desc, add, true);
  add('組織から脱退する', () => {
    gangLeave();
    gangClose();
  });
}

function gangStartTask(preferred = null) {
  if (member < 0 || gangTask) return false;
  let f = member,
    r = gangRecord(f);
  if (r.jobDay === dayNow()) {
    cityLog('本日の組織依頼は完了済み');
    return false;
  }
  let kind = preferred === null ? gangJobs[f] % 3 : preferred,
    own = blocks.map((b, i) => ({ b, i })).filter(o => territory[o.i] === f),
    spots = own.length ? own : blocks.map((b, i) => ({ b, i }));
  if (kind === 2) {
    let e = cityEvents.find(
      e => (e.type === 'clash' || e.type === 'raid') && (e.attacker === f || e.defender === f)
    );
    if (!e) {
      let available = own.filter(o => !cityEvents.some(e => e.block === o.i));
      if (!available.length || cityEvents.length >= 3) {
        cityLog('現在は抗争の依頼を受けられません。少し時間を置いてください');
        return false;
      }
      e = spawnCityEvent('clash', choose(available).i);
      if (!e) {
        cityLog('緊張が低い時期は抗争依頼が発生しません');
        return false;
      }
    }
    if (!e) return false;
    gangTask = {
      f,
      kind: 'war',
      name: '抗争支援',
      eventId: e.id,
      target: { x: e.x, y: e.y },
      remaining: e.remaining,
      reward: 260,
      xp: 70,
      arrived: false
    };
  } else {
    let q = choose(
      spots.filter(o => dist(cityPoint(o.b), gangHQ[f]) > 350).length
        ? spots.filter(o => dist(cityPoint(o.b), gangHQ[f]) > 350)
        : spots
    );
    let target = cityPoint(q.b);
    gangTask = {
      f,
      kind: kind === 0 ? 'courier' : 'patrol',
      name: kind === 0 ? '組織の連絡便' : '縄張り巡回',
      target,
      remaining: 180,
      reward: kind === 0 ? 160 : 210,
      xp: kind === 0 ? 35 : 45,
      stage: 0,
      visited: [],
      points:
        kind === 1
          ? [
              target,
              ...spots
                .filter(o => o.i !== q.i)
                .sort((a, b) => dist(cityPoint(a.b), target) - dist(cityPoint(b.b), target))
                .slice(0, 2)
                .map(o => cityPoint(o.b))
            ]
          : []
    };
  }
  cityLog('組織の依頼：' + gangTask.name);
  return true;
}

function gangFinish(ok, reason) {
  let t = gangTask;
  if (!t) return;
  gangTask = null;
  if (ok && member === t.f) {
    let r = gangRecord(t.f);
    r.jobDay = dayNow();
    r.days = [...new Set([...r.days, dayNow()])];
    r.types[t.kind] = (r.types[t.kind] || 0) + 1;
    cash += t.reward;
    stats.earned += t.reward;
    gangJobs[t.f]++;
    gangCompleted++;
    together('task', t.name + ' を一緒に終えた', 'おつかれ、帰りに何か食べよう。');
    changeRep(t.f, 8);
    gangEarn(t.f, t.xp);
    emp.gangFunds[t.f] = Math.min(2000, emp.gangFunds[t.f] + Math.round(t.reward * 0.35));
    cityLog(reason + ' / +$' + t.reward + ' / XP +' + t.xp);
    tone('pickup');
  } else cityLog(reason, true);
}

function gangInteract() {
  let t = gangTask;
  if (!t || t.f !== member || t.kind === 'war' || dist(p, t.target) > 56) return;
  if (t.kind === 'courier') {
    if (t.stage === 0) {
      t.stage = 1;
      t.target = gangHQ[t.f];
      cityLog('連絡便を回収。拠点へ戻る');
    } else gangFinish(true, '連絡便を届けた');
  } else {
    t.stage++;
    if (t.stage >= t.points.length) gangFinish(true, '縄張り巡回を完了');
    else {
      t.target = t.points[t.stage];
      cityLog('巡回地点 ' + t.stage + '/' + t.points.length + ' を確認');
    }
  }
}

function gangTick(dt) {
  if (member >= 0 && reputation[member] <= -30) gangLeave(true);
  let t = gangTask;
  if (!t) return;
  t.remaining -= dt;
  if (t.kind === 'war') {
    let e = cityEvents.find(e => e.id === t.eventId);
    if (e) {
      t.remaining = e.remaining;
      if (!scene && dist(p, t.target) < 180) t.arrived = true;
    } else gangFinish(false, '抗争支援：現場は解散した');
  } else if (t.remaining <= 0) gangFinish(false, '組織の依頼：時間切れ');
}

function gangWarResult(e, winner) {
  let t = gangTask;
  if (t?.kind === 'war' && t.eventId === e.id) {
    let ok = winner === t.f && t.arrived && e.contribution[t.f] > 0;
    gangFinish(ok, ok ? '抗争支援完了' : '抗争支援失敗：勝利と実際の貢献が必要');
  }
}

function gangOptions() {
  if (scene || p.car) return [];
  let out = gangHQ.map((q, f) => ({ ...q, kind: 'ganghq', ref: f, label: gangs[f].short + ' の拠点' }));
  let t = gangTask;
  if (t && t.kind !== 'war') {
    out.unshift({
      ...t.target,
      kind: 'gangtask',
      label: t.kind === 'patrol' ? '巡回地点を確認' : t.stage === 0 ? '連絡便を受け取る' : '連絡便を届ける'
    });
    if (t.kind === 'courier' && t.stage === 1) out = out.filter(o => o.kind !== 'ganghq' || o.ref !== t.f);
  }
  return out;
}

function gangRecord(f) {
  let q = progress();
  return q.gang[f].days
    ? q.gang[f]
    : Object.assign(q.gang[f], { days: [], types: {}, jobDay: -1, xpDay: -1, dailyXP: 0 });
}

function gangLevel(f) {
  let r = gangRecord(f),
    xp = gangXP[f],
    days = r.days.length,
    rep = reputation[f],
    types = Object.keys(r.types).length;
  return xp >= 540 && days >= 12 && types >= 3 && rep >= 75
    ? 4
    : xp >= 360 && days >= 8 && types >= 3 && rep >= 55
    ? 3
    : xp >= 180 && days >= 5 && types >= 2 && rep >= 35
    ? 2
    : xp >= 60 && days >= 2 && rep >= 15
    ? 1
    : 0;
}
