'use strict';

function rect(x, y, w, h, c, ctx = g) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

function line(x, y, X, Y, c, w = 1, ctx = g) {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(X, Y);
  ctx.stroke();
}

function circ(x, y, r, c, ctx = g) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function txt(s, x, y, c = '#e7e9df', size = 11, align = 'left', weight = 600, ctx = g) {
  ctx.fillStyle = c;
  ctx.font = `${weight} ${size}px system-ui,sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function outline(x, y, w, h, c = '#172327', width = 1) {
  g.strokeStyle = c;
  g.lineWidth = width;
  g.strokeRect(x, y, w, h);
}

function poly(points, c) {
  g.fillStyle = c;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function resize() {
  Vw = innerWidth;
  Vh = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, preferences.light ? 1 : 2);
  canvas.width = Math.round(Vw * dpr);
  canvas.height = Math.round(Vh * dpr);
  zoom = clamp(Math.min(Vw / 1050, Vh / 680), 0.55, 1.35);
  if (scene) zoom = Math.min(zoom, Vw / 800, Vh / 570);
  // Leave the outer booths and pass between the two touch pads in landscape.
  if (scene?.type === 'cafe' && Vw > Vh && touchDevice.matches)
    zoom = Math.min(zoom, Math.max(0.36, (Vw - 276) / 700));
}

addEventListener('resize', resize);

resize();

const cityLayer = document.createElement('canvas');

cityLayer.width = WW;

cityLayer.height = WH;

const cg = cityLayer.getContext('2d');

function bakeCity() {
  const r = (x, y, w, h, c) => rect(x, y, w, h, c, cg),
    l = (x, y, X, Y, c, w) => line(x, y, X, Y, c, w, cg);
  r(0, 0, WW, WH, '#3b4547');
  for (let x = 0; x <= WW; x += S) {
    r(x - 2, 0, 4, WH, '#b4a66b');
    for (let y = 0; y < WH; y += 38) r(x - 32, y, 2, 16, '#7c8580');
  }
  for (let y = 0; y <= WH; y += S) {
    r(0, y - 2, WW, 4, '#b4a66b');
    for (let x = 0; x < WW; x += 38) r(x, y - 32, 16, 2, '#7c8580');
  }
  for (let b of blocks) {
    r(b.x, b.y, b.w, b.h, '#76817c');
    r(b.x + 9, b.y + 9, b.w - 18, b.h - 18, '#a0a49a');
    r(b.x + 31, b.y + 31, b.w - 62, b.h - 62, '#858c83');
    for (let i = 0; i < b.w; i += 31) {
      l(b.x + i, b.y, b.x + i, b.y + 29, '#8b9690', 0.8);
      l(b.x + i, b.y + b.h - 29, b.x + i, b.y + b.h, '#8b9690', 0.8);
    }
    for (let i = 0; i < b.h; i += 31) {
      l(b.x, b.y + i, b.x + 29, b.y + i, '#8b9690', 0.8);
      l(b.x + b.w - 29, b.y + i, b.x + b.w, b.y + i, '#8b9690', 0.8);
    }
    r(b.x + 1, b.y + 1, b.w - 2, 3, '#bac0b4');
  }
  for (let x = 600; x < WW; x += 600)
    for (let y = 600; y < WH; y += 600) {
      r(x - 80, y - 80, 160, 160, '#414c4d');
      for (let k = -50; k < 55; k += 14) {
        r(x + k, y - 73, 8, 19, '#b2b6a9');
        r(x + k, y + 54, 8, 19, '#b2b6a9');
        r(x - 73, y + k, 19, 8, '#b2b6a9');
        r(x + 54, y + k, 19, 8, '#b2b6a9');
      }
    }
  for (let park of parks) {
    let { x, y, w, h } = park;
    r(x, y, w, h, '#647e65');
    r(x + w / 2 - 15, y, 30, h, '#b7b29c');
    r(x, y + h / 2 - 15, w, 30, '#b7b29c');
    circ(x + w / 2, y + h / 2, 37, '#b9b6a3', cg);
    circ(x + w / 2, y + h / 2, 25, '#527f86', cg);
    circ(x + w / 2, y + h / 2, 5, '#c2d5cd', cg);
    for (let i = 0; i < 5; i++) r(x + 35 + i * 70, y + h - 35, 27, 9, '#786a4d');
  }
  for (let a of parking) {
    r(a.x, a.y, a.w, a.h, '#535c5b');
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 6; i++) {
        r(a.x + 10 + i * 58, a.y + 20 + j * 160, 2, 95, '#c1bda4');
      }
    txt('PARKING', a.x + 185, a.y + 352, '#aeb9b1', 19, 'center', 800, cg);
  }
  for (let b of buildings) {
    let { x, y, w, h } = b;
    r(x + 11, y + 14, w, h, '#263a3a66');
    r(x, y, w, h, '#4a5855');
    r(x + 5, y + 5, w - 10, h - 10, b.color);
    r(x + 12, y + 12, w - 24, h - 24, b.roof === 1 ? '#777f79' : '#929991');
    for (let i = 0; i < h - 30; i += 26) r(x + 8, y + 18 + i, w - 16, 1, '#626e6a45');
    if (b.roof === 1) {
      r(x + 30, y + 30, w - 60, h - 60, '#858f89');
      r(x + 35, y + 35, w - 70, 12, '#aab4a6');
    }
    for (let i = 0; i < 2; i++) {
      let xx = x + 28 + i * 65,
        yy = y + 36 + i * 110;
      r(xx + 5, yy + 5, 36, 44, '#34444255');
      r(xx, yy, 36, 44, '#c4c7b7');
      r(xx + 5, yy + 5, 26, 26, '#515f5e');
      for (let k = 0; k < 5; k++) l(xx + 6, yy + 7 + k * 5, xx + 29, yy + 7 + k * 5, '#86948c', 1);
    }
    const district = districts[Math.floor(x / S)];
    r(x, y + 6, w, 5, district.color);
    r(x, y + h - 16, w, 16, '#526661');
    for (let i = 0; i < 5; i++) r(x + 8 + i * 31, y + h - 12, 22, 7, '#b8c4b6');
    if (b.type) {
      r(x + 9, y + h - 40, w - 18, 25, b.type === 'job' ? '#8d7048' : '#405b5b');
      txt(b.name, x + w / 2, y + h - 23, '#f0e7cb', 12, 'center', 800, cg);
      r(b.door.x - 15, y + h - 3, 30, 16, '#304746');
    } else txt(b.name, x + w / 2, y + h / 2 + 25, '#495653', 10, 'center', 700, cg);
  }
  for (let t of trees) {
    circ(t.x + 7, t.y + 8, t.r, '#263d3855', cg);
    circ(t.x, t.y, t.r, '#3c6152', cg);
    circ(t.x - 4, t.y - 5, t.r * 0.68, '#78917a', cg);
    circ(t.x + 6, t.y + 4, t.r * 0.53, '#567966', cg);
  }
  for (let t of streetProps) {
    r(t.x + 3, t.y + 3, 8, 19, '#273a3955');
    r(t.x, t.y, 5, 17, '#29383b');
    circ(t.x + 2, t.y, 6, '#d9d2a8', cg);
  }
  bakeQuarters(cg);
  bakeTideRow(cg);
  seed = 353;
  for (let i = 0; i < 12000; i++) {
    let x = sr() * WW,
      y = sr() * WH;
    r(x, y, 1, 1, '#cbd3c212');
  }
}

bakeCity();

function marker(q, color, label) {
  let pulse = 1 + 0.15 * Math.sin(time * 5);
  circ(q.x, q.y, 20 * pulse, color + '30');
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(q.x, q.y, 14 * pulse, 0, TAU);
  g.stroke();
  if (label) {
    g.save();
    g.shadowBlur = 4;
    g.shadowColor = '#111';
    g.shadowOffsetY = 1;
    txt(label, q.x, q.y - 23, color, 11, 'center', 800);
    g.restore();
  }
}

function drawInterior() {
  if (scene.dining) return drawDiner();
  rect(0, 0, 800, 570, '#adb4a3');
  for (let y = 16; y < 554; y += 32)
    for (let x = 16; x < 784; x += 32) {
      rect(x, y, 31, 31, (x + y) % 64 === 32 ? '#b8bdab' : '#b0b6a5');
    }
  rect(16, 16, 768, 35, '#687d77');
  txt(scene.b.name, 400, 39, '#eee8d2', 17, 'center', 900);
  for (let a of scene.solids) {
    let { x, y, w, h, type } = a;
    rect(x + 4, y + 6, w, h, '#3c4c4655');
    rect(x, y, w, h, type === 'wall' ? '#304645' : '#62756e');
    if (type !== 'wall') {
      rect(
        x + 3,
        y + 3,
        w - 6,
        h - 6,
        type === 'cooler' ? '#9dbbb6' : type === 'bed' ? '#d6ddcb' : type === 'table' ? '#a58f73' : '#919e91'
      );
      if (type === 'shelf' || type === 'cooler' || type === 'rack') {
        for (let yy = y + 8; yy < y + h - 7; yy += 24)
          for (let xx = x + 7; xx < x + w - 10; xx += 13)
            if (type !== 'shelf' || ((yy - y) / h) * 100 < life.districts[blockId(scene.b.door)].stock)
              rect(
                xx,
                yy,
                9,
                16,
                ['#c9ab71', '#a57565', '#c1c4a4', '#71958d'][Math.floor((xx + yy) / 13) % 4]
              );
      }
      if (type === 'counter') {
        rect(x + w - 39, y + 7, 27, 23, '#354d4e');
        rect(x + w - 35, y + 9, 19, 8, '#bbcdba');
      }
      if (type === 'bed') rect(x + 8, y + 7, 34, h - 14, '#e8ebde');
    }
    outline(x, y, w, h, '#334744', 1);
  }
  for (let a of scene.actions) marker(a, a.kind === 'rob' || a.kind === 'steal' ? '#b96c5d' : '#437a62', '');
  drawFloor();
  marker(scene.exit, '#e3be70', 'EXIT');
}

// Share body panels, glazing and trim between the street and the dealer / paint preview.
function drawBodywork(v, ctx) {
  const shape = (x, y, w, h, c) => rect(x, y, w, h, c, ctx);
  shape(-24, -12, 53, 28, '#182b2b60');
  for (const x of [-16, 13]) for (const y of [-14, 10]) shape(x, y, 10, 5, '#18272b');
  const c = v.dead ? '#414c4b' : v.color;
  shape(-25, -12, 50, 24, c);
  ctx.strokeStyle = '#27383c';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-25, -12, 50, 24);
  shape(-12, -9, 7, 18, '#394e55');
  shape(9, -9, 7, 18, '#354d54');
  shape(-4, -10, 13, 2, '#c6ccc04a');
  if (v.kind === '相乗りクーペ') {
    shape(-18, -9, 12, 18, '#203741');
    shape(-23, -12, 3, 24, '#2b3d42');
    shape(-5, -9, 12, 18, '#733f4933');
    shape(-5, -10, 14, 2, '#ffe7bb');
    shape(-5, 8, 14, 2, '#ffe7bb');
  } else if (v.kind === '送迎セダン') {
    shape(-14, -9, 10, 18, '#344952');
    shape(-4, -10, 13, 20, '#efe5c8');
    shape(-3, -7, 11, 14, '#324654');
    shape(6, -7, 2, 14, '#567986');
  } else if (v.kind === '荷役ワゴン') {
    shape(-23, -10, 25, 20, '#344954');
    shape(-21, -8, 21, 16, '#b97f50');
    for (let i = 0; i < 3; i++) shape(-21 + i * 7, -8, 2, 16, '#e8b977');
    shape(3, -11, 3, 22, '#464f50');
  }
  for (const y of [-10, 5]) {
    shape(20, y, 5, 5, v.dead ? '#7f8580' : '#e9e2b4');
    shape(-25, y, 4, 5, v.braking ? '#ff261b' : '#ba685e');
  }
  if (v.stripe) shape(-25, -3, 50, 3, '#fae8be');
}
function carPreview(v) {
  const preview = document.createElement('canvas');
  preview.width = 640;
  preview.height = 196;
  preview.style.cssText = 'width:320px;max-width:100%;display:block;margin:0 auto 8px;border-radius:8px';
  preview.setAttribute('aria-label', v.owned ? '塗装のプレビュー' : carLabel(v) + ' の現車');
  $('lifeBody').append(preview);
  const ctx = preview.getContext('2d');
  function paint() {
    ctx.save();
    ctx.scale(2, 2);
    rect(0, 0, 320, 98, '#182d35', ctx);
    for (const y of [6, 90]) rect(32, y, 256, 2, '#37535a', ctx);
    for (const x of [17, 292]) for (const y of [15, 40, 65]) rect(x, y, 11, 16, '#345056', ctx);
    ctx.translate(160, 49);
    ctx.scale(3.5, 2.65);
    drawBodywork(v, ctx);
    ctx.restore();
  }
  paint();
  return paint;
}

function drawPriceTag() {
  g.save();
  g.translate(34, 0);
  const ink = '#283c43',
    yellow = '#ffcf55';
  rect(-17, -16, 2, 9, ink);
  rect(-18, -32, 38, 17, ink);
  rect(-16, -30, 34, 13, yellow);
  txt('$' + usedPrice, 1, -20, ink, 10, 'center', 900);
  g.restore();
  rect(-16, -9, 9, 5, yellow);
}

function drawCar(v, boarding = false) {
  g.save();
  g.translate(v.x, v.y);
  g.rotate(v.dir);
  drawLamps(v);
  drawBodywork(v, g);
  if (v.hit && time - v.hit < 0.3) outline(-27, -15, 54, 30, '#ff815e', 3);
  if (v.service?.kind === 'collection') {
    g.save();
    g.rotate(-v.dir);
    txt('回収 ' + Math.max(0, Math.ceil(v.service.due - time)) + 's', 0, -32, '#ffe09d', 12, 'center', 800);
    g.restore();
  } else if (v.service || v.dead) txt(v.service ? 'SERVICE' : '×', 0, -22, '#ffe09d', 12, 'center', 800);
  if (v.hp < 40) {
    circ(-18, 0, 8, '#38413db0');
    circ(-24 + Math.sin(time * 6) * 4, -3, 7, '#777e7866');
  }
  if (v.incidentBlock != null && v.eventLocked && !v.pullOver && !v.dead) drawHazardLights();
  if (v.police) {
    rect(-3, -11, 6, 22, '#2c414e');
    rect(-3, -10, 6, 7, Math.floor(time * 8) % 2 ? '#ed7770' : '#7e514d');
    rect(-3, 3, 6, 7, Math.floor(time * 8) % 2 ? '#526d87' : '#7fbaff');
  }
  if (carForSale(v) && !v.service) drawPriceTag();
  if (v.club === 0) {
    rect(-23, -5, 46, 3, '#ffda85');
    rect(-23, 2, 46, 3, '#ffda85');
  } else if (v.club === 1) {
    rect(-6, -8, 12, 16, '#4c375d');
    txt('V', 0, 4, '#e6d1fc', 11, 'center', 800);
  } else if (v.club === 2) {
    rect(-23, -10, 23, 20, '#36555b');
    for (let i = 0; i < 3; i++) rect(-21 + 6 * i, -8, 4, 16, '#b59966');
  }
  if (v.owned && !v.driver) {
    circ(0, 0, 3, '#d1edaa');
  }
  if (v.workVehicle && v.kind === 'バス' && !v.dead) drawCityBus(v);
  else if (v.workVehicle) {
    rect(-9, -8, 18, 16, '#34575c');
    txt(v.kind === '救急車' ? '+' : v.kind === 'タクシー' ? 'T' : 'D', 0, 4, '#f7e4ac', 9, 'center', 900);
  }
  if (v.impact && time - v.impact.at < 0.2) {
    const { x, y, at } = v.impact;
    const t = clamp((time - at) / 0.2, 0, 1);
    circ(x, y, 5 * (1 - t), '#fff2b2');
    if (!preferences.light) {
      for (const angle of [-0.8, 0, 0.8]) {
        const a = Math.atan2(y, x) + angle;
        const dx = Math.cos(a),
          dy = Math.sin(a);
        line(x + 16 * t * dx, y + 16 * t * dy, x + (10 + 9 * t) * dx, y + (10 + 9 * t) * dy, '#ffcd74', 2);
      }
    }
  }
  if (v === p.car) {
    outline(-27, -14, 54, 28, '#e7d7a0', 1.5);
  } else if (boarding) {
    const color = canDrive(v) || v.stolen ? '#ffdc86' : '#ff977e';
    for (const x of [-28, 28])
      for (const y of [-15, 15]) {
        line(x, y, x * 0.68, y, color, 2 / zoom);
        line(x, y, x, y * 0.54, color, 2 / zoom);
      }
  }
  g.restore();
}

function drawActor(a, player = false, showName = false) {
  if (a.onBoard) return;
  g.save();
  g.translate(a.x, a.y);
  g.rotate(a.dir || 0);
  let c = player ? (member >= 0 ? gangs[member].color : '#e5c484') : a.color;
  if (a.dead) {
    g.rotate(0.5);
    rect(-15, -7, 27, 14, '#213a3a55');
    rect(-15, -5, 17, 4, '#4b5350');
    rect(-15, 1, 17, 4, '#4b5350');
    rect(-5, -7, 16, 14, c);
    circ(12, 0, 5, '#bdad98');
    g.restore();
    return;
  }
  const seated = player
    ? a.seat
    : (a.atTable || a.working || a.attention?.kneel || (!a.attention && a.routine?.pose === 'sit')) &&
      !a.panic;
  let step =
    seated || a.chat || (player && !a.moving) ? 0 : Math.sin(a.step * 0.13) * (player && a.running ? 5 : 3);
  circ(3, 4, 13, '#1c30304f');
  rect((seated ? 6 : -9) + step, -6, 10, 5, '#374745');
  rect((seated ? 6 : -9) - step, 1, 10, 5, '#374745');
  circ(0, 0, 10, c);
  rect(-4, -10, 13, 5, c);
  rect(-4, 5, 13, 5, c);
  circ(4, 0, 5.5, player ? '#d0b19a' : '#c3a58b');
  drawLocalOutfit(a);
  if (a.atTable && !a.panic) drawDinerGuest(a);
  if (a.serviceRole) drawResponseGear(a);
  if (a.chat && !a.panic) drawGreeting(a, c);
  else if (!a.panic && (time - a.thankedAt < 0.85 || time - a.waveAt < 2)) {
    const lift =
      time - a.waveAt < 2
        ? 0.64 + 0.36 * Math.sin((time - a.waveAt) * 12)
        : Math.sin(((time - a.thankedAt) / 0.85) * Math.PI);
    line(2, -7, 6 + 6 * lift, -9 - 8 * lift, c, 5);
    circ(7 + 6 * lift, -9 - 8 * lift, 3, '#efc29e');
  }
  if (a.attention && !a.panic) {
    if (a.attention.kind === 'call') rect(3, -9, 7, 4, '#92def1');
    else if (a.attention.kneel) rect(8, -7, 10, 14, '#f0e4c4');
    else circ(11 + Math.sin(time * 9) * 4, 8, 3, '#efc29e');
  }
  if (a.role === 'cop' || a.cityKind === 'fighter' || a.cityKind === 'officer' || a.cityKind === 'patrol') {
    rect(1, -6, 7, 12, '#293f57');
    rect(7, -4, 12, 4, '#29353a');
  }
  if (player) {
    const phase = (time - p.attackAt) / 0.2;
    if (p.weapon !== 1) {
      const length = p.weapon === 3 ? 20 : 13;
      const kick = phase >= 0 && phase < 1 ? (1 - phase) * (p.weapon === 3 ? 6 : 3) : 0;
      rect(8 - kick, -2, length, 4, '#243437');
      if (kick > 1.5) circ(8 + length - kick, 0, kick, '#ffda88');
    } else if (phase >= 0 && phase < 1) {
      const reach = Math.sin(phase * Math.PI) * 14;
      rect(6, -8, reach + 5, 5, c);
      circ(12 + reach, -5, 4, '#efd2a6');
    }
    if (p.evade) {
      g.strokeStyle = '#a0ecd2';
      g.lineWidth = 2;
      g.beginPath();
      const angle = p.evade.dir - p.dir;
      g.arc(0, 0, 19, angle - 1, angle + 1);
      g.stroke();
    }
  } else if (a.alertUntil > time) {
    const gap = a.sight ? clamp(a.cool / aimDelay, 0, 1) : 1;
    g.lineWidth = 3;
    g.strokeStyle = a.sight ? '#592f32' : '#f6d589';
    g.beginPath();
    g.arc(0, 0, 18, -1.2, 1.2);
    g.stroke();
    if (a.sight) {
      g.strokeStyle = '#ff7966';
      for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(0, 0, 18, 1.2 * side, gap * side, side > 0);
        g.stroke();
      }
    }
  }
  if (!player && time - a.struckAt < 0.16) outline(-12, -12, 24, 24, '#fff3cd', 2);
  if (player) {
    g.strokeStyle = '#fff2c8';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 0, 13, 0, TAU);
    g.stroke();
  }
  g.restore();
  if (!player && a.cityKind === 'injured') txt('+', a.x, a.y - 18, '#a5e3f0', 15, 'center', 900);
  if (!player && a.alertUntil > time) {
    const height = a.role === 'cop' ? 100 : a.cityKind === 'fighter' ? 85 : a.cityKind === 'patrol' ? 75 : 65;
    rect(a.x - 14, a.y - 23, 28, 3, '#182f36');
    rect(a.x - 14, a.y - 23, 28 * clamp(a.hp / height, 0, 1), 3, a.sight ? '#ff897a' : '#f6d589');
    const label = a.sight ? (a.cool <= aimDelay ? '照準' : '警戒') : a.flank ? '回り込み' : '追跡';
    const size = Math.max(11, 11 / zoom);
    const width = label.length * size + 8;
    rect(a.x - width / 2, a.y - 25 - size - 4, width, size + 4, '#11262ce6');
    txt(label, a.x, a.y - 28, a.sight ? '#ffb79c' : '#ffe3a6', size, 'center', 800);
  }
  if (!player && a.panic > 0 && !a.cityKind && a.role !== 'cop')
    txt('!', a.x, a.y - 18, '#f3df9a', 13, 'center', 900);
  if (!player && life.company?.mode === 'guide' && life.company.id === a.residentId && !a.panic) {
    // Match the companion's dot on the map.
    const y = a.y - 20 + Math.sin(time * 5) * 1.5;
    for (const side of [-1, 1]) {
      line(a.x + side * 6, y - 5, a.x, y, '#12383c', 6);
      line(a.x + side * 6, y - 5, a.x, y, '#7de6bd', 3);
    }
  } else if (showName && !fairRole(a) && (scene || dist(a, landing) > 75)) {
    const r = life.residents[a.residentId];
    if (r && !(a.speech?.until > time)) {
      g.save();
      g.translate(a.x, a.y - 16);
      g.scale(1 / zoom, 1 / zoom);
      const small = zoom < 0.8;
      const size = preferences.large ? 14 : 11;
      const width = small ? 18 : r.name.length * size + 8;
      const ink = '#103737ed';
      poly(
        [
          [-4, -6],
          [4, -6],
          [0, -1]
        ],
        ink
      );
      g.fillStyle = ink;
      g.beginPath();
      g.roundRect(-width / 2, -size - 10, width, size + 5, 5);
      g.fill();
      if (small) {
        for (const x of [-4, 0, 4]) circ(x, -size / 2 - 7, 1.2, '#a9f6dc');
      } else txt(r.name, 0, -10, '#b4ffe5', size, 'center', 700);
      g.restore();
    }
  }
}

function drawMap(ctx, w, h, large) {
  const pos = scene ? scene.b.door : p;
  if (!large) {
    const cx = w / 2,
      cy = h / 2,
      rad = Math.min(cx, cy) - 1,
      scale = w / 1500,
      vw = WW * scale,
      vh = WH * scale;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.clip();
    rect(0, 0, w, h, '#0b141c', ctx);

    ctx.save();
    ctx.translate(cx - pos.x * scale, cy - pos.y * scale);
    rect(0, 0, vw, vh, '#0f1c26', ctx);
    for (let b of blocks) rect(b.x * scale, b.y * scale, b.w * scale, b.h * scale, '#1c2c38', ctx);
    for (let b of parks) rect(b.x * scale, b.y * scale, b.w * scale, b.h * scale, '#183732', ctx);
    for (let b of buildings) rect(b.x * scale, b.y * scale, b.w * scale, b.h * scale, '#2b3f4e', ctx);
    for (let b of facilities) {
      let x = b.door.x * scale,
        y = b.door.y * scale;
      circ(x, y, 3, b.type === 'job' ? '#f5b942' : '#4ade80', ctx);
    }
    cityMap(ctx, vw, vh, false);
    gangMap(ctx, vw, vh, false);
    careerMap(ctx, vw, vh, false);
    drawBusinessMap(ctx, vw, vh, false);
    const ally = companion();
    if (ally) {
      const q = residentLocation(ally);
      circ(q.x * scale, q.y * scale, 3, '#7de6bd', ctx);
    }

    const routeTarget = navigationTarget();
    if (routeTarget) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pos.x * scale, pos.y * scale);
      for (const point of guidance(pos, routeTarget)) ctx.lineTo(point.x * scale, point.y * scale);
      ctx.stroke();
      ctx.restore();
    }

    let target = mission?.target;
    if (target) circ(target.x * scale, target.y * scale, 4.5, '#ffcf73', ctx);
    if (waypoint) circ(waypoint.x * scale, waypoint.y * scale, 4.5, '#d6a1df', ctx);
    for (let v of cars) if (v.police && !v.dead) circ(v.x * scale, v.y * scale, 2.5, '#60a5fa', ctx);
    for (let a of people) if (a.role === 'cop' && !a.dead) circ(a.x * scale, a.y * scale, 2, '#60a5fa', ctx);
    ctx.restore();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (const f of [0.38, 0.72]) {
      ctx.beginPath();
      ctx.arc(cx, cy, rad * f, 0, TAU);
      ctx.stroke();
    }

    if (routeTarget) {
      const dx = (routeTarget.x - pos.x) * scale,
        dy = (routeTarget.y - pos.y) * scale,
        d = Math.hypot(dx, dy);
      if (d > rad - 8) {
        const a = Math.atan2(dy, dx),
          ex = cx + Math.cos(a) * (rad - 6),
          ey = cy + Math.sin(a) * (rad - 6);
        circ(ex, ey, 3.8, waypoint ? '#d6a1df' : '#f5b942', ctx);
      }
    }

    const dir = p.car ? p.car.dir : p.dir || 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(dir);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, rad * 0.42, -0.42, 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4.5, 4.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  let sx = w / WW,
    sy = h / WH;
  rect(0, 0, w, h, '#142532', ctx);
  // The central line and curb distinguish the road grid from the ownership tint.
  ctx.save();
  ctx.strokeStyle = '#7394a58c';
  ctx.lineWidth = 1;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  for (let x = S; x < WW; x += S) {
    ctx.moveTo(x * sx, 0);
    ctx.lineTo(x * sx, h);
  }
  for (let y = S; y < WH; y += S) {
    ctx.moveTo(0, y * sy);
    ctx.lineTo(w, y * sy);
  }
  ctx.stroke();
  ctx.restore();
  for (let b of blocks) rect(b.x * sx, b.y * sy, b.w * sx, b.h * sy, '#1b2b38', ctx);
  for (let b of parks) rect(b.x * sx, b.y * sy, b.w * sx, b.h * sy, '#193933', ctx);
  for (let b of buildings) rect(b.x * sx, b.y * sy, b.w * sx, b.h * sy, '#293d4c', ctx);
  for (const lot of parking) {
    rect(lot.x * sx, lot.y * sy, lot.w * sx, lot.h * sy, '#223747', ctx);
    txt('P', (lot.x + lot.w / 2) * sx, (lot.y + lot.h / 2) * sy + 8, '#99bac7', 24, 'center', 800, ctx);
  }
  cityMap(ctx, w, h, true);
  const routeTarget = navigationTarget();
  if (routeTarget) {
    ctx.save();
    ctx.strokeStyle = '#83eaf6';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x * sx, pos.y * sy);
    for (const point of guidance(pos, routeTarget)) ctx.lineTo(point.x * sx, point.y * sy);
    ctx.stroke();
    ctx.restore();
  }
  for (const b of facilities) {
    const x = b.door.x * sx,
      y = b.door.y * sy,
      state = doorState(b);
    const name = b.name;
    const size = preferences.large ? 17 : 15;
    ctx.font = '700 ' + size + 'px system-ui,sans-serif';
    const width = ctx.measureText(name).width + 14;
    const labelX = clamp(x, width / 2 + 6, w - width / 2 - 6);
    const labelY = y - 49;
    const color = !state.open ? '#e9aa89' : b.type === 'job' ? '#f5b942' : '#57e6a7';
    rect(labelX - width / 2, labelY - size - 4, width, size + 11, '#0a1825e8', ctx);
    txt(name, labelX, labelY, '#f2f6f9', size, 'center', 700, ctx);
    if (!state.open) txt(state.label, labelX, labelY + 20, color, 12, 'center', 700, ctx);
    circ(x, y, 6, color, ctx);
  }
  drawLandmarks(ctx, w, h);
  const ally = companion();
  if (ally) {
    const q = residentLocation(ally);
    circ(q.x * sx, q.y * sy, 5, '#7de6bd', ctx);
    txt(life.residents[ally.residentId].name, q.x * sx, q.y * sy + 16, '#7de6bd', 11, 'center', 700, ctx);
  }
  gangMap(ctx, w, h, true);
  careerMap(ctx, w, h, true);
  let target = mission?.target;
  if (target) circ(target.x * sx, target.y * sy, 7, '#ffcf73', ctx);
  if (waypoint) {
    circ(waypoint.x * sx, waypoint.y * sy, 11, '#312341', ctx);
    circ(waypoint.x * sx, waypoint.y * sy, 8, '#e0b2fa', ctx);
    circ(waypoint.x * sx, waypoint.y * sy, 3, '#553866', ctx);
  }
  for (let v of cars) if (v.police && !v.dead) circ(v.x * sx, v.y * sy, 4, '#60a5fa', ctx);
  for (let a of people) if (a.role === 'cop' && !a.dead) circ(a.x * sx, a.y * sy, 3, '#60a5fa', ctx);
  circ(pos.x * sx, pos.y * sy, 8, '#38bdf8', ctx);
  circ(pos.x * sx, pos.y * sy, 5, '#fff', ctx);
  drawBusinessMap(ctx, w, h, true);
}

function renderWorld() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  rect(0, 0, Vw, Vh, '#182427');
  g.save();
  const sway = preferences.shake && shake;
  const preview =
    mode === 'title' &&
    !scene &&
    preferences.shake &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  g.translate(
    Vw / 2 +
      (preview ? 42 * Math.sin(performance.now() / 6200) : 0) +
      (sway ? (Math.random() * 2 - 1) * shake : 0),
    Vh / 2 + (sway ? (Math.random() * 2 - 1) * shake : 0)
  );
  g.scale(zoom, zoom);
  g.translate(-cam.x, -cam.y);
  if (scene) drawInterior();
  else {
    drawNorthWater();
    g.drawImage(cityLayer, 0, 0);
    drawPlaces();
    drawStreet();
    drawBusStops();
    for (const block of blocks) {
      const profile = districts[block.i],
        i = block.j * 5 + block.i;
      if (hudFull)
        txt(
          quarterAt(i).name + ' · ' + (placeByBlock.get(i)?.name ?? profile.industry),
          block.x + 220,
          block.y + 23,
          profile.color,
          12,
          'center',
          800
        );
      if (hudFull && renewalPlan(i)) txt('復興工事中', block.x + 220, block.y + 39, '#f4d579', 11, 'center');
    }
    for (let b of facilities)
      marker(
        b.door,
        !doorState(b).open ? '#edaa87' : b.type === 'job' ? '#f2cf79' : '#b9dfb4',
        !doorState(b).open
          ? doorState(b).label
          : b.type === 'garage'
          ? 'GARAGE / FUEL [E]'
          : hudFull
          ? b.code
          : ''
      );
    if (mission) marker(mission.target, '#ffd37a', 'OBJECTIVE');
    if (waypoint) marker(waypoint, '#d5a8e8', 'WAYPOINT');
    cityDraw();
    gangDraw();
  }
  careerDraw();
  let b = worldPeople();
  const speaker = !p.kite && nearResident();
  const boarding = mode === 'play' && !p.car && !p.kite && !p.seat && nearCar();
  for (let a of b) if (a.dead) drawActor(a);
  for (let d of worldDrops()) {
    rect(d.x - 7, d.y - 4, 14, 8, '#a4ce91');
    outline(d.x - 7, d.y - 4, 14, 8, '#456f4d');
  }
  if (!scene)
    for (let v of cars)
      if (Math.abs(v.x - cam.x) < Vw / (2 * zoom) + 70 && Math.abs(v.y - cam.y) < Vh / (2 * zoom) + 70)
        drawCar(v, v === boarding);
  for (let a of b)
    if (
      !a.dead &&
      Math.abs(a.x - cam.x) < Vw / (2 * zoom) + 30 &&
      Math.abs(a.y - cam.y) < Vh / (2 * zoom) + 30
    )
      drawActor(a, false, a === speaker);
  if (!p.car) drawActor(p, true);
  if (!scene) drawIncidentDetails();
  else if (scene.dining) {
    const carried = scene.dining.find(t => t.phase === 'tray');
    if (carried) dinerTray(p.x + 18, p.y + 8, carried.dish);
  }
  if (!scene) {
    drawFairActivity();
    drawPaperKite();
  }
  drawStreetVoices();
  for (let q of bullets) line(q.px, q.py, q.x, q.y, '#f6db9d', 1.8);
  if (!preferences.light)
    for (let f of fx) {
      g.globalAlpha = clamp(f.life / f.max, 0, 1);
      circ(f.x, f.y, 2, f.c);
    }
  g.globalAlpha = 1;
  g.restore();
  if (!scene) {
    let hour = ((1060 + time * 3) % 1440) / 60,
      night =
        hour > 19 ? Math.min(0.25, (hour - 19) * 0.05) : hour < 6 ? Math.min(0.25, (6 - hour) * 0.05) : 0;
    drawDrizzle();
    if (night) rect(0, 0, Vw, Vh, `rgba(16,35,65,${night})`);
  }
  if (p.hurt > 0) {
    g.strokeStyle = `rgba(213,76,65,${p.hurt * 2})`;
    g.lineWidth = 20;
    g.strokeRect(0, 0, Vw, Vh);
  }
  if (mode === 'play' && !p.car && mouse.active) {
    line(mouse.x - 8, mouse.y, mouse.x - 3, mouse.y, '#f1ead7');
    line(mouse.x + 3, mouse.y, mouse.x + 8, mouse.y, '#f1ead7');
    line(mouse.x, mouse.y - 8, mouse.x, mouse.y - 3, '#f1ead7');
    line(mouse.x, mouse.y + 3, mouse.x, mouse.y + 8, '#f1ead7');
  }
}

function gangDraw() {
  drawClubLife();
  for (let f = 0; f < 3; f++) marker(gangHQ[f], gangs[f].color, gangs[f].short + ' HQ');
  if (gangTask) marker(gangTask.target, '#f4d38e', '◆ ' + gangTask.name);
}

function gangMap(ctx, w, h, large) {
  let sx = w / WW,
    sy = h / WH;
  for (let f = 0; f < 3; f++) {
    let q = gangHQ[f],
      x = q.x * sx,
      y = q.y * sy,
      n = large ? 7 : 4;
    rect(x - n, y - n, n * 2, n * 2, gangs[f].color, ctx);
    if (large) txt(gangs[f].short + ' HQ', x, y - 13, gangs[f].color, 12, 'center', 800, ctx);
  }
  if (gangTask) {
    let q = gangTask.target,
      x = q.x * sx,
      y = q.y * sy;
    txt('◆', x, y + 4, '#ffe3a0', large ? 22 : 13, 'center', 900, ctx);
  }
}

function cityDraw() {
  for (let e of cityEvents) {
    if (e.stage === 'transport') continue;
    const q = eventPosition(e);
    const label = e.stage === 'courier' ? incidentStatus(e) : e.stage === 'return' ? '荷物を返す' : e.name;
    marker(q, e.type === 'clash' || e.type === 'raid' ? '#ff987e' : '#a5e3f0', e.vehicle ? '' : label);
    if (e.type === 'raid' || e.type === 'clash') {
      g.strokeStyle = '#e3b9a240';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(e.x, e.y, 155, 0, TAU);
      g.stroke();
    }
  }
  for (let b of eventShots) line(b.px, b.py, b.x, b.y, '#f0c284', 1.6);
  drawBusinesses();
}

function cityMap(ctx, w, h, large) {
  let sx = w / WW,
    sy = h / WH;
  for (let i = 0; i < blocks.length; i++) {
    let b = blocks[i],
      f = gangs[territory[i]];
    rect(b.x * sx, b.y * sy, b.w * sx, b.h * sy, f.color + '32', ctx);
    ctx.strokeStyle = f.color + 'aa';
    ctx.lineWidth = large ? 1.5 : 0.7;
    ctx.strokeRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
  }
  for (let e of cityEvents) {
    if (e.stage === 'transport' || (!large && !hudFull && dist(position(), eventPosition(e)) > 340)) continue;
    let q = eventPosition(e),
      x = q.x * sx,
      y = q.y * sy,
      c = e.type === 'clash' || e.type === 'raid' ? '#ff927e' : '#a5e3f0';
    circ(x, y, large ? 7 : 4, c, ctx);
    if (large) txt(e.name, x, y + 17, '#fff5e8', 10, 'center', 800, ctx);
  }
}

function careerDraw() {
  let c = careerDef(),
    s = shift;
  if (scene) {
    if (s?.target.inside && scene.b === careerSite() && !s.waiting)
      marker(s.target, '#efdc80', s.id === 'cafe' ? '' : s.label);
    return;
  }
  if (s?.returning) {
    g.setLineDash([8, 7]);
    g.strokeStyle = '#f6dc8b';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(s.target.x, s.target.y, 65, 0, TAU);
    g.stroke();
    g.setLineDash([]);
  }
  if (s) {
    let q = s.target.inside ? careerSite().door : s.target;
    if (!s.bus || s.returning) marker(q, '#efdc80', 'WORK / ' + s.label);
    if (s.vehicle && p.car !== s.vehicle) marker(s.vehicle, '#82d6cb', '業務車両');
  } else if (c) marker(careerSite().door, '#efdc80', '勤務先 [J]');
}

function careerMap(ctx, w, h, large) {
  if (!career.id) return;
  let q = shift && !shift.target.inside ? shift.target : careerSite().door;
  circ((q.x * w) / WW, (q.y * h) / WH, large ? 8 : 4, '#efdc80', ctx);
  if (large) txt('WORK', (q.x * w) / WW, (q.y * h) / WH + 16, '#ffeb9a', 11, 'center', 900, ctx);
}

function drawBusinesses() {
  for (let a of emp.assets) {
    let b = facilities[a.i];
    shopFront(b, a);
    rect(b.x + 8, b.y + 8, b.w - 16, 20, '#2d695c');
    txt(
      'YOUR ' + (emp.network ? 'GROUP' : 'BUSINESS') + ' · ' + a.staff + ' STAFF',
      b.x + b.w / 2,
      b.y + 22,
      '#e1f4d4',
      10,
      'center',
      800
    );
  }
  for (let r of emp.rivals)
    for (let i of r.sites) {
      let b = facilities[i];
      shopFront(b, null, tradingStyle(r));
      rect(b.x + 8, b.y + 8, b.w - 16, 18, r.color);
      txt(r.name, b.x + b.w / 2, b.y + 21, '#1b2930', 10, 'center', 800);
    }
}

function drawBusinessMap(ctx, w, h, large) {
  for (let a of emp.assets) {
    let b = facilities[a.i];
    ctx.save();
    ctx.strokeStyle = '#c8f6ab';
    ctx.lineWidth = large ? 2 : 1;
    ctx.strokeRect((b.x * w) / WW, (b.y * h) / WH, (b.w * w) / WW, (b.h * h) / WH);
    ctx.restore();
    if (large) txt('OWNED', (b.door.x * w) / WW, (b.door.y * h) / WH + 13, '#d3ffb2', 10, 'center', 800, ctx);
  }
}

function renderImpact() {
  if (mode !== 'play') return;
  if (!p.car && p.evadeUntil > time) {
    const x = Vw / 2 + (p.x - cam.x) * zoom,
      y = Vh / 2 + (p.y - cam.y) * zoom + 24;
    rect(x - 15, y, 30, 3, '#1b353c');
    rect(x - 15, y, 30 * clamp(1 - (p.evadeUntil - time) / 1.25, 0, 1), 3, '#a0ecd2');
  }
  if (time - p.damageAt < 0.42)
    txt('HP ' + Math.ceil(p.hp), Vw / 2, Vh / 2 - 45, '#ff9980', 16, 'center', 800);
  if (impactFlash > 0)
    txt(
      p.lastHit,
      mouse.active ? mouse.x : Vw / 2,
      (mouse.active ? mouse.y : Vh / 2) - 18,
      '#ffdd98',
      12,
      'center'
    );
  if (mode === 'play' && impactFlash > 0 && mouse.active && !p.car) {
    let c = '#f0d9a4',
      x = mouse.x,
      y = mouse.y;
    for (let [dx, dy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1]
    ])
      line(x + dx * 5, y + dy * 5, x + dx * 10, y + dy * 10, c, 2);
  }
}
