'use strict';
// Export two self-contained, offline participant builds. Don't alter the player's game or save.
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname, '..');
function git(...args) {
  return execFileSync('git', args, { cwd: repo, maxBuffer: 24 * 1024 * 1024 });
}
const output = path.join(repo, '.playtest');
const study = fs.readFileSync(path.join(__dirname, 'observe.js'), 'utf8');
const versions = ['79615cb', process.argv[2] || 'HEAD'];
const ids = versions.map(ref =>
  ref === '--worktree'
    ? ref
    : git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
        .toString()
        .trim()
);
for (const [index, ref] of ids.entries()) {
  const dest = path.join(output, index ? 'B' : 'A');
  const fromDisk = ref === '--worktree';
  const hash = fromDisk ? createHash('sha256') : null;
  const list = fromDisk
    ? ['ls-files', '-z', '--cached', '--others', '--exclude-standard']
    : ['ls-tree', '-r', '--name-only', '-z', ref];
  const files = git(...list, '--', 'js', 'css', 'assets', 'last_stop_city.html')
    .toString()
    .split('\0')
    .filter(Boolean)
    .sort();
  for (const name of files) {
    if (
      !/^(?:last_stop_city\.html|(?:js|css|assets)\/[\w.-]+\.(?:js|css|png|svg|jpg|webp|woff2))$/.test(name)
    )
      throw Error(name);
    const out = path.join(dest, name);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let src;
    if (fromDisk) {
      const file = path.join(repo, name);
      if (!fs.lstatSync(file).isFile()) throw Error(name);
      src = fs.readFileSync(file);
      hash.update(name + '\0' + src.length + '\0').update(src);
    } else src = git('show', ref + ':' + name);
    if (name.endsWith('.js')) src = src.toString().replace(/\blocalStorage\b/g, 'sessionStore');
    if (name.endsWith('.html'))
      src = src
        .toString()
        .replace(
          '<head>',
          '<head><script>const sessionStore = new class extends Map {getItem(k){return this.get(k)??null} setItem(k,v){this.set(k,String(v))} removeItem(k){this.delete(k)}}();</script>'
        )
        .replace('</body>', '<script src="observe.js"></script></body>');
    fs.writeFileSync(out, src);
  }
  if (fromDisk) ids[index] = 'worktree-' + hash.digest('hex');
  fs.writeFileSync(
    path.join(dest, 'observe.js'),
    study.replace('BUILD_ID', ids[index]).replace('BUILD_VARIANT', index ? 'B' : 'A')
  );
}
fs.mkdirSync(output, { recursive: true });
const summary = fs.readFileSync(path.join(__dirname, 'study-summary.html'), 'utf8');
fs.writeFileSync(
  path.join(output, 'summary.html'),
  summary.replace('REVISION_A', ids[0]).replace('REVISION_B', ids[1])
);
fs.writeFileSync(
  path.join(output, 'index.html'),
  String.raw`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Harbor City · 自由プレイ</title>
<style>
body{background:#14282d;color:#f7edd3;font:17px/1.85 system-ui,sans-serif;max-width:36em;margin:12vh auto;padding:0 6vw}
h1{line-height:1.3}small{letter-spacing:.15em;color:#c6dcb8}a{display:inline-block;margin:.8em 1em 0 0;padding:.5em 1.5em;border-radius:8px;background:#f0c371;color:#152b31;text-decoration:none;font-weight:bold}
</style><small>HARBOR CITY</small><h1>自由に過ごしてみてください。</h1>
<p>目標はありません。最初に指定された方から、1回15分を目安に試してください。遊び方は自由です。途中でも F2 キーか、一時停止中またはタッチ端末に表示される終了ボタンから感想を記入できます。</p>
<p>参加は任意です。訪れた街区の順序、立ち寄った施設、行動の種類と回数をこのページのメモリ内に記録します。氏名やキー入力の内容は記録しません。終了時に自分で保存した場合のみ、回答を含むファイルが残ります。外部への送信はありません。</p>
<p>各回は新しい街で始まり、ゲームのセーブには影響しません。1回目の感想画面で「続けて」を選ぶと、もう一方を遊べます。保存ファイルには2回を照合するためのランダムな番号とプレイ順を含めます。別の人が遊ぶときはこの画面から始めてください。</p>
<a href="A/last_stop_city.html">A を遊ぶ</a><a href="B/last_stop_city.html">B を遊ぶ</a>
</html>`
);
console.log(path.join(output, 'index.html'), ids);
