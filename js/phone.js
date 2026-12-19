'use strict';

const preferences = { light: false, large: false, shake: true, arrows: false, volume: 70 };
const phoneApps = {
  map: ['MAP', '地図', 'M12 20s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12 M9 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'],
  contacts: ['CONTACTS', '連絡先', 'M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M4 21v-2a8 6 0 0 1 16 0v2Z'],
  messages: ['MESSAGES', 'メッセージ', 'M3 5h18v12H9l-6 4Z M7 9h10M7 13h6'],
  news: ['CITY NEWS', '街のニュース', 'M3 4h15v15H5q-2 0-2-2Z M18 19q3 0 3-3V8h-3M7 8h7M7 12h7M7 16h4'],
  jobs: ['JOBS', '仕事', 'M3 7h18v13H3Z M8 7V4h8v3 M3 12h18 M12 11v3'],
  bank: ['BANK', '銀行', 'M2 8l10-5 10 5Z M5 11v6M12 11v6M19 11v6 M3 20h18'],
  market: ['MARKET', '市場', 'M3 10l2-6h14l2 6M3 10q3 4 6 0q3 4 6 0q3 4 6 0M5 13v7h14v-7M10 20v-5h4v5'],
  business: ['BUSINESS', '経営', 'M4 3v17h17 M8 15l4-6 3 3 6-8 M16 4h5v5'],
  radio: ['RADIO', 'ラジオ', 'M4 8h16v12H4ZM5 8l13-6M7 14a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M16 12h1 M16 16h1'],
  settings: [
    'SETTINGS',
    '設定',
    'M4 6h7m4 0h5 M4 12h2m4 0h10M4 18h9m4 0h3M11 4h4v4h-4ZM6 10h4v4H6ZM13 16h4v4h-4Z'
  ]
};
let phoneReturn = 'play',
  phoneTab = '',
  phoneFocus = null;

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('harbor-settings') || '{}');
    for (const key of ['light', 'large', 'shake', 'arrows'])
      if (typeof saved[key] === 'boolean') preferences[key] = saved[key];
    if (Number.isFinite(saved.volume)) preferences.volume = clamp(saved.volume, 0, 100);
  } catch {}
  masterVolume = preferences.volume / 100;
  document.body.classList.toggle('largeText', preferences.large);
  $('touch').classList.toggle('arrows', preferences.arrows);
  resize();
}
function adjustSetting(key, value) {
  if (key === 'hud') hudFull = !hudFull;
  else if (key === 'sound') {
    soundEnabled = !soundEnabled;
    if (soundEnabled) unlockAudio();
    else silenceMotor();
  } else preferences[key] = value ?? !preferences[key];
  try {
    localStorage.setItem('harbor-settings', JSON.stringify(preferences));
    localStorage.setItem('harbor-sound', soundEnabled ? 'on' : 'off');
    localStorage.setItem('harbor-full-hud', hudFull ? 'yes' : 'no');
  } catch {}
  masterVolume = preferences.volume / 100;
  document.body.classList.toggle('largeText', preferences.large);
  if (key === 'light') resize();
  if (key === 'arrows') $('touch').classList.toggle('arrows', preferences.arrows);
  if (key === 'volume' || key === 'sound') tone('notice');
  const index = [...$('apps').children].indexOf(document.activeElement);
  phoneScreen('settings');
  $('apps').children[index]?.focus();
}

function openPhone(app = '') {
  if (!['play', 'title', 'pause'].includes(mode)) return;
  phoneReturn = mode;
  phoneFocus = document.activeElement;
  mode = 'phone';
  clearControls();
  $('phoneOverlay').classList.remove('hidden');
  $('overlay').inert = true;
  $('hud').inert = true;
  phoneScreen(app);
}
function closePhone() {
  if (mode !== 'phone') return;
  $('phoneOverlay').classList.add('hidden');
  $('overlay').inert = false;
  $('hud').inert = false;
  clearControls();
  mode = phoneReturn;
  if (mode !== 'play') phoneFocus?.focus();
  else document.activeElement?.blur();
  updateUI();
}
function phoneKey(key) {
  if (mode === 'phone') {
    if (key === 'escape' && phoneTab && phoneReturn === 'play') phoneScreen('');
    else if (['p', 'escape'].includes(key)) closePhone();
    return true;
  }
  if (key !== 'p' || mode !== 'play') return false;
  openPhone();
  return true;
}

