'use strict';

function crime(level, s) {
  if (accident) {
    life.lastCrimeDay = Math.floor(careerNow() / 1440);
    life.accidents++;
    life.casePoints += level >= 2 ? 3 : 1;
    journal('交通事故：' + (level >= 2 ? '重大事故' : '人身事故'));
    if (wanted === 0) career.record++; // collision is distinct from deliberate crime
    let old = wanted;
    heat = Math.max(heat, level >= 2 ? 2 : 1);
    wanted = Math.ceil(heat);
    lastCrime = time;
    if (old < wanted) spawnTimer = Math.min(spawnTimer, 1.5);
    feed('交通事故：警察の対応が必要', true);
    return;
  }
  let newIncident = time - (life.lastOffense ?? -100) > 2 || !!s;
  let old = wanted;
  if (old === 0) careerCrime();
  heat = Math.min(5, Math.max(level, heat + 0.22));
  wanted = Math.ceil(heat);
  lastCrime = time;
  if (s) feed(s, true);
  if (old < wanted) spawnTimer = Math.min(spawnTimer, 1.5);
  for (let a of worldPeople())
    if (!a.dead && !a.onBoard && !a.cityKind && a.role !== 'cop' && dist(a, p) < 300) {
      a.panic = rand(5, 11);
      a.state = 'flee';
      a.fearPoint = { x: p.x, y: p.y };
      a.target = null;
    }
  if (newIncident) {
    life.lastOffense = time;
    life.lastCrimeDay = Math.floor(careerNow() / 1440);
    life.casePoints += s?.includes('殺害') ? 5 : s?.includes('強奪') ? 3 : 1;
    districtImpact(blockId(position()), -2, -1);
    for (let a of worldPeople())
      if (a.residentId && !a.dead && dist(a, p) < 170) remember(a.residentId, '犯罪を目撃した', -12);
    if (s) journal(s);
  }
}

function spawnCop() {
  let list = worldPeople(),
    count = list.filter(a => a.role === 'cop' && !a.dead).length;
  if (count >= Math.min(11, wanted * 2 + 1)) return;
  let spots = [];
  if (scene) {
    spots = [
      { x: 400, y: 530 },
      { x: 380, y: 520 },
      { x: 425, y: 520 }
    ];
  } else {
    for (let x = 0; x <= WW; x += 600)
      for (let y = 0; y <= WH; y += 600) {
        for (let z of [
          [25, 25],
          [-25, -25],
          [25, -25],
          [-25, 25]
        ]) {
          let q = { x: x + z[0], y: y + z[1] };
          if (dist(q, p) > 300 && dist(q, p) < 950 && !blocked(q.x, q.y, 18)) spots.push(q);
        }
      }
  }
  if (!spots.length) return;
  let q = spots.sort((a, b) => dist(a, p) - dist(b, p))[Math.floor(rand(0, Math.min(4, spots.length)))],
    a = actor(q.x, q.y, 'cop');
  a.state = 'pursue';
  if (
    !scene &&
    wanted >= 2 &&
    p.car &&
    cars.filter(v => v.police && !v.dead).length < Math.min(3, wanted - 1) &&
    !cars.some(v => dist(v, q) < 48)
  ) {
    let v = vehicle(q.x, q.y, ang(q, p), '#d6dcd5');
    v.police = true;
    v.driver = 'cop';
    v.speed = 75;
    v.path = [];
    v.pathT = 0;
    cars.push(v);
    feed('パトカーが追跡を開始', true);
  } else {
    list.push(a);
    feed('警察の増援が到着', true);
  }
}

function checkArrest(dt) {
  if (
    wanted &&
    !p.car &&
    p.weapon === 1 &&
    !mouse.down &&
    !keys.has('fire') &&
    worldPeople().some(a => a.role === 'cop' && !a.dead && dist(a, p) < 26 && los(a, p) && !firstCover(a, p))
  ) {
    life.arrestHold = (life.arrestHold || 0) + dt;
    if (life.arrestHold > 1.5) {
      life.arrestHold = 0;
      lifeSurrender();
      return;
    }
  } else life.arrestHold = 0;
}

function commitCrime(a) {
  if (mode !== 'play' || !scene || shift) return;
  let q = progress(),
    i = facilities.indexOf(scene.b),
    site = (q.sites[i] ||= { rob: -1, steal: -1 });
  if (!['rob', 'steal'].includes(a.kind) || dist(p, a) > 56) return;
  if (site[a.kind] > dayNow()) {
    feed('まだ営業在庫が回復していません', true);
    return;
  }
  let n = a.kind === 'rob' ? (scene.type === 'bank' ? 650 : 180) : 35;
  site[a.kind] = dayNow() + (a.kind === 'rob' ? 4 : 2);
  cash += n;
  q.illicit += n;
  crime(a.kind === 'rob' ? 2 : 1, a.kind === 'rob' ? '現金を強奪' : '商品窃盗');
  districtImpact(blockId(scene.b.door), a.kind === 'rob' ? -8 : -2, a.kind === 'rob' ? -12 : -4);
}

function lifeSurrender() {
  if (!life.casePoints && !wanted) return;
  if (p.kite) foldKite();
  p.seat = null;
  let points = Math.max(1, life.casePoints),
    q = progress(),
    fine = points * 65 + life.convictions * 45 + q.illicit,
    paid = Math.min(cash + life.bank, fine);
  q.illicit = 0;
  if (shift) careerEnd('拘禁により勤務終了', true);
  if (gangTask) gangFinish(false, '拘禁により依頼失敗');
  if (mission) {
    cancelMission();
    feed('拘禁により仕事は中止されました', true);
  }
  if (p.car) {
    endDemo(p.car);
    p.car.driver = null;
    p.car.speed = 0;
    p.car = null;
  }
  let fromCash = Math.min(cash, paid);
  cash -= fromCash;
  life.bank -= paid - fromCash;
  career.debt += fine - paid;
  life.convictions++;
  life.lastCrimeDay = Math.floor(careerNow() / 1440);
  life.casePoints = 0;
  wanted = heat = 0;
  people = people.filter(a => a.role !== 'cop');
  for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop');
  for (let v of cars)
    if (v.police) {
      v.police = false;
      v.driver = null;
      v.speed = 0;
    }
  bullets = [];
  scene = null;
  let b = facilities.find(b => b.type === 'police');
  p.x = b.door.x;
  p.y = b.door.y + 24;
  p.hp = Math.max(p.hp, 60);
  q.detention = Math.min(45, 8 + points * 3 + life.convictions * 2);
  resize();
  cam.x = p.x;
  cam.y = p.y;
  journal('処分決定 / 没収・罰金 $' + fine);
  feed('拘禁開始：没収・罰金 $' + fine, true);
  beginDetention();
  saveGame();
}

function beginDetention() {
  if (progress().detention <= 0) return;
  mode = 'jail';
  clearControls();
  showOverlay(
    'DETENTION',
    '拘禁中',
    '残り ' + Math.ceil(progress().detention) + ' 秒。街の生活費・事業収支は進行します。',
    '拘禁中'
  );
  $('start').disabled = true;
}

function jailTick(dt) {
  let q = progress();
  q.detention = Math.max(0, q.detention - dt);
  advancePassive(dt);
  $('otext').textContent = '残り ' + Math.ceil(q.detention) + ' 秒。街の経済時間が進行しています。';
  if (q.detention <= 0) {
    $('start').disabled = false;
    mode = 'pause';
    showOverlay('RELEASED', '釈放', '処分が完了しました。生活を立て直せます。', '街に戻る');
    saveGame();
  }
}
