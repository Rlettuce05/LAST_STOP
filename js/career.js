'use strict';

const careers = [
  {
    id: 'retail',
    name: 'コンビニ店員',
    site: 'shop',
    rate: 17,
    bonus: 12,
    kind: 'inside',
    tasks: [
      ['レジ対応', 635, 235],
      ['品出し', 180, 165],
      ['床の清掃', 440, 445]
    ]
  },
  {
    id: 'cafe',
    name: '飲食店員',
    site: 'cafe',
    rate: 18,
    bonus: 12,
    kind: 'inside'
  },
  {
    id: 'mechanic',
    name: '自動車整備士',
    site: 'garage',
    rate: 24,
    bonus: 18,
    kind: 'inside',
    tasks: [
      ['車両を点検', 180, 190],
      ['工具を準備', 530, 180],
      ['整備結果を記録', 550, 350]
    ]
  },
  {
    id: 'taxi',
    name: 'タクシー運転手',
    site: 'taxi',
    rate: 16,
    bonus: 35,
    kind: 'drive',
    vehicle: 'タクシー',
    color: '#d9b968'
  },
  {
    id: 'truck',
    name: 'トラック運転手',
    site: 'job',
    rate: 21,
    bonus: 40,
    kind: 'drive',
    vehicle: '配送車',
    color: '#a9c6b5'
  },
  {
    id: 'bus',
    name: 'バス運転手',
    site: 'bus',
    rate: 22,
    bonus: 20,
    kind: 'drive',
    vehicle: 'バス',
    color: '#79b4bb'
  },
  { id: 'guard', name: '警備員', site: 'bank', rate: 22, bonus: 22, kind: 'out' },
  { id: 'police', name: '警察官', site: 'police', rate: 28, bonus: 28, kind: 'out', clean: true },
  {
    id: 'medic',
    name: '救急隊員',
    site: 'clinic',
    rate: 26,
    bonus: 28,
    kind: 'drive',
    vehicle: '救急車',
    color: '#e2ded2',
    clean: true
  },
  {
    id: 'owner',
    name: '小規模店舗経営者',
    site: 'shop',
    rate: 0,
    bonus: 0,
    kind: 'inside',
    investment: 600,
    tasks: [
      ['在庫を仕入れる', 180, 165],
      ['売場を整える', 440, 445],
      ['売上を精算する', 635, 235]
    ]
  }
];

const careerRanks = ['見習い', '正規スタッフ', '主任', '管理職'];

let career,
  shift,
  careerMenuOpen = false;

function careerInit() {
  career = {
    id: null,
    site: -1,
    xp: {},
    shifts: 0,
    tasks: 0,
    income: 0,
    record: 0,
    strikes: 0,
    next: 0,
    lastDay: 0,
    debt: 0,
    hunger: 100,
    missed: 0,
    owner: false,
    employees: 0
  };
  shift = null;
  careerMenuOpen = false;
  $('careerOverlay').classList.add('hidden');
}

function cityMinutes() {
  return 1060 + time * 3;
}

function careerNow() {
  return Math.floor(cityMinutes());
}

function careerTime(n) {
  let m = ((n % 1440) + 1440) % 1440;
  return (
    'D' +
    (Math.floor(n / 1440) + 1) +
    ' ' +
    String(Math.floor(m / 60)).padStart(2, '0') +
    ':' +
    String(m % 60).padStart(2, '0')
  );
}

function careerDef() {
  return careers.find(c => c.id === career.id);
}

function careerSite() {
  return facilities[career.site];
}

function careerRank(c = careerDef()) {
  if (!c) return 0;
  let r = workRecord(c.id),
    xp = career.xp[c.id] || 0;
  return xp >= 210 && r.good >= 12 && r.rating >= 75 && r.leadDays >= 3
    ? 3
    : xp >= 100 && r.good >= 6 && r.rating >= 65
    ? 2
    : xp >= 35 && r.good >= 3 && r.rating >= 55
    ? 1
    : 0;
}

function careerAt(b) {
  return !!b && (scene ? scene.b === b : !p.car && dist(p, b.door) < 90);
}

function careerLocal() {
  return facilities.find(b => careerAt(b));
}

function careerEligible(c) {
  return !wanted && (!c.clean || (!career.record && member < 0));
}

function careerHire(c, b) {
  if (career.id || !careerAt(b) || c.site !== b.type || !careerEligible(c)) return false;
  const site = facilities.indexOf(b);
  if (c.id === 'owner' && !prepareStore(site)) return false;
  career.id = c.id;
  career.site = site;
  career.next = Math.max(careerNow(), progress().nextWork || 0);
  if (c.id === 'cafe') career.next = cafeStartAt(b, career.next);
  career.strikes = progress().discipline[c.id] || 0;
  feed(c.name + ' として登録しました');
  for (const hook of onCareerHire) hook(c, site);
  return true;
}

function careerOpen() {
  if (mode !== 'play') return;
  mode = 'career';
  careerMenuOpen = true;
  clearControls();
  $('careerOverlay').classList.remove('hidden');
  careerMenuRender();
}