function phoneScreen(app) {
  phoneTab = app;
  const body = $('apps'),
    home = !app;
  body.replaceChildren();
  body.classList.toggle('appGrid', home);
  $('phoneHome').hidden = home || phoneReturn !== 'play';
  $('phoneTitle').textContent = home ? 'HARBOR CITY' : phoneApps[app]?.[1] || '操作方法';
  $('phoneClock').textContent = careerTime(careerNow());
  const text = (value, tag = 'p') => {
    const el = document.createElement(tag);
    el.textContent = value;
    body.append(el);
    return el;
  };
  const button = (value, fn, off = false) => {
    const b = text(value, 'button');
    b.disabled = off;
    b.onclick = fn;
    return b;
  };
  const go = (value, q) =>
    button(value, () => {
      waypoint = { x: q.x, y: q.y };
      closePhone();
      feed('案内開始　' + value);
    });
  const leave = fn => () => {
    closePhone();
    fn();
  };
  const head = value => text(value, 'h3');
  const openEmp = tab => {
    empOpen();
    empTab = tab;
    empRender();
  };
  if (home) {
    for (const [id, [name, label, icon]] of Object.entries(phoneApps)) {
      const b = button(label, () => phoneScreen(id));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const line = document.createElementNS(svg.namespaceURI, 'path');
      line.setAttribute('d', icon);
      svg.append(line);
      b.prepend(svg);
      b.append(Object.assign(document.createElement('small'), { textContent: name }));
      if (id === 'messages' && (life.offers.length || life.unread)) b.classList.add('newMail');
      if (id === 'news' && cityEvents.some(canReport)) b.classList.add('newMail');
    }
  } else if (app === 'settings') {
    button('文字サイズ　' + (preferences.large ? '大' : '標準'), () => adjustSetting('large'));
    button('画面振動　' + (preferences.shake ? 'あり' : 'なし'), () => adjustSetting('shake'));
    button('画質　' + (preferences.light ? '軽量' : '標準'), () => adjustSetting('light'));
    button('情報表示　' + (hudFull ? '常時' : '状況に応じて'), () => adjustSetting('hud'));
    if (matchMedia('(pointer: coarse)').matches)
      button('移動　' + (preferences.arrows ? '方向ボタン' : 'スティック'), () => adjustSetting('arrows'));
    button('音声　' + (soundEnabled ? 'オン' : 'オフ'), () => adjustSetting('sound'));
    head('音量　' + preferences.volume + '%');
    for (const n of [0, 25, 50, 70, 100])
      button(n + '%', () => adjustSetting('volume', n)).className = 'volume';
    if (phoneReturn === 'play') button('操作方法', () => phoneScreen('help'));
  } else if (app === 'help') {
    if (matchMedia('(pointer: coarse)').matches) {
      head('タッチ操作');
      text(
        preferences.arrows
          ? '方向ボタンを押したまま指を滑らせて方向転換。走るときは「走る」を同時に押します。'
          : '左のスティックを少し倒して歩き、外側まで倒して走ります。車は上下で前進・後退、左右でハンドル操作。'
      );
      text(
        '右の「回避」は移動方向へ。車では「制動」に変わります。「攻撃」はこちらを狙う近くの相手を自動で狙います。街を直接タップするとその方向に攻撃します。'
      );
    }
    head('街を歩く');
    text('画面下の行動ボタンは直接クリック・タップできます。赤いボタンは犯罪に関わる操作です。');
    text('WASD または矢印で移動　Shift で走る　E で調べる・入店　T で会話や同行');
    text('F で乗り降り　W で加速　S で後退　A / D でハンドル　Space でブレーキ　C でホーン　X でライト');
    text('事件のそばで「街のニュース」を開くと、警察・救急・整備士に連絡できます。');
    head('アクション');
    text('クリックで攻撃　1〜3 で装備を切替　R で装填　Q で短く回避。移動していない時は後方へ退きます。');
    text(
      '赤い弧が閉じると相手が発砲します。建物や車の陰に入ると射線が切れます。駐車車両の横からの回り込みに注意。'
    );
    head('暮らし');
    text('P スマホ　M 地図　J 仕事　B 経営　L 生活・資産　H 出頭');
    text(
      '夜更け食堂の各卓の右側で E を押すと、相席や食事ができます。仕事中は注文を受け、厨房で料理を受け取って同じ卓へ。'
    );
    text('V 表示切替　U 音声　K 保存　Esc ポーズ・戻る');
    text('Tab・矢印で選択、Enter で決定。メニュー中は時間が止まります。');
  } else phoneContent(app, { text, head, button, go, leave, openEmp });
  body.scrollTop = 0;
  (body.querySelector('button:not(:disabled)') || $('phoneClose')).focus({ preventScroll: true });
}

