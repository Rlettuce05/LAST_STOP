'use strict';

// The destination belongs to the resident, even when an older save has another name for them.
const [, catchX, catchY] = tideRow.find(([kind]) => kind === 'arcade');
const clubWalks = [
  [
    {
      place: { name: '波止場キャッチ', x: catchX, y: catchY },
      invite: '連勝記録、破りに行く？ 時計屋の裏のゲーム機まで連れてくよ。',
      arrival: () => 'こいつだよ。三回勝負、負けないぞ。'
    },
    {
      place: placeByBlock.get(5),
      invite: '工場の帰りは第八駐車場に寄るんだ。夜の品評会、知ってる？',
      arrival: () =>
        showNight() == null
          ? 'ここが第八。夜の七時から車が集まるよ。'
          : '品評会、やってるよ。出すならこの掲示板だ。'
    }
  ],
  [
    {
      place: placeByBlock.get(7),
      invite: '舞台よりいい席、知ってる。風見百貨店の下から見上げるんだ。',
      arrival: () =>
        isEvening()
          ? 'ほら、あの観覧車。夜警の手で灯してるの。'
          : '屋上を見て。夜になると客席みたいに光るよ。'
    },
    {
      place: placeByBlock.get(2),
      invite: '劇場ののぼりが倒れそうな日こそ、凧の丘が面白いんだ。',
      arrival: () =>
        kiteSnagged() ? '凧の丘だよ。北の街灯に赤い糸、見える？' : '風を読むならあの丘。ハルの凧が目印だ。'
    }
  ],
  [
    {
      place: placeByBlock.get(9),
      invite: '港じゃ夕方に朝飯を食うんだ。夜更け食堂の看板、見に行こう。',
      arrival: () =>
        doorState(facilities.find(b => b.type === 'cafe')).open
          ? '着いたぞ。ここの朝飯が夜勤の楽しみでな。'
          : '今は閉まってるな。夕方の四時が朝飯だ。'
    },
    {
      place: placeByBlock.get(13),
      invite: '港から届いたのは金のはさみ一丁。モールの工事、どこまで進んだと思う？',
      arrival: () => 'あの完成予想図、近所の子の絵なんだよ。'
    }
  ]
];

const clubWalk = a => clubWalks[a.club][a.partnerIndex];
const walkRoutes = new WeakMap();

function canGuide(a, atBase) {
  if (!clubMemberNear(a, atBase)) return false;
  const r = life.residents[a.residentId];
  return (
    !r.dead &&
    dist(a, clubWalk(a).place) >= 19 &&
    r.friend >= 0 &&
    (r.contact || member === a.club) &&
    (!companion() || (companion() === a && life.company.mode === 'follow'))
  );
}

function guideButton(a, button, atBase) {
  if (!canGuide(a, atBase)) return;
  const name = life.residents[a.residentId].name,
    { place } = clubWalk(a);
  button((atBase ? name + ' に ' : '') + place.name + ' へ案内してもらう', () => {
    if (!canGuide(a, atBase)) return;
    if (!life.residents[a.residentId].contact && !clubContact(a.club, a, atBase)) return;
    if (!companion() && !inviteResident(a)) return;
    groupCommand('guide');
    if (atBase) gangClose();
    else closeLife();
  });
}

function guideLine(a, c) {
  if (c.guideWait === 'traffic') return '車が通るよ。ちょっと待とう。';
  if (c.guideWait === 'behind') return 'こっちだよ。待ってるね。';
  return clubWalk(a).place.name + ' へ行こう。ついてきて。';
}

function waitForWalker(a, c, reason, q) {
  a.dir = ang(a, q);
  if (c.guideWait !== reason) {
    c.guideWait = reason;
    talkBubble(a, guideLine(a, c));
  }
}

// Check the whole crossing from the curb, including the time for the second walker.
function crossingTraffic(a, route) {
  let seconds = 0,
    last = a;
  for (const point of route) {
    seconds += dist(last, point) / 112;
    if (groundAt(point) !== 'road' || seconds > 2.4) break;
    for (const v of cars) {
      if (!v.traffic || v.dead || dist(v, point) > 320) continue;
      const dx = Math.cos(v.dir),
        dy = Math.sin(v.dir);
      const x = point.x - v.x,
        y = point.y - v.y,
        ahead = dx * x + dy * y;
      if (
        Math.abs(x * dy - y * dx) < 30 &&
        ahead > v.speed * seconds - 42 &&
        ahead < v.speed * (seconds + 0.65) + 42
      )
        return v;
    }
    last = point;
  }
}

function guideStep(a, c, dt, entrance) {
  const { place, arrival } = clubWalk(a);
  const offRoad = groundAt(a) !== 'road';
  if (!entrance && dist(a, place) < 19 && dist(p, place) < 48 && los(a, p)) {
    c.mode = 'follow';
    delete c.guideWait;
    c.visited = place.i;
    c.next = time + 12;
    walkRoutes.delete(c);
    a.dir = ang(a, p);
    talkBubble(a, arrival(), 5);
    remember(c.id, place.name + ' まで案内してもらった');
    return;
  }
  if (offRoad && (entrance || dist(p, a) > (c.guideWait === 'behind' ? 70 : 118) || dist(a, place) < 19)) {
    waitForWalker(a, c, 'behind', entrance || p);
    return;
  }
  let path = walkRoutes.get(c);
  if (!path || !path.length || dist(a, path[0]) > 46) {
    path = streetRoute(a, place, null, true);
    walkRoutes.set(c, path);
  }
  while (path.length && dist(a, path[0]) < 3) path.shift();
  if (!path.length) {
    groupCommand('follow');
    talkBubble(a, 'この先は通れないな。別の所から行こう。');
    return;
  }
  const next = path[0];
  if (offRoad && groundAt(next) === 'road') {
    if (dist(a, p) > 65) return waitForWalker(a, c, 'behind', p);
    const v = crossingTraffic(a, path);
    if (v) return waitForWalker(a, c, 'traffic', v);
  }
  if (c.guideWait) {
    if (a.speech?.text === guideLine(a, c)) a.speech = null;
    delete c.guideWait;
  }
  if (steer(a, next, offRoad ? 94 : 118, dt)) walkRoutes.delete(c);
}