function careerClose() {
  if (mode !== 'career') return;
  mode = 'play';
  careerMenuOpen = false;
  clearControls();
  $('careerOverlay').classList.add('hidden');
  updateUI();
}

function careerMenuRender() {
  let c = careerDef(),
    b = careerLocal(),
    panel = $('careerButtons');
  panel.replaceChildren();
  $('careerDescription').textContent = c
    ? c.name +
      ' / ' +
      careerRanks[careerRank(c)] +
      ' / 勤務 ' +
      career.shifts +
      ' 回' +
      (c.id === 'owner' ? ' / 従業員 ' + career.employees + '人' : '') +
      ' / 次回 ' +
      careerTime(career.next)
    : '未就職。職場に行って [J] を押すと応募できます。';
  if (c?.id === 'cafe' && !shift)
    $('careerDescription').textContent += ' / ' + doorState(careerSite()).label + '。勤務は最長6時間、閉店まで。';
  $('careerAccount').textContent =
    '給与・利益 $' +
    career.income +
    ' / 犯罪歴 ' +
    career.record +
    ' / 欠勤 ' +
    career.missed +
    ' / 未払生活費 $' +
    career.debt +
    ' / 空腹 ' +
    Math.round(100 - career.hunger) +
    '%';
  function btn(label, fn, disabled = false) {
    let el = document.createElement('button');
    el.textContent = label;
    el.disabled = disabled;
    el.onclick = () => {
      fn();
      if (mode === 'career') careerMenuRender();
    };
    panel.append(el);
  }
  if (c) {
    if (shift) {
      btn(
        shift.vehicle
          ? shift.returning
            ? '返却先を地図に設定'
            : '業務を終えて返却へ'
          : '退勤（実働分を精算）',
        () => {
          if (shift.returning) waypoint = { ...shift.target };
          else careerEnd('退勤', false);
          careerClose();
        },
        !shift.vehicle && !careerAt(careerSite())
      );
      btn('勤務を中断（評価低下）', () => {
        careerEnd('早退', true);
        careerClose();
      });
    } else {
      btn(
        '出勤 / ' + careerTime(career.next),
        () => {
          if (careerStart()) careerClose();
        },
        !careerAt(careerSite()) ||
          careerNow() < Math.max(career.next, progress().nextWork || 0) ||
          !!wanted ||
          !!(c.clean && member >= 0)
      );
      btn('退職する', () => {
        career.id = null;
        career.site = -1;
        feed('退職しました');
      });
    }
    if (!careerAt(careerSite()))
      btn('職場を地図の目的地に設定', () => {
        waypoint = { ...careerSite().door };
        careerClose();
      });
  } else {
    for (let item of careers) {
      let site = b?.type === item.site ? b : facilities.find(x => x.type === item.site);
      if (!site) continue;
      let here = careerAt(site);
      btn(
        item.name +
          ' / ' +
          (item.investment
            ? career.owner
              ? '店舗所有済'
              : '開業 $' + item.investment
            : '$' + item.rate + '/時') +
          (here ? ' / 応募' : ' / 職場へ'),
        () => {
          if (here) {
            careerHire(item, site);
          } else {
            waypoint = { ...site.door };
            careerClose();
          }
        },
        here && !careerEligible(item)
      );
    }
  }
  if (c?.id === 'owner' && careerAt(careerSite()) && !shift) {
    const asset = empAt(career.site);
    btn(
      '従業員を雇用（準備費 $120） / ' + career.employees + '人',
      () => empHire(asset),
      !asset || asset.staff >= 3
    );
    btn(
      '従業員を1人解雇',
      () => {
        asset.staff = Math.max(0, asset.staff - 1);
        syncStaff(asset.i);
      },
      !asset?.staff
    );
  }
  if (career.debt)
    btn('未払生活費を支払う $' + career.debt, () => {
      if (pay(career.debt)) career.debt = 0;
    });
  if (b?.type === 'garage') {
    $('careerAccount').textContent += ' / 給油は店内 [E] または車で入口付近に停車して [E]';
  }
  if (shift && !shift.returning) shiftChoices(btn);
  for (const hook of onCareerMenu) hook(btn);
}

