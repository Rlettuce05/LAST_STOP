'use strict';

function fairBanner(width, paint, trim, title) {
  const x = -width / 2;
  rect(x - 4, -36, width + 8, 49, '#0a222a64');
  for (const s of [-1, 1]) {
    const px = s * (width / 2 - 3);
    rect(px - 2, -54, 4, 57, '#59372a');
    rect(px, -54, 1.5, 56, '#edbe78');
    circ(px, -54, 3, '#efbc79');
  }
  rect(x, -48, width, 23, '#272d37');
  rect(x + 2, -46, width - 4, 19, paint);
  rect(x + 4, -44, width - 8, 1, trim);
  txt(title, 0, -31, '#ffefc4', 12, 'center', 900);
  for (let i = 0; i < 10; i++) {
    const start = x + (i * width) / 10,
      end = start + width / 10;
    const c = i % 2 ? trim : paint;
    poly(
      [
        [start, -25],
        [end, -25],
        [end + end * 0.09, -14],
        [start + start * 0.09, -14]
      ],
      c
    );
    rect(start * 1.09, -14, width * 0.109, 4, c);
    circ((start + end) * 0.545, -11, width * 0.054, c);
  }
  rect(x + 5, -4, width - 10, 11, '#543830');
  rect(x + 5, -6, width - 10, 4, '#db9559');
  for (let i = 0; i < width - 12; i += 10) rect(x + 6 + i, -1, 1, 7, '#362d2d');
}
function fairSpeaker(x, beat) {
  rect(x - 10, -31, 20, 31, '#192b34');
  outline(x - 9, -30, 18, 28, '#53382e', 2);
  circ(x, -24, 4, '#c79051');
  circ(x, -24, 2, '#26333b');
  circ(x, -11, 7, '#cc8c45');
  circ(x, -11, 6, '#383a42');
  circ(x, -11, 2 + beat * 2, '#879292');
}
function fairDrums(fair) {
  const pulse = Math.max(0, 1 - (time - fair.beat) * 3) || 0;
  rect(-44, 4, 88, 24, '#432b34');
  rect(-42, 6, 84, 20, '#b6573b');
  for (let i = -39; i <= 38; i += 6) rect(i, 7, 3, 18, '#e4a956');
  for (let i = 0; i < 8; i++) rect(-38 + i * 10, 8, 6, 16, '#833e32');
  for (const side of [-1, 1]) fairSpeaker(31 * side, pulse);
  for (let i = -1; i <= 1; i++) {
    const x = i * 16,
      y = 1 + Math.abs(i) * 4 + 2 * pulse;
    rect(x - 7, y - 8, 14, 14, '#445b68');
    rect(x - 6, y - 6, 12, 10, i ? '#da7d3d' : '#5ba5a7');
    rect(x - 4, y - 5, 2, 9, '#fff6cf9e');
    circ(x, y - 8, 7.5, '#2d3e43');
    circ(x, y - 8, 6, i ? '#ffebbb' : '#f4c575');
  }
  for (const s of [-1, 1]) {
    line(s * 10, 8, -s * 2, -9 + 9 * pulse, '#402d20', 3);
    line(s * 10, 7, -s * 2, -10 + 9 * pulse, '#ffda9b', 1.5);
  }
}
function fairLantern(x, y, pattern, size = 1) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  const color = lanterns[pattern][1];
  if (!preferences.light) glow(0, 0, 24, color + 'a8');
  rect(-4, -10, 8, 21, '#443442');
  rect(-1, 9, 2, 6, '#ebac54');
  circ(0, 0, 8.8, '#652f46');
  circ(0, -1, 8, color);
  for (const s of [-1, 1]) line(-6, s * 5, 6, s * 5, '#913e485e', 1);
  const ink = '#583442';
  if (pattern === 0) {
    poly(
      [
        [0, -6],
        [4, -1],
        [0, 4],
        [-4, -1]
      ],
      ink
    );
    line(0, -6, 0, 4, '#ffe4a9');
    line(-4, -1, 4, -1, '#ffe4a9');
  } else if (pattern === 1) {
    poly(
      [
        [-6, -1],
        [-1, -4],
        [5, 3],
        [5, -4],
        [-1, 2]
      ],
      ink
    );
    circ(-3, -1, 1, '#fff1cb');
  } else {
    circ(0, -1, 5, ink);
    circ(0, -1, 3, color);
    line(0, -6, 0, 4, ink);
    line(-5, -1, 5, -1, ink);
  }
  circ(-4, -5, 1.5, '#fff6d5');
  g.restore();
}
function fairLights(fair) {
  // Each visitor hangs a light on the line. The player's paper shade hangs in the middle.
  for (const s of [-1, 1]) {
    rect(80 * s - 2, -86, 4, 101, '#5b3934');
    rect(80 * s, -86, 2, 101, '#ddae76');
    circ(80 * s, -86, 4, '#ffc477');
  }
  for (let i = -4; i < 4; i++) line(i * 20, -69 - i * i, (i + 1) * 20, -69 - (i + 1) ** 2, '#352f40', 2);
  for (let i = -3; i <= 3; i++) {
    const y = -69 - i * i,
      x = i * 20;
    const swing = preferences.light ? 0 : Math.sin(time * 1.7 + i * 0.5) * 1.8;
    const pattern = i === 0 ? fair.pattern : fair.lanterns[Math.abs(i) - 1];
    line(x, y, x + swing, y + 10, '#3b2939', 1.5);
    if (pattern != null) {
      const pulse = !i && !preferences.light ? Math.max(0, 1 - (time - fair.lit) / 1.1) : 0;
      fairLantern(x + swing, y + 14, pattern, i ? 0.78 : 1.08 + 0.34 * pulse);
    } else circ(x + swing, y + 10, 2, '#ffe7a3');
  }
  for (let i = 0; i < 3; i++) {
    const x = i * 26 - 26;
    rect(x - 11, -3, 22, 8, '#524136');
    for (let j = -1; j <= 1; j++) circ(x + j * 6, -2, 3.5, lanterns[i][1]);
    rect(x - 10, 2, 20, 3, '#e8b683');
  }
}
function soupBowl(x, y, r) {
  circ(x, y + 2, r + 1, '#602f2b');
  circ(x, y, r, '#fff0d3');
  circ(x, y, r * 0.8, '#bd612f');
  rect(x - r * 0.45, y - r * 0.35, r * 0.6, r * 0.44, '#ffdc85');
  rect(x + 1, y + r * 0.04, r * 0.38, r * 0.4, '#8dac64');
}
function fairSoup(fair) {
  rect(48, -7, 69, 24, '#473631');
  rect(49, -9, 67, 23, '#9e6242');
  for (let j = 0; j < 3; j++) rect(50, -8 + j * 7, 65, 6, '#e2a465');
  for (const [slot, x] of [
    [1, 62],
    [2, 98]
  ]) {
    rect(x - 10, 17, 20, 12, '#55342a');
    rect(x - 10, 17, 20, 8, '#c58254');
    circ(x, 2, 8, '#965633');
    if (fair.fed?.includes(slot)) soupBowl(x, 0, 6);
    for (let i = 0; i < 2; i++) line(x + 8 + i * 2, -4, x + 10 + i * 2, 9, '#562e2b', 1.25);
  }
  rect(77, -6, 6, 11, '#557c72');
  circ(80, -6, 3, '#d4dfc5');
  for (let i = 0; i < 3; i++) soupBowl(27, 4 - i * 3, 6);
  rect(-23, -5, 46, 7, '#27383f');
  circ(0, 0, 17, '#33444b');
  soupBowl(0, -3, 15);
  line(4, 1, 19, -13, '#372f27', 3);
  line(4, 0, 19, -14, '#f0c88b', 1.5);
  circ(4, 1, 4, '#783f32');
  if (!preferences.light)
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.56 + i / 3) % 1;
      g.globalAlpha = 0.55 * (1 - t);
      circ(i * 8 - 8 + Math.sin(t * 6) * 3, -9 - 23 * t, 3 + t * 3.5, '#fff5d6');
    }
  g.globalAlpha = 1;
}
// Keep the musical instruments, paper lanterns and soup counter visible through dialogue.
function coversFair(x, y, width, height) {
  for (const [f, site] of fairSites.entries()) {
    const fair = fairAt(f);
    if (!fair || careerNow() < fair.opens) continue;
    const dx = (x - Vw / 2) / zoom + cam.x - site.x,
      dy = (y - Vh / 2) / zoom + cam.y - site.y;
    const w = width / (2 * zoom) + 3,
      h = height / (2 * zoom) + 3;
    if (
      dx + w > -(f === 1 ? 85 : 52) &&
      dx - w < (f === 2 ? 118 : f === 1 ? 85 : 52) &&
      dy + h > -(f === 1 ? 92 : 55) &&
      dy - h < 16
    )
      return true;
  }
  return false;
}
function drawFair(f) {
  const fair = fairAt(f);
  if (!fair) return;
  const site = fairSites[f];
  if (Math.abs(site.x - cam.x) > Vw / (2 * zoom) + 145 || Math.abs(site.y - cam.y) > Vh / (2 * zoom) + 130)
    return;
  g.save();
  g.translate(site.x, site.y);
  if (careerNow() < fair.opens) {
    for (let x = -26; x <= 12; x += 19) {
      rect(x, -13, 18, 16, '#8e5d37');
      outline(x, -13, 18, 16, '#f1b176', 2);
      line(x, -13, x + 18, 3, '#f1b176', 2);
    }
    rect(-41, -33, 82, 19, '#162c32');
    txt(careerTime(fair.opens).slice(-5) + ' 開始', 0, -20, '#ffe2a3', 11, 'center', 700);
  } else {
    const [w, color, trim] = [
      [90, '#9f4227', '#ffc76a'],
      [110, '#7a406a', '#f6acc7'],
      [88, '#205c61', '#eee1a9']
    ][f];
    if (!preferences.light) glow(0, -3, 74, '#ffc67562');
    fairBanner(w, color, trim, site.name);
    [fairDrums, fairLights, fairSoup][f](fair);
  }
  g.restore();
}
function drawFairActivity() {
  if (!life.street.fairs) return;
  const fair = fairAt(0);
  if (fair?.hits)
    for (const { a, slot } of guestsAt(fair)) {
      const age = time - fair.hits[slot];
      if (!(age >= 0 && age < 0.65)) continue;
      const t = age / 0.65;
      const x = a.x + Math.sin(t * 4) * 7,
        y = a.y - 20 - 24 * t;
      const color = ['#ffe2a3', '#a9fff5', '#f89f65'][slot];
      circ(x, y, 3.5, color);
      line(x + 2, y, x + 2, y - 10, color, 2);
      line(x + 2, y - 10, x + 7, y - 8, color, 2);
      line(
        a.x,
        a.y,
        a.x + Math.cos(a.dir) * (12 + 5 * (1 - t)),
        a.y + Math.sin(a.dir) * (12 + 5 * (1 - t)),
        '#f7c598',
        4
      );
    }
  const soup = fairAt(2);
  if (!soup || careerNow() < soup.opens) return;
  if (soup.collect?.full) {
    const a = contactActor(soup.collect.id);
    if (a && availableWitness(a)) soupBowl(a.x + 13, a.y - 5, 6);
  }
  for (const { a } of soupGuests(soup)) {
    const y = a.y - (dist(a, p) < 65 ? 42 : 21);
    circ(a.x, y, 9, '#102c34');
    for (const i of [-3, 0, 3]) {
      const dx = Math.sin(time * 4 + i) * 1.5;
      line(a.x + i, y + 3, a.x + i + dx, y - 3, '#ffda92', 1.6);
    }
  }
  if (carryingSoup()) soupBowl(p.x + 16, p.y - 5, 8);
}
