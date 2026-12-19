'use strict';

// The dock fits inside the old landing footprint, beneath the service bridge.
function drawLanding() {
  const at = launchAt(),
    s = life.street.launch;
  const reduced = preferences.light || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = reduced ? 0 : time;
  const inbound = at.elapsed >= 54;
  const phase = inbound
    ? (at.elapsed - 54) / 6
    : at.moored
    ? 1
    : Math.max(0, 1 - (at.elapsed - berthSeconds) / 6);
  const progress = phase * phase * (3 - 2 * phase);
  const x = 2795 + Math.sin(t * 1.4) * 1.4,
    y = 1279 + progress * 220 + Math.sin(t * 2.8) * 1.2;
  const phrase = launchPhrase(at),
    active = phraseNote(phrase, 0.42);
  g.save();
  g.beginPath();
  g.rect(2719, 1340, 152, 240);
  g.clip();
  const tide = g.createLinearGradient(0, 1340, 0, 1580);
  tide.addColorStop(0, '#112c3c');
  tide.addColorStop(0.6, '#236678');
  tide.addColorStop(1, '#378482');
  g.fillStyle = tide;
  g.fillRect(2719, 1340, 152, 240);
  for (let j = 0; j < 52; j++) {
    const u = 2720 + ((j * 67) % 145) + Math.sin(j + t * 1.3) * 6,
      v = 1346 + j * 4.5;
    line(u, v, u + 9 + (j % 9), v + Math.sin(j * 3 + t) * 2, j % 3 ? '#a6d6bf60' : '#def0d991', 1.3);
  }
  for (const side of [-1, 1]) {
    const wall = 2795 + side * 74;
    rect(wall - 4, 1340, 8, 240, '#153d44');
    for (let j = 0; j < 6; j++) {
      circ(wall, 1364 + j * 40, 6, '#263637');
      circ(wall, 1364 + j * 40, 3, '#121f29');
    }
    for (let k = 0; k < 13; k++) {
      const u = 2795 + side * 60 + Math.sin(k * 1.7 + t * 3) * 5,
        v = 1573 - k * 6;
      line(u - 4, v, u + 4, v - 1, k % 3 ? '#ffd5728a' : '#ffefbaca', 2);
    }
    if (at.moored) {
      line(x + side * 22, y + 33, 2795 + side * 56, 1585, '#18323a', 3.4);
      line(x + side * 22, y + 33, 2795 + side * 56, 1585, '#dcc399', 1.8);
    }
  }
  if (phase > 0) {
    g.save();
    g.translate(x, y);
    g.rotate(0.019 * Math.sin(t * 1.8));
    if (!at.moored) {
      const direction = inbound ? -1 : 1;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 12; i++) {
          const f = (i / 12 + t * 0.59) % 1;
          circ(side * (20 + f * 25 + 3 * Math.sin(i * 39)), direction * (f * 100 - 20), 2.8 - f, '#daf5dca3');
          circ(side * (4 + f * 7 * Math.sin(i * 80)), direction * (f * 55 + 52), 3, '#f0ffe090');
        }
      }
    }
    drawLaunch(t, active, phrase?.match && phrase.age > 0 && phrase.age < 2.4);
    g.restore();
  }
  if (active) {
    const r = 14 + (phrase.age % 0.6) * 65;
    const side = active === '低' ? -1 : 1;
    g.lineWidth = 2.5;
    g.strokeStyle = side < 0 ? '#ffdc77' : '#c2fbff';
    g.beginPath();
    g.arc(x + side * 22, y - 2, r, side < 0 ? 2.4 : -0.74, side < 0 ? 3.89 : 0.74);
    g.stroke();
  }
  g.restore();
  rect(2714, 1333, 162, 14, '#5a6763');
  rect(2714, 1346, 162, 5, '#273941');
  for (let j = 0; j < 12; j++) rect(2721 + j * 13, 1335, 7, 7, '#e4b15c');
  rect(2754, 1330, 82, 20, '#223d45');
  txt('水 門   05', 2795, 1344, '#d1dfcf', 11, 'center', 800);
  for (const bell of pierBells) {
    const ringing = s?.bell === bell.pitch && time - s.last < 0.55;
    drawPierBell(
      bell,
      ringing && !reduced ? time - s.last : 0,
      active === bell.pitch || ringing,
      pierBellNear() === bell
    );
  }
  // The signal strip stays readable without audio or colour perception.
  rect(2741, 1588, 108, 43, '#142f38');
  if (at.moored) {
    const sent = s?.visit === at.visit ? s.played : '';
    txt('船', 2755, 1605, '#dae6d4', 12, 'center', 800);
    txt('岸', 2755, 1624, '#dae6d4', 12, 'center', 800);
    for (const [j, notes] of [at.call, sent].entries())
      for (let n = 0; n < 3; n++) {
        const u = 2779 + 26 * n,
          v = 1600 + j * 19;
        rect(u - 11, v - 10, 22, 17, notes[n] === '高' ? '#93e3ea' : notes[n] ? '#ffcf6c' : '#355663');
        if (notes[n]) txt(notes[n], u, v + 3, '#152f35', 12, 'center', 850);
      }
  } else {
    txt('潮 見 埠 頭', 2795, 1605, '#ffce84', 14, 'center', 800);
    txt(
      (inbound ? '入港 ' : '次の船 ') + careerTime((at.visit + 1) * 180).slice(-5),
      2795,
      1623,
      '#caedeb',
      12,
      'center',
      750
    );
  }
}

