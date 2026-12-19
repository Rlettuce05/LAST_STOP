'use strict';

const WEAPON_SVGS = {
  fist: '<svg viewBox="0 0 64 28"><path fill="currentColor" d="M22 10c0-2 1.5-3.5 3.5-3.5h1.5V5c0-1.5 1.2-2.5 2.7-2.5 1.2 0 2.2.8 2.5 1.9.5-.7 1.3-1.1 2.2-1.1 1.5 0 2.6 1.1 2.6 2.6v.4c.5-.4 1.1-.6 1.8-.6 1.5 0 2.7 1.2 2.7 2.7v6.6c0 4.8-3.6 8.5-8.5 8.5h-4.5c-3.8 0-6.5-2.7-6.5-6.5V10Zm2.8 3.5h11.5v-1.8H24.8v1.8Z"/></svg>',
  pistol:
    '<svg viewBox="0 0 64 28"><path fill="currentColor" d="M12 7h37v4.5h-4.5l-1 2.5H27.5l-2.6 9.5H17l2.5-9.5H14l-2-2.2V7Zm38 1.5h3v3h-3v-3Z"/></svg>',
  shotgun:
    '<svg viewBox="0 0 64 28"><path fill="currentColor" d="M5 10h42v2.2h12v2.6H47v2.4H33l-1.5 2.3H24l1.2-2.3H15.5L8.5 23H4l4.5-6.8V10Zm21 7.2h6.5v-2.2H26v2.2Z"/></svg>',
  car: '<svg viewBox="0 0 64 28"><path fill="currentColor" d="M12 14.5 17.5 8h24l6.5 6.5h4.5c1.4 0 2.5 1.1 2.5 2.5v3.5h-4.8a4.7 4.7 0 0 1-9.4 0H23.2a4.7 4.7 0 0 1-9.4 0H9V17c0-1.4 1.1-2.5 2.5-2.5H12Zm6.5 8.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Zm27 0a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM19.2 10.4 15.8 14h28.8l-3.6-3.6H19.2Z"/></svg>'
};

let lastWeaponArt = '';
const touchDevice = matchMedia('(pointer: coarse)');
const touchPrompts = { e: '調べる', f: '乗降', t: '会話' };

function boardingLabel(v) {
  if (v.stolen && !canDrive(v)) return '盗難車に乗る';
  if (v.driver === 'npc') return '車両を奪う';
  if (!canDrive(v)) return '無許可で乗る（窃盗）';
  if (v.owned || v.owner === 'player') return '自分の車に乗る';
  return v.club != null ? v.kind + ' に乗る' : '貸与車に乗る';
}

// The HUD can be a few frames behind a passing car or a walking resident.
// Keep the identity of each target so a click cannot silently switch actions.
function streetPrompts() {
  const choices = [];
  const add = (key, label, target, danger = false) => choices.push({ key, label, target, danger });
  let note = '';
  const touch = touchDevice.matches;
  if (p.car) {
    const car = p.car;
    if (atDepot()) add('e', '返却・給与精算', car);
    else if (garageFuelTarget()) add('e', '給油 $25', car);
    if (shift && car === shift.vehicle && !atDepot()) {
      const rider = shift.bus?.rider || (!shift.returning && shift.stage === 1 && shift.rider);
      if (rider) add('t', '乗客と話す', rider);
    }
    if (car.trial) note = demoReadout(car);
    if (!touch || note || choices.length || Math.abs(car.speed) < 2) add('f', '降車', car);
    if (!touch && choices.length === 1 && !note) {
      add('c', 'ホーン', car);
      add('x', 'ライト', car);
    }
  } else if (p.kite) {
    note = kiteReadout(touch);
    add('e', p.kite.snagged ? '手を離す' : '返す', p.kite);
  } else {
    note = launchReadout();
    const a = !p.seat && actionNear(),
      person = nearResident(),
      car = !p.seat && nearCar();
    if (p.seat) add('e', '立ち上がる', p.seat);
    else if (a)
      add(
        'e',
        a.label,
        a.ref ?? a.object ?? [a.kind, a.i, a.table, a.x, a.y].join('/'),
        ['rob', 'steal'].includes(a.kind)
      );
    if (person)
      add(
        't',
        tableNeighbor()?.guest === person
          ? '相席の人と話す'
          : person.chat
          ? '立ち話中の二人と話す'
          : life.residents[person.residentId].name + ' と話す',
        person
      );
    if (car) add('f', boardingLabel(car), car, !canDrive(car) && !car.stolen);
  }
  return { choices, note };
}

