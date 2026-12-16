# HARBOR CITY REBUILD 検証ノート

## Phase 0　比較用の現行版

基準は v0.11 統合後の main、コミット `79615cbccd10e3e612075ff34a45c8c6ce9c1dd0`。最新のタイトル画像、HUD、操作ボタンを含む。実行用ファイルを ZIP に保存して展開し、元のページを計測した。Git から同じ比較ビルドを作れる。

```powershell
$ref = Join-Path $env:TEMP 'last-stop-reference'
git archive --format=zip --output="$ref.zip" 79615cb last_stop_city.html js css assets
Expand-Archive -LiteralPath "$ref.zip" -DestinationPath $ref
$env:BROWSER_CHANNEL = 'msedge'
node tests/street-probe.cjs $ref "$ref.png"
node tests/street-probe.cjs . "$ref-current.png"
node --test tests/city.test.cjs
```

Windows、Node 26.14.0、Playwright 1.56.1、ヘッドレス Edge。既存23件成功。シード42で 1280×720、0.02秒刻みの比較を実施した。

- 開始9秒後、パネル、ミニマップ枠、操作案内、通知などの矩形の和集合は画面の約25.14%。4 px 間隔でサンプルした目安で、半透明部分も含む。左上の地図が商店入口を隠し、画面下部では常時操作一覧が乗車案内に重なる。
- 北西街区の歩行可能な点を12 px間隔で調べ、E で選べた対象の種類は入店と組織拠点の2種。会話キーや車両操作はこの数に含めない。一般住民は街区を周回し、固有の立ち寄り先や日常の会話はなかった。
- 開始地点から1秒の徒歩150 px、走行230 px。自家用車は0.8秒の加速後に225 px/s、続く0.5秒の Space 制動後に21 px/s。無操作120秒では故障とひったくりが1件ずつ発生した。
- 比較のため通常進行の操作と計測用の状態設定を区別する。数値や自動操作だけで面白さは判定しない。商店前の発見、寄り道と反応、操作の邪魔をしない表示を次の検証対象とする。