function careerStart() {
  let c = careerDef(),
    b = careerSite();
  if (
    !c ||
    shift ||
    !careerAt(b) ||
    wanted ||
    careerNow() < Math.max(career.next, progress().nextWork || 0) ||
    (c.clean && member >= 0)
  )
    return false;
  let n = careerNow();
  if (progress().homeless && !life.home && career.hunger < 15) {
    feed('食事をとってから出勤してください', true);
    return false;
  }
  if (c.id === 'cafe' && !doorState(b).open) {
    feed('夜更け食堂は' + doorState(b).label);
    return false;
  }
  if (n > career.next + SHIFT_LATE) feed('遅刻扱いで出勤');
  shift = {
    id: c.id,
    start: n,
    end: n + 360,
    count: 0,
    stage: 0,
    target: null,
    vehicle: null,
    passenger: null,
    late: n > career.next + SHIFT_LATE
  };
  if (c.id === 'bus') shift.route = [...busRoute.slice(1), busRoute[0]];
  if (c.kind === 'drive') {
    const pool = cars.find(v => v.depot === career.site && v.stored && !v.service);
    // Keep the bus bay clear of through traffic, even when the previous shift
    // handed the vehicle back at the edge of the depot radius.
    let q = { x: b.door.x, y: b.door.y + (c.id === 'bus' ? 54 : 80) };
    let prev = scene;
    scene = null;
    let spots = [
      q,
      ...[
        [-100, 60],
        [100, 60],
        [0, 110],
        [-160, 95],
        [160, 95]
      ].map(([x, y]) => ({ x: b.door.x + x, y: b.door.y + y }))
    ];
    q = pool && c.id !== 'bus'
      ? pool
      : spots.find(q => !blocked(q.x, q.y, 25) && !cars.some(v => v !== pool && !v.dead && dist(v, q) < 52));
    scene = prev;
    if (!q) {
      shift = null;
      feed('業務車両の駐車場所がありません', true);
      return false;
    }
    const v = pool || vehicle(q.x, q.y, 0, c.color);
    if (pool && c.id === 'bus') Object.assign(v, q, { dir: 0, travelDir: 0, steer: 0, speed: 0 });
    shift.depot = { x: q.x, y: q.y };
    v.depot = career.site;
    v.stored = false;
    v.eventLocked = false;
    v.hp = 100;
    v.dead = false;
    v.owner = 'employer';
    v.permit = 'shift';
    v.workVehicle = true;
    v.fuel = 100;
    v.kind = c.vehicle;
    if (!pool) cars.push(v);
    shift.vehicle = v;
  }
  if (c.id === 'cafe') {
    startCafeWork(shift, b);
    feed('飲食店員・' + careerTime(shift.end) + 'まで / 各卓の右側で注文を聞く');
  } else {
    careerNextTask();
    feed(c.name + ' / 6時間勤務を開始');
  }
  return true;
}

function careerRoadPoints(b) {
  let x = Math.floor(b.door.x / S) * S,
    y = Math.floor(b.door.y / S) * S;
  let points = [];
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      let X = x + i * S,
        Y = y + j * S;
      for (let [dx, dy] of [
        [94, 506],
        [506, 506],
        [506, 94],
        [94, 94]
      ]) {
        let q = { x: X + dx, y: Y + dy };
        if (
          q.x > 35 &&
          q.x < WW - 35 &&
          q.y > 35 &&
          q.y < WH - 35 &&
          !buildings.some(
            z => q.x > z.x - 30 && q.x < z.x + z.w + 30 && q.y > z.y - 30 && q.y < z.y + z.h + 30
          )
        )
          points.push(q);
      }
    }
  return points;
}

function careerNextTask() {
  if (!shift || shift.returning) return;
  let c = careerDef(),
    b = careerSite(),
    s = shift;
  if (c.id === 'cafe') return suggestTable(s, interiors.get(b));
  if (s.id === 'bus') return busNext(s);
  s.rider = null;
  let pts = careerRoadPoints(b);
  let pos = scene ? scene.b.door : p;
  let near = pts.filter(q => dist(q, pos) > 110 && dist(q, pos) < 850);
  if (!near.length) near = pts;
  let pick = () => choose(near);
  if (c.kind === 'inside') {
    s.taskIndex = s.count % c.tasks.length;
    if (c.id === 'retail') {
      s.queue ??= 3;
      s.needClean ??= 0;
      const d = life.districts[blockId(b.door)];
      s.taskIndex = d.stock < 20 ? 1 : s.needClean >= 3 ? 2 : s.queue <= 2 && d.stock <= 60 ? 1 : 0;
    }
    let t = c.tasks[s.taskIndex];
    s.target = { x: t[1], y: t[2], inside: true };
    s.label = t[0];
  } else if (c.kind === 'out') {
    s.target = pick();
    s.label = c.id === 'guard' ? '巡回地点の安全確認' : 'パトロール・安全確認';
    if (c.id === 'police') {
      let e = cityEvents.find(e => e.type === 'robbery' && e.stage === 'chase' && !e.thief.dead);
      if (e) {
        s.eventId = e.id;
        s.target = eventPosition(e);
        s.label = '事件対応：ひったくり';
      } else s.eventId = null;
    }
  } else {
    s.stage = 0;
    s.due = careerNow() + (c.id === 'truck' ? 140 : c.id === 'medic' ? 95 : 115);
    s.target = pick();
    s.destination =
      c.id === 'medic'
        ? { ...b.door, y: b.door.y + 68 }
        : choose(pts.filter(q => dist(q, s.target) > 260 && dist(q, s.target) < 1100));
    if (!s.destination) s.destination = { ...b.door, y: b.door.y + 68 };
    s.label =
      c.id === 'taxi'
        ? '乗客を迎えに行く'
        : c.id === 'medic'
        ? '患者を迎えに行く'
        : '荷物を積み込む';
    if (c.id === 'medic') {
      const e = cityEvents
        .filter(e => e.type === 'aid' && !e.victim.dead)
        .sort((a, b) => a.remaining - b.remaining)[0];
      s.eventId = null;
      if (e) s.due = careerNow() + Math.min(95, Math.ceil(e.remaining * 3));
      if (e) {
        s.eventId = e.id;
        s.target = { x: e.victim.x, y: e.victim.y };
      } else s.eventId = null;
    }
    if (c.id === 'taxi' || (c.id === 'medic' && !s.eventId)) {
      let a = actor(s.target.x + 22, s.target.y, 'event');
      a.cityKind = 'victim';
      a.faction = -1;
      a.workPassenger = true;
      a.hp = c.id === 'medic' ? 25 : 65;
      people.push(a);
      s.passenger = a;
    }
  }
}

