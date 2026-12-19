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
    if (o.kind === 'commons') {
      g.translate(-6, 0);
      drawCommons(o);
    } else if (o.kind === 'bench') {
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
    const near = !p.car && dist(o, p) < 49 && !pierBellNear();
    if (!p.seat && !p.car && !p.kite && (near || !st.discoveries.includes(o.id))) {
      const y = (o.kind === 'commons' ? -59 : -28) + Math.sin(time * 2.7) * 1.8;
      const color = near ? '#ffda80' : '#fff3c7';
      circ(0, y, near ? 9 : 5, '#283f43');
      if (near && !touchDevice.matches) txt('E', 0, y + 4, color, 11, 'center', 800);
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
  if (v.braking && v.driver && !preferences.light) {
    for (const side of [-8, 8]) glow(-26, side, 11, '#ff432682');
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
function drawGreeting(a, color) {
  const elapsed = time - a.chat.at;
  const phase = elapsed - (a.chat.lead ? 0 : 3);
  if (phase >= 0 && phase < 2.8) {
    const lift = Math.sin((Math.min(1, phase * 4, (2.8 - phase) * 4) * Math.PI) / 2);
    const x = 5 + 8 * lift + Math.sin(phase * 10) * 3 * lift;
    const y = -9 - 8 * lift;
    line(1, -7, x - 1, y, color, 5);
    circ(x, y, 3, '#efc29e');
  } else if (elapsed < 6) {
    const nod = Math.max(0, Math.sin(elapsed * 5)) * 2;
    circ(4 + nod, 0, 5.5, '#c3a58b');
  }
}

// Position speech in screen pixels so that zooming out doesn't shrink the text.
function voiceBoxes() {
  const size = preferences.large ? 15 : Math.max(12, Math.round(12 * zoom));
  const height = size + 12;
  const boxes = [];
  const candidates = (scene ? scene.people : [...people, ...cars])
    .filter(a => !a.dead && a.speech?.until > time && dist(a, p) <= 440)
    .sort((a, b) => dist(a, p) - dist(b, p));
  const kite = !scene && p.kite && kiteScreenPoint();
  const banner = kite && candidates.length ? $('feed').getBoundingClientRect() : null;
  const pads =
    touchDevice.matches && candidates.length
      ? [...document.querySelectorAll('#touch > div')].map(el => el.getBoundingClientRect())
      : [];
  for (const a of candidates) {
    const ax = Vw / 2 + (a.x - cam.x) * zoom,
      ay = Vh / 2 + (a.y - cam.y) * zoom;
    if (ax < 0 || ax > Vw || ay < 0 || ay > Vh) continue;
    const width = Math.min(Vw - 16, Array.from(a.speech.text).length * size + 20);
    const peer = chatPeer(a);
    const side = peer && peer.y < a.y - 15 ? 1 : -1;
    const offset = 24 * zoom + height / 2 + 8;
    for (const direction of [side, -side, side * 2, -side * 2]) {
      const y = ay + direction * offset;
      if (y < height / 2 + 5 || y > Vh - height / 2 - 5) continue;
      // Speech below the quayside instruments can otherwise run under
      // the action pad at the right edge of the map in landscape.
      let left = 8,
        right = Vw - 8;
      for (const pad of pads) {
        if (!pad.width || pad.top >= y + height / 2 || pad.bottom <= y - height / 2) continue;
        if (pad.left < Vw / 2) left = pad.right + 4;
        else right = pad.left - 4;
      }
      if (right - left < width) continue;
      const x = clamp(ax, left + width / 2, right - width / 2);
      if (Math.abs(ax - x) > width / 2 + 18) continue;
      if (!scene && life.street.fairs && coversFair(x, y, width, height)) continue;
      if (!scene && coversPier(x, y, width, height)) continue;
      if (kite) {
        const kx = Vw / 2 + (kite.x - cam.x) * zoom;
        const ky = Vh / 2 + (kite.y - cam.y) * zoom;
        if (Math.abs(kx-x)<width/2+24*zoom && Math.abs(ky-y)<height/2+30*zoom) continue;
        if (banner.height && y+height/2>banner.top && y-height/2<banner.bottom &&
            x+width/2>banner.left && x-width/2<banner.right) continue;
      }
      if (boxes.some(q => Math.abs(q.x - x) < (width + q.width) / 2 + 3 && Math.abs(q.y - y) < height + 3))
        continue;
      if (
        [p, peer].some(
          n =>
            n &&
            Math.abs(Vw / 2 + (n.x - cam.x) * zoom - x) < width / 2 + 12 &&
            Math.abs(Vh / 2 + (n.y - cam.y) * zoom - y) < height / 2 + 12 * zoom
        )
      )
        continue;
      boxes.push({ a, x, y, ax, ay, width, height, size });
      break;
    }
    if (boxes.length >= 3) break;
  }
  return boxes;
}
function drawStreetVoices() {
  const boxes = voiceBoxes();
  if (!boxes.length) return;
  g.save();
  g.translate(cam.x - Vw / (2 * zoom), cam.y - Vh / (2 * zoom));
  g.scale(1 / zoom, 1 / zoom);
  for (const { a, x, y, ax, ay, width, height, size } of boxes) {
    const side = Math.sign(ay - y);
    const tail = clamp(ax, x - width / 2 + 10, x + width / 2 - 10);
    const edge = y + side * (height / 2 - 1);
    const ink = '#172e33f5';
    g.fillStyle = ink;
    g.beginPath();
    g.roundRect(x - width / 2, y - height / 2, width, height, 8);
    g.fill();
    poly(
      [
        [tail - 5, edge],
        [tail + 5, edge],
        [ax, edge + 8 * side]
      ],
      ink
    );
    if (a.chat) circ(ax, ay - side * 16 * zoom, 2.5, '#ffdf94');
    g.fillStyle = '#fff2ce';
    g.font = '650 ' + size + 'px system-ui,sans-serif';
    g.textAlign = 'center';
    g.fillText(a.speech.text, x, y + size * 0.34, width - 14);
  }
  g.restore();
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

function drawCommons(o) {
  const plan = renewalPlan(o.i),
    q = quarterAt(o.i),
    key = quarterKeys[o.i];
  const ink = '#273c41',
    gold = '#ffd278',
    paper = '#fff1ca';
  rect(-17, -42, 37, 96, '#303e4355');
  rect(-20, -45, 37, 93, '#d5c4a8');
  for (let i = 0; i < 7; i++) rect(-19, -44 + i * 13, 35, 12, i % 2 ? '#b7ab91' : '#c4b89f');
  if (o.finishedDay == null) {
    // Pallet of slats on the first day, bolted down on the second.
    const mounting = plan && dayNow() >= plan.day - 1;
    rect(-14, -20, 28, 45, mounting ? ink : '#76513b');
    for (let x = -13; x <= 7; x += mounting ? 7 : 5) {
      rect(x, -20, mounting ? 6 : 4, 42, '#cf8951');
      rect(x, -20, 2, 42, '#eab776');
    }
    if (!mounting) for (const y of [-15, 12]) rect(-15, y, 30, 4, ink);
    rect(-17, -44, 30, 22, ink);
    rect(-15, -42, 26, 17, '#407e95');
    outline(-12, -39, 19, 10, paper);
    line(-9, -31, 1, -37, paper);
    rect(9, -43, 3, 19, paper);
    for (const y of mounting ? [34] : [34, -4]) {
      for (const x of [-13, 10]) rect(x, y - 3, 4, 17, ink);
      rect(-19, y, 37, 9, ink);
      for (let x = -18; x < 13; x += 10) line(x, y + 8, x + 5, y + 1, gold, 4);
    }
    const lamp = Math.sin(time * 5) > 0;
    if (lamp) glow(-14, -44, 21, '#ff9d39ac');
    circ(-14, -44, 4, ink);
    circ(-14, -44, 3, lamp ? paper : '#fa832e');
    return;
  }
  // Woodwork and the inset between the bench and the wall.
  for (const y of [-19, 14]) rect(-17, y, 29, 5, ink);
  for (let x = -14; x <= 4; x += 6) {
    rect(x, -22, 6, 44, '#7b4933');
    rect(x, -22, 4, 43, x === -14 ? '#efb362' : '#d4884b');
    for (const y of [-17, 16]) rect(x + 1, y, 2, 2, ink);
  }
  rect(-19, -48, 32, 26, ink);
  rect(-17, -46, 28, 22, q.coat);
  rect(-21, -49, 36, 4, q.color);
  rect(-20, -45, 34, 2, q.lamp);
  if (isEvening()) glow(-3, -42, 36, q.lamp + '88');
  if (key === 'homes') {
    rect(-16, -42, 26, 17, '#764933');
    const blooming = o.watered === dayNow();
    for (let k = 0; k < 6; k++) {
      let x = -12 + (k % 3) * 9,
        y = k < 3 ? -39 : -30;
      circ(x, y, 6, k % 2 ? '#426952' : '#5e8952');
      circ(x, y, blooming ? 4 : 2, blooming ? ['#ff937b', '#fff8d4', '#ffa7a9'][k % 3] : gold);
      if (blooming) circ(x, y, 1.6, gold);
    }
  } else if (key === 'city') {
    for (const x of [-15, -3]) {
      rect(x, -41, 11, 15, paper);
      rect(x + 1, -39, 9, 3, '#a64332');
      rect(x + 1, -35, 4, 6, ink);
      for (let k = 0; k < 3; k++) rect(x + 6, -35 + k * 2, 4, 1, ink);
    }
    rect(-16, -31, 26, 2, '#7a4e32');
  } else if (key === 'works') {
    rect(-17, -43, 28, 18, o.sunset ? '#eb8757' : '#378094');
    circ(4, -38, 4, o.sunset ? gold : paper);
    rect(-17, -31, 28, 6, ink);
    if (o.sunset) {
      line(-12, -29, -12, -40, ink, 3);
      line(-16, -40, 0, -40, ink, 2);
      line(-1, -40, -1, -35, ink, 1);
      rect(-4, -35, 6, 4, ink);
    } else {
      poly(
        [
          [-5, -42],
          [-5, -31],
          [-14, -31]
        ],
        paper
      );
      poly(
        [
          [-3, -39],
          [-3, -31],
          [3, -31]
        ],
        gold
      );
    }
    line(-11, -29, 1, -29, o.sunset ? '#e8834b' : paper, 2);
  } else if (key === 'night') {
    for (const x of [-10, 4]) {
      circ(x, -34, 7, ink);
      circ(x, -34, 5, '#ab677d');
      circ(x, -34, 3, life.street.station ? gold : '#533b56');
    }
    rect(-8, -26, 10, 2, '#ffb098');
  } else {
    const ship = key === 'pier',
      age = time - (o.rangAt ?? -10);
    if (age < 2) {
      for (const x of [-1, 1]) {
        const dx = x * (15 + ((age * 12) % 9));
        line(dx - 3, -38, dx, -35, paper, 2);
        line(dx, -35, dx - 3, -31, paper, 2);
      }
    }
    g.save();
    g.translate(-3, -43);
    if (age < 2) g.rotate(Math.sin(age * 13) * (2 - age) * 0.2);
    circ(0, 7, ship ? 7 : 5, ship ? '#dd973c' : '#81c7bb');
    rect(ship ? -7 : -5, 7, ship ? 14 : 10, 5, ship ? gold : '#b9efde');
    rect(-9, 11, 18, 3, ship ? '#ffce63' : paper);
    if (ship) circ(0, 15, 2, gold);
    else rect(-2, 14, 4, 7, '#fb7762');
    g.restore();
  }
  rect(-17, 25, 30, 18, ink);
  rect(-15, 27, 26, 14, '#6a4b33');
  for (let x = -10; x <= 6; x += 8) {
    circ(x, 34, 7, '#3f6252');
    circ(x - 2, 31, 4, '#7c975a');
    circ(x, 33, 2, q.lamp);
  }
  if (plan) {
    for (const x of [-14, 10]) {
      rect(x - 5, 37, 11, 10, ink);
      circ(x, 41, 5, '#ee7534');
      circ(x, 41, 3, paper);
      circ(x, 41, 2, '#ee7534');
    }
  }
}
