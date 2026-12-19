'use strict';

const kiteLamp = { x: 1540, y: 165 };
const kiteHill = placeByBlock.get(2);
const kiteWheel = placeByBlock.get(7);
const kitePark = parks.find(a => blockId(a) === 2);
const kiteSignals = [
  { name: '赤と金', cloth: '#ff7659', light: '#ffe18c' },
  { name: '青と白', cloth: '#67d9ef', light: '#fcfade' }
];

function onKiteHill() {
  const a = kitePark;
  return (
    !scene && !p.car && p.x >= a.x - 15 && p.x <= a.x + a.w + 15 && p.y >= a.y - 15 && p.y <= a.y + a.h + 15
  );
}

function kiteSnagged() {
  if (p.kite) return p.kite.snagged;
  const k = life.street.kite;
  return isEvening() && !k?.freed && k?.foldedNight !== Math.floor((careerNow() - 1080) / 1440);
}

function takeKite() {
  if (p.kite || !onKiteHill() || p.evade) return;
  const snagged = kiteSnagged();
  if (snagged && dist(p, kiteLamp) >= 50) return;
  if (mode === 'life') closeLife();
  life.street.kite ??= {};
  p.seat = null;
  clearControls();
  p.kite = {
    snagged,
    weapon: p.weapon,
    x: snagged ? kiteLamp.x : p.x + 14,
    y: snagged ? kiteLamp.y : p.y - 15,
    z: snagged ? 28 : 12,
    vx: 0,
    vy: 0,
    vz: 24,
    length: snagged ? 95 : 54,
    anchorX: p.x,
    anchorY: p.y
  };
  equip(1);
  streetSound('reel', p);
  feed(
    snagged ? '糸は街灯の裏。南の噴水へ歩いてみよう。' : '風に向かって走ろう。糸を引いて、離すとまた伸びる。'
  );
  updateUI();
}

function foldKite() {
  const k = p.kite;
  if (!k) return;
  if (!k.snagged && isEvening()) life.street.kite.foldedNight = Math.floor((careerNow() - 1080) / 1440);
  p.kite = null;
  stopAttack();
  for (const [id, touch] of touches) if (touch.key === 'reel') releaseButton(id);
  if (k.weapon !== 1) equip(k.weapon);
}

// The windsock and the flying kite respond to the same gusts.
// All distances are world pixels. Keep the wind independent of the simulation RNG.
function hillWind(t) {
  const strength = 83 + 24 * Math.sin(0.91 * t) + 14 * Math.sin(2.3 * t) + (harborRain() ? 12 : 0);
  const angle = -0.54 + Math.sin(0.42 * t) * 0.66 + 0.18 * Math.sin(1.42 * t);
  return { x: Math.cos(angle) * strength, y: Math.sin(angle) * strength, angle, strength };
}

function kiteFlight(k, dt, reel) {
  // Integrate the free flight first. When the string is taut remove only outward
  // radial velocity relative to the moving hand and the changing line length.
  const steps = Math.ceil(dt * 90),
    h = dt / steps;
  const ux = (p.x - k.anchorX) / dt,
    uy = (p.y - k.anchorY) / dt;
  for (let i = 1; i <= steps; i++) {
    const wind = hillWind(time - dt + i * h);
    const wx = wind.x - k.vx,
      wy = wind.y - k.vy;
    const air = Math.hypot(wx, wy);
    const drag = Math.min(2.3, 0.014 * air);
    k.vx += wx * drag * h;
    k.vy += wy * drag * h;
    const lift = Math.min(470, air * air * 0.022);
    k.vz += (lift - 65 - 1.7 * k.vz) * h;
    k.x += k.vx * h;
    k.y += k.vy * h;
    k.z += k.vz * h;
    if (k.z < 5) {
      k.z = 5;
      k.vz = Math.max(0, k.vz);
    }
    const next = clamp(k.length + h * (reel ? -78 : 54), 42, 148);
    const rate = (next - k.length) / h;
    k.length = next;
    const dx = k.x - (k.anchorX + i * h * ux),
      dy = k.y - (k.anchorY + i * h * uy);
    const d = Math.hypot(dx, dy, k.z);
    if (d <= next) continue;
    const nx = dx / d,
      ny = dy / d,
      nz = k.z / d;
    k.x -= nx * (d - next);
    k.y -= ny * (d - next);
    k.z -= nz * (d - next);
    const impulse = Math.max(0, (k.vx - ux) * nx + (k.vy - uy) * ny + k.vz * nz - rate);
    k.vx -= impulse * nx;
    k.vy -= impulse * ny;
    k.vz -= impulse * nz;
  }
  k.anchorX = p.x;
  k.anchorY = p.y;
}