function careerTaskDone() {
  let s = shift,
    c = careerDef();
  if (!s || s.returning) return;
  if (c.id === 'retail') {
    const d = life.districts[blockId(careerSite().door)];
    if (s.taskIndex === 0) {
      d.stock = Math.max(0, d.stock - 18);
      if (scene?.b === careerSite()) serveCustomers(s, 2);
      else s.queue = Math.max(0, s.queue - 2);
      s.needClean++;
    }
    if (s.taskIndex === 1) d.stock = Math.min(100, d.stock + 45);
    if (s.taskIndex === 2) s.needClean = 0;
    s.queue = Math.min(10, s.queue + Math.floor(rand(1, 3)));
    if (s.queue > 6 || s.needClean >= 4 || d.stock < 1) {
      s.delays = (s.delays || 0) + 1;
      feed('混雑・欠品で評価低下 / Jで優先業務を変更', true);
    }
  }
  if (c.id === 'mechanic' && s.taskIndex === 2) s.fault = null;
  s.count++;
  career.tasks++;
  if (s.count === (c.kind === 'drive' ? 4 : c.kind === 'out' ? 5 : 6))
    feed('本日の業務報酬上限に到達。退勤できます');
  if (s.id !== 'cafe') feed(s.label + '：完了 (' + s.count + ')');
  tone('pickup');
  careerNextTask();
}

function careerAct() {
  let s = shift,
    c = careerDef();
  if (!s || !c) return;
  if (c.id === 'cafe') {
    const next = careerOptions().find(o => dist(p, o) < 56);
    if (next) serveTable(next);
    return;
  }
  if (c.kind === 'inside') {
    if (scene?.b !== careerSite() || dist(p, s.target) > 56) return;
    startWorkChallenge(c, s);
  } else if (c.kind === 'out') {
    if (scene || p.car || dist(p, s.target) > 56) return;
    if (!s.eventId) {
      startWorkChallenge(c, s);
      return;
    } else {
      let e = cityEvents.find(e => e.id === s.eventId);
      if (e && e.type === 'robbery') {
        if (e.stage === 'chase' || e.stage === 'pickup') {
          if (e.stage === 'chase') {
            e.thief.arrested = true;
            feed('身柄を確保・被害品を返却してください');
          }
          cityInteract(e);
          s.target = { ...e.victim };
          s.label = '被害者に荷物を返す';
          return;
        }
        cityInteract(e);
      }
      s.eventId = null;
    }
    careerTaskDone();
  }
}

function requestReturn(s) {
  if (s.returning) return;
  releasePatient(s);
  if (s.bus) cancelBusWait(s);
  if (s.passenger) people = people.filter(a => a !== s.passenger);
  s.passenger = null;
  s.eventId = null;
  s.returning = true;
  s.target = { ...s.depot };
  s.returnDue = careerNow() + 120;
  s.label = '車庫に返却 [E]';
  s.stop = 0;
  s.worked = clamp(careerNow() - s.start, 0, 360);
  feed('業務終了。黄色の車庫で停車して [E] / 40秒以内');
}

function atDepot() {
  return !!(
    shift?.returning &&
    !scene &&
    p.car === shift.vehicle &&
    dist(p.car, shift.depot) < 65 &&
    Math.abs(p.car.speed) < 12
  );
}

