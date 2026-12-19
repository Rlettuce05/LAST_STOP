'use strict';

function drawKitePark() {
  const wind = hillWind(time),
    { x, y } = kiteLamp;
  // The string is caught on the crossbar. The winding handle is at ground level.
  rect(x - 7, y - 2, 18, 7, '#20363355');
  rect(x - 3, y - 43, 6, 45, '#304b49');
  rect(x - 11, y - 43, 22, 5, '#253c41');
  rect(x - 6, y - 55, 12, 12, isEvening() ? '#fff1b2' : '#ebdbb1');
  rect(x - 8, y - 58, 16, 4, '#2b4549');
  if (isEvening() && !preferences.light) glow(x, y - 50, 54, '#ffdf89ae');
  if (kiteSnagged()) {
    rect(x + 5, y - 5, 14, 9, '#ffc986');
    outline(x + 5, y - 5, 14, 9, '#803f31', 2);
    if (!p.kite) {
      g.strokeStyle = '#fff2ac';
      g.lineWidth = 1.7;
      g.beginPath();
      g.arc(x + 12, y, 14 + 2 * Math.sin(time * 3), 0, TAU);
      g.stroke();
    } else {
      for (let j = 0; j < 3; j++) {
        const dy = y + 45 + j * 18;
        line(x - 9, dy, x, dy + 6, '#ffdf86', 3);
        line(x + 9, dy, x, dy + 6, '#ffdf86', 3);
      }
    }
  }
  // A fabric windsock turns in the same gusts that move the kite.
  g.save();
  g.translate(kiteHill.x + 32, kiteHill.y);
  line(0, 5, 0, -50, '#27494b', 3);
  circ(0, -50, 3, '#ffdf90');
  g.translate(0, -49);
  g.rotate(wind.angle);
  const width = wind.strength * 0.038 + 4;
  for (let i = 0; i < 5; i++) {
    const dy = j => Math.sin(time * 5 - j * 0.93) * j * 0.7;
    const edge = j => 6 - j * 0.7;
    const a = i,
      b = i + 1;
    poly(
      [
        [width * a, dy(a) - edge(a)],
        [width * b, dy(b) - edge(b)],
        [width * b, dy(b) + edge(b)],
        [width * a, dy(a) + edge(a)]
      ],
      i % 2 ? '#fff1c5' : '#e46345'
    );
  }
  g.restore();
}

function drawPaperKite() {
  if (Math.abs(cam.x - kiteHill.x) > Vw / (2 * zoom) + 470 || Math.abs(cam.y - 300) > Vh / (2 * zoom) + 430)
    return;
  const k = p.kite;
  const caught = kiteSnagged();
  const wind = hillWind(time);
  const hand = k ? p : caught ? kiteLamp : { x: 1473, y: 400 };
  const x = caught ? kiteLamp.x + 13 : k ? k.x : 1508 + Math.cos(time * 0.43) * 40;
  const ground = caught ? kiteLamp.y : k ? k.y : 300;
  const z = caught ? 29 : k ? k.z : 84 + Math.sin(time * 1.1) * 23;
  const y = ground - z;
  const sway = caught ? 0.36 : clamp((k?.vx ?? 0) * 0.002 + 0.24 * Math.sin(time * 2.3), -0.6, 0.6);
  const signal = kiteSignals[life.street.kite?.signal];
  if (!caught) {
    g.save();
    g.translate(x + 4, ground + 3);
    g.scale(1, 0.56);
    g.rotate(sway);
    poly(
      [
        [0, -17],
        [15, 0],
        [0, 22],
        [-15, 0]
      ],
      '#273e405a'
    );
    g.restore();
  }
  const slack = k && !caught ? Math.max(0, k.length - Math.hypot(k.x - p.x, k.y - p.y, z)) : 8;
  g.save();
  g.beginPath();
  g.moveTo(hand.x, hand.y);
  g.quadraticCurveTo((hand.x + x) / 2, (hand.y + y) / 2 + 5 + slack * 0.38, x, y);
  g.strokeStyle = '#17333288';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = k?.reeling ? '#ffe78a' : '#fff3d7';
  g.lineWidth = 1.4;
  g.stroke();
  if (k) {
    circ(p.x + 8, p.y, 6, '#753f31');
    rect(p.x + 5, p.y - 4, 6, 8, '#ffdfa3');
  }
  g.translate(x, y);
  g.rotate(sway);
  const span = 19 + Math.sin(6 * time) * 1.2;
  // Bamboo spars, paper seams and a swallow motif.
  const top = [0, -23],
    left = [-span, -3],
    right = [span, -3],
    bottom = [0, 24];
  poly([top, right, bottom, left], '#fbd790');
  poly([top, [0, -3], left], '#fb6646');
  poly([[0, -3], right, bottom], '#c53a2e');
  for (const [a, b] of [
    [top, left],
    [left, bottom],
    [bottom, right],
    [right, top]
  ])
    line(...a, ...b, '#743b36', 1.5);
  line(...top, ...bottom, '#fff1bf', 1);
  line(...left, ...right, '#fff1bf', 1);
  poly(
    [
      [-10, -8],
      [0, -4],
      [10, -8],
      [0, 3]
    ],
    '#214750'
  );
  circ(0, -3, 2, '#fffad4');
  let u = 0,
    v = 24;
  for (let i = 0; i < 7; i++) {
    const dx = i * (0.7 * Math.sin(time * 4 - i * 0.74) + 0.007 * wind.x),
      dy = 30 + i * 5;
    line(u, v, dx, dy, '#f5dfaf', 1.5);
    if (i % 2 === 1) {
      const color = i === 3 ? signal?.light ?? '#ffea9f' : signal?.cloth ?? '#ff7850';
      poly(
        [
          [dx - 6, dy - 3],
          [dx + 6, dy + 3],
          [dx + 6, dy - 3],
          [dx - 6, dy + 3]
        ],
        color
      );
    }
    u = dx;
    v = dy;
  }
  g.restore();
}

