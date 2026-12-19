'use strict';

// The inspection boat uses the same city clock as the shops. A call starts
// every three game hours, including midnight, whether or not the pier is in view.
const landing = placeByBlock.get(14);
const pierBells = [
  { x: 2748, y: 1669, pitch: '低', label: '左の鐘を鳴らす（低）' },
  { x: 2848, y: 1669, pitch: '高', label: '右の鐘を鳴らす（高）' }
];
const calls = ['低高低', '高高低', '低低高', '高低高', '高低低', '低高高'];
const berthSeconds = 36;
function launchAt() {
  const minutes = cityMinutes();
  const visit = Math.floor(minutes / 180);
  const elapsed = (minutes - visit * 180) / 3;
  return { visit, elapsed, moored: elapsed < berthSeconds, call: calls[visit % calls.length] };
}
function launchBoard(at) {
  const next = careerTime((at.visit + 1) * 180)
    .split(' ')
    .at(-1);
  return at.moored
    ? '作業船「こよみ」　出港 ' +
        careerTime(at.visit * 180 + berthSeconds * 3)
          .split(' ')
          .at(-1) +
        '　／　汽笛 ' +
        at.call
    : '作業船「こよみ」　次の入港 ' + next;
}
function pierGuide(add, button) {
  add(launchBoard(launchAt()));
  add(
    '船の灯りと汽笛は三つでひと組。左の低い鐘と右の高い鐘に歩いて近づき、順に鳴らそう。違う音を返しても、船長はまねしてくれる。'
  );
  if (life.street.launch?.record) {
    add('合図がそろった時の録音がスマホのラジオに残った。潮待ち通りの赤いラジオから波止場 FM に流せる。');
    markAlley(button, closeLife);
  }
}
function markAlley(button, close) {
  button('時計塔の裏のラジオを地図に記す', () => {
    const radio = life.street.objects.find(o => o.id === 'row-radio');
    waypoint = { x: radio.x, y: radio.y };
    close();
  });
}
function pierBellNear() {
  if (scene || p.car || p.kite || p.seat || p.x < 2700 || p.y < 1630 || p.y > 1710) return;
  const bell = pierBells.find(o => dist(o, p) < 36);
  // The bench and the notice board remain accessible from the same pavement.
  if (bell && dist(bell, p) < Math.min(dist(landing, p), Math.hypot(p.x - 2708, p.y - 1682))) return bell;
}
function launchReadout() {
  if (scene || p.car || p.x < 2685 || dist(p, landing) > 113) return '';
  const at = launchAt(),
    s = life.street.launch;
  if (!at.moored) return launchBoard(at);
  const played = s?.visit === at.visit ? s.played : '';
  if (played.length === 3 && time - s.reply < 3)
    return played === at.call
      ? '汽笛と合奏　♫ ' + played + '　録音済み'
      : '船長の返事　' + played + '　もう一度？';
  return '船 ' + at.call + '　岸 ' + played.padEnd(3, '・') + '　左が低、右が高';
}
function launchSpectator(words, seconds) {
  const a = nearest(
    people.filter(
      n =>
        availableWitness(n) &&
        !n.chat &&
        !n.cityKind &&
        !fairRole(n) &&
        !n.commute &&
        !waitingForBus(n) &&
        !n.dining &&
        n.role === 'civil' &&
        !inStreet(n)
    ),
    130,
    landing
  );
  if (!a) return;
  a.dir = ang(a, { x: 2795, y: 1510 });
  a.lookUntil = time + seconds;
  a.waveAt = time;
  if (!(a.speech?.until > time)) talkBubble(a, words, seconds);
}
function ringPierBell(bell) {
  if (mode !== 'play' || !bell || bell !== pierBellNear()) return;
  const at = launchAt();
  const s = (life.street.launch ??= {});
  if (time - s.last < 0.16) return;
  s.last = time;
  s.bell = bell.pitch;
  p.dir = ang(p, bell);
  harborNote(bell.pitch, false, bell);
  if (!at.moored) return;
  if (s.visit !== at.visit || s.played.length === 3) s.played = '';
  s.visit = at.visit;
  s.played += bell.pitch;
  if (s.played.length !== 3) return;
  s.reply = time;
  if (s.played === at.call) {
    s.record = at.call;
    if (s.answered !== at.visit) {
      s.answered = at.visit;
      const friend = together('launch', '埠頭の鐘で船に返事をした', '船と一緒に鳴った！');
      if (friend) friend.waveAt = time;
      launchSpectator('いい音。船長、手を振ってる！', 2.5);
      if (!s.broadcast) feed('汽笛を録音した　スマホのラジオで再生');
    }
  } else launchSpectator('あ、船長がまねしてる。', 2);
}