function careerEnd(reason, bad = false, returned = false) {
  let s = shift,
    c = careerDef();
  if (!s || !c) return;
  if (s.vehicle) {
    releasePatient(s);
    if (!returned && !bad) {
      requestReturn(s);
      return;
    }
    if (returned && !atDepot()) return;
    if (s.bus) {
      cancelBusWait(s);
      leaveBus(s, false);
    }
    const damage = Math.ceil(Math.max(0, 100 - s.vehicle.hp) / 20);
    const late = returned && careerNow() > s.returnDue;
    const penalty = damage + (late ? 2 : 0) + (returned ? 0 : 4);
    s.delays = (s.delays || 0) + penalty;
    const record = workRecord(c.id);
    record.rating = Math.max(0, record.rating - penalty * 2);
    if (penalty)
      feed('車両評価 / 損傷 ' + damage + '・' + (!returned ? '放置' : late ? '返却遅れ' : '定時返却'), true);
    bad ||= !returned || !s.count;
  }
  const site = career.site;
  let worked = s.worked ?? clamp(careerNow() - s.start, 0, 360),
    rank = careerRank(c),
    q = progress(),
    r = workRecord(c.id),
    day = dayNow(),
    cap = c.kind === 'drive' ? 4 : c.kind === 'out' ? 5 : 6,
    credited = Math.min(s.count, cap),
    quality = Math.max(
      0.35,
      1 - Math.max(0, (s.delays || 0) - (life.trainingUntil > dayNow() ? 1 : 0)) * 0.12
    );
  let payAmount = credited
    ? Math.round(
        (c.id === 'owner'
          ? credited * 9
          : (Math.min(worked, credited * 75) / 60) * c.rate * (1 + rank * 0.15) + credited * c.bonus * 0.65) *
          quality
      )
    : 0;
  if (bad) payAmount = Math.floor(payAmount * 0.7);
  cash += payAmount;
  career.income += payAmount;
  stats.earned += payAmount;
  career.shifts++;
  let before = careerRank(c);
  if (credited > 0) {
    r.tasks += credited;
    r.paid += payAmount;
    career.xp[c.id] = (career.xp[c.id] || 0) + Math.round(credited * 4 * quality);
    if (
      !bad &&
      credited >= (c.kind === 'drive' ? 1 : 2) &&
      worked >= 45 &&
      quality >= 0.7 &&
      !r.days.includes(day)
    ) {
      r.days.push(day);
      r.good++;
      r.rating = Math.min(100, r.rating + 3);
      q.goodDays = [...new Set([...q.goodDays, day])];
      if (c.id !== 'owner') q.legalIncome += payAmount;
    } else if (bad || quality < 0.7) r.rating = Math.max(0, r.rating - 8);
  }
  if (careerRank(c) > before) feed('昇進：' + careerRanks[careerRank(c)]);
  if (s.passenger) people = people.filter(a => a !== s.passenger);
  if (s.vehicle) {
    s.vehicle.workVehicle = false;
    if (p.car === s.vehicle) {
      s.vehicle.driver = null;
      s.vehicle.speed = 0;
      p.car = null;
      clearControls();
      let v = s.vehicle;
      for (let sign of [1, -1]) {
        let q = {
          x: v.x + Math.cos(v.dir + Math.PI / 2) * 36 * sign,
          y: v.y + Math.sin(v.dir + Math.PI / 2) * 36 * sign
        };
        if (!blocked(q.x, q.y, p.r)) {
          p.x = q.x;
          p.y = q.y;
          break;
        }
      }
    }
    const v = s.vehicle;
    v.permit = null;
    v.eventLocked = true;
    if (returned) v.stored = true;
    else v.service = { kind: 'depot', target: s.depot, due: time + 20 };
  }
  if (s.id === 'cafe') returnTray(interiors.get(careerSite()));
  shift = null;
  q.nextWork = Math.max(q.nextWork, (Math.floor(s.start / 1440) + 1) * 1440 + (s.start % 1440));
  career.next = q.nextWork;
  if (bad || s.late || (s.delays || 0) >= 3) career.strikes++;
  else if (credited >= 2) career.strikes = Math.max(0, career.strikes - 1);
  q.discipline[c.id] = career.strikes;
  feed(reason + ' / ' + (c.id === 'owner' ? '営業利益' : '給与') + ' +$' + payAmount, bad);
  if (career.strikes >= 3) {
    recordDismissal();
    feed('勤務評価低下により解雇', true);
    career.id = null;
    career.site = -1;
  }
  // Dismissal clears career.site before the district and resident records are updated.
  const result = { site, reason, bad, count: s.count, pay: payAmount };
  for (const hook of onCareerEnd) hook(result);
}

function careerCrime() {
  if (!career) return;
  career.record++;
  if (shift) careerEnd('勤務中の犯罪により勤務終了', true);
  let c = careerDef();
  if (c?.clean) {
    career.id = null;
    career.site = -1;
    feed('犯罪歴により公的職務を失いました', true);
  }
}