function drawLaunch(t, pitch, wave) {
  // Rounded tug hull with an orange rubbing strake, fenders and foredeck.
  const hull = [
    [-26, -47],
    [-20, -55],
    [20, -55],
    [26, -47],
    [30, 14],
    [26, 35],
    [16, 49],
    [0, 56],
    [-16, 49],
    [-26, 35],
    [-30, 14]
  ];
  g.save();
  g.translate(5, 5);
  poly(hull, '#0a202d75');
  g.restore();
  poly(hull, '#102c39');
  g.save();
  g.scale(0.92, 0.95);
  poly(hull, '#cf582e');
  g.scale(0.91, 0.94);
  poly(hull, '#f7d598');
  g.restore();
  rect(-19, -45, 38, 66, '#517670');
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const u = side * (j === 0 ? 26 : 28),
        v = -38 + j * 22;
      circ(u, v, 5.7, '#122931');
      circ(u, v, 2.6, '#435762');
    }
    line(side * 21, 18, side * 18, 34, '#23464b', 2);
    line(side * 18, 34, side * 10, 42, '#23464b', 2);
    circ(side * 20, 30, 3, '#182f32');
    circ(side * 12, -39, 7, '#273c41');
    circ(side * 12, -39, 5, '#c9713f');
    circ(side * 12, -39, 3, '#283738');
  }
  rect(-17, -28, 36, 45, '#273d42');
  rect(-20, -31, 40, 43, '#eadcbc');
  rect(-18, 3, 36, 8, '#203c45');
  for (let k = 0; k < 3; k++) rect(-16 + k * 12, 4, 8, 5, '#7dc7c8');
  rect(-22, -31, 44, 32, '#f9eaca');
  rect(-20, -29, 40, 28, '#ea753b');
  rect(-17, -26, 34, 22, '#f29a55');
  rect(-14, -24, 28, 7, '#923f2f');
  for (let k = 0; k < 5; k++) rect(-12 + k * 5, -23, 3, 5, '#ffd68b');
  circ(0, -10, 6, '#485558');
  circ(0, -10, 4, '#f2edca');
  g.save();
  g.translate(0, -10);
  g.rotate(t * 1.6);
  line(-10, 0, 10, 0, '#f8f5dc', 2.4);
  g.restore();
  for (const side of [-1, 1]) {
    const on = pitch === (side < 0 ? '低' : '高'),
      color = side < 0 ? '#ffd24c' : '#79f4ff';
    circ(side * 21, 2, 5, '#132e34');
    if (on) glow(side * 21, 2, 32, color + 'd9');
    circ(side * 21, 2, on ? 6 : 3, on ? '#fff9dc' : color);
  }
  circ(-9, 24, 7, '#cf5027');
  circ(-9, 24, 4, '#f3d799');
  for (const side of [-1, 1]) line(-9 + side * 4, 20, -9 + side * 6, 18, 'white', 2);
  // Deckhand facing the quay.
  line(4, 25, 0, 29, '#2b5265', 4);
  const hand = wave ? 16 + Math.sin(t * 14) * 4 : 14;
  line(10, 25, hand, wave ? 18 : 29, '#2b5265', 4);
  circ(hand, wave ? 18 : 29, 2.6, '#fece91');
  circ(7, 24, 7, '#203f52');
  circ(7, 26, 5, '#f5bb80');
  rect(1, 19, 12, 6, '#fff3cb');
  rect(3, 24, 8, 2, '#263b50');
  rect(-13, 35, 26, 6, '#214149');
  txt('05', 0, 41, '#e1d6b8', 8, 'center', 800);
}
function drawPierBell(bell, age, lit, near) {
  const x = bell.x,
    y = bell.y - 20,
    low = bell.pitch === '低';
  g.save();
  g.translate(x, y);
  rect(-10, 8, 20, 10, '#293538');
  rect(-4, 2, 8, 14, '#875a3e');
  if (lit) glow(0, 0, 33, low ? '#ffbf40cf' : '#9ffcf5da');
  g.save();
  g.rotate(age ? 0.4 * Math.sin(age * 26) : 0);
  circ(0, 8, 3.5, '#472d1d');
  circ(0, -3, 9, '#192e35');
  rect(-11, -2, 22, 10, '#192e35');
  const color = low ? '#ffbc4e' : '#8be0e1';
  circ(0, -3, 7, color);
  rect(-8, -2, 16, 7, color);
  rect(-10, 5, 20, 2, '#fee2a7');
  g.restore();
  txt(bell.pitch, 0, 4, '#172c34', 11, 'center', 850);
  if (near || lit) outline(-14, -14, 28, 28, '#ffecab', 1.8);
  if (near && !touchDevice.matches) {
    const side = low ? -26 : 26;
    circ(side, 0, 9, '#172e33');
    txt('E', side, 4, '#ffda80', 11, 'center', 800);
  }
  g.restore();
}

function coversPier(x, y, w, h) {
  const u = Vw / 2 + (2795 - cam.x) * zoom,
    v = Vh / 2 + (1623 - cam.y) * zoom;
  return Math.abs(x - u) < w / 2 + 68 * zoom && Math.abs(y - v) < h / 2 + 47 * zoom;
}
