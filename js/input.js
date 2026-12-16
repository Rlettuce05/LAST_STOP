'use strict';

function worldOptions() {
  let opts = [];
  let d = nearest(worldDrops(), 35);
  if (d) opts.push({ x: d.x, y: d.y, kind: 'drop', ref: d, label: '現金 $' + d.n + ' を拾う' });
  if (scene) {
    opts.push({ ...scene.exit, kind: 'exit', label: '外へ出る' });
    opts.push(...scene.actions);
  } else {
    for (let b of facilities) opts.push({ ...b.door, kind: 'enter', ref: b, label: b.name + ' に入る' });
    if (mission?.stage === 'pickup' || mission?.stage === 'drop')
      opts.push({
        ...mission.target,
        kind: 'mission',
        label: mission.stage === 'pickup' ? '荷物を回収' : '荷物を届ける'
      });
  }
  opts.push(...cityOptions(), ...gangOptions());
  return opts;
}

function actionNear() {
  if (p.car) return null;
  // A nearby shift task takes priority even when a shop action is closer.
  for (const options of onActionNear) {
    const a = nearest(options(), 56);
    if (!a) continue;
    if (shift && ['steal', 'rob'].includes(a.kind)) return null;
    if (
      scene &&
      ['food', 'ammo', 'shot', 'bank', 'heal', 'job'].includes(a.kind) &&
      scene.people.some(n => n.role === 'clerk') &&
      !scene.people.some(n => n.role === 'clerk' && !n.dead)
    )
      return null;
    return a;
  }
  return null;
}

function interact() {
  if (mode !== 'play') return;
  if (p.car && garageFuelTarget()) {
    refuelVehicle(p.car);
    return;
  }
  const action = actionNear();
  if (!action) return;
  for (const handle of onInteract) {
    if (handle(action)) return;
  }
}

function handleWorldAction(a) {
  switch (a.kind) {
    case 'careerTask':
      careerAct();
      break;
    case 'ganghq':
      gangOpen(a.ref);
      break;
    case 'gangtask':
      gangInteract();
      break;
    case 'cityevent':
      cityInteract(a.ref);
      break;
    case 'enter':
      enterBuilding(a.ref);
      break;
    case 'exit':
      exitBuilding();
      break;
    case 'drop':
      cash += a.ref.n;
      if (a.ref.illicit) progress().illicit += a.ref.n;
      worldDrops().splice(worldDrops().indexOf(a.ref), 1);
      tone('pickup');
      break;
    case 'food':
      if (pay(scene.type === 'cafe' ? 35 : 20)) {
        p.hp = Math.min(100, p.hp + 25);
        career.hunger = Math.min(100, career.hunger + 45);
        feed('食事をとり体力が回復した');
      }
      break;
    case 'ammo':
      if (pay(80)) {
        p.reserve += 48;
        p.shotReserve += 12;
        feed('弾薬を購入');
      }
      break;
    case 'shot':
      if (!p.hasShot && pay(300)) {
        p.hasShot = true;
        p.weapon = 3;
        feed('散弾銃を購入');
      } else if (p.hasShot) feed('散弾銃は所持済み');
      break;
    case 'heal':
      if (pay(80)) {
        p.hp = 100;
        feed('治療完了');
      }
      break;
    case 'rest':
      if (wanted) {
        feed('手配中は休息できません');
      } else {
        if (progress().homeless && !life.home) {
          feed('住居契約を再開するまで休息できません');
          break;
        }
        if (progress().restDay === dayNow()) {
          feed('本日の休息は終了しています');
          break;
        }
        if (career.hunger < 15) {
          feed('空腹のため十分に休めません');
          break;
        }
        progress().restDay = dayNow();
        p.hp = Math.min(100, p.hp + 35);
        time += 15;
        careerTick(15);
        feed('休息した');
      }
      break;
    case 'save':
      if (shift) {
        feed('勤務を終えてから保存してください');
        break;
      }
      saveGame();
      break;
    case 'refuel':
      refuelVehicle(garageFuelTarget());
      break;
    case 'repair': {
      let v = nearest(
        cars.filter(v => (v.stolen || v.owned) && !v.dead),
        250,
        scene.b.door
      );
      if (!v) {
        feed('店の近くに車を停めてください');
        break;
      }
      if (pay(100)) {
        v.hp = 100;
        feed('修理完了');
      }
      break;
    }
    case 'buycar':
      if (pay(500)) {
        let b = scene.b.door,
          v = vehicle(b.x, b.y + 65, 0, '#a2b8a9');
        v.owned = true;
        cars.push(v);
        feed('新車は店舗の外にあります');
      }
      break;
    case 'bank':
      openLife();
      break;
    case 'job':
      startMission();
      break;
    case 'mission':
      missionAdvance();
      break;
    default:
      return false;
  }
  return true;
}

