'use strict';
// Run after node tests/build-playtest.cjs. Check only the instrumentation with synthetic input.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const index = pathToFileURL(resolve(__dirname, '../.playtest/index.html')).href;
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
});
after(async () => browser?.close());

for (const version of ['A', 'B'])
  test(version + ' の任意回答と通常セーブを分離する', async t => {
    const mobile = version === 'B';
    const page = await browser.newPage({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', request => {
      if (/^https?:/.test(request.url())) errors.push(request.url());
    });
    t.after(async () => {
      await page.close();
      assert.deepEqual(errors, []);
    });
    await page.addInitScript(() => localStorage.setItem('laststop-city-v2', 'isolated-test'));
    page.setDefaultTimeout(8000);
    await page.goto(index);
    await page.getByRole('link', { name: version + ' を遊ぶ' }).click();
    await page.locator('#start').click();
    await page.keyboard.press('f');
    await page.waitForFunction(() => cityDebug.mode === 'play' && time > 0.35);
    await page.keyboard.press('k');
    await page.keyboard.press('f');
    if (mobile) {
      await page.locator('#phoneButton').tap();
      await page.getByText('RADIO', { exact: true }).tap();
      await page.waitForTimeout(240);
      await page.locator('#phoneClose').tap();
    }
    await page.evaluate(isNew => {
      const e = spawnCityEvent(isNew ? 'breakdown' : 'aid', 6);
      e.nextWitness = time + 10;
      p.x = e.victim.x + 12;
      p.y = e.victim.y;
      if (isNew) requestResponse(spawnCityEvent('aid', 19), people[0]);
    }, mobile);
    if (mobile) {
      await page.locator('#phoneButton').tap();
      await page.getByText('CITY NEWS', { exact: true }).tap();
      await page.getByText('ロードサービスを呼ぶ', { exact: true }).tap();
      await page.waitForTimeout(250);
    }
    await page.keyboard.press('e');
    await page.waitForFunction(() => eventStats.helped === 1);
    const hasChats = await page.evaluate(() => typeof startChat === 'function');
    if (hasChats) {
      await page.evaluate(() => {
        // Two groups are talking. Only the one we actually join should count.
        for (const [i, a] of people.slice(4, 8).entries()) {
          endChat(a);
          Object.assign(a, { x: 855 + i * 46, y: 504, attention: null, panic: 0, lookUntil: 0 });
        }
        p.x = 923;
        p.y = 528;
        startChat(people[5], people[6], 1);
        startChat(people[4], people[7], 1);
        openLife('social', people[5]);
      });
      await page.getByRole('button', { name: '立ち話に加わる' }).tap();
      await page.locator('#lifeClose').tap();
    }
    const hasGuide = await page.evaluate(() => typeof guideStep === 'function');
    if (hasGuide) {
      await page.evaluate(() => {
        const a = contactActor('street-0');
        Object.assign(a, { x: 274, y: 502, attention: null, panic: 0 });
        Object.assign(p, gangHQ[0]);
        gangOpen(0);
      });
      await page.getByRole('button', { name: /陸 に紹介を頼む/ }).tap();
      await page.getByRole('button', { name: /波止場キャッチ へ案内/ }).tap();
      await page.waitForTimeout(250);
      await page.evaluate(() => groupCommand('return'));
    }
    const hasKite = await page.evaluate(() => typeof takeKite === 'function');
    if (hasKite) {
      await page.evaluate(() => {
        time = 24;
        Object.assign(p, kiteLamp);
        interact();
      });
      await page.waitForTimeout(230);
      assert.ok(await page.evaluate(() => p.kite.snagged));
      await page.evaluate(() => {
        p.y += 85;
        kiteTick(0.04);
      });
    }
    await page.waitForTimeout(220);
    if (mobile) await page.getByRole('button', { name: /終了して.*感想を書く/ }).tap();
    else await page.keyboard.press('F2');
    await page.locator('#experience').waitFor();
    await page.locator('textarea').first().fill('自動動作確認用');
    await page.locator('select').first().selectOption('4');
    const received = page.waitForEvent('download');
    await page.locator('#experience button').click();
    const download = await received;
    const data = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
    assert.equal(data.answers.length, 8);
    assert.equal(data.answers[0][1], '自動動作確認用');
    assert.equal(data.ratings.length, 7);
    assert.equal(data.ratings[0][1], '4');
    assert.equal(data.actions.ride, 1);
    if (mobile) assert.equal(data.actions['app-radio'], 1);
    assert.equal(data.actions['incident-call'] || 0, mobile ? 1 : 0);
    assert.equal(data.actions['direct-help'], 1);
    assert.equal(data.actions['street-chat'] || 0, hasChats ? 1 : 0);
    assert.equal(data.actions['kite-flight'] || 0, hasKite ? 1 : 0);
    assert.equal(data.actions['wheel-lights'] || 0, 0);
    assert.equal(data.actions['guided-walk'] || 0, hasGuide ? 1 : 0);
    assert.match(data.revision, mobile ? /^(?:[0-9a-f]{40}|worktree-[0-9a-f]{64})$/ : /^[0-9a-f]{40}$/);
    assert.match(data.pair, /^[0-9a-f]{16}$/);
    assert.equal(data.round, 1);
    assert.equal(data.version, version);
    const build = data.revision.replace(/^worktree-/, '').slice(0, 7);
    assert.equal(download.suggestedFilename(), ['harbor', data.pair, 1, version, build].join('-') + '.json');
    const other = mobile ? 'A' : 'B';
    await page.getByRole('link', { name: '続けて ' + other + ' を遊ぶ' }).click();
    await page.locator('#start').click();
    await page.waitForFunction(() => cityDebug.mode === 'play' && time > 0.35);
    await page.keyboard.press('F2');
    await page.locator('#experience').waitFor();
    assert.equal(await page.getByRole('link', { name: /続けて/ }).count(), 0);
    assert.equal(await page.locator('textarea').first().inputValue(), '');
    const second = page.waitForEvent('download');
    await page.locator('#experience button').click();
    const next = JSON.parse(await fs.readFile(await (await second).path(), 'utf8'));
    assert.deepEqual([next.pair, next.round, next.version], [data.pair, 2, other]);
    assert.notEqual(next.revision, data.revision);
    await page.getByRole('link', { name: '選択画面に戻る' }).click();
    await page.getByRole('link', { name: version + ' を遊ぶ' }).click();
    await page.locator('#start').click();
    await page.waitForFunction(() => cityDebug.mode === 'play' && time > 0.35);
    await page.keyboard.press('F2');
    assert.notEqual(
      await page.locator('#experience a').first().getAttribute('href'),
      '../' + other + '/last_stop_city.html#pair-' + data.pair + '-' + version
    );
    assert.equal(await page.evaluate(() => localStorage.getItem('laststop-city-v2')), 'isolated-test');
  });

