# LAST STOP — HARBOR CITY

## ファイル構成

- `last_stop_city_v9.html`：ゲーム画面の構造と起動用ページ
- `css/city.css`：画面のスタイル
- `js/city.js`：ゲームの初期化、描画、操作、シミュレーション

`last_stop_city_v9.html` をブラウザーで開くとゲームを起動できます。ファイルを移動・共有する場合は、HTML と `css`・`js` フォルダーの相対的な位置を保ってください。

## v0.9.2 の変更点

- 車両回収の中止・入院・拘禁・車両大破時に指定車両を撤去します。
- 左側のミッション欄と事件欄をクリックするとゲーム画面に入力が届きます。ミニマップ下のボタンは引き続き操作できます。
- タッチ端末や小さい画面では、現在地の勢力と最新の事件1件を表示します。進行中の組織の依頼も確認できます。
- タッチ操作でメニューを開いたとき、同じタップでメニュー内の項目まで選択される問題を修正しました。
- 出勤通知には 660 Hz から 880 Hz に上がる専用チャイムを使います。

## 開発とテスト

ゲーム本体の JavaScript は引き続き `js/city.js` にまとめています。初期化・読み込み・更新・描画などの実行順は、ファイル冒頭の `onInit`・`onLoad`・`onUpdate`・`onRender` などの配列で指定します。`onKey` と `onInteract` では、入力を処理した関数が `true` を返すと後続の処理を止めます。

自動テストは Node.js と Playwright を使います。ゲームを遊ぶだけならインストールは不要です。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test tests/city.test.cjs
```

インストール済みの Microsoft Edge を使う場合は、Chromium のインストールを省略し、環境変数 `BROWSER_CHANNEL` に `msedge` を指定してテストを実行できます。
