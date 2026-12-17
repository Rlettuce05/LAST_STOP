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
    await page.waitForTimeout(220);
    if (mobile) await page.getByText('終了して感想を書く').tap();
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
    assert.match(data.revision, /^[0-9a-f]{40}$/);
    assert.equal(await page.evaluate(() => localStorage.getItem('laststop-city-v2')), 'isolated-test');
  });
