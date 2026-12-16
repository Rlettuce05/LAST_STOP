'use strict';

function feed(s, bad = false) {
  notice.unshift({ s, bad, t: time });
  notice = notice.slice(0, 5);
  renderFeed();
}

function renderFeed() {
  $('feed').replaceChildren(
    ...notice
      .filter(n => time - n.t < 8)
      .map(n => {
        let el = document.createElement('div');
        el.textContent = n.s;
        el.className = n.bad ? 'bad' : '';
        return el;
      })
  );
}

function tone(type) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime,
      o = audio.createOscillator(),
      v = audio.createGain();
    const noticeTone = type === 'notice';
    o.type = type === 'shot' ? 'sawtooth' : type === 'hit' ? 'triangle' : 'sine';
    if (type === 'discover') {
      o.frequency.setValueAtTime(440, t);
      o.frequency.setValueAtTime(554, t + 0.06);
    } else if (noticeTone) {
      o.frequency.setValueAtTime(660, t);
      o.frequency.setValueAtTime(880, t + 0.09);
    } else {
      o.frequency.setValueAtTime(type === 'shot' ? 125 : type === 'hit' ? 80 : 520, t);
      o.frequency.exponentialRampToValueAtTime(type === 'shot' ? 35 : 160, t + 0.12);
    }
    v.gain.setValueAtTime(type === 'shot' ? 0.045 : 0.035, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + (noticeTone ? 0.24 : 0.15));
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + (noticeTone ? 0.25 : 0.16));
  } catch {
    // Keep the game playable when Web Audio is unavailable.
  }
}

function updateBaseHUD() {
  cityUI();
  gangUI();
  careerUI();
  $('cash').textContent = '$' + cash.toLocaleString();
  $('stars').innerHTML = Array.from({ length: 5 }, (_, i) => (i < wanted ? '<b>★</b>' : '☆')).join('');
  $('hp').textContent = Math.ceil(p.hp);
  $('hpbar').style.width = p.hp + '%';
  $('hpbar').style.background = p.hp < 30 ? '#e78070' : '#86c4a6';
  $('weapon').textContent = p.car
    ? '車両 HP ' + Math.max(0, Math.round(p.car.hp))
    : p.reload > 0
    ? 'RELOADING'
    : p.weapon === 1
    ? '素手'
    : p.weapon === 2
    ? 'PISTOL ' + p.ammo + '/' + p.reserve
    : 'SHOTGUN ' + p.shotAmmo + '/' + p.shotReserve;
  let minute = (1060 + Math.floor(time * 3)) % 1440;
  $('clock').textContent =
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
  $('speed').textContent =
    p.car && p.car.braking ? 'BRAKE' : p.car ? Math.round(Math.abs(p.car.speed) * 0.36) + ' km/h' : 'ON FOOT';
  $('mission').querySelector('strong').textContent = mission ? mission.name : 'FREE ROAM';
  $('objective').textContent = mission
    ? mission.type === 'car'
      ? mission.stage === 'pickup'
        ? '黄色のマーカーにある車両を回収せよ。'
        : '指定地点に車両を届け、停止せよ。'
      : mission.stage === 'pickup'
      ? '指定地点で荷物を回収 [E]'
      : '届け先へ移動 [E]'
    : '街を探索する。DISPATCHで仕事を受けられます。';
  if (mission && !scene)
    $('objective').textContent += ' （' + Math.round(dist(p, mission.target) / 3) + ' m）';
  let a = actionNear(),
    v = nearCar();
  $('prompt').textContent = atDepot()
    ? '[E] 返却・給与精算'
    : p.car
    ? garageFuelTarget()
      ? '[E] 給油 $25 / [F] 降車'
      : '[F] 車両から降りる'
    : a
    ? '[E] ' + a.label
    : v
    ? '[F] ' +
      (v.driver === 'npc'
        ? '車両を奪う'
        : canDrive(v)
        ? v.owned
          ? '自分の車に乗る'
          : '貸与車に乗る'
        : '無許可で乗る（窃盗）')
    : '';
  $('district').textContent = scene
    ? scene.b.name
    : names[clamp(Math.floor(p.x / 600), 0, 4)] +
      ' / ' +
      ['NORTH', 'CENTRAL', 'SOUTH', 'DOCK'][clamp(Math.floor(p.y / 600), 0, 3)];
  renderFeed();
  drawMap(mg, 250, 200, false);
}

function gangUI() {
  let el = $('memberLine');
  el.textContent =
    member < 0
      ? '所属なし / 地図のHQで加入'
      : gangs[member].short + ' / ' + gangRank().name + ' / XP ' + gangXP[member];
  el.style.color = member < 0 ? '#b9c9c9' : gangs[member].color;
  let t = gangTask;
  let pos = scene ? scene.b.door : p;
  $('gangTaskLine').textContent = t
    ? '◆ ' +
      t.name +
      ' / ' +
      Math.round(dist(pos, t.target) / 3) +
      'm / ' +
      Math.ceil(t.remaining) +
      '秒' +
      (t.kind === 'war'
        ? t.arrived
          ? ' / 現場到着済'
          : ' / 現場へ移動'
        : t.kind === 'patrol'
        ? ' / ' + t.stage + '/' + t.points.length
        : t.stage === 0
        ? ' / 回収'
        : ' / 拠点へ帰還')
    : '';
}

