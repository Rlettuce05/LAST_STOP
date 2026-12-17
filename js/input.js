'use strict';

function worldOptions() {
  let opts = [];
  let d = nearest(worldDrops(), 35);
  if (d) opts.push({ x: d.x, y: d.y, kind: 'drop', ref: d, label: '現金 $' + d.n + ' を拾う' });
  if (scene) {
    opts.push({ ...scene.exit, kind: 'exit', label: '外へ出る' });
    for (const a of scene.actions) {
      if (a.kind === 'job') {
        const next = jobs[missionIndex % jobs.length];
        opts.push({
          ...a,
          label: mission
            ? '仕事を中止'
            : (next.illegal ? '非合法' : '合法') +
              ' / ' +
              next.name +
              ' $' +
              dispatchReward(next) +
              (dispatchCount() ? ' （本日' + dispatchCount() + '件完了・需要減）' : '')
        });
      } else if (a.kind === 'food') opts.push({ ...a, label: localMeal().name + ' $' + localMeal().price });
      else opts.push(a);
    }
  } else {
    for (let b of facilities) {
      const state = doorState(b);
      opts.push({
        ...b.door,
        kind: 'enter',
        ref: b,
        label: b.name + (state.open ? ' に入る' : mayEnter(b) ? ' 従業員入口' : ' / ' + state.label)
      });
    }
    if (mission?.type === 'delivery')
      opts.push({
        ...mission.target,
        kind: 'mission',
        label: mission.stage === 'pickup' ? '荷物を回収' : '荷物を届ける'
      });
  }
  opts.push(...cityOptions(), ...gangOptions(), ...streetOptions());
  return opts;
}

function availableActions() {
  if (p.car) return [];
  for (const options of onActionNear) {
    const nearby = options().filter(a => {
      if (dist(a, p) >= 56 || (shift && ['rob', 'steal'].includes(a.kind))) return false;
      if (scene && ['food', 'ammo', 'shot', 'bank', 'heal', 'job'].includes(a.kind)) {
        const staff = scene.people.filter(n => n.role === 'clerk');
        if (staff.length && !staff.some(n => !n.dead)) return false;
      }
      return true;
    });
    if (nearby.length) return nearby.sort((a, b) => dist(p, a) - dist(p, b));
  }
  return [];
}
function actionNear() {
  const options = availableActions();
  return options.length > 1
    ? { kind: 'select', label: '行動を選ぶ（' + options.length + '件）', options }
    : options[0] || null;
}
function performAction(action) {
  for (const handle of onInteract) if (handle(action)) return;
}

function interact() {
  if (mode !== 'play') return;
  if (p.seat) {
    p.seat = null;
    return;
  }
  if (atDepot()) {
    careerEnd('返却完了', false, true);
    return;
  }
  if (p.car && garageFuelTarget()) {
    refuelVehicle(p.car);
    return;
  }
  const action = actionNear();
  if (!action) return;
  if (action.kind === 'select') openLife('select', action.options);
  else performAction(action);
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
      if (!mayEnter(a.ref)) {
        feed(a.ref.name + ' / ' + doorState(a.ref).label);
        break;
      }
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
      if (pay(localMeal().price)) {
        regularVisit();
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
        advancePassive(15);
        feed('休息した');
      }
      break;
    case 'save':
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
        v.owner = 'player';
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
  if (k === 'k') saveGame();
  else if (k === 'e') interact();
  else if (k === 'f') enterExit();
  else if (k === 'r') reload();
  else if (k === 'q') evade();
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

if ($('weaponSwapBtn'))
  $('weaponSwapBtn').onclick = e => {
    e.currentTarget.blur();
    keyAction('weapon');
  };

if ($('weaponReloadBtn'))
  $('weaponReloadBtn').onclick = e => {
    e.currentTarget.blur();
    reload();
  };

function handleEnterpriseKey(key) {
  if (mode === 'emp') {
    if (key === 'escape' || key === 'b') empClose();
    return true;
  }
  if (mode !== 'play' || key !== 'b') return false;
  empOpen();
  return true;
}

function menuKey(e, key) {
  const overlay = ['title', 'pause', 'dead', 'jail'].includes(mode) ? $('overlay') : $(mode + 'Overlay');
  if (!overlay || overlay.classList.contains('hidden')) return false;
  const items = [...overlay.querySelectorAll('button:not(:disabled)')].filter(b => b.getClientRects().length);
  const index = items.indexOf(document.activeElement);
  if (mode === 'map' && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    const loc = waypoint || position();
    waypoint = {
      x: clamp(loc.x + 100 * ((key === 'arrowright') - (key === 'arrowleft')), 20, WW - 20),
      y: clamp(loc.y + 100 * ((key === 'arrowdown') - (key === 'arrowup')), 20, WH - 20)
    };
    drawMap(mapg, 1000, 800, true);
    return true;
  }
  if (key === 'enter' || key === 'space') {
    if (!e.repeat && items.length) {
      if (index < 0 && mode !== 'title' && mode !== 'pause' && mode !== 'dead' && mode !== 'map')
        items[0].focus();
      else (items[index] || items[0]).click();
    }
    return true;
  }
  if (!['tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) return false;
  const backwards = e.shiftKey || key === 'arrowup' || key === 'arrowleft';
  if (items.length)
    items[
      index < 0
        ? backwards
          ? items.length - 1
          : 0
        : (index + (backwards ? -1 : 1) + items.length) % items.length
    ].focus();
  return true;
}

addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key === ' ' ? 'space' : e.key.toLowerCase();
  if (mode !== 'play' && menuKey(e, k)) {
    e.preventDefault();
    return;
  }
  if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', 'enter'].includes(k))
    e.preventDefault();
  if (e.repeat) return;
  if (mode === 'play') keys.add(k);
  keyAction(k);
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
  pressAttack();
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
    if (mode !== 'play') return;
    b.setPointerCapture(e.pointerId);
    const driveKey = p.car && drivingButtons[k];
    if (driveKey) {
      keyAction(driveKey.key);
      return;
    }
    keys.add(k);
    keyAction(k);
    if (k === 'fire' && !p.car) {
      let a = nearest(
        worldPeople().filter(
          a => !a.dead && !a.onBoard && (!life.company || a.residentId !== life.company.id)
        ),
        240
      );
      if (a) {
        p.dir = ang(p, a);
        mouse.active = false;
      }
      pressAttack();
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
