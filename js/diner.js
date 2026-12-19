'use strict';

// Tables are part of the room. A diner keeps the same identity between visits,
// including while they are outside and absent from the room's collision list.
const passPoint = { x: 550, y: 195 };
const cafeDishes = ['夜明けトースト', '港のスープ', '目玉焼きのせご飯', '焼きリンゴ'];
const dinerStories = [
  ['港の汽笛が二回鳴ったら、仕事の前にもう一杯飲めるんだ。', '今日も二杯目に付き合う？', 14],
  ['駐車場で車を見せ合ってる人たち、ここの空き瓶を賞品にしてるよ。', 'この瓶、今夜の優勝者に渡すんだ。', 5],
  ['時計塔の鐘を聞いてから自転車を飛ばすと、ちょうど焼きたてなんだ。', '今日の鐘、聞き逃しちゃった。', 0],
  ['凧の丘で夜勤明けに寝たら、手に糸を握らされてた。', '今度は自分で凧を持っていくよ。', 2]
];
const cafeName = t => t.index + 1 + '番';
const cafeSeat = i => 'cafe-' + i;
function cafeStartAt(b, n) {
  const [open, close] = hoursAt(b);
  const minute = n % 1440;
  return minute >= close * 60 && minute < open * 60 ? n - minute + open * 60 : n;
}
function cafeShift(room) {
  return shift?.id === 'cafe' && room?.b === careerSite() ? shift : null;
}
function setCourse(t, phase, seconds = 0) {
  t.phase = phase;
  t.at = time;
  t.due = time + seconds;
}
function seatedDiner(t) {
  return t.guest.atTable && !t.guest.dead && !t.guest.panic;
}
function prepareDiner(room, restoring = false) {
  if (room?.type !== 'cafe' || room.dining) return;
  const guests = room.people.filter(a => a.role === 'civil' && !a.dead);
  const tables = room.solids.filter(o => o.type === 'table');
  room.dining = tables.map((o, i) => {
    let a = guests[i];
    if (!a) {
      a = actor(room.exit.x, room.exit.y);
      bindResident(a, 'diner-' + i, blockId(room.b.door), '夜更け食堂の常連');
      room.people.push(a);
    }
    const t = {
      index: i,
      guest: a,
      visits: 0,
      seat: { x: o.x - 24, y: o.y + 32 },
      service: { x: o.x + o.w + 24, y: o.y + 32 }
    };
    a.dining = true;
    a.path = [];
    if (!a.dead && !a.panic && doorState(room.b).open) {
      if (!restoring && (i === 1 || i === 2)) {
        Object.assign(a, t.seat);
        takeSeat(t);
      } else setCourse(t, 'walk');
    } else setCourse(t, 'leave');
    return t;
  });
}
function takeSeat(t) {
  const a = t.guest;
  a.path = [];
  a.atTable = true;
  a.dir = 0;
  t.dish = cafeDishes[(t.index + t.visits++) % cafeDishes.length];
  setCourse(t, 'order', 5 + t.index);
  const known = life.residents[a.residentId]?.servedAtCafe != null;
  talkBubble(a, (known ? 'また会えたね。' : '') + t.dish + 'をひとつ。');
}
function goToSeat(a, q, dt) {
  if (dist(a, q) <= 4) return true;
  if (!a.path.length) a.path = findPath(a, q);
  while (a.path.length && dist(a, a.path[0]) < 5) a.path.shift();
  if (steer(a, a.path[0] || q, 84, dt)) a.path = [];
  return false;
}
function finishEating(t) {
  t.guest.atTable = false;
  t.guest.path = [];
  setCourse(t, 'dirty', 5);
  talkBubble(t.guest, 'ごちそうさま！');
}
function clearTable(t) {
  setCourse(t, 'leave');
}
function dinerStep(room, t, dt, open, s, visible) {
  const a = t.guest;
  if (!visible && a.panic) a.panic = Math.max(0, a.panic - dt);
  if (a.dead || a.panic) {
    a.atTable = false;
    a.path = [];
    if (t.phase !== 'leave') clearTable(t);
    return;
  }
  if (t.phase === 'away') {
    if (!open || time < t.due) return;
    room.people.push(a);
    a.x = room.exit.x;
    a.y = room.exit.y;
    a.path = [];
    setCourse(t, 'walk');
  }
  if (!open && !['leave', 'dirty'].includes(t.phase)) {
    a.atTable = false;
    a.path = [];
    clearTable(t);
  }
  if (t.phase === 'leave' || t.phase === 'dirty') {
    // Let customers walk out independently of whether their plate has been cleared.
    if (room.people.includes(a) && goToSeat(a, room.exit, dt)) room.people = room.people.filter(o => o !== a);
    if (t.phase === 'dirty' && !s && time >= t.due) clearTable(t);
    if (!room.people.includes(a) && t.phase === 'leave') setCourse(t, 'away', 8 + t.index * 2);
    return;
  }
  if (t.phase === 'walk') {
    if (goToSeat(a, t.seat, dt)) takeSeat(t);
    return;
  }
  if (t.phase === 'tray' && (!s || !visible)) setCourse(t, 'ready', 2);
  if (time < t.due) return;
  if (t.phase === 'order' && !s) setCourse(t, 'cooking', 3);
  else if (t.phase === 'cooking') {
    setCourse(t, 'ready', 2);
    if (s && visible) {
      note(1330, 1320, 0.23, 0.025, 'sine', 0.4);
      note(1990, 1890, 0.14, 0.011, 'sine', 0.4, 0.03);
    }
  } else if (t.phase === 'ready' && !s) setCourse(t, 'eat', 22 + t.index * 2);
  else if (t.phase === 'eat') finishEating(t);
}
function dinerTick(dt) {
  if (!interiors.size) return;
  const room = interiors.get(facilities.find(b => b.type === 'cafe'));
  if (!room) return;
  prepareDiner(room);
  const s = cafeShift(room),
    open = doorState(room.b).open;
  const inside = scene;
  // Indoor navigation reads the current room's walls. Off-screen tables use
  // the same clock and the same paths, even while the player is in another shop.
  try {
    scene = room;
    for (const t of room.dining) {
      dinerStep(room, t, dt, open, s, inside === room);
    }
  } finally {
    scene = inside;
  }
  if (s) suggestTable(s, room);
  if (inside === room && !open && p.seat?.startsWith('cafe-')) p.seat = null;
}
function tableTask(t) {
  const n = cafeName(t);
  const q = t.phase === 'ready' ? passPoint : t.service;
  const label = {
    tray: n + 'に配膳・' + t.dish,
    ready: '厨房で受取・' + n + ' ' + t.dish,
    order: n + 'の注文を聞く',
    dirty: n + 'を片付ける'
  }[t.phase];
  return { ...q, kind: 'dinerWork', label, table: t.index, phase: t.phase };
}
function dinerTasks(room) {
  if (!room?.dining) return [];
  const all = room.dining.filter(t => t.phase === 'dirty' || seatedDiner(t)).sort((a, b) => a.at - b.at);
  const held = all.find(t => t.phase === 'tray');
  if (held) return [tableTask(held)];
  const first = all.find(t => t.phase === 'ready');
  return [first, ...all.filter(t => t.phase === 'order' || t.phase === 'dirty')]
    .filter(Boolean)
    .map(tableTask);
}
function suggestTable(s, room) {
  const task = dinerTasks(room)[0];
  s.waiting = !task && !!room;
  s.label =
    task?.label ||
    (room
      ? room.dining.some(t => t.phase === 'cooking')
        ? '調理中・まもなく受取'
        : '客席を見守る'
      : '食堂に入る');
  s.target = { x: task?.x ?? passPoint.x, y: task?.y ?? passPoint.y, inside: true };
}
function serveTable(action) {
  const s = cafeShift(scene);
  if (!s || !doorState(scene.b).open || mode !== 'play' || p.seat) return;
  const next = dinerTasks(scene).find(
    q => q.table === action.table && q.phase === action.phase && dist(q, p) < 56
  );
  if (!next) return;
  const t = scene.dining[next.table],
    a = t.guest;
  if (t.phase === 'order') {
    setCourse(t, 'cooking', 3.5);
    talkBubble(a, t.dish + '、お願いします。');
    note(350, 390, 0.09, 0.024, 'triangle');
  } else if (t.phase === 'ready') {
    setCourse(t, 'tray');
    note(890, 720, 0.1, 0.018, 'triangle');
  } else {
    if (t.phase === 'tray') {
      setCourse(t, 'eat', 12 + t.index);
      const r = life.residents[a.residentId];
      if (r && r.servedAtCafe !== dayNow()) {
        r.servedAtCafe = dayNow();
        r.met++;
        remember(a.residentId, '夜更け食堂で' + t.dish + 'を出してくれた', 2);
      }
      talkBubble(a, 'ありがとう。いただきます！');
    } else clearTable(t);
    s.label = next.label;
    careerTaskDone();
    return;
  }
  suggestTable(s, scene);
}

