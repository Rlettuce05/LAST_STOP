'use strict';

// The street, the district menu and MARKET refer to the same cars, even on a test drive.
const motorRow = [
  {
    i: 3,
    name: '整備工場前',
    model: '相乗りクーペ',
    paint: '#e27455',
    host: 5,
    handling: '軽い車体。発進が速く、ハンドルがよく切れる。',
    note: 'ライトの下でボンネットを見て。夜の第八駐車場なら、七時から車好きが集まるよ。',
    reply: 'あのクーペだ！ いい音してるね。'
  },
  {
    i: 8,
    name: 'バス車庫前',
    model: '送迎セダン',
    paint: '#80b3bc',
    host: 2,
    handling: '穏やかな加速。交差点では少し早めに曲がろう。',
    note: '後ろの席に大きな凧を積んだことがあるの。北の丘で風を見ていかない？',
    reply: 'このセダン、凧がすっぽり入るんだよ。'
  },
  {
    i: 13,
    name: '配送窓口前',
    model: '荷役ワゴン',
    paint: '#e6b054',
    host: 9,
    handling: '荷台が重く大回り。直線でじっくり加速する。',
    note: 'この型の荷台に、食堂のテーブル四つがちょうど収まったんだ。今度、夕方においでよ。',
    reply: 'おっ、食堂の引っ越しを思い出すなあ。'
  },
  {
    i: 18,
    name: '港の南通り',
    model: 'sedan',
    paint: '#9b9ac8',
    host: 14,
    handling: '直線でよく伸びる。港沿いの長い道に向く。',
    note: '右手の倉庫を過ぎたら海の方へ。潮見埠頭のベンチなら、荷下ろしの合間に休めるよ。',
    reply: 'この音、桟橋からでも分かったよ！'
  }
].map(lot => ({ ...lot, x: 2115, y: blocks[lot.i].j * S + 533, author: 'street-' + (lot.host * 4 + 1) }));
const usedPrice = 320,
  demoRange = 3000;
const carLabel = v => (v.kind === 'sedan' ? 'セダン' : v.kind);
const lotByBlock = new Map(motorRow.map(lot => [lot.i, lot]));
const listedCar = lot => cars.find(v => v.dealer === lot.i);
const carForSale = v =>
  !!v && v.dealer != null && !v.driver && !v.dead && !v.stolen && !v.owned && !v.trial && v.hp > 0;
const atCar = v => !scene && !p.car && dist(p, v) < 56 && los(p, v);
const demoAvailable = v =>
  carForSale(v) && !v.service && !v.eventLocked && v.lastDemo !== dayNow() && v.fuel > 0;
const salePoint = v => ({ x: v.x, y: v.y - 34 });

function curbSpace(q, except = null) {
  return (
    cityOutdoorFree(q.x, q.y, 24) &&
    (scene || dist(p, q) > 35) &&
    !cars.some(v => v !== except && dist(v, q) < 52) &&
    !people.some(a => !a.dead && !a.onBoard && dist(a, q) < 32)
  );
}

// Preserve all IDs, owned cars and active work/incident vehicles when upgrading old saves.
function openMotorRow() {
  if (life.street.motorRow) return;
  life.street.motorRow = true;
  for (const lot of motorRow) {
    const v = cars.find(
      v =>
        v.owner === 'private' &&
        !v.driver &&
        !v.stolen &&
        !v.owned &&
        !v.service &&
        !v.eventLocked &&
        !v.dead &&
        v.hp === 100 &&
        v.fuel === 100 &&
        dist(v, lot) < 1
    );
    if (v) stockCar(v, lot);
  }
}
function stockCar(v, lot) {
  Object.assign(v, { dealer: lot.i, owner: 'dealer', kind: lot.model, color: lot.paint, hp: 72, fuel: 60 });
}
function dealerBay(lot, except) {
  return [0, -64, 128, -206, 64].map(dx => ({ x: lot.x + dx, y: lot.y })).find(q => curbSpace(q, except));
}
function stockMotorRow() {
  for (const lot of motorRow) {
    const v = listedCar(lot);
    if (!v) {
      const q = dealerBay(lot);
      if (!q) continue;
      const next = vehicle(q.x, q.y, 0, lot.paint);
      stockCar(next, lot);
      cars.push(next);
    } else if (!v.driver && !v.trial && !v.service) {
      // Recover the same abandoned car instead of creating more stock every day.
      if (v.stolen) scheduleCollection(v);
      else Object.assign(v, { hp: 72, fuel: 60, dead: false });
    }
  }
}