function drawWheelLights() {
  const signal = kiteSignals[life.street.kite?.signal];
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12,
      x = 1595 + 66 * Math.cos(a),
      y = 876 + 66 * Math.sin(a);
    if (!signal) {
      if (j !== Math.floor(time * 2) % 12) circ(x, y, 4, '#ffe39b');
      continue;
    }
    const lead = (j + Math.floor(time * 3)) % 6 === 0;
    const color = j % 2 ? signal.cloth : signal.light;
    if (!preferences.light) glow(x, y, lead ? 33 : 18, color + 'b8');
    circ(x, y, lead ? 7 : 5, color);
    if (lead) line(1595, 876, x, y, color, 2);
  }
}

// Let a player on the north path see the full line above the seawall.
function kiteCameraY() {
  const reach = 220 * zoom;
  const hand = Math.min(Vh * 0.59, reach + 131, Vh >= 500 && Vw < 600 ? Vh - 275 : Infinity);
  return p.y + (Vh / 2 - hand) / zoom;
}

function drawNorthWater() {
  const top = cam.y - Vh / (2 * zoom);
  if (top >= 0) return;
  const night = isEvening();
  rect(0, top - 10, WW, 11 - top, night ? '#284856' : '#447981');
  const start = Math.max(0, Math.floor((cam.x - Vw / (2 * zoom)) / 104) - 1);
  const end = Math.min(WW / 104, Math.ceil((cam.x + Vw / (2 * zoom)) / 104) + 1);
  for (let i = start; i < end; i++) {
    const x = i * 104;
    for (let j = 0; j < -top / 23; j++) {
      const phase = i * 11 + j * 7;
      const u = x + ((phase * 37) % 84) + 6 * Math.sin(phase + time * 1.3);
      const v = -29 - j * 23 + ((phase * 17) % 10);
      line(u, v, u + 16 + (phase % 20), v, '#91cad655', 2);
      if (!preferences.light) line(u + 9, v + 4, u + 16, v + 4, '#a9d8cd4a', 1);
    }
    rect(x, -17, 104, 16, '#58696d');
    rect(x, -15, 104, 4, '#92a3a1');
    rect(x + 4, -18, 9, 18, '#334348');
    circ(x + 8, -19, 5, '#e5c47d');
    if (night && !preferences.light) glow(x + 8, -19, 22, '#fac77491');
  }
}

function kiteScreenPoint() {
  const k = p.kite;
  return k.snagged ? { x: kiteLamp.x + 13, y: kiteLamp.y - 29 } : { x: k.x, y: k.y - k.z };
}
