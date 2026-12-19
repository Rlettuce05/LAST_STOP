'use strict';

// A strip of waterfront in the high windows. The reflections follow the town clock.
function dinerWindows() {
  const late = partOfDay() === 'night';
  const sky = g.createLinearGradient(0, 27, 0, 85);
  sky.addColorStop(0, late ? '#102738' : '#49617a');
  sky.addColorStop(1, late ? '#476278' : '#f6ad77');
  rect(27, 23, 341, 94, '#392e2b');
  rect(33, 28, 329, 72, sky);
  circ(245, 53, 15, late ? '#e0e2cd' : '#ffd397');
  for (let i = 0; i < 26; i++) {
    const h = 10 + Math.floor(12 * Math.sin(i * 2.7));
    rect(33 + 12 * i, 82 - h, 17, h, '#31404c');
  }
  for (const x of [86, 290]) {
    line(x, 83, x, 38, '#233441', 4);
    line(x - 15, 51, x + 40, 38, '#233441', 3);
    line(x, 38, x + 40, 38, '#233441', 1);
    line(x + 31, 41, x + 31, 61, '#233441');
    rect(x + 28, 60, 6, 3, '#233441');
    rect(x - 9, 48, 13, 9, '#233441');
    line(x, 48, x + 14, 82, '#233441', 2);
    circ(x, 37, 1.8, '#ff805a');
  }
  rect(33, 81, 329, 28, '#29505b');
  for (let i = 0; i < 22; i++) {
    const x = 41 + i * 14;
    rect(x, 76 - (i % 4), 5, 3, i % 3 ? '#f8c46f' : '#bfebe9');
    for (let j = 0; j < 4; j++)
      rect(x + Math.cos(i + j + time * 2) * 3, 84 + 5 * j, 9 - j * 2, 2, i % 3 ? '#fec46c98' : '#8bd2cb80');
  }
  poly(
    [
      [139, 76],
      [201, 76],
      [191, 84],
      [144, 84]
    ],
    '#122a35'
  );
  rect(155, 65, 24, 11, '#e3d6ad');
  rect(158, 68, 18, 3, '#47616a');
  rect(162, 60, 4, 6, '#b45533');
  for (let i = 0; i < 4; i++) rect(33 + 81 * i, 28, 6, 82, '#253336');
  rect(27, 111, 341, 6, '#b7744b');
  rect(27, 117, 341, 5, '#563c2b88');
  for (const x of [54, 330]) {
    rect(x, 16, 2, 20, '#211e23');
    circ(x + 1, 42, 7, '#ffe098');
    poly(
      [
        [x - 14, 41],
        [x - 4, 31],
        [x + 6, 31],
        [x + 15, 41]
      ],
      '#ae4f34'
    );
    rect(x - 14, 40, 30, 3, '#ffbc70');
  }
}
function dinerTray(x, y, dish, empty = false) {
  rect(x - 19, y - 13, 38, 28, '#52392c');
  rect(x - 18, y - 12, 36, 24, '#956445');
  circ(x - 4, y, 11, '#fff2d0');
  circ(x - 4, y, 9, '#cdcbb6');
  if (!empty) {
    const i = cafeDishes.indexOf(dish);
    if (i === 0) {
      rect(x - 10, y - 5, 12, 12, '#aa542c');
      rect(x - 9, y - 5, 10, 10, '#f7b45e');
      rect(x - 6, y - 3, 5, 5, '#ffdf86');
    } else if (i === 1 || i === 3) {
      circ(x - 4, y, 8, i === 1 ? '#c77135' : '#bb4531');
      rect(x - 7, y - 3, 4, 2, '#ffb977');
      rect(x - 3, y, 2, 3, '#618758');
    } else {
      circ(x - 4, y, 8, '#fff9df');
      circ(x - 3, y - 1, 4.5, '#ed9628');
    }
    if (!preferences.light)
      for (let k = 0; k < 2; k++) {
        const dy = (time * 12 + k * 7) % 14;
        const dx = x - 8 + k * 7 + 2 * Math.sin(dy / 2);
        line(dx, y - 8 - dy, dx + 1, y - 12 - dy, '#fffce695', 1.5);
      }
  } else line(x - 10, y + 6, x + 2, y - 5, '#777b70', 2);
  circ(x + 12, y - 4, 5, '#f9ebd3');
  circ(x + 12, y - 4, 3.4, empty ? '#cbb9a4' : '#693923');
  rect(x + 9, y + 5, 7, 2, '#f9d879');
}
function dinerBooth(t, working) {
  const x = t.seat.x + 69,
    y = t.seat.y;
  for (const offset of [-69, 69]) {
    const side = x + offset;
    rect(side - 16, y - 29, 34, 61, '#47332e85');
    rect(side - 15, y - 30, 30, 58, '#672f26');
    rect(side - 13, y - 28, 26, 52, '#ad4d3d');
    rect(side + (offset < 0 ? -13 : 7), y - 28, 6, 53, '#d87853');
    for (let j = -1; j <= 1; j++) rect(side - 7, y + j * 13, 14, 1, '#672f2688');
  }
  rect(x - 41, y - 27, 90, 67, '#453a3466');
  rect(x - 45, y - 32, 90, 65, '#583d2f');
  rect(x - 43, y - 30, 86, 60, '#ca8856');
  for (let i = 0; i < 4; i++) rect(x - 42, y - 29 + i * 14, 84, 13, i % 2 ? '#e2ad73' : '#dba06a');
  rect(x - 42, y + 26, 84, 3, '#f1c487');
  rect(x - 9, y - 25, 18, 7, '#385957');
  rect(x - 5, y - 28, 11, 6, '#fff2d6');
  const n = t.index + 1;
  if (t.phase === 'eat' || t.phase === 'dirty') dinerTray(x - 21, y + 2, t.dish, t.phase === 'dirty');
  if (p.seat === cafeSeat(t.index) && p.mealUntil > time) dinerTray(x + 21, y + 2, '');
  const label = working
    ? { order: '注文', cooking: '調理中', ready: '受取', tray: '配膳', eat: '食事中', dirty: '片付け' }[
        t.phase
      ]
    : null;
  const active =
    working &&
    (t.phase === 'tray' ||
      (!scene.dining.some(o => o.phase === 'tray') && ['ready', 'order', 'dirty'].includes(t.phase)));
  const str = label ? n + ' ' + label : String(n);
  const size = Math.max(13, (preferences.large ? 13 : 11) / zoom);
  const width = (str.length - 0.3) * size + 12;
  rect(x - width / 2, y + 20, width, size + 6, active ? '#ffcf70' : '#1d4242');
  txt(str, x, y + 20 + size, active ? '#402d1e' : '#fff3d1', size, 'center', 800);
}
function drawDiner() {
  const working = cafeShift(scene);
  rect(0, 0, 800, 570, '#1b3030');
  rect(16, 16, 768, 538, '#765238');
  for (let j = 0; j < 25; j++) {
    const y = 17 + j * 22;
    const start = 16 + ((j * 37) % 120);
    for (let x = start - 120; x < 784; x += 120) {
      const left = Math.max(16, x),
        right = Math.min(784, x + 119);
      rect(
        left,
        y,
        right - left,
        Math.min(21, 554 - y),
        ['#ae774f', '#b9845c', '#b07d59'][Math.floor((x + 120) / 120 + j) % 3]
      );
    }
  }
  rect(16, 16, 768, 94, '#275252');
  rect(16, 110, 768, 8, '#4d3732');
  rect(497, 87, 287, 146, '#365857');
  for (let x = 498; x < 780; x += 24)
    for (let y = 88; y < 230; y += 24) rect(x, y, 22, 22, ((x + y - 586) / 24) % 2 ? '#688480' : '#b2b59a');
  dinerWindows();
  rect(376, 25, 111, 76, '#153b3b');
  outline(380, 29, 103, 68, '#e8ac68');
  txt('夜更け食堂', 432, 59, '#ffd599', 18, 'center', 900);
  txt('NIGHT CAFE', 432, 82, '#ffeac7', 13, 'center', 800);
  rect(540, 105, 198, 58, '#49322799');
  rect(540, 100, 195, 55, '#4c3530');
  rect(544, 102, 187, 47, '#bd7248');
  rect(544, 146, 187, 3, '#f2be82');
  rect(679, 109, 39, 31, '#253737');
  rect(683, 112, 31, 9, '#8cbcb0');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) rect(686 + 9 * i, 124 + j * 7, 7, 5, '#c8b998');
  const ready = scene.dining.filter(t => t.phase === 'ready').sort((a, b) => a.at - b.at);
  for (const [i, t] of ready.slice(0, 3).entries()) dinerTray(565 + 42 * i, 124, t.dish);
  if (!ready.length)
    for (const x of [560, 574, 588]) {
      circ(x, 126, 7, '#e9d2ab');
      circ(x, 125, 5, '#5a3830');
    }
  const sign = working
    ? ready.length
      ? '厨房・' + cafeName(ready[0]) + ' 完成'
      : '厨房・受取口'
    : doorState(scene.b).label;
  if (!(deskClerk(scene)?.speech?.until > time)) {
    const compact = working && Vw > Vh && zoom < 0.8;
    const label = compact ? (ready.length ? cafeName(ready[0]) : '厨房') : sign;
    txt(label, compact ? 709 : 639, 47, '#ffe6b9', Math.max(16, 10 / zoom), 'center', 700);
  }
  for (const t of scene.dining) dinerBooth(t, working);
  if (working) marker(passPoint, ready.length ? '#ffd879' : '#395752', '');
  for (const a of scene.actions) {
    if (working && scene.dining.some(t => t.phase === 'tray')) continue;
    if (a.kind === 'rob' && shift) continue;
    if (a.kind === 'food' && !doorState(scene.b).open) continue;
    marker(a, a.kind === 'rob' ? '#97402b' : '#276259', '');
    if (a.kind === 'food') {
      rect(602, 202, 66, 22, '#183b38');
      txt('食事', 635, 219, '#fff2c8', 15, 'center', 800);
    }
  }
  rect(494, 270, 247, 155, '#422f296e');
  rect(490, 265, 247, 155, '#284b4a');
  outline(496, 271, 235, 143, '#e4bd86', 2);
  outline(501, 276, 225, 133, '#d49461');
  txt('夜 更 け 食 堂', 614, 318, '#eed3a7', 20, 'center', 900);
  for (const x of [535, 565, 595, 625, 655, 685]) {
    line(x, 351, x + 8, 343, '#c79c65', 3);
    line(x + 8, 343, x + 23, 351, '#c79c65', 3);
  }
  txt('H A R B O R    C I T Y', 614, 382, '#e2c08e', 14, 'center', 600);
  rect(346, 491, 108, 63, '#433c37');
  for (let y = 494; y < 553; y += 6) rect(350, y, 100, 2, '#5b5240');
  rect(365, 554, 70, 16, '#a5916a');
  marker(scene.exit, '#ffd494', 'EXIT');
}

function drawDinerGuest(a) {
  const t = scene?.dining?.find(t => t.guest === a);
  if (!t) return;
  const wave = preferences.light ? 0 : (1 + Math.cos((time - t.at) * 3.7)) / 2;
  if (t.phase === 'order') {
    line(0, -6, 7, -14 - wave * 4, a.color, 5);
    circ(7, -15 - wave * 4, 3, '#edc19f');
  } else if (t.phase === 'eat') {
    const x = 10 + wave * 10;
    line(2, 8, x, 6, a.color, 5);
    circ(x, 6, 3, '#edc19f');
    line(x, 6, x + 3, 1, '#eee2c7', 1.6);
    circ(x + 3, 0, 2, '#ffda8f');
  }
}