function tickCareerCore(dt) {
  let n = careerNow(),
    d = Math.floor(n / 1440);
  if (d > career.lastDay) {
    let cost = (d - career.lastDay) * (life.home ? 20 : 45);
    let paid = Math.min(cash, cost);
    cash -= paid;
    career.debt += cost - paid;
    career.lastDay = d;
    feed('生活費（家賃・基本費） -$' + paid + (cost > paid ? ' / 未払 $' + (cost - paid) : ''));
  }
  career.hunger = Math.max(0, career.hunger - dt * 0.095);
  if (career.hunger <= 0 && p.hp > 15) p.hp = Math.max(15, p.hp - dt * 0.25);
  let c = careerDef();
  if (!c) return;
  if (c.clean && member >= 0) {
    if (shift) careerEnd('公的職務と組織所属の両立不可', true);
    career.id = null;
    career.site = -1;
    feed('組織所属により公的職務を失いました', true);
    return;
  }
  if (!shift) {
    if (c.id === 'cafe') career.next = cafeStartAt(careerSite(), career.next);
    if (n > career.next + SHIFT_ABSENCE) {
      career.next += 1440;
      career.missed++;
      career.strikes++;
      progress().discipline[c.id] = career.strikes;
      feed('欠勤として記録されました', true);
      if (career.strikes >= 3) {
        career.id = null;
        career.site = -1;
        recordDismissal();
        feed('欠勤により解雇', true);
      }
    }
    return;
  }
  let s = shift;
  if (s.returning) {
    if (s.vehicle.dead || n > s.returnDue + 120) careerEnd('会社回収・未返却', true);
    return;
  }
  if (s.id === 'cafe') {
    if (!doorState(careerSite()).open) {
      careerEnd('閉店・勤務終了', false);
      return;
    }
    s.end = Math.min(s.end, cafeClosingTime(careerSite()));
  }
  if (n >= s.end) {
    // The last scheduled departure coincides with the end of the shift.
    if (s.bus && s.due === s.end && !s.vehicle.dead) busTick(s, dt);
    if (s.vehicle) requestReturn(s);
    else careerEnd('勤務時間終了', s.count === 0);
    return;
  }
  if (s.vehicle?.dead) {
    careerEnd('業務車両が大破', true);
    return;
  }
  if (c.id === 'medic' && s.eventId) {
    const event = cityEvents.find(e => e.id === s.eventId);
    if (!event || event.victim.dead) {
      s.delays = (s.delays || 0) + 1;
      feed('搬送中止 / 次の要請へ', true);
      careerNextTask();
      return;
    }
  }
  if (s.passenger?.dead) {
    careerEnd('乗客を失った', true);
    return;
  }
  if (s.bus) return busTick(s, dt);
  if (s.vehicle && s.due && n > s.due) {
    s.delays = (s.delays || 0) + 1;
    s.due = 0;
    feed('運行期限を超過しました', true);
  }
  if (c.id === 'police' && s.eventId) {
    let e = cityEvents.find(e => e.id === s.eventId);
    if (e) {
      s.target = eventPosition(e);
      if (e.stage === 'pickup') s.label = '落ちた被害品を拾う';
    } else {
      s.eventId = null;
      careerNextTask();
    }
  }
  if (
    c.kind === 'drive' &&
    !scene &&
    p.car === s.vehicle &&
    dist(p, s.target) < 60 &&
    Math.abs(p.car.speed) < 22
  ) {
    s.stop = (s.stop || 0) + dt;
    if (s.stop > 1.25) {
      s.stop = 0;
      if (s.stage === 0) {
        if (s.passenger) {
          if (c.id === 'taxi') passengerBoard(s);
          people = people.filter(a => a !== s.passenger);
          s.passenger = null;
        }
        if (c.id === 'medic' && s.eventId) {
          const event = cityEvents.find(e => e.id === s.eventId);
          event.stage = 'transport';
          event.victim.onBoard = true;
        }
        s.stage = 1;
        s.target = s.destination;
        s.label =
          c.id === 'taxi' ? '乗客を目的地へ送る' : c.id === 'medic' ? '患者を病院へ搬送' : '荷物を納品する';
        feed('乗車・積込完了');
      } else {
        if (c.id === 'medic' && s.eventId) {
          let e = cityEvents.find(e => e.id === s.eventId);
          if (e && !e.victim.dead) finishCityEvent(e, true, '患者を病院へ搬送');
          s.eventId = null;
        }
        careerTaskDone();
      }
    }
  } else s.stop = 0;
}

function careerOptions() {
  let s = shift,
    c = careerDef();
  if (!s || p.car || !c) return [];
  if (c.id === 'cafe') return cafeShift(scene) ? dinerTasks(scene) : [];
  if ((c.kind === 'inside' && scene?.b === careerSite()) || (c.kind === 'out' && !scene))
    return [{ ...s.target, kind: 'careerTask', label: s.label }];
  return [];
}

function tickShiftReminder() {
  if (!careerDef() || shift) return;
  let delta = career.next - careerNow();
  if (delta <= SHIFT_NOTICE && delta >= -SHIFT_ABSENCE && career.remindedNext !== career.next) {
    career.remindedNext = career.next;
    feed(
      delta > 0
        ? 'まもなく出勤時刻です / ' + careerTime(career.next)
        : '出勤時刻です / 職場へ向かってください'
    );
    tone('notice');
  }
}

function careerTick(dt) {
  tickDistrictRecovery();
  tickCareerCore(dt);
  passengerTick();
  empTick();
  tickHousing();
  tickShiftReminder();
}

function recordHire(c) {
  journal(c.name + ' に就職');
}

function adjustDistrictPay(result) {
  const district = life.districts[blockId(facilities[result.site].door)];
  const profile = districts[blockId(facilities[result.site].door) % 5];
  const contract = career.contract?.site === result.site && career.contract.until > dayNow() ? 0.2 : 0;
  const adjustment = Math.round(
    result.pay * ((district.trade - WAGE_TRADE_BASE) / 220 + (profile.wage - 100) / 100 + contract)
  );
  if (!adjustment) return;
  cash = Math.max(0, cash + adjustment);
  career.income += adjustment;
  stats.earned += adjustment;
  result.pay += adjustment;
  feed('地区の景気による給与・利益調整 ' + (adjustment > 0 ? '+' : '') + '$' + adjustment);
}