function kiteObserver(place) {
  return people.find(
    a =>
      localById.get(a.residentId)?.place === place &&
      availableWitness(a) &&
      dist(a, p) < 220 &&
      life.residents[a.residentId].friend >= 0
  );
}

function kiteTick(dt) {
  const k = p.kite;
  if (!k || dt <= 0) return;
  if (!onKiteHill() || dist(p, { x: k.anchorX, y: k.anchorY }) > 100) {
    foldKite();
    feed('丘の端で糸巻きを返した。');
    return;
  }
  const story = life.street.kite;
  if (k.snagged) {
    k.anchorX = p.x;
    k.anchorY = p.y;
    if (p.y >= kiteLamp.y + 84 && Math.abs(p.x - kiteLamp.x) < 76) {
      story.freed = true;
      k.snagged = false;
      k.vz = 65;
      k.length = Math.hypot(p.x - k.x, p.y - k.y, k.z);
      talkBubble(kiteObserver(kiteHill), 'ほどけた！ そのまま走って！');
      streetSound('bell', p);
      feed('赤い凧が外れた。風に向かって走ろう。');
    } else if (dist(p, kiteLamp) > 154) {
      foldKite();
      feed('糸が届かない。街灯の南側から試そう。');
    }
    return;
  }
  const reel = keys.has('space') || keys.has('reel') || mouse.down;
  if (reel && !k.reeling) streetSound('reel', p);
  k.reeling = reel;
  kiteFlight(k, dt, reel);
  story.high = Math.max(story.high || 0, Math.round(k.z / 3));
  if (k.z < 92 || k.soared) return;
  k.soared = true;
  const haru = kiteObserver(kiteHill);
  if (haru) {
    haru.dir = ang(haru, p);
    talkBubble(haru, '見えた！ 百貨店の屋上からも見えるよ。', 4);
    const r = life.residents[haru.residentId];
    if (!r.sawKite) {
      r.sawKite = true;
      remember(haru.residentId, '丘で赤い凧を上げた');
    }
  }
  // Some passersby come closer. Do not pull anyone away from a conversation or rescue.
  const walker = nearest(
    people.filter(
      a =>
        localWalker(a) &&
        canPause(a) &&
        !a.chat &&
        a.id % 3 !== 0 &&
        !(a.speech?.until > time) &&
        !(a.sawKiteUntil > time)
    ),
    205
  );
  if (walker) {
    walker.sawKiteUntil = time + 55;
    noticeStreet(walker, 'watch', p, 5, walker.id % 2 ? '木を越えた！' : 'あれ、ツバメの柄だ。');
  }
  together('kite', '一緒に凧を上げた', '見て、木よりずっと上！');
  if (!story.soared) {
    story.soared = true;
    feed('尾に小さな刺繍がある。「風見百貨店・屋上遊園地」');
    streetSound('bell', p);
  }
}

function kiteReadout(touch) {
  if (p.kite.snagged) return '↓ 南の噴水へ歩く';
  const wind = hillWind(time);
  const arrow = wind.angle < -0.95 ? '↑' : wind.angle < -0.32 ? '↗' : '→';
  const upwind = arrow === '↑' ? '↓' : arrow === '↗' ? '↙' : '←';
  const action = p.kite.reeling ? upwind + ' 走って放す' : touch ? '糸巻きで引く' : '[SPACE] 引く';
  return '風' + arrow + '　' + Math.round(p.kite.z / 3) + 'm　' + action;
}

function kiteGuide(button, q, label) {
  button(label, () => {
    waypoint = { x: q.x, y: q.y };
    closeLife();
  });
}

