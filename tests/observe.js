'use strict';

// This file is only injected into exported playtest copies. Information never leaves this device.
(() => {
  // A random token travels only via the link to the other game. Starting at the
  // index always makes a fresh pair, even on a computer shared by participants.
  const version = 'BUILD_VARIANT';
  const prior = /^#pair-([0-9a-f]{16})-([AB])$/.exec(location.hash);
  const second = prior && prior[2] !== version;
  const pair = second
    ? prior[1]
    : Array.from(crypto.getRandomValues(new Uint8Array(8)), n => n.toString(16).padStart(2, '0')).join('');
  const observations = {
    revision: 'BUILD_ID',
    pair,
    version,
    round: second ? 2 : 1,
    areas: [],
    places: [],
    actions: {},
    totalSeconds: 0
  };
  const questions = [
    '一番面白かった行動は何ですか。',
    '退屈だったのはいつですか。',
    '何を見つけて、何に興味を持ちましたか。',
    '試したかったけれどできなかったことはありますか。',
    '印象に残った人や場所、出来事を教えてください。',
    '街の反応に違和感があったのはどんなときですか。',
    '次に何を試してみたいですか。',
    '自分から続きを遊びたいと思いましたか。理由も教えてください。'
  ];
  const scales = [
    '操作の楽しさ',
    '探索したい気持ち',
    '没入感',
    '意外性',
    '人物や場所への愛着',
    '画面の使いやすさ',
    '続きを遊びたい気持ち'
  ];
  const reported = new Set();
  let helped = 0;
  let elapsed = 0,
    previous = performance.now(),
    lastArea = -1,
    lastScene = null,
    lastMode = '',
    car = null,
    seat = null,
    radio = 0,
    played = false,
    following = false,
    lastApp = '',
    discoveries = 0;
  const finishButton = document.createElement('button');
  finishButton.type = 'button';
  const caption = document.createElement('span');
  caption.textContent = '感想を書く';
  finishButton.append('終了して', caption);
  finishButton.id = 'finishStudy';
  const layout = document.createElement('style');
  layout.textContent = `
    #finishStudy {
      position: fixed; bottom: 5px; left: 50%; transform: translateX(-50%); z-index: 19;
      font: 11px system-ui; padding: 4px 7px; background: #172830; color: #fff1ce; border: 1px solid #688;
    }
    #finishStudy span { white-space: nowrap; }
    @media (pointer: coarse) and (max-width: 409px) {
      #finishStudy { left: calc(50% + 24px); width: min(100px, 100vw - 266px); padding: 5px 1px; font-size: 10px; }
    }
    @media (pointer: coarse) and (max-height: 480px) {
      #finishStudy { bottom: 100px; left: 68px; }
      body:has(#stick) #finishStudy { bottom: 184px; }
    }
  `;
  document.head.append(layout);
  finishButton.hidden = true;
  finishButton.onclick = finish;
  document.body.append(finishButton);
  const action = key => {
    observations.actions[key] = (observations.actions[key] || 0) + 1;
  };
  const joined = new WeakSet();
  function sample() {
    const now = performance.now(),
      dt = now - previous;
    previous = now;
    if (document.hidden) return;
    if (['title', 'pause', 'dead'].includes(mode)) {
      finishButton.hidden = mode !== 'pause' || !played;
      return;
    }
    if (mode === 'play') played = true;
    if (!played) return;
    finishButton.hidden = !(mode === 'pause' || (matchMedia('(pointer:coarse)').matches && mode === 'play'));
    if (mode === 'phone' && typeof phoneReturn !== 'undefined' && phoneReturn !== 'play') return;
    elapsed += Math.min(dt, 500);
    const app = mode === 'phone' && typeof phoneTab === 'string' ? phoneTab : '';
    if (app && app !== lastApp) action('app-' + app);
    lastApp = app;
    if (life.company && !following) action('outings');
    following = !!life.company;
    if (life.company?.mode === 'guide') observations.actions['guided-walk'] = 1;
    for (const a of people) {
      if (!a.chat?.lead || !a.chat.joined || joined.has(a.chat)) continue;
      joined.add(a.chat);
      action('street-chat');
    }
    // Only a player-held, untangled kite counts. The ambient kite is visible on every visit.
    if (p.kite && !p.kite.snagged) observations.actions['kite-flight'] = 1;
    if (life.street?.kite?.signal != null) observations.actions['wheel-lights'] = 1;
    const found = life.street?.discoveries || [];
    for (const id of found.slice(discoveries)) action(id.startsWith('seen-') ? 'landmark' : 'object');
    discoveries = found.length;
    // Only the player's actions count. Autonomous calls and handoffs can happen off camera.
    for (const e of cityEvents) {
      if (!e.dispatch?.byPlayer || reported.has(e.id)) continue;
      reported.add(e.id);
      action('incident-call');
    }
    if (eventStats.helped > helped) {
      observations.actions['direct-help'] =
        (observations.actions['direct-help'] || 0) + eventStats.helped - helped;
    }
    helped = eventStats.helped;
    const area = blockId(position());
    if (area !== lastArea) {
      lastArea = area;
      observations.areas.push(area);
    }
    if (scene !== lastScene) {
      lastScene = scene;
      if (scene) observations.places.push(scene.b.name);
    }
    if (mode !== lastMode) {
      lastMode = mode;
      if (mode !== 'play') action(mode === 'life' ? lifeTab : mode);
    }
    if (car !== p.car) {
      car = p.car;
      if (car) action('ride');
      if (car?.trial) action('test-drive');
    }
    if (p.seat !== seat) {
      seat = p.seat;
      if (seat) action('sit');
    }
    const station = life.street?.station || 0;
    if (station !== radio) {
      radio = station;
      if (radio) action('radio');
    }
    if (elapsed >= 900000) finish();
  }
  const timer = setInterval(sample, 100);
  let finished = false;
  function finish() {
    if (finished || !played) return;
    finished = true;
    clearInterval(timer);
    finishButton.remove();
    observations.totalSeconds = Math.floor(elapsed / 1000);
    observations.discoveries = life.street?.discoveries || [];
    observations.conversations = observations.actions.social || 0;
    observations.contacts = Object.values(life.residents).filter(r => r.contact).length;
    observations.returnVisits = observations.places.length - new Set(observations.places).size;
    observations.jobs = stats.jobs;
    observations.shifts = career.shifts;
    mode = 'study';
    if (typeof clearControls === 'function') clearControls();
    else {
      keys.clear();
      mouse.down = false;
    }
    if (typeof audio !== 'undefined' && audio?.suspend) audio.suspend().catch(() => {});
    const dialog = document.createElement('dialog');
    dialog.id = 'experience';
    dialog.setAttribute('aria-label', '自由プレイの感想');
    dialog.style.cssText =
      'position:fixed;background:#14282d;color:#fff3db;width:min(660px,96vw);padding:26px;max-height:95vh;overflow:auto;line-height:1.7;border:1px solid #687771;user-select:text;touch-action:pan-y';
    const style = document.createElement('style');
    style.textContent =
      '#experience::backdrop{background:#0b181eeb}#experience label{display:block;margin:18px 0}#experience textarea,#experience select{display:block;margin-top:6px;background:#f7ebcd;color:#10272e;border:0;border-radius:6px;padding:7px;width:100%;font:16px/1.4 system-ui}#experience a{display:inline-flex;align-items:center;min-height:44px;margin:6px 12px 0 0;padding:0 8px;color:#fff3db}#experience a[href*=pair-]{background:#24515b;border-radius:6px}';
    dialog.append(style);
    const heading = document.createElement('h2');
    heading.textContent = '遊んだ感想を教えてください';
    const info = document.createElement('p');
    info.textContent = 'すべて任意です。個人情報は書かないでください。画面を閉じると未保存の記録は消えます。';
    dialog.append(heading, info);
    function field(question, scale) {
      const label = document.createElement('label');
      label.textContent = question;
      const input = document.createElement(scale ? 'select' : 'textarea');
      if (scale) {
        input.add(new Option('選択しない', ''));
        for (const [i, s] of ['とても低い', '低い', 'ふつう', '高い', 'とても高い'].entries())
          input.add(new Option(s, String(i + 1)));
      }
      label.append(input);
      dialog.append(label);
      return input;
    }
    const answers = questions.map(q => field(q, false)),
      ratings = scales.map(q => field(q, true));
    const download = document.createElement('button');
    download.textContent = 'この端末に回答と行動記録を保存';
    download.onclick = () => {
      const data = {
        ...observations,
        answers: questions.map((q, i) => [q, answers[i].value]),
        ratings: scales.map((q, i) => [q, ratings[i].value])
      };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const build = observations.revision.replace(/^worktree-/, '').slice(0, 7);
      a.download = ['harbor', pair, observations.round, version, build].join('-') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    const back = document.createElement('a');
    back.href = '../index.html';
    back.textContent = '選択画面に戻る';
    dialog.append(download);
    if (!second) {
      const other = version === 'A' ? 'B' : 'A';
      const next = document.createElement('a');
      next.href = '../' + other + '/last_stop_city.html#pair-' + pair + '-' + version;
      next.textContent = '続けて ' + other + ' を遊ぶ';
      const hint = document.createElement('p');
      hint.textContent =
        '続けて遊ぶと、共通の番号で2回分を照合できます。回答を残す場合は、移動前に各回で保存してください。';
      dialog.append(hint, next);
    }
    dialog.append(back);
    dialog.addEventListener('cancel', e => e.preventDefault());
    document.body.append(dialog);
    dialog.showModal();
  }
  addEventListener(
    'keydown',
    e => {
      if (finished) {
        e.stopImmediatePropagation();
        return;
      }
      if (e.key === 'F2' && played) {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish();
      }
    },
    true
  );
})();
