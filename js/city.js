'use strict';

const onInit = [initWorld, cityInit, careerInit, lifeInit, empInit, progress, districtInit, initStreet];

const onLoad = [restoreWorld, empLoad, restoreProgress, districtInit, initStreet];

const onUpdate = [
  tickImpact,
  advanceClock,
  careerTick,
  checkArrest,
  gangTick,
  cityUpdate,
  tickEventQueue,
  trafficTick,
  pedestrianTick,
  updateWorld,
  streetTick,
  phoneTick,
  visitDistrict,
  flagNearPlaces
];

const onRender = [renderWorld, renderImpact];

const onKey = [phoneKey, streetKey, handleEnterpriseKey, handleLifeKey, handleGameKey];

const onActionNear = [careerOptions, worldOptions];

const onInteract = [streetAction, handleLifeAction, handleWorldAction];

const onCareerHire = [recordHire, syncOwnerStaff];

const onCareerEnd = [adjustDistrictPay, recordShift];

const onCareerMenu = [addSupervisorAction, showCareerProgress];

const onCityEventEnd = [applyDistrictEffects, applyEnterpriseEffects];

function init(initialSeed = Date.now()) {
  rngState = initialSeed >>> 0;
  for (const hook of onInit) hook();
}

function update(dt) {
  for (const hook of onUpdate) {
    if (mode !== 'play') break;
    hook(dt);
  }
}

function render(dt = 0) {
  uiTimer -= dt;
  if (uiTimer <= 0) {
    uiTimer = 0.15;
    updateUI();
  }
  for (const hook of onRender) hook();
}

function keyAction(key) {
  for (const handle of onKey) {
    if (handle(key)) return;
  }
}

// Rest, task time and detention advance the same clocks, traffic, residents and incident queue.
function advancePassive(seconds) {
  while (seconds > 1e-8) {
    const dt = Math.min(0.1, seconds);
    seconds -= dt;
    advanceClock(dt);
    careerTick(dt);
    gangTick(dt);
    cityUpdate(dt);
    tickEventQueue();
    trafficTick(dt);
    pedestrianTick(dt);
    streetTick(dt);
    if (mode === 'dead') break;
  }
}

function advanceClock(dt) {
  time += dt;
}

function play() {
  if (progress().detention > 0) {
    beginDetention();
    return;
  }
  if (mode === 'dead') respawn();
  mode = 'play';
  $('overlay').classList.add('hidden');
  $('overlay').classList.remove('welcome');
  $('reset').hidden = false;
  updateUI();
}

function pause() {
  if (mode === 'play') {
    mode = 'pause';
    keys.clear();
    mouse.down = false;
    showOverlay('PAUSED', 'PAUSED.', '街の時間を停止しています。', '再開');
  } else if (mode === 'pause') play();
}

readPreferences();
init();

if (loadGame()) {
  $('start').textContent = '続きから';
  $('reset').hidden = false;
  $('otext').textContent = '街の時間と進行状況を復元しました。';
}

updateUI();

function frame(t) {
  let dt = Math.min(0.04, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play') update(dt);
  else if (mode === 'jail') jailTick(dt);
  if (cabinet) tickCabinet();
  updateSound();
  render(dt);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.cityDebug = {
  get player() {
    return p;
  },
  get people() {
    return worldPeople();
  },
  get cars() {
    return cars;
  },
  get facilities() {
    return facilities;
  },
  get mode() {
    return mode;
  },
  get scene() {
    return scene;
  },
  get wanted() {
    return wanted;
  },
  get mission() {
    return mission;
  },
  get cash() {
    return cash;
  },
  get stats() {
    return stats;
  },
  get events() {
    return cityEvents;
  },
  get territory() {
    return territory;
  },
  get reputation() {
    return reputation;
  },
  get eventStats() {
    return eventStats;
  },
  get member() {
    return member;
  },
  get gangXP() {
    return gangXP;
  },
  get gangJobs() {
    return gangJobs;
  },
  get gangTask() {
    return gangTask;
  },
  get gangHQ() {
    return gangHQ;
  }
};