test('縦横の小画面でも A・B とも終了ボタンが移動・操作ボタンや案内を隠さない', async t => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true });
  t.after(() => page.close());
  for (const version of ['A', 'B']) {
    await page.goto(index);
    await page.getByRole('link', { name: version + ' を遊ぶ' }).click();
    await page.locator('#start').tap();
    await page.locator('#finishStudy').waitFor();
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [568, 320],
      [844, 390]
    ]) {
      await page.setViewportSize({ width, height });
      const covered = await page.evaluate(() => {
        const end = document.getElementById('finishStudy');
        const a = end.getBoundingClientRect();
        const overlaps = [...document.querySelectorAll('#touch button,#stick,#prompt,#streetStatus')].filter(
          el => {
            const b = el.getBoundingClientRect();
            return b.width && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          }
        );
        return [overlaps.map(el => el.id || el.textContent), end.scrollWidth <= end.clientWidth + 1];
      });
      assert.deepEqual(covered, [[], true], version + ' at ' + width);
    }
  }
});

test('比較集計は同一番号の両版を照合し、途中終了・重複・版違い・未回答を区別する', async t => {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(new URL('summary.html', index).href);
  const { versions, labels } = await page.evaluate(() => ({ versions: builds, labels: fields }));
  const file = (id, version, round, extra = {}) => ({
    name: 'test-' + id + '-' + version + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        pair: String(id).padStart(16, '0'),
        version,
        revision: versions[version],
        round,
        answers: Array.from({ length: 8 }, () => ['動作確認', '<img src="https://example.invalid">']),
        ratings: labels.map((title, i) => [
          title,
          i === 0
            ? version === 'B'
              ? '4'
              : '2'
            : i === 1
            ? ''
            : i === 2
            ? version === 'B'
              ? '2'
              : '3'
            : '3'
        ]),
        totalSeconds: 900,
        ...extra
      })
    )
  });
  const select = page.locator('#files');
  await select.setInputFiles([
    file(1, 'A', 1),
    file(1, 'B', 2),
    file(2, 'B', 1),
    file(2, 'A', 2),
    file(3, 'A', 2, { totalSeconds: 899 }),
    file(3, 'B', 1),
    file(4, 'A', 1),
    file(4, 'A', 1),
    file(4, 'B', 2),
    file(5, 'B', 2),
    file(6, 'B', 1, { revision: 'different' }),
    file(7, 'A', 2),
    file(7, 'B', 2),
    { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{') }
  ]);
  await page.locator('table').waitFor();
  const summary = await page.locator('main').innerText();
  assert.match(summary, /両方を15分遊んだ組\s+2組/);
  assert.match(summary, /A → B\s+1組.*B → A\s+1組.*途中終了\s+1組/);
  assert.match(summary, /不整合）\s+3件.*読込エラー\s+2ファイル/);
  assert.equal(await page.locator('details').count(), 3);
  assert.equal(await page.locator('img').count(), 0);
  const cells = await page.locator('tr').evaluateAll(rows =>
    rows.slice(1, 5).map(row =>
      Array.from(row.cells)
        .slice(1)
        .map(c => Number(c.textContent))
    )
  );
  assert.deepEqual(cells, [
    [2, 0, 0, 0],
    [0, 0, 0, 2],
    [0, 0, 2, 0],
    [0, 2, 0, 0]
  ]);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await select.setInputFiles(file(1, 'A', 1));
  await page.getByRole('heading', { name: /両方を15分遊んだ組\s+0組/ }).waitFor();
  assert.equal(await page.locator('details,table').count(), 0);
});