function samePrompt(a, b) {
  return a.key === b.key && a.label === b.label && a.target === b.target && a.danger === b.danger;
}

function promptButton(choice) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = choice.key;
  button.classList.toggle('risky', choice.danger);
  const kbd = document.createElement('kbd');
  kbd.textContent = touchDevice.matches ? touchPrompts[choice.key] : '[' + choice.key.toUpperCase() + ']';
  const label = document.createElement('span');
  label.textContent = choice.label;
  button.append(kbd, label);
  button.onclick = () => {
    if (mode !== 'play') return;
    button.blur();
    if (streetPrompts().choices.some(a => samePrompt(a, choice))) keyAction(choice.key);
    if (mode === 'play') updateUI();
  };
  return button;
}

let visiblePrompts = [];
function updatePrompts() {
  const el = $('prompt');
  const { choices, note } = streetPrompts();
  const touch = touchDevice.matches;
  const next = choices.map(choice => {
    const old = visiblePrompts.find(a => a.touch === touch && samePrompt(a, choice));
    return old || { ...choice, touch, button: promptButton(choice) };
  });
  // Leave stable buttons in place between pointerdown and click, even when
  // a passenger arrives or the test drive's distance changes.
  let readout = el.querySelector(':scope > span');
  if (note) {
    if (!readout) {
      readout = document.createElement('span');
      el.prepend(readout);
    }
    if (readout.textContent !== note) readout.textContent = note;
  } else readout?.remove();
  for (const old of visiblePrompts) if (!next.includes(old)) old.button.remove();
  for (let i = 0; i < next.length; i++) {
    const current = el.children[i + (note ? 1 : 0)];
    if (next[i].button !== current) el.insertBefore(next[i].button, current || null);
  }
  visiblePrompts = next;
}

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
  if (!soundEnabled || !masterVolume) return;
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
    v.gain.setValueAtTime((type === 'shot' ? 0.045 : 0.035) * masterVolume, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + (noticeTone ? 0.24 : 0.15));
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + (noticeTone ? 0.25 : 0.16));
  } catch {
    // Keep the game playable when Web Audio is unavailable.
  }
}

