'use strict';

// This file is only injected into exported playtest copies. Information never leaves this device.
(() => {
  const observations = { revision: 'BUILD_ID', areas: [], places: [], actions: {}, totalSeconds: 0 };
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
    '親しみやすさ',
    '画面の使いやすさ',
    '続きを遊びたい気持ち'
  ];
  let elapsed = 0,
    previous = performance.now(),
    lastArea = -1,
    lastScene = null,
    lastMode = '',
    car = null,
    seat = null,
    radio = 0,
    played = false;
  const action = key => {
    observations.actions[key] = (observations.actions[key] || 0) + 1;
  };
  function sample() {
    const now = performance.now(),
      dt = now - previous;
    previous = now;
    if (document.hidden || ['title', 'pause', 'dead'].includes(mode)) return;
    if (mode === 'play') played = true;
    if (!played) return;
    elapsed += Math.min(dt, 500);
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
    observations.totalSeconds = Math.round(elapsed / 1000);
    observations.discoveries = life.street?.discoveries || [];
    observations.conversations = Object.values(life.residents).reduce((sum, r) => sum + (r.met || 0), 0);
    observations.jobs = stats.jobs;
    observations.shifts = career.shifts;
    mode = 'study';
    keys.clear();
    mouse.down = false;
    if (typeof audio !== 'undefined' && audio?.suspend) audio.suspend().catch(() => {});
    const dialog = document.createElement('dialog');
    dialog.id = 'experience';
    dialog.style.cssText =
      'position:fixed;background:#14282d;color:#fff3db;width:min(660px,96vw);padding:26px;max-height:95vh;overflow:auto;line-height:1.7;border:1px solid #687771;user-select:text;touch-action:pan-y';
    const style = document.createElement('style');
    style.textContent =
      '#experience::backdrop{background:#0b181eeb}#experience label{display:block;margin:18px 0}#experience textarea,#experience select{display:block;margin-top:6px;background:#f7ebcd;color:#10272e;border:0;border-radius:6px;padding:7px;width:100%;font:16px/1.4 system-ui}#experience a{color:#fff3db;margin-left:14px}';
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
      a.download = 'harbor-' + observations.revision.slice(0, 7) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    const back = document.createElement('a');
    back.href = '../index.html';
    back.textContent = '選択画面に戻る';
    dialog.append(download, back);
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