function recordShift({ site, bad, count, reason, pay }) {
  const id = deskClerk(interiors.get(facilities[site]))?.residentId;
  if (life.residents[id])
    remember(id, bad ? '勤務を中断した' : '一緒に勤務した', bad ? -8 : Math.min(12, count * 2));
  journal(reason + ' / ' + pay + 'ドル');
  life.slips = [{ site, at: careerNow(), pay, count, reason }, ...(life.slips || [])].slice(0, 12);
}

function startWorkChallenge(c, s) {
  if (mode !== 'play') return;
  mode = 'work';
  clearControls();
  let index = s.taskIndex ?? s.count % 3,
    task = {
      title: s.label,
      detail: '',
      choices: [],
      remaining: [],
      errors: 0,
      start: performance.now(),
      shift: s
    };
  let select = (detail, choices, correct) => {
    task.detail = detail;
    task.choices = choices.map((label, i) => ({ label, correct: i === correct }));
  };
  let sequence = (detail, labels, order) => {
    task.detail = detail;
    task.choices = labels.map(label => ({ label }));
    task.remaining = order;
  };
  if (c.id === 'retail') {
    task.title += ' / 待ち ' + s.queue + '人 ・ 在庫 ' + life.districts[blockId(careerSite().door)].stock;
    if (index === 0) {
      const order = scene?.people.find(n => n.customer && !n.dead && !n.leaving && !n.lineIndex)?.order || [
        '商品',
        '商品'
      ];
      let prices = [3, 5, 7, 9],
        a = choose(prices),
        b = choose(prices),
        sum = a + b;
      let options = [sum - 2, sum, sum + 3].sort(() => randomUnit() - 0.5);
      select(
        '会計　' + order[0] + ' $' + a + ' と ' + order[1] + ' $' + b + '。正しい合計を選ぶ。',
        options.map(x => '$' + x),
        options.indexOf(sum)
      );
    } else if (index === 1) {
      let items = ['飲料', 'パン', '缶詰', '洗剤'],
        need = choose(items);
      select('棚の欠品：' + need + '。補充する商品を選ぶ。', items, items.indexOf(need));
    } else {
      let dirty = [1, 4, 7].sort(() => randomUnit() - 0.5);
      task.detail = '汚れのあるマスをすべて清掃する。';
      task.choices = Array.from({ length: 9 }, (_, i) => ({
        label: dirty.includes(i) ? '■ 汚れ' : '□ 清潔',
        correct: dirty.includes(i)
      }));
      task.multi = true;
    }
  } else if (c.id === 'mechanic') {
    if (index === 0) {
      s.fault ??= Math.floor(rand(0, 3));
      const symptoms = ['タイヤが片減りしている', '始動時に電圧が急低下', '片側のランプだけ点灯しない'];
      select(
        '入庫記録 / ' + symptoms[s.fault] + '。まず点検する箇所は？',
        ['タイヤ', 'バッテリー', 'ライト'],
        s.fault
      );
    } else if (index === 1) {
      select(
        '診断票 / ' + ['トレッド損傷', '蓄電不良', '球切れ'][s.fault] + '。倉庫から部品を手配',
        ['電球', '交換タイヤ', 'バッテリー'],
        [1, 2, 0][s.fault]
      );
    } else
      sequence(
        '出庫前に、注文した部品を使って作業する。',
        ['交換', '再検査', '部品照合', '引き渡し'],
        [2, 0, 1, 3]
      );
  } else if (c.id === 'owner') {
    let d = life.districts[blockId(careerSite().door)];
    if (index === 0) {
      let demand = d.trade > 70 ? '高い' : '低い';
      select(
        '需要が' + demand + '。適切な仕入れ量を選ぶ。',
        ['少量仕入れ', '大量仕入れ'],
        d.trade > 70 ? 1 : 0
      );
    } else if (index === 1)
      select('売場で在庫不足の商品がある。', ['欠品を優先補充', '過剰在庫を追加', '何もしない'], 0);
    else select('売上 $90、仕入 $40、経費 $10。利益は？', ['$50', '$40', '$60'], 1);
  } else {
    let suspicious = choose(['放置された荷物', '故障した街灯', '破損した柵']);
    select(
      '巡回で ' + suspicious + ' を確認。適切な対応は？',
      ['状況を記録し担当に連絡', '無視して移動', '無関係の市民を攻撃'],
      0
    );
  }
  workChallenge = task;
  $('workOverlay').classList.remove('hidden');
  renderWork();
}