function updateVitalsAndLoadout() {
  const hpVal = clamp(Math.ceil(p.hp), 0, 100);
  $('hp').textContent = hpVal;
  $('hpbar').style.width = hpVal + '%';
  $('hpbar').style.background = hpVal < 30 ? '#ef5350' : hpVal < 60 ? '#f5b942' : '#3be498';

  const hunger = clamp(Math.round(career?.hunger ?? 100), 0, 100);
  if ($('hungerVal')) $('hungerVal').textContent = hunger;
  if ($('hungerBar')) {
    $('hungerBar').style.width = hunger + '%';
    $('hungerBar').style.background = hunger < 20 ? '#ef5350' : '#f5b942';
  }

  const safety = clamp(Math.round(life?.districts?.[blockId(position())]?.safety ?? 100), 0, 100);
  if ($('statusBarLabel') && $('statusBar') && $('statusBarVal')) {
    if (wanted > 0 || heat > 0) {
      const alertPct = clamp(Math.round(wanted * 20 + heat * 0.5), 8, 100);
      $('statusBarLabel').textContent = 'ALERT';
      $('statusBar').style.width = alertPct + '%';
      $('statusBar').style.background = '#ef5350';
      $('statusBarVal').textContent = wanted + '★';
    } else {
      $('statusBarLabel').textContent = '治安';
      $('statusBar').style.width = safety + '%';
      $('statusBar').style.background = safety < 40 ? '#f5b942' : '#38bdf8';
      $('statusBarVal').textContent = safety;
    }
  }

  let artKey = 'fist';
  if (p.car) {
    const carHp = Math.max(0, Math.round(p.car.hp));
    $('weapon').textContent = p.car.kind || 'VEHICLE';
    if ($('ammoMain')) $('ammoMain').textContent = carHp + '%';
    if ($('ammoSub')) $('ammoSub').textContent = 'CAR HP';
    artKey = 'car';
  } else if (p.reload > 0) {
    $('weapon').textContent = p.weapon === 3 ? 'SHOTGUN' : 'PISTOL';
    if ($('ammoMain')) $('ammoMain').textContent = 'RELOAD';
    if ($('ammoSub')) $('ammoSub').textContent = '';
    artKey = p.weapon === 3 ? 'shotgun' : 'pistol';
  } else if (p.weapon === 1) {
    $('weapon').textContent = '素手';
    if ($('ammoMain')) $('ammoMain').textContent = 'MELEE';
    if ($('ammoSub')) $('ammoSub').textContent = '';
    artKey = 'fist';
  } else if (p.weapon === 2) {
    $('weapon').textContent = 'PISTOL';
    if ($('ammoMain')) $('ammoMain').textContent = String(p.ammo);
    if ($('ammoSub')) $('ammoSub').textContent = '/ ' + p.reserve;
    artKey = 'pistol';
  } else {
    $('weapon').textContent = 'SHOTGUN';
    if ($('ammoMain')) $('ammoMain').textContent = String(p.shotAmmo);
    if ($('ammoSub')) $('ammoSub').textContent = '/ ' + p.shotReserve;
    artKey = 'shotgun';
  }

  if ($('weaponArt') && artKey !== lastWeaponArt) {
    lastWeaponArt = artKey;
    $('weaponArt').innerHTML = WEAPON_SVGS[artKey];
  }
  if ($('weaponReloadBtn')) {
    $('weaponReloadBtn').disabled = Boolean(p.car || p.weapon === 1 || p.reload > 0);
  }
}

function updateSpeedometer() {
  const box = $('speedometer');
  const arc = $('rpmArc');
  if (p.car) {
    const kmh = Math.round(Math.abs(p.car.speed) * 0.36);
    const rpmRatio = clamp(Math.abs(p.car.speed) / 360, 0, 1);
    $('speed').textContent = p.car.braking ? 'BRAKE' : String(kmh);
    if ($('speedUnit')) $('speedUnit').textContent = p.car.braking ? 'STOPPING' : 'KM/H';
    if (arc) arc.setAttribute('stroke-dashoffset', String(100 - rpmRatio * 100));
    if ($('carGear'))
      $('carGear').textContent = p.car.braking
        ? 'BRK'
        : p.car.speed < -5
        ? 'R'
        : kmh < 2
        ? 'N'
        : String(clamp(Math.ceil(kmh / 24), 1, 5));
    if ($('carFuel')) $('carFuel').textContent = Math.round(p.car.fuel ?? 100) + '%';
    if ($('carHp')) $('carHp').textContent = Math.max(0, Math.round(p.car.hp)) + '%';
    if ($('carState')) $('carState').textContent = p.car.braking ? 'BRAKING' : kmh > 0 ? 'DRIVING' : 'IDLE';
    if (box) {
      box.classList.add('driving');
      box.classList.remove('on-foot');
    }
  } else {
    $('speed').textContent = 'ON FOOT';
    if ($('speedUnit')) $('speedUnit').textContent = 'STATUS';
    if (arc) arc.setAttribute('stroke-dashoffset', '100');
    if ($('carGear')) $('carGear').textContent = '—';
    if ($('carFuel')) $('carFuel').textContent = '—';
    if ($('carHp')) $('carHp').textContent = '—';
    if ($('carState')) $('carState').textContent = 'ON FOOT';
    if (box) {
      box.classList.add('on-foot');
      box.classList.remove('driving');
    }
  }
}