test('開始前・ポーズ・非表示の時間を除き、両版とも自由行動15分で回答画面が開く', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  // Step the study clock independently of rendering and in-game time.
  await page.addInitScript(() => {
    let now = 0,
      hidden = false,
      sample;
    window.requestAnimationFrame = () => 0;
    window.setInterval = (fn, ms) => {
      if (ms === 100) sample = fn;
      return 0;
    };
    performance.now = () => now;
    Object.defineProperty(document, 'hidden', { get: () => hidden });
    window.studyTicks = (ticks, background = false) => {
      hidden = background;
      for (let i = 0; i < ticks; i++) {
        now += 100;
        sample();
      }
    };
  });
  for (const version of ['A', 'B']) {
    await page.goto(new URL(version + '/last_stop_city.html', index).href);
    await page.evaluate(() => studyTicks(300));
    await page.keyboard.press('Enter');
    await page.evaluate(() => studyTicks(4500));
    await page.keyboard.press('Escape');
    assert.equal(
      await page.evaluate(() => {
        studyTicks(300);
        return mode;
      }),
      'pause'
    );
    await page.keyboard.press('Escape');
    assert.equal(
      await page.evaluate(() => {
        studyTicks(300, true);
        studyTicks(4499);
        return mode;
      }),
      'play'
    );
    await page.evaluate(() => studyTicks(1));
    assert.equal(await page.locator('#experience[open]').count(), 1);
    const done = page.waitForEvent('download');
    await page.locator('#experience button').click();
    const data = JSON.parse(await fs.readFile(await (await done).path(), 'utf8'));
    assert.equal(data.totalSeconds, 900);
  }
});