function buyUsed(v) {
  if (
    !cars.includes(v) ||
    !carForSale(v) ||
    life.usedDay === dayNow() ||
    cash < usedPrice ||
    (!atCar(v) && (blockId(position()) !== v.dealer || v.service))
  )
    return false;
  if (!confirm(carLabel(v) + ' No.' + v.id + ' を $' + usedPrice + ' で購入しますか？') || !pay(usedPrice))
    return false;
  v.usedFrom = v.dealer;
  delete v.dealer;
  Object.assign(v, { owned: true, owner: 'player', service: null, eventLocked: false });
  life.usedDay = dayNow();
  if (!atCar(v)) waypoint = salePoint(v);
  empLog(carLabel(v) + ' No.' + v.id + (atCar(v) ? ' を購入。乗車 [F]' : ' を購入。駐車場所を地図に表示'));
  tone('pickup');
  return true;
}

function buyNewCar() {
  const door = scene.b.door;
  const q = [26, -96, 172, 232].map(dx => ({ x: door.x + dx, y: door.y + 63 })).find(q => curbSpace(q));
  if (!q) return feed('引き渡し場所が満車です。整備工場前に空きができたらお越しください。', true);
  if (!pay(counterPrices.buycar)) return;
  const v = vehicle(q.x, q.y, 0, '#a2b8a9');
  Object.assign(v, { owned: true, owner: 'player' });
  cars.push(v);
  waypoint = salePoint(v);
  feed('新車 No.' + v.id + ' は店舗の外にあります。地図に駐車場所を表示');
}

function startDemo(v) {
  if (!cars.includes(v) || !demoAvailable(v) || !atCar(v) || p.kite || wanted || mode !== 'life') return;
  closeLife();
  v.trial = { left: demoRange };
  v.lastDemo = dayNow();
  boardCar(v);
  if (waypoint && dist(waypoint, v) < 56) waypoint = null;
  feed('試乗開始。残り100mで合図、0mで停車します。降りると試乗終了。');
  updateUI();
}

function recordDrive(v, distance) {
  if (v.owned) v.mileage = (v.mileage || 0) + distance / 3;
  if (!v.trial) return;
  const before = v.trial.left;
  v.trial.left = before - distance > 1e-6 ? before - distance : 0;
  if (before > 300 && v.trial.left <= 300) feed('あと100mで試乗終了。安全な場所に停めよう。');
  if (before && !v.trial.left) feed('試乗距離に達しました。降りて車を確認できます。');
}

function endDemo(v) {
  if (!v.trial) return;
  v.trial = null;
  scheduleCollection(v);
  if (!scene && dist(v, p) < 65 && !v.dead) feed('試乗終了。回収まで15秒。購入するなら車のそばで [E]');
}

function scheduleCollection(v) {
  v.eventLocked = true;
  v.service = { kind: 'collection', due: time + 15 };
}

function collectDemo(v) {
  const lot = lotByBlock.get(v.dealer);
  const space = dealerBay(lot, v);
  if (!space) {
    v.service.due = time + 2;
    return;
  }
  const nearby = !scene && dist(v, p) < 190;
  Object.assign(v, space, {
    dir: 0,
    travelDir: 0,
    steer: 0,
    speed: 0,
    slip: false,
    braking: false,
    lamps: null,
    eventLocked: false,
    service: null
  });
  if (v.stolen) Object.assign(v, { stolen: false, dead: false, hp: 72, fuel: 60 });
  if (nearby) feed(lot.name + ' の係員が車を回収しました。');
}

function demoReadout(v) {
  const meters = Math.ceil(v.trial.left / 3);
  return '試乗　' + (meters ? '残り' + meters + 'm' : '終了');
}

function usedCarOptions() {
  const v = nearest(cars.filter(carForSale), 56);
  return v && atCar(v)
    ? [{ kind: 'usedCar', ref: v, x: v.x, y: v.y, label: carLabel(v) + ' の値札を見る' }]
    : [];
}

function saleCondition(v) {
  return carLabel(v) + '　No.' + v.id + '　車体 ' + Math.ceil(v.hp) + '%　燃料 ' + Math.round(v.fuel) + '%';
}