// Play notes on the simulation clock. Menus pause the phrase and loading
// halfway through resumes with the next note instead of repeating the call.
function launchPhrase(at) {
  const s = life.street.launch;
  if (s?.visit === at.visit && s.played?.length === 3 && time - s.reply < 3)
    return { notes: s.played, age: time - s.reply - 0.55, reply: true, match: s.played === at.call };
  if (at.moored && s?.answered !== at.visit) return { notes: at.call, age: (at.elapsed % 12) - 0.28 };
}
function phraseNote(phrase, dt) {
  if (!phrase || phrase.age < 0 || phrase.age >= 1.8) return;
  const index = Math.floor(phrase.age / 0.6);
  if (phrase.age - index * 0.6 < dt) return phrase.notes[index];
}
function launchTick(dt) {
  const st = life.street,
    s = st.launch;
  // A recording remains playable away from the pier, including in vehicles.
  const near = !scene && p.x > landing.x - 630 && dist(p, landing) <= 630;
  // Residents see arrivals even while the player is across town or indoors.
  if (cityMinutes() % 180 < dt * 3) launchSpectator('こよみだ。汽笛を聞いてみて。', 2.4);
  if (!s?.broadcast && !s?.playback && !near) return;
  const at = launchAt();
  if (
    st.station === 1 &&
    s?.broadcast &&
    !s.playback &&
    at.elapsed >= 3 &&
    at.elapsed - dt < 3 &&
    dist(position(), landing) > 240
  ) {
    playRecording(s.broadcast);
  }
  if (s?.playback) {
    const age = time - s.playback.start;
    if (age >= 4 || st.station !== 1) delete s.playback;
    else {
      const ship = age >= 2;
      const pitch = phraseNote({ notes: s.playback.notes, age: age - (ship ? 2.1 : 0.14) }, dt);
      if (pitch) harborNote(pitch, ship);
    }
  }
  if (!near) return;
  const phrase = launchPhrase(at);
  const pitch = phraseNote(phrase, dt);
  if (pitch) {
    harborNote(pitch, true, landing);
    if (phrase.match) harborNote(pitch, false, landing);
  }
}
function tuneRadio(station) {
  const st = life.street;
  if (st.launch) delete st.launch.playback;
  st.station = station;
  st.airAt = time;
  st.caption = '';
}
function playRecording(notes) {
  tuneRadio(1);
  const st = life.street;
  st.launch.playback = { notes, start: time };
  st.caption = '潮見埠頭　鐘と汽笛「' + notes + '」';
  st.airAt = time + 26;
}
function alleyBroadcast(add, button) {
  const s = life.street.launch;
  add('「三時間ごとに潮見埠頭に来る小さな作業船。桟橋で鐘を三つ鳴らすと、同じ音が返ってきます」');
  button('潮見埠頭の鐘を地図に記す', () => {
    waypoint = { x: landing.x, y: landing.y };
    closeLife();
  });
  if (!s?.record) return;
  add('波止場 FM の時報　' + (s.broadcast ? '放送中「' + s.broadcast + '」' : '録音を募集中'));
  button(
    '録音「' + s.record + '」を時報に使う',
    () => {
      if (mode !== 'life' || life.street.launch !== s) return;
      s.broadcast = s.record;
      closeLife();
      playRecording(s.broadcast);
      feed('波止場 FM　入港のたびに鐘と汽笛が流れます');
    },
    s.broadcast === s.record
  );
  if (s.broadcast)
    button('時報から録音を外す', () => {
      delete s.broadcast;
      if (s.playback) tuneRadio(life.street.station);
      closeLife();
      feed('潮見埠頭の時報を止めた');
    });
}
function launchRadio(text, head, button, go, leave) {
  const s = life.street.launch;
  if (
    !s?.record &&
    !life.street.discoveries.includes('seen-14') &&
    !life.street.discoveries.includes('row-radio')
  )
    return;
  head('潮見埠頭　入港案内');
  text(launchBoard(launchAt()));
  go('桟橋まで案内', landing);
  if (!s?.record) return;
  button(
    '鐘と汽笛「' + s.record + '」を FM で再生',
    leave(() => playRecording(s.record))
  );
  text(
    s.broadcast
      ? '波止場 FM の時報は「' + s.broadcast + '」。変更は時計塔の裏で。'
      : '時計塔の裏の赤いラジオで、録音を時報にできます。'
  );
  markAlley(button, closePhone);
}