function handleGameKey(k) {
  if (mode === 'career') {
    if (k === 'escape' || k === 'j') careerClose();
    return true;
  }
  if (k === 'j' && mode === 'play') {
    careerOpen();
    return true;
  }
  if (mode === 'gang') {
    if (k === 'escape') gangClose();
    return true;
  }
  if (k === 'escape') {
    if (mode === 'map') toggleMap();
    else pause();
    return true;
  }
  if (k === 'm') {
    toggleMap();
    return true;
  }
  if (mode !== 'play') return false;
  if (k === 'e') interact();
  else if (k === 'f') enterExit();
  else if (k === 'r') reload();
  else if (k === 'weapon') equip(p.weapon === 1 ? 2 : p.weapon === 2 && p.hasShot ? 3 : 1);
  else if (['1', '2', '3'].includes(k)) equip(+k);
  else return false;
  return true;
}

function handleLifeAction(action) {
  if (action.kind !== 'rob' && action.kind !== 'steal') return false;
  openLife('crime', action);
  return true;
}

function handleLifeKey(key) {
  if (mode === 'work') {
    if (key === 'escape') endWork(false);
    return true;
  }
  if (mode === 'life') {
    if (['escape', 'l', 't', 'h'].includes(key)) closeLife();
    return true;
  }
  if (mode !== 'play') return false;
  if (key === 'l') openLife();
  else if (key === 't') openLife('social');
  else if (key === 'h') {
    if (wanted || careerAt(facilities.find(b => b.type === 'police'))) openLife('law');
    else feed('警察署で出頭できます');
  } else return false;
  return true;
}

$('lifeClose').onclick = closeLife;

$('workCancel').onclick = () => endWork(false);

$('lifeButton').onclick = () => openLife();

$('talkButton').onclick = () => openLife('social');

$('empClose').onclick = empClose;

$('empButton').onclick = empOpen;

function handleEnterpriseKey(key) {
  if (mode === 'emp') {
    if (key === 'escape' || key === 'b') empClose();
    return true;
  }
  if (mode !== 'play' || key !== 'b') return false;
  empOpen();
  return true;
}

addEventListener('keydown', e => {
  let k = e.key.toLowerCase();
  if (k === ' ') k = 'space';
  if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  keys.add(k);
  if (!e.repeat) keyAction(k);
});

addEventListener('keyup', e => keys.delete(e.key === ' ' ? 'space' : e.key.toLowerCase()));

addEventListener('blur', () => {
  keys.clear();
  mouse.down = false;
  if (mode === 'play') pause();
});

canvas.addEventListener('pointermove', e => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});

canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || mode !== 'play') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
  mouse.down = true;
  canvas.setPointerCapture(e.pointerId);
});

addEventListener('pointerup', () => (mouse.down = false));

addEventListener('pointercancel', () => (mouse.down = false));

canvas.addEventListener('contextmenu', e => e.preventDefault());

for (let b of document.querySelectorAll('[data-key]')) {
  let k = b.dataset.key;
  // A tap handled on pointerdown must not also click a newly opened menu underneath it.
  b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys.add(k);
    keyAction(k);
    if (k === 'fire' && !p.car) {
      let a = nearest(
        worldPeople().filter(a => !a.dead),
        240
      );
      if (a) {
        p.dir = ang(p, a);
        mouse.active = false;
      }
    }
  });
  for (let t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(t, () => keys.delete(k));
}

$('careerClose').onclick = careerClose;

$('gangClose').onclick = gangClose;

$('mapClose').onclick = toggleMap;

map.onclick = e => {
  let r = map.getBoundingClientRect();
  waypoint = {
    x: clamp(((e.clientX - r.left) / r.width) * WW, 20, WW - 20),
    y: clamp(((e.clientY - r.top) / r.height) * WH, 20, WH - 20)
  };
  drawMap(mapg, 1000, 800, true);
};

$('start').onclick = () => play();

$('reset').onclick = () => {
  if (!confirm('新規ゲームを開始しますか？ 現在の進行は失われます。')) return;
  localStorage.removeItem('laststop-city-v2');
  $('start').disabled = false;
  interiors.clear();
  init();
  play();
};