function dinerGuestOptions() {
  if (!scene?.dining || cafeShift(scene) || !doorState(scene.b).open) return [];
  return scene.dining
    .filter(t => t.phase !== 'dirty')
    .map(t => ({
      ...t.service,
      kind: 'cafeSeat',
      table: t.index,
      label: cafeName(t) + (seatedDiner(t) ? 'で相席する' : 'に座る')
    }));
}
function dinerPanel(t, add, button) {
  if (!t || !dinerGuestOptions().some(o => o.table === t.index && dist(o, p) < 56)) return;
  $('lifeTitle').textContent = '夜更け食堂　' + cafeName(t) + 'テーブル';
  const r = life.residents[t.guest.residentId];
  const guest = seatedDiner(t);
  const meal = localMeal();
  add(guest ? r.name + '「よかったら、向かいの席どうぞ。」' : '窓辺からは、仕事帰りの人たちが見える。');
  add('満腹 ' + Math.ceil(career.hunger) + '%　体力 ' + Math.ceil(p.hp) + '　手持ち $' + cash);
  const sit = order => {
    if (mode !== 'life' || !scene?.dining?.includes(t) || cafeShift(scene) || !doorState(scene.b).open)
      return;
    if (order && !buyMeal()) return;
    p.x = t.service.x;
    p.y = t.service.y;
    p.seat = cafeSeat(t.index);
    p.mealUntil = order ? time + 22 : 0;
    p.dir = Math.PI;
    p.moving = false;
    closeLife();
    if (guest) talkBubble(t.guest, order ? 'いただきます。' : '休憩？　私も。');
  };
  button('座ってひと休み', () => sit(false));
  button(meal.name + 'を頼んで座る　$' + meal.price, () => sit(true), cash < meal.price || !deskClerk(scene));
  add('向かいに人がいたら [T] で会話。移動か [E] で席を立てます。', 'muted');
}
function tableNeighbor() {
  return p.seat && scene?.dining?.find(t => p.seat === cafeSeat(t.index) && seatedDiner(t));
}
function tableChat(a, add, button) {
  const t = tableNeighbor();
  if (t?.guest !== a) return;
  const r = life.residents[a.residentId],
    [first, again, id] = dinerStories[t.index];
  const place = placeByBlock.get(id);
  const heard = r.tableTalk != null;
  if (r.servedAtCafe != null) add('「この前は配膳、ありがとう。」');
  button(heard ? '前に聞いた話の続きを聞く' : '相席した人に街の話を聞く', () => {
    if (tableNeighbor() !== t) return;
    if (r.tableTalk !== dayNow()) {
      r.tableTalk = dayNow();
      r.met++;
      remember(a.residentId, '夜更け食堂で相席して' + place.name + 'の話をした', 2);
    }
    renderLife('social', a, { line: heard ? again : first, place });
  });
}
function buyMeal() {
  if (!pay(localMeal().price)) return false;
  regularVisit();
  p.hp = Math.min(100, p.hp + 25);
  career.hunger = Math.min(100, career.hunger + 45);
  feed('食事をとり体力が回復した');
  return true;
}
function returnTray(room) {
  for (const t of room?.dining || []) if (t.phase === 'tray') setCourse(t, 'ready', 2);
  const s = cafeShift(room);
  if (s) suggestTable(s, room);
}
function cafeClosingTime(b) {
  const close = hoursAt(b)[1] * 60;
  const n = careerNow();
  return n + ((close - (n % 1440) + 1440) % 1440);
}
function startCafeWork(s, b) {
  p.seat = null;
  s.end = Math.min(s.end, cafeClosingTime(b));
  suggestTable(s, interiors.get(b));
}
function dinerMenu(s) {
  const room = interiors.get(careerSite());
  const labels = (room?.dining || [])
    .map(t => {
      const act = {
        order: '注文待ち',
        cooking: '調理中',
        ready: '受取可',
        tray: '配膳中',
        eat: '食事中',
        dirty: '片付け'
      }[t.phase];
      return act && cafeName(t) + ' ' + act + (t.phase === 'dirty' ? '' : '・' + t.dish);
    })
    .filter(Boolean);
  $('careerDescription').textContent +=
    ' / ' +
    careerTime(s.end) +
    ' まで。各卓の右側で注文、厨房で受取、同じ席で配膳。配膳と片付けが各1件。' +
    labels.join('　');
}