function updateBaseHUD() {
  cityUI();
  gangUI();
  careerUI();
  $('cash').textContent = '$' + cash.toLocaleString();
  $('stars').innerHTML = Array.from({ length: 5 }, (_, i) => (i < wanted ? '<b>★</b>' : '☆')).join('');
  updateVitalsAndLoadout();
  let minute = (1060 + Math.floor(time * 3)) % 1440;
  $('clock').textContent =
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
  updateSpeedometer();
  $('mission').querySelector('strong').textContent = mission ? mission.name : 'FREE ROAM';
  $('objective').textContent = mission
    ? mission.type === 'car'
      ? mission.stage === 'pickup'
        ? '黄色の目印の車に乗る [F]'
        : '黄色の目印で車を止める'
      : mission.stage === 'pickup'
      ? '指定地点で荷物を回収 [E]'
      : '届け先へ移動 [E]'
    : '街を探索する。DISPATCHで仕事を受けられます。';
  if (mission && !scene)
    $('objective').textContent += ' （' + Math.round(dist(p, mission.target) / 3) + ' m）';
  $('district').textContent = scene
    ? scene.b.name
    : names[clamp(Math.floor(p.x / 600), 0, 4)] +
      ' / ' +
      ['NORTH', 'CENTRAL', 'SOUTH', 'DOCK'][clamp(Math.floor(p.y / 600), 0, 3)];
  renderFeed();
  drawMap(mg, mini.width, mini.height, false);
}

function gangUI() {
  let el = $('memberLine');
  el.textContent =
    member < 0
      ? '所属なし / 地図のHQで加入'
      : gangs[member].short + ' / ' + gangRank().name + ' / XP ' + gangXP[member];
  el.style.color = member < 0 ? '#9cb0bc' : gangs[member].color;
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

  const counts = [0, 0, 0];
  for (const owner of territory) counts[owner] = (counts[owner] || 0) + 1;
  const total = Math.max(1, territory.length);
  if ($('segJackals')) $('segJackals').style.width = ((counts[0] / total) * 100).toFixed(1) + '%';
  if ($('segViolet')) $('segViolet').style.width = ((counts[1] / total) * 100).toFixed(1) + '%';
  if ($('segUnion')) $('segUnion').style.width = ((counts[2] / total) * 100).toFixed(1) + '%';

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
      meta.textContent =
        e.stage === 'transport'
          ? '搬送中'
          : Math.round(dist(pos, q) / 3) + 'm · ' + Math.ceil(e.remaining) + '秒';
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
  $('titleSettings').hidden = $('titleHelp').hidden = mode !== 'pause';
  $('otag').textContent = tag;
  $('otitle').textContent = title;
  $('otext').textContent = body;
  $('start').textContent = label;
  $('overlay').classList.remove('hidden');
}

