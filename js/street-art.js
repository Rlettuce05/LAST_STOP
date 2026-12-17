'use strict';

// Bake architectural detail once. The clock, lamps, moving objects and residents are live.
function bakeTideRow(ctx) {
  const box = (x, y, w, h, color) => rect(x, y, w, h, color, ctx);
  const stroke = (x, y, u, v, c, w = 1) => line(x, y, u, v, c, w, ctx);
  const disk = (x, y, r, c) => circ(x, y, r, c, ctx);
  const type = (s, x, y, c, size) => txt(s, x, y, c, size, 'center', 800, ctx);
  // A tiled shopping street and a narrow pedestrian passage through the block.
  box(116, 460, 361, 56, '#ac9982');
  box(274, 130, 52, 330, '#958773');
  for (let y = 134; y <= 504; y += 12)
    for (let x = 120 + (y % 24 === 2 ? 6 : 0); x <= 464; x += 24) {
      if (y < 460 && (x < 274 || x > 304)) continue;
      box(x, y, 23, 11, (x + y) % 7 < 3 ? '#bfa78c55' : '#71584c26');
    }
  for (let x = 140; x < 470; x += 27) box(x, 509, 14, 3, '#edcf89');
  for (let y = 140; y < 456; y += 19) {
    box(278, y, 5, 13, '#59473c88');
    box(317, y, 5, 13, '#59473c88');
  }
  for (let y = 330; y < 450; y += 48) {
    stroke(293, y + 6, 300, y - 1, '#f7e1ad', 2);
    stroke(300, y - 1, 307, y + 6, '#f7e1ad', 2);
  }
  // A sheltered row of windows. The folded awning casts a shadow on the pavement.
  box(119, 354, 156, 102, '#243d3f');
  box(124, 359, 146, 90, '#f4d9a3');
  for (let x = 130; x < 260; x += 24) {
    box(x, 416, 20, 32, '#49767a');
    box(x + 2, 418, 17, 3, '#ecdcad');
    stroke(x + 2, 441, x + 17, 422, '#a0bab6', 2);
    box(x + 2, 440, 15, 6, '#2e5452');
  }
  box(124, 365, 146, 27, '#0b6667');
  type('24 H   •   MART', 197, 384, '#fff8c7', 17);
  box(120, 397, 158, 27, '#4a413c55');
  for (let i = 0; i < 16; i++) {
    const x = 117 + i * 10,
      c = i % 2 ? '#f5deae' : '#cc543d';
    box(x, 394, 10, 18, c);
    disk(x + 5, 412, 5, c);
    box(x, 394, 10, 5, '#47282031');
  }
  box(182, 418, 30, 38, '#283c3e');
  box(185, 422, 24, 28, '#acc5bc');
  box(196, 421, 2, 33, '#283c3e');
  box(179, 455, 36, 5, '#725641');
  // Disused ferry ticket office converted to a clock workshop.
  box(326, 130, 154, 325, '#283e47');
  box(332, 137, 142, 312, '#48686e');
  for (let x = 336; x < 471; x += 11) {
    box(x, 138, 4, 260, '#73918a');
    box(x + 4, 138, 2, 260, '#314e53');
  }
  box(348, 164, 110, 48, '#c6b18b');
  box(352, 168, 102, 40, '#3b5155');
  type('FERRY  PIER', 403, 184, '#e4d2a6', 13);
  type('COMING  SOON', 403, 200, '#efe1be', 9);
  stroke(356, 172, 450, 205, '#be6541', 3);
  box(329, 339, 148, 114, '#ad6948');
  for (let y = 341; y < 448; y += 9) stroke(329, y, 477, y, '#77432f', 1);
  for (let x = 335; x < 470; x += 35) {
    box(x, 425, 30, 24, '#353e40');
    box(x + 3, 427, 24, 16, '#768d88');
    box(x + 13, 425, 2, 23, '#36474b');
  }
  box(322, 413, 163, 13, '#563831');
  type('潮  待  時  計  店    •    工  房', 404, 423, '#ffe5b6', 10);
  for (const [r, c] of [
    [44, '#27373b88'],
    [40, '#2b4a52'],
    [37, '#c99356'],
    [34, '#283b41'],
    [31, '#f2dfb3']
  ])
    disk(402, 371, r, c);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU,
      v = i % 5 === 0 ? 23 : 27;
    stroke(
      402 + v * Math.sin(a),
      371 + v * Math.cos(a),
      402 + 29 * Math.sin(a),
      371 + 29 * Math.cos(a),
      '#4c4939',
      i % 5 === 0 ? 2.6 : 0.8
    );
  }
  for (const y of [194, 264, 408]) {
    stroke(274, y, 326, y + 6, '#393633', 1.5);
    for (let x = 280; x <= 320; x += 10) disk(x, y + (x - 274) * 0.12 + 3, 2.6, '#eed8a5');
  }
  // Old paint from the promised ferry connection is still on the road.
  for (let n = 0; n < 8; n++) box(50, 530 + n * 20, 39, 9, '#d6d6bb88');
  box(111, 511, 171, 5, '#e8b469');
  box(326, 511, 149, 5, '#e8b469');
  type('潮  待  通  り', 408, 548, '#e6dbb3', 13);
  type('N O R T H    Q U A Y', 408, 560, '#c4c4a2', 8);
}
function glow(x, y, r, color) {
  const gradient = g.createRadialGradient(x, y, 1, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, '#ffcb6b00');
  circ(x, y, r, gradient);
}
function drawStreet() {
  const st = life.street;
  if (cam.x - Vw / (2 * zoom) < 610 && cam.y - Vh / (2 * zoom) < 620) {
    const t = careerNow();
    for (const [period, r, w, c] of [
      [720, 15, 4, '#263536'],
      [60, 24, 2.6, '#2b5055'],
      [1, 26, 1, '#aa5038']
    ]) {
      const phase = (period === 1 ? time * 3 : t / period) * TAU;
      line(402, 371, 402 + r * Math.sin(phase), 371 - r * Math.cos(phase), c, w);
    }
    circ(402, 371, 3.5, '#8c4e36');
    if (time - st.rangAt < 2.8) {
      const pulse = (time - st.rangAt) % 1;
      g.strokeStyle = '#ffe39b';
      g.lineWidth = 1.4;
      g.globalAlpha = 1 - pulse;
      g.beginPath();
      g.arc(402, 371, 41 + 21 * pulse, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
    if (isEvening()) {
      glow(402, 371, 76, '#ffbe5155');
      glow(195, 437, 96, '#ffe59066');
      for (let x = 336; x < 469; x += 35) rect(x + 3, 427, 24, 16, '#ffd78a88');
      for (const y of [194, 264, 408])
        for (let x = 280; x < 324; x += 10) glow(x, y + (x - 274) * 0.12 + 3, 10, '#ffda7fbb');
    }
  }
  for (const o of st.objects) {
    if (Math.abs(o.x - cam.x) > Vw / (2 * zoom) + 45 || Math.abs(o.y - cam.y) > Vh / (2 * zoom) + 54)
      continue;
    const x = o.x,
      y = o.y;
    g.save();
    g.translate(x, y);
    if (o.kind === 'bench') {
      rect(-26, -6, 57, 23, '#34383066');
      for (const dx of [-21, 17]) rect(dx, -10, 5, 23, '#314848');
      for (let i = -10; i <= 6; i += 8) {
        rect(-28, i, 56, 7, '#844a30');
        rect(-28, i, 56, 4, '#cd884e');
      }
    } else if (o.kind === 'drink') {
      if (isEvening()) glow(0, 0, 45, '#9deded70');
      rect(-13, -19, 27, 40, '#2a3c43');
      rect(-12, -19, 24, 36, '#b74336');
      for (let j = -15; j < 0; j += 7) {
        rect(-10, j, 20, 6, '#e6ede1');
        for (let i = 0; i < 4; i++)
          rect(-9 + i * 5, j + 1, 3, 4, ['#679386', '#c97b42', '#b63e3d', '#49799d'][i]);
      }
      rect(3, 1, 6, 4, '#fff2aa');
      rect(-8, 8, 17, 6, '#283234');
    } else if (o.kind === 'board' || o.kind === 'plaque') {
      rect(-17, -17, 34, 32, '#51412e');
      rect(-15, -15, 30, 23, '#a2774d');
      rect(-13, -13, 11, 17, '#eee0b9');
      rect(1, -10, 12, 13, '#d4c781');
      for (let i = 0; i < 4; i++) rect(-11, -9 + i * 3, 7, 1, '#795c48');
      rect(-20, -21, 40, 6, '#395349');
    } else if (o.kind === 'radio') {
      rect(-12, -7, 24, 15, '#cc4836');
      rect(-10, -3, 10, 8, '#283639');
      line(-7, -7, 7, -16, '#eee6d2', 1.6);
      circ(6, 1, 3, '#f6da9e');
    } else if (o.kind === 'arcade') {
      rect(-14, -21, 28, 41, '#334a52');
      rect(-11, -18, 22, 7, '#f7b054');
      rect(-10, -9, 20, 15, '#5dcac4');
      rect(-12, 7, 24, 8, '#ac4137');
      circ(-6, 10, 3, '#f2ce6e');
      circ(6, 11, 2, '#fff1ce');
      if (isEvening()) glow(0, -3, 38, '#66c9e057');
    } else if (o.kind === 'bin') {
      circ(3, 3, 11, '#26363855');
      circ(0, 0, 10, '#c1c7bc');
      circ(0, 0, 8, '#43595b');
      for (let i = 0; i < 3; i++) circ(i * 4 - 5, i % 2 ? 3 : -2, 2.6, '#9faeaf');
    }
    const near = !p.car && dist(o, p) < 53;
    if (!p.seat && !p.car && (near || !st.discoveries.includes(o.id))) {
      const y = -28 + Math.sin(time * 2.7) * 1.8;
      const color = near ? '#ffda80' : '#fff3c7';
      circ(0, y, near ? 9 : 5, '#283f43');
      if (near) txt('E', 0, y + 4, color, 11, 'center', 800);
      else
        poly(
          [
            [-3, y],
            [0, y - 3],
            [3, y],
            [0, y + 3]
          ],
          color
        );
    }
    g.restore();
  }
}
function drawLamps(v) {
  if (v.dead) return;
  if (v.hornAt != null && time - v.hornAt < 0.6) {
    for (const y of [-1, 1]) line(24, y * 13, 35, y * 20, '#ffe9a1', 2);
  }
  if (!v.driver || !(v.lamps ?? isEvening())) return;
  const light = g.createLinearGradient(23, 0, 121, 0);
  light.addColorStop(0, '#ffecaa73');
  light.addColorStop(1, '#ffe5a000');
  for (let i of [8, -8])
    poly(
      [
        [23, i - 3],
        [121, i - 28],
        [121, i + 28],
        [23, i + 3]
      ],
      light
    );
}
function drawLocalOutfit(a) {
  if (a.club === 0) {
    circ(0, 0, 7, '#693f32');
    rect(6, -5, 6, 10, '#eaa657');
  }
  if (a.club === 1) {
    rect(-7, -6, 6, 12, '#533860');
    rect(6, -6, 3, 12, '#321d30');
  }
  if (a.club === 2) {
    rect(-5, -10, 4, 20, '#ffd283');
    circ(4, 0, 6, '#eeb254');
  }
  const profile = localById.get(a.residentId);
  if (!profile) return;
  if (profile.place) {
    rect(-6, -9, 4, 18, profile.accent);
    if (profile.place.i === 13 || profile.place.i === 14) {
      circ(4, 0, 7, profile.accent);
      rect(8, -6, 3, 12, profile.accent);
      rect(4, -5, 2, 10, '#fff4bd');
    } else if (profile.place.i === 2) {
      line(-12, 0, -17, 6, '#8b412b', 3);
      circ(-17, 6, 4, profile.accent);
      circ(1, 0, 6, '#663523');
    } else {
      rect(1, -6, 4, 12, profile.accent);
      rect(6, -4, 2, 8, '#27353a');
    }
  } else if (profile === locals[0]) {
    circ(-4, -3, 5.5, profile.accent);
    circ(1, 0, 6, profile.accent);
    rect(-4, -9, 3, 18, '#f7cc76');
    rect(-12, 4, 10, 4, '#e9c470');
  } else {
    rect(-11, -8, 8, 16, '#c78043');
    rect(-10, -5, 6, 2, '#f9deb4');
    circ(2, 0, 6, profile.accent);
    rect(5, -4, 7, 8, '#dfebcd');
  }
}
function drawStreetVoices() {
  let taken = [];
  for (const a of scene ? scene.people : [...people, ...cars]) {
    if (a.dead || !a.speech || a.speech.until < time || dist(a, p) > 440) continue;
    const width = Array.from(a.speech.text).length * 12 + 20;
    const x = clamp(a.x, cam.x + (width / 2 + 8 - Vw / 2) / zoom, cam.x + (Vw / 2 - width / 2 - 8) / zoom);
    let y = a.y - 53;
    for (const q of taken)
      if (Math.abs(q.x - x) < (width + q.width) / 2 && Math.abs(q.y - y) < 25) y = q.y - 27;
    if (taken.length === 3) break;
    taken.push({ x, y, width });
    g.fillStyle = '#1c3034ec';
    g.beginPath();
    g.roundRect(x - width / 2, y - 13, width, 24, 8);
    g.fill();
    poly(
      [
        [x - 4, y + 10],
        [x + 4, y + 10],
        [x, y + 16]
      ],
      '#1c3034ec'
    );
    txt(a.speech.text, x, y + 4, '#fff2ce', 12, 'center', 650);
  }
}

function drawHazardLights() {
  // The roadside triangle stays visible between flashes.
  poly(
    [
      [-51, 8],
      [-43, -7],
      [-35, 8]
    ],
    '#fe7341'
  );
  poly(
    [
      [-47, 6],
      [-43, -2],
      [-39, 6]
    ],
    '#ffeeb5'
  );
  if (Math.floor(time * 2.4) % 2) return;
  for (const x of [-23, 23])
    for (const y of [-9, 9]) {
      circ(x, y, 9, '#ffac4440');
      circ(x, y, 3, '#ffc347');
    }
}

function drawResponseGear(a) {
  const reach = a.working ? 3 * Math.sin(time * 6) : 0;
  if (a.serviceRole === 'robbery') {
    rect(-7, -9, 4, 18, '#233750');
    circ(4, 0, 6, '#254778');
    rect(8, -5, 4, 10, '#10223e');
    circ(6, 0, 2, '#f7cf75');
  } else if (a.serviceRole === 'aid') {
    rect(-9, -8, 4, 16, '#d2ffec');
    rect(3 + reach, 5, 13, 10, '#faf2d8');
    rect(8 + reach, 6, 3, 8, '#167d71');
    rect(6 + reach, 9, 7, 2, '#167d71');
  } else {
    rect(-6, -9, 3, 18, '#fff4a6');
    circ(4, 0, 6, '#e69424');
    rect(7, -6, 3, 12, '#ffd859');
    line(6, 9, 17 + reach, 5, '#d1e1eb', 3);
    circ(17 + reach, 5, 3, '#a3b3bd');
  }
}

function drawIncidentDetails() {
  for (const e of cityEvents) {
    const reportable = canReport(e);
    if (reportable || e.type === 'breakdown') {
      const q = dist(p, e.victim) <= 240 ? e.victim : eventPosition(e);
      const label = reportable ? '[P] 街のニュースで連絡' : e.dispatch?.unit?.working ? '応急修理中' : e.name;
      const width = label.length * 12 + 16;
      g.fillStyle = '#122830ea';
      g.beginPath();
      g.roundRect(q.x - width / 2, q.y + 20, width, 23, 6);
      g.fill();
      txt(label, q.x, q.y + 36, reportable ? '#ffe097' : '#c3edf1', 12, 'center', 750);
    }
    if (e.type !== 'robbery' && e.type !== 'cargo') continue;
    const carrier = e.stage === 'return' ? p : e.stage === 'chase' ? e.thief : e.courier;
    if (carrier === p && p.car) continue;
    const q = carrier || eventPosition(e);
    g.save();
    g.translate(q.x, q.y);
    if (carrier) {
      g.rotate(carrier.dir || 0);
      g.translate(3, 14);
    }
    rect(-6, -10, 12, 6, '#493224');
    rect(-4, -8, 8, 4, '#e2b96d');
    rect(-11, -6, 22, 14, '#412e27');
    rect(-9, -5, 18, 11, '#bd693c');
    rect(-9, -5, 18, 5, '#e49551');
    rect(-2, -2, 4, 5, '#fff0ab');
    g.restore();
  }
}