function salePanel(v, add, button) {
  if (!carForSale(v) || !atCar(v)) return;
  const lot = lotByBlock.get(v.dealer),
    place = placeByBlock.get(lot.host);
  $('lifeTitle').textContent = lot.name + '　中古車 $' + usedPrice;
  add(saleCondition(v));
  carPreview(v);
  add(lot.handling);
  if (v.service)
    add('試乗車の回収まで約' + Math.ceil(v.service.due - time) + '秒。購入すると回収は取り消されます。');
  else if (v.lastDemo === dayNow()) add('今日の試乗は終わりました。また明日どうぞ。');
  else if (wanted) add('手配中は試乗できません。');
  else if (demoAvailable(v)) {
    button('無料で試乗する　1 km', () => startDemo(v));
    add('各車1日1回。降りると終了し、15秒後に回収。試乗中の傷と燃料の減りも残ります。', 'muted');
  }
  button(
    '中古車を購入 $' + usedPrice,
    () => {
      if (buyUsed(v)) closeLife();
    },
    life.usedDay === dayNow() || cash < usedPrice
  );
  add(
    life.usedDay === dayNow()
      ? '中古車の購入は全店で1日1台までです。'
      : '手持ち $' + cash + '　／　全店で1日1台まで',
    'muted'
  );
  const r = life.residents[lot.author];
  add((r?.name || '地元の人') + 'のメモ「' + lot.note + '」', 'conversation');
  button(place.name + ' を地図に記す', () => {
    waypoint = { x: place.x, y: place.y };
    closeLife();
  });
}

function stockStatus(v) {
  return !v
    ? '入荷待ち'
    : v.trial
    ? '試乗中'
    : v.service
    ? '回収中'
    : v.stolen
    ? '盗難届あり'
    : v.dead
    ? '整備中'
    : carLabel(v);
}

function districtCars(i, text, btn) {
  const lot = lotByBlock.get(i),
    v = listedCar(lot);
  text(lot.name + '　' + (carForSale(v) && !v.service ? saleCondition(v) : stockStatus(v)));
  if (!carForSale(v) || v.service) return;
  btn('試乗と値札の場所を地図に記す', () => {
    waypoint = salePoint(v);
    empClose();
  });
  btn('中古車を購入 $' + usedPrice, () => buyUsed(v), cash < usedPrice || life.usedDay === dayNow());
  if (life.usedDay === dayNow()) text('本日の購入枠は使用済みです。');
}

function marketCars(i, { head, text, go, button, leave, openEmp }) {
  head('中古車　$' + usedPrice);
  text('所有車 ' + cars.filter(v => v.owned).length + '台　黄色い値札のそばで調べると無料試乗できます。');
  const ordered = [...motorRow].sort((a, b) => dist(a, position()) - dist(b, position()));
  for (const lot of ordered) {
    const v = listedCar(lot),
      known = life.visits.includes(lot.i) || lot.i === i;
    const label = lot.name + '　' + (known ? stockStatus(v) : '現地で確認');
    if (carForSale(v) && !v.service) go(label, salePoint(v));
    else text(lot.name + '　' + stockStatus(v));
  }
  if (lotByBlock.has(i))
    button(
      'この街区の中古車を確認',
      leave(() => openEmp('district'))
    );
}

// A particular resident signed the handwritten recommendation on this car's card.
function spotLocalCar(v) {
  const lot = lotByBlock.get(v.usedFrom);
  if (!lot || v.introduced || Math.abs(v.speed) > 80) return;
  const a = people.find(a => a.residentId === lot.author);
  if (
    !a ||
    !availableWitness(a) ||
    a.commute ||
    waitingForBus(a) ||
    a.chat ||
    a.speech?.until > time ||
    dist(a, v) > 150 ||
    !los(a, v) ||
    life.residents[lot.author].friend < 0
  )
    return;
  v.introduced = true;
  noticeStreet(a, 'watch', v, 4, lot.reply);
  remember(lot.author, 'おすすめの車で会いに来た');
}
function carAdvice(a, button) {
  const lot = motorRow.find(o => o.author === a.residentId);
  if (!lot) return;
  const v = listedCar(lot);
  if (!carForSale(v) || v.service) return;
  button(lot.name + ' の' + carLabel(v) + ' を地図に記す', () => {
    waypoint = salePoint(v);
    closeLife();
  });
}