function toggleMap() {
  if (mode === 'map') {
    dragMap = null;
    mode = 'play';
    $('mapOverlay').classList.add('hidden');
    return;
  }
  if (mode !== 'play') return;
  mode = 'map';
  clearControls();
  mapCenter(position(), 1);
  redrawMap();
  $('mapOverlay').classList.remove('hidden');
  $('mapClose').focus();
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
    if (s.bus && !s.returning) {
      $('careerTaskLine').textContent = s.label + ' / ' + busInstruction(s);
      return;
    }
    $('careerTaskLine').textContent =
      s.label +
      (s.target.inside && scene?.b === careerSite()
        ? s.waiting
          ? ''
          : ' [E]'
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
  updateStreetHud();
}

let hudFull = false,
  lastCash = null,
  cashUntil = 0;
try {
  hudFull = localStorage.getItem('harbor-full-hud') === 'yes';
  soundEnabled = localStorage.getItem('harbor-sound') !== 'off';
} catch {}
function streetKey(key) {
  if (mode !== 'play') return false;
  if (key === 'v') {
    hudFull = !hudFull;
    try {
      localStorage.setItem('harbor-full-hud', hudFull ? 'yes' : 'no');
    } catch {}
  } else if (key === 'u') {
    soundEnabled = !soundEnabled;
    if (soundEnabled) {
      unlockAudio();
      tone('pickup');
    } else silenceMotor();
    try {
      localStorage.setItem('harbor-sound', soundEnabled ? 'on' : 'off');
    } catch {}
  } else if (key === 'c' && p.car) {
    if (time - (p.car.hornAt ?? -2) < 0.6) return true;
    p.car.hornAt = time;
    streetSound('horn', p.car);
    reactToSound(p.car, 'horn');
  } else if (key === 'x' && p.car) {
    p.car.lamps = !(p.car.lamps ?? isEvening());
    feed(p.car.lamps ? 'ライト点灯' : 'ライト消灯');
  } else return false;
  updateUI();
  return true;
}
$('hudToggle').onclick = () => streetKey('v');
$('soundToggle').onclick = () => streetKey('u');
// data-key identifies the physical slot. Keep its label and action in sync across rides.
const touchBindings = {
  shift: { key: 'shift', label: '徐行' },
  q: { foot: 't', key: 't', label: '会話' },
  space: { foot: 'q', key: 'space', label: '制動' },
  fire: { key: 'c', label: 'ホーン' },
  r: { key: 'x', label: 'ライト' },
  weapon: { key: 'l', label: '車両' }
};
const drivingLabels = [...document.querySelectorAll('#touch [data-key]')]
  .filter(b => touchBindings[b.dataset.key])
  .map(button => ({ button, normal: button.textContent, driving: touchBindings[button.dataset.key].label }));
const touchWeapon = document.querySelector('#touch [data-key="weapon"]');
const touchReload = document.querySelector('#touch [data-key="r"]');
function touchDetail(button, detail) {
  if (button.dataset.detail === detail) return;
  if (detail) button.dataset.detail = detail;
  else delete button.dataset.detail;
}
function updateTouchButtons() {
  for (const { button, normal, driving } of drivingLabels) {
    const label = p.car ? driving : p.kite && button.dataset.key === 'fire' ? '糸巻き' : normal;
    if (button.textContent !== label) button.textContent = label;
  }
  document.querySelector('#touch [data-key="space"]').disabled = !p.car && p.evadeUntil > time;
  const stickLabel = p.car ? '運転スティック' : '移動スティック';
  if (stick.ariaLabel !== stickLabel) stick.ariaLabel = stickLabel;
  const rounds = p.weapon === 3 ? p.shotAmmo + '/' + p.shotReserve : p.ammo + '/' + p.reserve;
  touchDetail(touchWeapon, p.car ? undefined : ['', '素手', '拳銃', '散弾銃'][p.weapon]);
  touchDetail(touchReload, p.car || p.weapon === 1 ? undefined : p.reload > 0 ? '装填中' : rounds);
  touchReload.disabled = !p.car && (p.weapon === 1 || p.reload > 0);
}
function updateStreetHud() {
  const root = $('hud'),
    status = [];
  if (lastCash != null && lastCash !== cash) cashUntil = time + 4;
  lastCash = cash;
  root.classList.toggle('explore', !hudFull);
  root.classList.toggle('driving', !!p.car);
  root.classList.toggle('serving', !!cafeShift(scene));
  root.classList.toggle('flying', !!p.kite);
  const touchScreen = touchDevice.matches;
  if (touchScreen) updateTouchButtons();
  root.classList.toggle(
    'inDanger',
    !!(
      wanted ||
      p.hurt ||
      p.hp < 35 ||
      p.weapon !== 1 ||
      p.cool > 0 ||
      (mouse.down && !p.kite) ||
      keys.has('fire') ||
      worldPeople().some(a => !a.dead && a.alertUntil > time && a.sight)
    )
  );
  root.classList.toggle('showCash', time < cashUntil || !!wanted);
  root.classList.toggle('showWork', !!(shift || mission || $('shiftNotice').textContent));
  $('hudToggle').textContent = hudFull ? '探索 [V]' : '詳細 [V]';
  $('hudToggle').setAttribute('aria-pressed', String(hudFull));
  $('soundToggle').textContent = soundEnabled ? '音あり [U]' : '消音 [U]';
  $('soundToggle').setAttribute('aria-pressed', String(soundEnabled));
  updatePrompts();
  if (!scene) {
    const i = blockId(p),
      place = placeByBlock.get(i);
    $('district').textContent =
      quarterAt(i).name +
      ' / ' +
      (place && life.street.discoveries.includes('seen-' + i) ? place.name : names[i % 5]);
  }
  if (carryingSoup()) status.push('あら汁　東の長机へ ・ ' + Math.ceil(fairAt(2).bowl - time) + '秒');
  if (career.hunger <= 25) status.push('空腹　満腹 ' + Math.ceil(career.hunger) + '%');
  if (p.hp < 35) status.push('HP ' + Math.ceil(p.hp));
  if (career.debt > 0) status.push('未払い $' + career.debt + ' [L]');
  const ally = companion();
  if (ally) {
    const state =
      life.company.leaving != null
        ? '外出準備'
        : ally.onBoard
        ? '同乗'
        : ally.panic
        ? '退避'
        : life.company.mode === 'wait'
        ? '待機'
        : life.company.mode === 'meet'
        ? '移動'
        : life.company.mode === 'guide'
        ? life.company.guideWait === 'traffic'
          ? '車待ち'
          : life.company.guideWait
          ? '待っている'
          : '案内中'
        : '同行';
    status.push(
      '[T] ' +
        life.residents[ally.residentId].name +
        ' ' +
        state +
        (ally.onBoard ? '' : ' ' + Math.round(dist(position(), residentLocation(ally)) / 3) + 'm') +
        (ally.hp < 32 ? ' 負傷' : '')
    );
  }
  if (shift?.vehicle && shift.returning && !atDepot())
    status.push('車庫へ ' + Math.round(dist(position(), shift.depot) / 3) + 'm');
  if (gangTask) status.push($('gangTaskLine').textContent);
  if (wanted) status.push('手配 ' + wanted + ' / 出頭 [H]');
  if (p.car && (touchScreen || p.car.hp < 30 || p.car.fuel < 15)) {
    const speed = p.car.braking
      ? '制動中'
      : (p.car.speed < -5 ? '後退 ' : '') + Math.round(Math.abs(p.car.speed) * 0.36) + ' km/h';
    status.push(
      speed + '　燃料 ' + Math.round(p.car.fuel ?? 100) + '%　車体 ' + Math.max(0, Math.round(p.car.hp)) + '%'
    );
  }
  if (waypoint) status.push('案内　' + Math.round(dist(position(), waypoint) / 3) + 'm');
  const deadline = urgentDeadline();
  if (deadline) status.unshift(deadline);
  if (life.street.station) {
    const st = life.street;
    status.push(
      (st.station === 1 ? '♫ 波止場 FM' : '♫ 夜勤便 AM') +
        (!deadline && st.caption && st.airAt - time > 19 ? '　' + st.caption : '')
    );
  }
  $('streetStatus').textContent = status.filter(Boolean).join('　・　');
  if (!hudFull) {
    $('mission').querySelector('strong').textContent = mission?.name || (shift ? '勤務中' : '出勤案内');
    if (!mission) $('objective').textContent = '';
    if (shift?.bus && !shift.returning)
      $('careerLine').textContent = '環状線　' + shift.count + '/8停車・送迎' + shift.bus.trips + '人';
    if (cafeShift(scene))
      $('careerLine').textContent =
        '飲食店員　残り' + Math.ceil((shift.end - careerNow()) / 3) + '秒・' + shift.count + '件';
    if (!career.id) $('careerLine').textContent = '';
    if (!shift) $('careerTaskLine').textContent = '';
  }
}