$('phoneButton').onclick = () => openPhone();
$('phoneHome').onclick = () => phoneScreen('');
$('phoneClose').onclick = closePhone;
$('titleSettings').onclick = () => openPhone('settings');
$('titleHelp').onclick = () => openPhone('help');

function phoneContent(app, { text, head, button, go, leave, openEmp }) {
  const i = blockId(position()),
    q = quarterAt(i),
    bank = facilities.find(b => b.type === 'bank');
  const spots = landmarks.filter(o => life.street.discoveries.includes('seen-' + o.i));
  const stops = life.street.objects
    .filter(o => o.kind === 'commons' && o.finishedDay != null && life.street.discoveries.includes(o.id))
    .map(o => ({ name: o.label + '　' + areaName(o.i), x: o.x, y: o.y }));
  // Long address books should not repeat a full list of 20 destinations per contact.
  const showStops = makeButton => {
    if (!stops.length) return;
    if (stops.length <= 3) {
      for (const stop of stops) makeButton(stop);
      return;
    }
    const title = '訪れた休憩所（' + stops.length + '）';
    const toggle = button(title + ' を開く', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = title + (open ? ' を閉じる' : ' を開く');
      if (open) {
        list.append(...stops.map(makeButton));
        list.firstChild.focus();
      } else list.replaceChildren();
    });
    toggle.setAttribute('aria-expanded', 'false');
    const list = text('', 'div');
  };
  const refresh = () => phoneScreen(app);
  switch (app) {
    case 'map': {
      head(q.name + ' ・ ' + areaName(i));
      button('全体地図を開く [M]', leave(toggleMap));
      if (waypoint)
        button('案内を終了', () => {
          waypoint = null;
          refresh();
        });
      head('見つけた目印　' + spots.length + ' / ' + landmarks.length);
      for (const o of spots) go(o.name, o);
      if (stops.length && stops.length <= 3) head('訪れた休憩所');
      showStops(o => go(o.name, o));
      head('訪れた街区の施設');
      for (const b of facilities.filter(b => life.visits.includes(blockId(b.door)))) {
        const state = doorState(b);
        go(
          b.name +
            '　' +
            (state.open ? '営業中' : state.label) +
            '　' +
            Math.round(dist(position(), b.door) / 3) +
            'm',
          b.door
        );
      }
      break;
    }
    case 'contacts': {
      const contacts = Object.entries(life.residents).filter(([, r]) => r.contact);
      if (!contacts.length) text('街や店で挨拶したら連絡先を交換できます。 [T]');
      for (const [id, r] of contacts) {
        head(r.name + ' ・ ' + relationship(r));
        const a = contactActor(id);
        const location = a && residentLocation(a);
        const place = a?.role === 'clerk' ? facilities[r.site]?.name : null;
        text(r.job + '　' + (place || quarterAt(location ? blockId(location) : r.block).name));
        if (!a) {
          text(r.dead ? '故人' : '現在連絡が取れません');
          continue;
        }
        if (r.memories.length) text('D' + r.memories[0].day + '　' + r.memories[0].text);
        button(
          '電話する',
          leave(() => openLife('social', a)),
          !!a.panic
        );
        go('現在地を地図に記す', location);
        if (companion() || r.friend < 0 || a.panic) continue;
        const reason = outingLimit(a);
        if (reason) {
          text('「' + reason + '」');
          continue;
        }
        head('待ち合わせに誘う');
        if (!spots.length && !stops.length) text('街で目印や休憩所を見つけると、ここから誘えます。');
        const invite = spot =>
          button(spot.name, () => {
            const target = { x: spot.x, y: spot.y };
            if (!inviteResident(a, target)) return;
            waypoint = { ...target };
            messageFrom(r.name, spot.name + 'で会おう。先に着いたら待ってるね。');
            closePhone();
          });
        for (const spot of spots) invite(spot);
        showStops(invite);
      }
      break;
    }
    case 'messages':
      life.unread = false;
      if (life.offers.length) {
        head('返事待ち');
        for (const o of life.offers) {
          text(o.title + '　D' + (o.due + 1) + 'まで');
          text(o.detail);
          button(
            o.choice + (o.cost ? ' $' + o.cost : ''),
            () => {
              if (o.kind === 'sale' && !confirm(o.title + '　' + o.choice + ' で手放しますか？')) return;
              if (o.cost && !confirm(o.choice + ' に $' + o.cost + ' 支払いますか？')) return;
              resolveOffer(o, true);
              refresh();
            },
            cash < o.cost
          );
          button('見送る', () => {
            resolveOffer(o, false);
            refresh();
          });
        }
      }
      if (careerDef()) {
        head(careerSite().name);
        text(
          shift
            ? shift.label
            : '次の出勤　' + careerTime(Math.max(careerNow(), career.next, progress().nextWork || 0))
        );
        go('職場への案内', careerSite().door);
      }
      if (member >= 0) {
        head(gangs[member].name);
        go(gangTask ? '依頼を確認　拠点へ' : '集会所へ', gangHQ[member]);
      }
      if (!life.offers.length && !careerDef() && member < 0 && !life.inbox?.length)
        text('まだ連絡はありません。勤務先や知り合いからの連絡が届きます。');
      for (const m of life.inbox || []) {
        head(m.name + '　' + careerTime(m.at));
        text(m.body);
        const place = placeByBlock.get(m.place);
        if (place) go(place.name + ' を地図に記す', place);
      }
      break;
    case 'news':
      head(q.name + '　地域通信');
      text(districts[i % 5].special + '　需要指数 ' + demandIndex(i, dayNow()));
      for (const [f, site] of fairSites.entries()) {
        const fair = fairAt(f);
        if (fair) go(site.name + '　' + fairHours(fair), site);
      }
      for (const e of cityEvents) {
        const remaining = e.stage === 'transport' ? '' : '　残り' + Math.ceil(e.remaining) + '秒';
        go(quarterAt(e.block).name + ' ・ ' + e.name + remaining, eventPosition(e));
        const status = incidentStatus(e);
        if (status) text(status);
        else if (needsResponse(e)) {
          if (canReport(e))
            button(responseTeams[e.type].action, () => {
              if (requestResponse(e, p)) closePhone();
            });
          else text('現場に近づくと連絡できます。');
        }
      }
      for (const site of life.street.objects) {
        if (site.kind !== 'commons') continue;
        const plan = renewalPlan(site.i);
        if (!plan && dayNow() - site.finishedDay > 2) continue;
        const date = plan ? 'D' + (plan.day + 1) + ' 完成予定' : 'D' + (site.finishedDay + 1) + ' 完成';
        go(date + '　' + areaName(site.i) + '　' + restAreaName(site.i), site);
      }
      const reports = life.incidents.filter(n => n.outcome || n.id == null).slice(0, 5);
      if (reports.length) head('街の記録');
      for (const report of reports)
        text('D' + (report.day + 1) + '　' + areaName(report.i) + '　' + (report.outcome || report.label));
      for (const item of eventLog) if (!item.eventId) text(item.s);
      button(
        '地区の推移を見る',
        leave(() => openEmp('district'))
      );
      break;
    case 'jobs': {
      if (careerDef()) {
        head(careerDef().name + ' ・ ' + careerSite().name);
        text(
          shift
            ? shift.label + '　終業 ' + careerTime(shift.end)
            : '次の出勤　' + careerTime(Math.max(careerNow(), career.next, progress().nextWork || 0))
        );
        if (shift?.bus && !shift.returning) text(busSchedule(shift));
        go('職場へ', careerSite().door);
      }
      button('応募・出退勤 [J]', leave(careerOpen));
      head('DISPATCH　単発の依頼');
      if (mission) {
        text(mission.name + '　確定 $' + mission.reward);
        text(
          mission.stage === 'pickup'
            ? mission.vehicle
              ? '指定車両に乗車 [F]'
              : '荷物を回収 [E]'
            : mission.vehicle
            ? '指定地点で停止'
            : '荷物を届ける [E]'
        );
        button('依頼先を地図で見る', leave(toggleMap));
        if (waypoint)
          button('今の案内を終了して依頼先を案内', () => {
            waypoint = null;
            closePhone();
          });
      } else {
        text('窓口で受注できます。単価は地域の需要と直近24時間の納品状況で変わります。');
        for (const offer of dispatchOffers()) text(offer.label);
      }
      go('配送窓口へ', facilities.find(b => b.type === 'job').door);
      const receipts = recentDeliveries();
      if (receipts.length) {
        head('直近24時間の入金　$' + receipts.reduce((sum, r) => sum + r.pay, 0));
        for (const r of receipts.slice(0, 3)) text(careerTime(r.at) + '　' + r.name + '　+$' + r.pay);
      }
      if (life.slips?.length) {
        head('給与・利益明細');
        for (const s of life.slips)
          text(
            careerTime(s.at) +
              '　' +
              facilities[s.site].name +
              '　' +
              s.count +
              '件　$' +
              s.pay +
              '　' +
              s.reason
          );
      }
      head('求人　現地で応募');
      for (const c of careers.filter(c => !c.investment))
        for (const site of facilities.filter(b => b.type === c.site)) {
          const d = blockId(site.door);
          text(site.name + '　' + quarterAt(d).name + '　賃金指数 ' + districts[d % 5].wage);
          if (site.type === 'cafe') text(doorState(site).label + '　配膳と片付け。閉店時に精算します。');
          go(c.name + '　基本 $' + c.rate + '/時' + (careerEligible(c) ? '' : '　応募制限あり'), site.door);
        }
      break;
    }
    case 'bank': {
      head('現金 $' + cash + '　預金 $' + life.bank);
      text('事業融資 $' + emp.loan + '　限度額 $' + creditLimit() + '　日次利息 2%');
      text('生活費の未払い $' + career.debt);
      if (!careerAt(bank)) {
        text('入出金・借入・返済は銀行の前か窓口でご利用ください。');
        go(bank.name + ' へ', bank.door);
        break;
      }
      button(
        '預ける $100',
        () => {
          if (pay(100)) life.bank += 100;
          refresh();
        },
        cash < 100
      );
      button(
        '引き出す $100',
        () => {
          if (life.bank >= 100) {
            cash += 100;
            life.bank -= 100;
          }
          refresh();
        },
        life.bank < 100
      );
      const loan = Math.min(500, creditLimit() - emp.loan);
      if (loan > 0)
        button(
          '融資を受ける $' + loan,
          () => {
            if (confirm('日次利息2%で $' + loan + ' 借りますか？')) empLoan(loan);
            refresh();
          },
          !!(emp.defaults || wanted || life.casePoints || career.debt)
        );
      else text('新規の借入には追加の信用が必要です。');
      button(
        '返済 $' + Math.min(100, emp.loan, cash),
        () => {
          empRepay(100);
          refresh();
        },
        !emp.loan || !cash
      );
      break;
    }
    case 'market': {
      marketCars(i, { head, text, go, button, leave, openEmp });
      button(
        '所有車の売却・整備',
        leave(() => openLife('fleet'))
      );
      const home = facilities.find(b => b.type === 'home');
      head(life.home ? '自宅' : '住宅　$1200');
      if (careerAt(home)) {
        if (!life.home)
          button(
            '購入手続き',
            leave(() => openLife())
          );
        else
          button('自宅を売却 $660', () => {
            if (life.home && confirm('自宅を売却して賃貸に戻りますか？')) {
              life.home = 0;
              cash += 660;
              journal('自宅を売却して賃貸に戻った');
              refresh();
            }
          });
      } else go('住宅へ', home.door);
      head('売り出し中の事業');
      facilities.forEach((b, j) => {
        if (!enterpriseTypes[b.type] || empAt(j)) return;
        if (careerAt(b))
          button(
            b.name + ' の取得条件を見る',
            leave(() => openEmp('business'))
          );
        else go(b.name + '　$' + empPrice(j), b.door);
      });
      break;
    }
    case 'business':
      head('純資産 $' + empNet());
      for (const a of emp.assets) {
        head(facilities[a.i].name + '　Lv.' + a.level);
        text(
          'スタッフ ' +
            a.staff +
            '人　士気 ' +
            Math.round(a.morale) +
            '　前日利益 $' +
            a.last +
            '　予測 $' +
            empForecast(a).net
        );
        go('店舗へ', facilities[a.i].door);
      }
      if (!emp.assets.length) button('事業を探す', () => phoneScreen('market'));
      button(
        '雇用・設備・売却 [B]',
        leave(() => openEmp('business'))
      );
      button(
        '相談と営業記録',
        leave(() => openEmp('strategy'))
      );
      break;
    case 'radio':
      head('港の放送局');
      text(weatherReport());
      ['切る', '波止場 FM', '夜勤便 AM'].forEach((name, n) =>
        button((life.street.station === n ? '●　' : '') + name, () => {
          tuneRadio(n);
          refresh();
        })
      );
      text(
        life.street.station
          ? life.street.launch?.playback
            ? life.street.caption
            : radioStory()
          : '放送を選ぶと音楽と街の便りが流れます。'
      );
      launchRadio(text, head, button, go, leave);
      if (!soundEnabled || !masterVolume) text('音量設定で消音中です。');
      break;
  }
}