function renderWork() {
  let t = workChallenge;
  if (!t) return;
  $('workTitle').textContent = t.title;
  $('workDetail').textContent =
    t.detail + (t.remaining.length ? ' / 残り ' + t.remaining.length + ' 工程' : '');
  $('workErrors').textContent = 'ミス ' + t.errors + ' / 3回で失敗';
  let grid = $('workChoices');
  grid.replaceChildren();
  for (let [i, c] of t.choices.entries()) {
    let b = document.createElement('button');
    b.textContent = c.label;
    b.disabled = !!c.done;
    b.onclick = () => {
      if (t !== workChallenge) return;
      let good = t.remaining.length ? t.remaining[0] === i : c.correct;
      if (!good) {
        t.errors++;
        if (t.errors >= 3) {
          endWork(false);
          return;
        }
        renderWork();
        return;
      }
      if (t.remaining.length) {
        t.remaining.shift();
        c.done = true;
        if (!t.remaining.length) {
          endWork(true);
          return;
        }
      } else if (t.multi) {
        c.done = true;
        if (t.choices.every(c => !c.correct || c.done)) {
          endWork(true);
          return;
        }
      } else {
        endWork(true);
        return;
      }
      renderWork();
    };
    grid.append(b);
  }
}

function endWork(ok) {
  let t = workChallenge;
  if (!t) return;
  workChallenge = null;
  mode = 'play';
  clearControls();
  $('workOverlay').classList.add('hidden');
  let elapsed = clamp((performance.now() - t.start) / 1000, 2, 20);
  advancePassive(elapsed);
  if (shift !== t.shift) return;
  if (ok) {
    careerTaskDone();
    if (t.errors) shift.delays = (shift.delays || 0) + 1;
    const id = deskClerk(interiors.get(careerSite()))?.residentId;
    if (life.residents[id]) remember(id, '業務を手伝った', 2);
  } else {
    shift.delays = (shift.delays || 0) + 1;
    feed('業務ミス：やり直し', true);
  }
  updateUI();
}

function dayNow() {
  return Math.floor(careerNow() / 1440);
}

function workRecord(id) {
  let q = progress();
  return (q.work[id] ??= { tasks: 0, paid: 0, days: [], good: 0, rating: 55, leadDays: 0 });
}

function showCareerProgress() {
  let c = careerDef();
  if (c) {
    let r = workRecord(c.id);
    $('careerDescription').textContent +=
      ' / 有効勤務 ' + r.good + '日 / 評価 ' + r.rating + ' / 主任業務 ' + r.leadDays + '日';
  } else if (progress().nextWork > careerNow())
    $('careerDescription').textContent +=
      ' / 再就職しても次回勤務 ' + careerTime(progress().nextWork) + ' は維持';
}

function releasePatient(s) {
  const e = cityEvents.find(e => e.id === s.eventId && e.type === 'aid' && e.stage === 'transport');
  if (e) {
    e.stage = 'active';
    e.victim.onBoard = false;
    e.x = e.victim.x;
    e.y = e.victim.y;
    e.rescueAt = null;
  }
}
function shiftChoices(btn) {
  const s = shift,
    c = careerDef(),
    d = life.districts[blockId(careerSite().door)];
  if (s.bus) $('careerDescription').textContent += ' / ' + busSchedule(s);
  if (c.id === 'cafe') dinerMenu(s);
  if (c.id === 'retail') {
    $('careerDescription').textContent +=
      ' / 待ち ' + s.queue + '人・在庫 ' + d.stock + '・汚れ ' + s.needClean + '/4';
    c.tasks.forEach(([label, x, y], i) =>
      btn(
        '優先する / ' + label,
        () => {
          s.taskIndex = i;
          s.target = { x, y, inside: true };
          s.label = label;
          careerClose();
        },
        i === 0 ? d.stock < 18 || !s.queue : i === 1 ? d.stock > 60 : !s.needClean
      )
    );
  }
  if (c.id === 'medic' && s.stage === 0) {
    for (const event of cityEvents.filter(e => e.type === 'aid' && !e.victim.dead)) {
      btn(
        '要請 #' +
          event.id +
          ' / 残り ' +
          Math.ceil(event.remaining) +
          '秒 ・ ' +
          Math.round(dist(position(), event.victim) / 3) +
          'm',
        () => {
          if (s.passenger) people = people.filter(a => a !== s.passenger);
          s.passenger = null;
          s.eventId = event.id;
          s.target = { x: event.victim.x, y: event.victim.y };
          s.stop = 0;
          s.due = careerNow() + Math.ceil(event.remaining * 3);
          careerClose();
        },
        event.id === s.eventId
      );
    }
  }
  if (careerRank() >= 2 && !s.delegated) {
    btn(
      '応援を配置 / 遅延を1件解消',
      () => {
        s.delegated = true;
        s.delays--;
      },
      !s.delays
    );
    btn(
      '同僚に引き継ぎ / 今の業務を報酬なしで交代',
      () => {
        s.delegated = true;
        if (s.passenger) people = people.filter(n => n !== s.passenger);
        s.passenger = null;
        releasePatient(s);
        careerNextTask();
        careerClose();
      },
      c.kind !== 'drive' || s.stage !== 0 || !!s.bus
    );
  }
}

function recordDismissal() {
  messageFrom('前の職場', '研修の枠を取っておいたよ。相談の一覧から申し込める。');
  stats.dismissals = (stats.dismissals || 0) + 1;
  offer(
    'training',
    'job',
    '元同僚からの再就職支援',
    '4日間、精算時の勤務ミスを1件免除。勤務制限や解雇記録は維持。',
    '研修に参加',
    0
  );
}