function kitePanel(add, button) {
  const story = life.street.kite;
  if (story?.high) add('これまでの最高高度　' + story.high + ' m');
  if (story?.soared && story.signal == null)
    add('尾のツバメの刺繍は風見百貨店の印。百貨店前の案内板に夜警からのお願いがある。');
  if (kiteSnagged()) {
    add('北の街灯の根元に糸巻きがある。糸を持って噴水の方へ歩くと、外れそうだ。');
    kiteGuide(button, kiteLamp, '街灯の糸巻きを地図に記す');
  } else if (!p.kite && onKiteHill()) {
    add('風向きは吹き流しが目印。糸を引いて短くし、風に向かって走りながら離してみよう。');
    button('赤い凧を借りる', takeKite, !!p.evade);
  }
}

function kiteWheelPanel(add, button) {
  const story = life.street.kite;
  if (!story?.soared) return;
  add('屋上遊園地の古い吹き流しで、ハルが凧の尾を縫った。夜警のナギが、丘に返す光の色を募集している。');
  const signal = kiteSignals[story.signal];
  if (signal) add('今夜の点灯色　' + signal.name + '。丘の凧の尾にも同じ色のリボンが付く。');
  for (const [i, s] of kiteSignals.entries()) {
    button(
      '観覧車と凧のリボンを' + s.name + 'にする',
      () => {
        story.signal = i;
        const nagi = kiteObserver(kiteWheel);
        if (nagi) {
          talkBubble(nagi, isEvening() ? 'ほら、今、点いたよ。' : '夕方6時、屋上を見てね。');
          const r = life.residents[nagi.residentId];
          if (!r.litWheel) {
            r.litWheel = true;
            remember(nagi.residentId, '観覧車の灯りを選んだ');
          }
        }
        closeLife();
        streetSound('bell', p);
        feed(
          isEvening() ? '観覧車が' + s.name + 'に光っている。' : '夕方6時から観覧車が' + s.name + 'に光る。'
        );
      },
      story.signal === i
    );
  }
  kiteGuide(button, kiteHill, '凧の丘へ戻る道を地図に記す');
}

// Bulletin, conversation and passenger tips refer to the same kite in the world.
function hillNews() {
  if (kiteSnagged()) return kiteHill.night;
  const state = life.street.kite;
  if (state?.signal != null)
    return (
      '夜の観覧車とおそろいの、' + kiteSignals[state.signal].name + 'のリボン。風向きでちらちら色が変わる。'
    );
  if (state?.freed) return 'ハルの赤い凧は街灯から外れた。糸巻きは次の人も自由に使える。';
  return kiteHill.day;
}

function localQuote(profile) {
  if (profile.place === landing) {
    if (life.street.launch?.broadcast)
      return '今朝、ラジオからいつもの汽笛が聞こえてね。家で手を振っちゃった。';
    if (life.street.launch?.record) return 'こよみと息がぴったりね。時計塔の裏の放送室に持っていったら？';
    if (launchAt().moored) return '船が鳴らした順に、左の低い鐘と右の高い鐘を鳴らしてみて。';
  }
  if (profile.place === kiteHill) {
    if (kiteSnagged()) return '私が作った赤い凧、北の街灯に絡まっちゃった。';
    if (life.street.kite?.signal != null) return 'ナギさんから聞いたよ。リボン、選んでくれた色に替えたよ。';
    if (life.street.kite?.soared) return 'あの尾、百貨店の屋上遊園地にあった吹き流しなんだ。';
    if (life.street.kite?.freed) return '糸をほどいてくれたの？ ありがとう。好きなだけ飛ばしてね。';
    return profile.day;
  }
  if (profile.place === kiteWheel && life.street.kite?.soared) {
    if (life.street.kite.signal != null) return 'あのリボンと屋上の灯り、おそろいにしておいたよ。';
    return '赤い凧の尾、見えた？ こっちからも灯りで返事をしたいんだ。';
  }
  return isEvening() ? profile.night : profile.day;
}

function kiteTip(stop) {
  if (stop.place !== kiteHill) return stop.line;
  if (kiteSnagged()) return stop.line;
  return life.street.kite?.freed
    ? '凧の丘の赤い凧、街灯から外れたんだって。うちの子も喜ぶよ。'
    : 'うちの子、凧の丘で赤い凧を借りてね。あれ、ハルさんの手作りなんだって。';
}