function messageFrom(name, body, place) {
  life.inbox = [{ name, body, place, at: careerNow() }, ...(life.inbox || [])].slice(0, 18);
  life.unread = true;
  feed(name + ' からメッセージ [P]');
  tone('notice');
}
function radioStory() {
  const phase = Math.floor(time / 26),
    i = blockId(position()),
    station = life.street.station;
  const jam = cars.find(v => v.traffic && v.stopped > 3);
  const fair = life.street.fairs?.find(o => o && careerNow() >= o.opens && careerNow() < o.closes);
  if (fair && phase % 3 === 0) {
    const site = fairSites[fair.f];
    return site.near + 'で' + site.name + 'を開催中。' + fairHours(fair) + '。';
  }
  const topics = [
    eventLog[0]?.s || '旧客船の時計塔、今夜も時を刻みます。',
    jam ? quarterAt(blockId(jam)).name + ' で渋滞。ゆっくりどうぞ。' : '幹線道路は順調に流れています。',
    isEvening() ? '夜更け食堂から、夜勤のみんなに温かい一皿を。' : '潮待ち通りの塩サイダー、好評発売中。',
    'お便り「' + (station === 1 ? '観覧車がまた回る日を待っています」' : '夜の配達にはこの曲がぴったり」'),
    quarterAt(i).name + ' では ' + districts[i % 5].special + ' に注目です。',
    weatherReport()
  ];
  return topics[(phase + station) % topics.length];
}
function phoneTick() {
  const st = life.street;
  if (st.station && !(st.airAt > time)) {
    st.airAt = time + 26;
    st.caption = radioStory();
    tone('discover');
  }
  if (!(st.contactAt > time)) {
    st.contactAt = time + 35;
    const a = people.find(
      a =>
        a.residentId &&
        !a.dead &&
        !a.panic &&
        !a.goHome &&
        companion() !== a &&
        life.residents[a.residentId].contact &&
        life.residents[a.residentId].friend >= 0 &&
        life.residents[a.residentId].wrote !== dayNow()
    );
    if (a) {
      const r = life.residents[a.residentId],
        profile = localById.get(a.residentId);
      r.wrote = dayNow();
      messageFrom(
        r.name,
        profile?.place
          ? isEvening()
            ? profile.night
            : profile.day
          : quarterAt(blockId(a)).name +
              ' にいるよ。' +
              (isEvening() ? '夜の散歩はどう？' : '休憩に付き合わない？')
      );
    }
  }
}

let lastWarning = '';
function urgentDeadline() {
  const now = careerNow(),
    deadlines = [];
  if (shift && (!shift.bus || shift.returning)) {
    const due = shift.returning ? shift.returnDue : shift.due || shift.end;
    if (Number.isFinite(due))
      deadlines.push({
        at: due / 3,
        label: shift.returning ? '車両返却' : shift.label,
        left: (due - now) / 3
      });
  }
  if (gangTask)
    deadlines.push({
      at: Math.round(time + gangTask.remaining),
      label: '組織の依頼',
      left: gangTask.remaining
    });
  const alert = deadlines.filter(d => d.left >= 0 && d.left <= 12).sort((a, b) => a.left - b.left)[0];
  if (!alert) {
    lastWarning = '';
    return '';
  }
  const key = alert.label + alert.at;
  if (mode === 'play' && key !== lastWarning) {
    lastWarning = key;
    tone('notice');
  }
  return alert.label + 'まで ' + Math.ceil(alert.left) + '秒';
}