function cityUI() {
  let pos = scene ? scene.b.door : p;
  let i = clamp(Math.floor(pos.y / S), 0, 3) * 5 + clamp(Math.floor(pos.x / S), 0, 4),
    f = gangs[territory[i]];
  $('factionLine').textContent = f.short + ' の縄張り';
  $('factionLine').style.color = f.color;
  let rep = $('repLine');
  rep.replaceChildren(
    ...gangs.map((a, i) => {
      let el = document.createElement('span');
      el.style.color = a.color;
      el.textContent = a.short + ' ' + (reputation[i] > 0 ? '+' : '') + reputation[i];
      return el;
    })
  );
  let list = $('eventList');
  list.replaceChildren(
    ...cityEvents.map(e => {
      let el = document.createElement('div'),
        q = eventPosition(e);
      el.className = 'eventItem';
      let text = document.createElement('span');
      text.textContent =
        e.name +
        (e.type === 'clash' || e.type === 'raid'
          ? ' / ' +
            gangs[e.attacker].short +
            '×' +
            gangs[e.defender].short +
            (e.warmup > 0 ? ' / 集結中' : '')
          : '');
      let meta = document.createElement('small');
      meta.textContent = Math.round(dist(pos, q) / 3) + 'm · ' + Math.ceil(e.remaining) + '秒';
      el.append(text, meta);
      return el;
    })
  );
  if (!cityEvents.length) {
    let el = document.createElement('div');
    el.className = 'muted';
    el.textContent = '現在、事件の報告はありません';
    list.append(el);
  }
  let status = $('eventSummary');
  status.textContent = '救援 ' + eventStats.helped + ' / 抗争決着 ' + eventStats.wars;
}

function showOverlay(tag, title, body, label) {
  $('otag').textContent = tag;
  $('otitle').textContent = title;
  $('otext').textContent = body;
  $('start').textContent = label;
  $('overlay').classList.remove('hidden');
}

function toggleMap() {
  if (mode === 'map') {
    mode = 'play';
    $('mapOverlay').classList.add('hidden');
    return;
  }
  if (mode !== 'play') return;
  mode = 'map';
  keys.clear();
  mouse.down = false;
  drawMap(mapg, 1000, 800, true);
  $('mapOverlay').classList.remove('hidden');
}

function updateShiftNotice() {
  let el = $('shiftNotice');
  if (!careerDef() || shift) {
    el.textContent = '';
    return;
  }
  let delta = career.next - careerNow();
  el.textContent =
    delta > SHIFT_NOTICE
      ? ''
      : delta > 0
      ? '出勤まで ' + Math.ceil(delta / 3) + '秒'
      : delta >= -SHIFT_LATE
      ? '出勤可能 / 遅刻まで ' + Math.ceil((SHIFT_LATE + delta) / 3) + '秒'
      : '遅刻中 / 欠勤まで ' + Math.max(0, Math.ceil((SHIFT_ABSENCE + delta) / 3)) + '秒';
}

function careerUI() {
  updateShiftNotice();
  let c = careerDef(),
    s = shift;
  let pos = scene ? scene.b.door : p;
  let text = c
    ? c.name +
      ' / ' +
      careerRanks[careerRank(c)] +
      ' / ' +
      (s
        ? s.returning
          ? '返却 ' + (s.returnDue < careerNow() ? '遅延' : Math.ceil((s.returnDue - careerNow()) / 3) + '秒')
          : '勤務中 ' + Math.ceil((s.end - careerNow()) / 3) + '秒・' + s.count + '件'
        : '次回 ' + careerTime(career.next))
    : '未就職 / [J] 職業メニュー';
  $('careerLine').textContent = text;
  $('lifeLine').textContent =
    'D' +
    (Math.floor(careerNow() / 1440) + 1) +
    ' / 満腹 ' +
    Math.round(career.hunger) +
    '%' +
    (p.car ? ' / 燃料 ' + Math.round(p.car.fuel ?? 100) + '%' : '') +
    (career.debt ? ' / 未払 $' + career.debt : '');
  if (s) {
    let q = s.target.inside ? careerSite().door : s.target;
    $('careerTaskLine').textContent =
      s.label +
      (s.target.inside && scene?.b === careerSite()
        ? ' [E]'
        : s.target.inside
        ? ' / 職場内'
        : ' / ' + Math.round(dist(pos, q) / 3) + 'm') +
      (s.vehicle && !s.returning
        ? ' / 停車' + (s.due ? ' 残り' + Math.ceil((s.due - careerNow()) / 3) + '秒' : '')
        : '');
  } else $('careerTaskLine').textContent = careerLocal() ? '[J] 職場・雇用メニュー' : '';
}

function updateLifeHUD() {
  let d = life.districts[blockId(position())];
  $('districtLife').textContent =
    '治安 ' + Math.round(d.safety) + ' / 景気 ' + Math.round(d.trade) + ' / 未処理事件 ' + life.casePoints;
  let a = nearResident();
  if (a && !actionNear() && !p.car)
    $('prompt').textContent = '[T] ' + life.residents[a.residentId].name + ' と話す';
}

function updateEnterpriseHUD() {
  if (!emp) return;
  let d = goalDefs.find((x, i) => !emp.milestones.includes(i));
  $('empGoal').textContent = life.offers.length
    ? '[B] 相談 ' + life.offers.length + '件 / ' + growthStage()
    : (d ? '目標：' + d.name : '全成長目標達成') + ' / 施設 ' + emp.assets.length + ' / 純資産 $' + empNet();
}

function updateUI() {
  updateBaseHUD();
  updateLifeHUD();
  updateEnterpriseHUD();
}
