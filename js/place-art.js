'use strict';

function bakeQuarters(ctx) {
  const box = (x, y, w, h, color) => rect(x, y, w, h, color, ctx);
  const edge = (x, y, u, v, c, w = 1) => line(x, y, u, v, c, w, ctx);
  const disk = (x, y, r, c) => circ(x, y, r, c, ctx);
  const print = (s, x, y, c, size) => txt(s, x, y, c, size, 'center', 800, ctx);
  for (const b of buildings) {
    const block = blockId(b),
      style = quarterKeys[block];
    if (!block) continue;
    const x = b.x,
      y = b.y,
      w = b.w,
      end = b.type ? 250 : 278;
    // Keep the original door, sign and collision footprint.
    box(x + 5, y + 5, w - 10, end, quarterAt(block).color);
    if (style === 'homes' || style === 'old') {
      for (let dx = 0; dx < 150; dx += 12) {
        box(x + 10 + dx, y + 9, 7, end - 7, '#3b422a30');
        box(x + 10 + dx, y + 9, 2, end - 7, '#f1d5a768');
      }
      box(x + 78, y + 4, 11, end + 7, '#745345');
      box(x + 78, y + 4, 4, end, '#d2b48b');
      for (let j = 0; j < 3; j++) {
        const yy = y + 27 + j * 76;
        box(x + 25, yy + 4, 39, 30, '#3b37414a');
        box(x + 21, yy, 39, 30, '#e1d6b7');
        box(x + 24, yy + 3, 33, 24, '#536c6b');
        box(x + 38, yy, 3, 30, '#e1d6b7');
        box(x + 107, yy + 5, 30, 27, '#79483b');
        box(x + 111, yy, 26, 23, '#c6a077');
      }
      box(x + 4, y + end + 8, 162, 11, '#6b5945');
      for (let i = 0; i < 8; i++) disk(x + 15 + i * 20, y + end + 12, 7, '#426750');
    } else if (style === 'city') {
      box(x + 12, y + 12, 146, end - 13, '#284451');
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < 5; col++) {
          const u = x + 17 + col * 28,
            v = y + 16 + row * 28;
          box(u, v, 25, 25, (row + col) % 3 ? '#62808c' : '#75939e');
          edge(u, v + 24, u + 23, v, '#bfd5cd66', 2);
        }
      box(x + 57, y + 84, 58, 46, '#345866');
      box(x + 50, y + 76, 58, 46, '#c4cabe');
      for (let i = 0; i < 7; i++) box(x + 56, y + 83 + i * 5, 46, 2, '#496366');
    } else if (style === 'pier') {
      box(x + 9, y + 9, 152, end - 12, '#355a67');
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 3; k++) {
          const u = x + 15 + k * 49,
            v = y + 16 + j * 57;
          box(u, v, 43, 51, ['#b36541', '#4a838b', '#c28e55', '#7b9184'][(k + j * 2) % 4]);
          for (let z = 0; z < 7; z++) box(u + 3 + z * 5, v + 3, 2, 42, '#20364142');
          edge(u, v + 48, u + 43, v + 48, '#233734', 3);
        }
      print('P O R T    •    0' + ((block % 5) + 1), x + 85, y + end - 3, '#edf1cb', 12);
    } else if (style === 'works') {
      box(x + 9, y + 9, 152, end - 9, '#8b8576');
      for (let j = 0; j < 6; j++) {
        const v = y + 16 + j * 39;
        box(x + 12, v, 143, 5, '#6c5140');
        edge(x + 12, v + 4, x + 151, v + 36, '#acb7a9', 3);
        edge(x + 12, v + 36, x + 151, v + 4, '#b6c5be', 3);
      }
      for (const u of [x + 16, x + 84, x + 150]) box(u, y + 8, 7, end, '#c97633');
      for (let i = 0; i < 9; i++) box(x + 11 + i * 17, y + end - 4, 9, 8, '#252f32');
    } else {
      box(x + 10, y + 11, 150, end - 9, '#573d50');
      for (let j = 0; j < 5; j++) {
        const v = y + 17 + j * 46;
        box(x + 16, v, 138, 41, j % 2 ? '#775670' : '#906774');
        for (let i = 0; i < 5; i++) box(x + 25 + i * 25, v + 8, 16, 22, '#493346');
      }
      for (const u of [x + 42, x + 125]) {
        disk(u, y + 105, 28, '#402d3e');
        disk(u, y + 105, 22, '#b79e7e');
        disk(u, y + 105, 13, '#615962');
      }
    }
  }
  // A never-opened landing, construction hoarding and the night car meet.
  box(2710, 1330, 170, 325, '#435954');
  box(2719, 1340, 152, 300, '#315b68');
  for (let j = 0; j < 72; j++)
    box(2721 + ((j * 79) % 119), 1347 + j * 4, 8 + (j % 18), 1, j % 3 ? '#4d8491' : '#77a3a9');
  for (let i = 0; i < 12; i++) box(2728 + i * 11, 1580, 10, 76, '#9e8665');
  for (const u of [2728, 2852]) for (const y of [1584, 1648]) disk(u, y, 6, '#54473a');
  box(2735, 1588, 108, 43, '#3c4e50');
  print('潮 見 埠 頭', 2789, 1607, '#e6d6a0', 14);
  print('PIER   05', 2789, 1622, '#b1c8bf', 10);
  box(1930, 1538, 150, 111, '#32424a');
  box(1936, 1544, 138, 73, '#a9d3ce');
  disk(2053, 1565, 11, '#f9d387');
  for (let i = 0; i < 6; i++) {
    const h = 20 + ((i * 19) % 41);
    box(1940 + i * 21, 1616 - h, 17, h, '#597f93');
    box(1940 + i * 21, 1616 - h, 17, 4, '#e7d3aa');
  }
  print('青 空 モ ー ル   予 定 地', 2005, 1638, '#e7cf92', 12);
  box(205, 1027, 190, 47, '#535c5b');
  print('VIII   /   NIGHT LOT', 300, 855, '#ecd9b2', 17);
  for (const x of [130, 465]) for (let i = 0; i < 11; i++) box(x, 735 + i * 30, 6, 17, '#eeca75');
  // A rooftop wheel and a clockwork ticket booth.
  disk(1595, 876, 79, '#415660');
  disk(1595, 876, 73, '#36505b');
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      u = 1595 + 66 * Math.cos(a),
      v = 876 + 66 * Math.sin(a);
    edge(1595, 876, u, v, '#91a4a1', 2);
    box(u - 7, v - 5, 14, 10, i % 2 ? '#bc6847' : '#bc965e');
  }
  disk(1595, 876, 15, '#d5ad62');
  print('KAZAMI  •  DEPT.', 1595, 982, '#efe6bc', 13);
  // Local markings, not new collision walls.
  for (const b of blocks) {
    const i = b.i + 5 * b.j,
      q = quarterKeys[i],
      x = b.x,
      y = b.y;
    if (q === 'pier' || q === 'works') {
      for (let j = 0; j < 10; j++) edge(x + 20 + j * 37, y + 444, x + 30 + j * 37, y + 458, '#e2b962a6', 5);
      print(q === 'pier' ? 'CARGO    ONLY' : 'SLOW', x + 220, y + 482, '#eed09a', 12);
    } else if (q === 'homes') {
      for (let k = 0; k < 4; k++) box(x + 10 + k * 105, y + 430, 68, 5, '#92ad7f');
    }
  }
}
function drawPlaces() {
  const phase = partOfDay(),
    dark = isEvening(),
    hours = minuteOfDay() / 60;
  const visible = q =>
    Math.abs(q.x - cam.x) < Vw / (2 * zoom) + 350 && Math.abs(q.y - cam.y) < Vh / (2 * zoom) + 350;
  for (const b of buildings) {
    if (!visible(b.door)) continue;
    const i = blockId(b),
      q = quarterAt(i);
    if (i === 0) continue;
    const dx = (hours - 12) * 2.7;
    if (!preferences.light && hours >= 5 && hours < 19) {
      const x = b.x,
        y = b.y + b.h;
      poly(
        [
          [x, y],
          [x + b.w, y],
          [x + b.w + dx, y + 11],
          [x + dx, y + 11]
        ],
        '#22343837'
      );
    }
    if (i === 14 && b.x > 2700) continue;
    const open = !b.type || doorState(b).open;
    if (dark && open) {
      for (let k = 0; k < 5; k++) {
        if (!b.type && (k + i) % 3 === 0) continue;
        rect(b.x + 8 + k * 31, b.y + b.h - 12, 22, 7, q.lamp);
      }
      if (b.type && !preferences.light) glow(b.door.x, b.door.y - 19, 54, '#ffcf714f');
    }
    if (!open) {
      rect(b.x + 1, b.y + b.h - 40, b.w - 2, 48, '#3340439a');
      for (let l = 0; l < 6; l++) rect(b.door.x - 17, b.door.y - 31 + l * 5, 34, 4, '#858c80');
    }
  }
  for (const o of landmarks) {
    if (!visible(o)) continue;
    if (o.i === 2) {
      const y = phase === 'night' ? 136 : 235 + Math.sin(time * 1.1) * 23,
        x = phase === 'night' ? 1540 : 1515 + Math.cos(time * 0.43) * 38;
      line(1473, 400, x, y, '#f4ead483', 1);
      poly(
        [
          [x, y - 19],
          [x + 16, y],
          [x, y + 25],
          [x - 16, y]
        ],
        '#dc593f'
      );
      poly(
        [
          [x, y - 19],
          [x + 16, y],
          [x, y + 25]
        ],
        '#ffd898'
      );
      for (let j = 0; j < 4; j++)
        line(
          x + Math.sin(time * 3 + j) * 4,
          y + 27 + j * 6,
          x + Math.cos(time + j) * 7,
          y + 33 + j * 6,
          '#ffd49a',
          2
        );
    }
    if (o.i === 7 && dark) {
      for (let j = 0; j < 12; j++) {
        const a = (j * TAU) / 12;
        if (j !== Math.floor(time * 2) % 12)
          circ(1595 + 66 * Math.cos(a), 876 + 66 * Math.sin(a), 4, '#ffe39b');
      }
    }
    if (o.i === 5 && showNight() != null) {
      const car = exhibitedCar();
      if (car) {
        outline(car.x - 31, car.y - 31, 62, 62, '#ffdf8f', 1.6);
        txt('出展中　No.' + car.id, car.x, car.y - 39, '#fff0c6', 12, 'center', 750);
      }
      for (let i = 0; i < 4; i++) {
        const u = 165 + 80 * i;
        line(u, 967, u + 65, 967, '#815f44', 1.5);
        glow(u, 961, 42, '#ffcf7085');
        circ(u, 961, 3, '#ffdf8f');
      }
      txt('今夜の品評会', 300, 875, '#ffe5a4', 14, 'center', 800);
    }
    if (o.i === 13) {
      const developed = life.districts[o.i].trade > 88 || life.projects.some(a => a.i === 13);
      if (developed) txt('第１工区　工事再開', 2004, 1523, '#fff2a5', 13, 'center', 800);
      if (dark && Math.floor(time * 2) % 2 === 0) glow(1935, 1544, 32, '#ff9332cf');
    }
    if (o.i === 14) {
      for (let j = 0; j < 20; j++) {
        const x = 2728 + ((j * 17) % 105) + Math.sin(j + time) * 7;
        line(x, 1360 + j * 11, x + 14, 1359 + j * 11, '#b9dad688', 2);
      }
    }
  }
  if (dark) for (const lamp of streetProps) if (visible(lamp)) glow(lamp.x, lamp.y, 66, '#ffce7054');
}

function drawDrizzle() {
  if (!harborRain()) return;
  rect(0, 0, Vw, Vh, '#243f571c');
  if (preferences.light || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  g.save();
  g.strokeStyle = '#deecee55';
  g.lineWidth = 1;
  g.beginPath();
  const count = Math.min(210, Math.floor((Vw * Vh) / 5900));
  for (let i = 0; i < count; i++) {
    const x = ((i * 233 + time * 93 + WW - cam.x) % (Vw + 24)) - 12;
    const y = ((i * 137 + time * (430 + (i % 5) * 35) + WH - cam.y) % (Vh + 24)) - 12;
    g.moveTo(x, y);
    g.lineTo(x + 2, y + 10);
  }
  g.stroke();
  g.restore();
}
