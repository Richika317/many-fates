# メニーフェイツ 第1段階（オフライン対戦の核） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 1台のPCで、アストラル対エルフィンが床3枚のステージで1試合を最後まで戦える版を、URLを開くだけで遊べる形で出す。

**Architecture:** 対戦の計算（`js/sim/`）は整数だけで動く純関数 `step(state, inputs)` で、Three.js にも DOM にも触れない。見た目（`js/view/`）は毎フレーム `state` を読んでポーズ・エフェクト・HUD を描くだけで、計算に書き込まない。`js/app/` が入力を集め、60fps 固定刻みで `step` を回す。第3段階の巻き戻し通信をこの上にそのまま載せる。

**Tech Stack:** 素の JavaScript（ES modules、ビルドなし）、Three.js（10の試練の `lib/three.js` をコピー）、テストは `node --test`、公開は GitHub Pages。

**Spec:** `docs/superpowers/specs/2026-12-29-many-fates-design.md`

## Global Constraints

- ビルド工程なし。`index.html` を静的配信すれば動くこと。`three` は importmap で `./lib/three.js`。
- `js/sim/` 配下は整数演算のみ。`Math.sin` `Math.cos` `Math.tan` `Math.atan2` `Math.pow` `Math.exp` `Math.log` `Math.random` `Date` `performance` を使わない。割り算は `Math.trunc(a / b)` に限る。
- `js/sim/` は `three`、DOM、`js/view/`、`js/app/` を import しない。
- 1秒 = 60 フレーム固定。制限時間 8 分 = 28800 フレーム。ストックは 2 か 3。
- 距離の単位は 1 ワールド単位 = 1000（整数）。速度は 単位/フレーム。ダメージ％は 0.1％ 単位の整数（`dmg` 1000 = 100.0％）。
- `state` は JSON にできる素のオブジェクト（数値、配列、文字列、真偽値のみ。関数・クラス・`Map`・`undefined` を入れない）。
- 10の試練から持ってくるファイルは `js/ra/` と `lib/` `models/` `audio/` に無改造でコピーする。改造が要るときは `js/view/` 側で包む。
- 画面の文言は日本語。ゲーム名「メニーフェイツ」、ステージ名「天空の祭壇」。他作品の名前・キャラ・ステージの見た目・音楽・ロゴを入れない。
- コミットは 1 タスク 1 回以上。メッセージは日本語。

## Review Focus

1. タブを裏に回して戻したとき: たまった時間ぶん何百フレームも一気に進めない。1回の描画で進めるのは最大 5 フレーム、残りは捨てる（Task 8 にテスト）。
2. 左右同時押し・上下同時押し: 後から押した方を優先せず、打ち消して中立にする。全員同じ規則（Task 2 にテスト）。
3. 同じフレームに複数人が最後のストックを失う、または時間切れと撃墜が同時: 引き分け・時間切れ規則どおりに決着し、試合が止まらない（Task 6 にテスト）。
4. コントローラーが試合中に抜ける: その人の入力を中立にして一時停止画面を出す。クラッシュしない（Task 8 に手順確認）。
5. モデルの読み込み失敗（回線切れ）: 無限に待たず、再読み込みボタンつきの文言を出す（Task 7 に手順確認）。

---

## File Structure

| ファイル | 責任 |
| --- | --- |
| `index.html` | canvas、HUD、メニューの DOM と CSS、importmap |
| `lib/**` `models/**` `audio/**` `js/ra/**` | 10の試練からのコピー（無改造） |
| `js/sim/fix.js` | 整数ヘルパー、三角関数表 |
| `js/sim/input.js` | 入力 1 フレーム分を 1 つの整数に詰める/ほどく |
| `js/sim/stage.js` | ステージの形のデータ |
| `js/sim/chars.js` | キャラごとの基本性能（歩き速度、重さなど） |
| `js/sim/moves.js` | 技データ（全体フレーム、判定の円、威力） |
| `js/sim/fighter.js` | ファイター 1 体の状態遷移と移動 |
| `js/sim/combat.js` | 当たり判定、ダメージ、吹っ飛び、ヒットストップ |
| `js/sim/match.js` | 試合の生成、`step`、撃墜と復帰、勝敗、ハッシュ |
| `js/view/scene.js` | レンダラー、ライト、カメラの寄り引き |
| `js/view/stageview.js` | ステージの見た目 |
| `js/view/poses.js` | 技ごとのポーズ（関節角）の追加分 |
| `js/view/fighterview.js` | モデル読み込み、`state` → ポーズと向き |
| `js/view/fxview.js` | 計算が出したイベント → エフェクトと音（二重再生防止） |
| `js/view/hud.js` | ％、ストック、タイマー、結果表示 |
| `js/app/controls.js` | キーボードとコントローラー → 入力整数 |
| `js/app/loop.js` | 固定刻みのループ |
| `js/app/main.js` | メニュー、試合の開始と終了 |
| `tests/*.test.js` | `node --test` 用 |

---

### Task 1: 土台と部品のコピー

**Files:**
- Create: `index.html`, `package.json`, `README.md`, `.nojekyll`, `tests/sim-purity.test.js`
- Copy from `rogue-ascent-10trials`: `lib/**` → `lib/`、`js/{cel,look,cape,girl,karui,rig,motion,fx,ice,thunder,hikari,audio}.js` → `js/ra/`、`models/{astral_lite,elfin_lite,astral_sword,elfin_staff}.glb` と `models/{astral,elfin}_{battle,blink,shout,hurt}.png` → `models/`

**Interfaces:**
- Produces: `npm test` = `node --test tests/`。`js/ra/*.js` は元の相対 import（`../lib/…`、`'three'`）のまま動く配置。

- [ ] **Step 1:** `package.json` を `{"type":"module","scripts":{"test":"node --test tests/"}}` で作る。
- [ ] **Step 2:** 上の一覧をコピーする。`js/ra/` 内の import を grep し、足りないファイルがあれば同じく無改造でコピーする。
- [ ] **Step 3:** `tests/sim-purity.test.js` を書く。`js/sim/` の全 `.js` を読み、Global Constraints の禁止語（`Math.sin` など 10 語）と `from 'three'`、`document`、`window` が 1 つも無いことを assert する。ファイルが 0 個でも通ること。
- [ ] **Step 4:** `index.html` に `<canvas id="cv">`、importmap（`three` → `./lib/three.js`）、`<script type="module" src="./js/app/main.js">` を置く。
- [ ] **Step 5:** `npm test` → PASS。コミット「土台と10の試練の部品を追加」。

### Task 2: 整数ヘルパーと入力

**Files:**
- Create: `js/sim/fix.js`, `js/sim/input.js`
- Test: `tests/fix.test.js`, `tests/input.test.js`

**Interfaces:**
- Produces（`fix.js`）: `UNIT = 1000`、`div(a, b): int`（0 方向へ切り捨て）、`clamp(v, lo, hi)`、`sign(v)`、`cosd(deg): int` と `sind(deg): int`（整数の度 → 1024 倍の整数。0〜360、表引き）、`isqrt(n): int`。
- Produces（`input.js`）: ビット定数 `LEFT RIGHT UP DOWN ATTACK SPECIAL JUMP SHIELD GRAB`、スマッシュ方向 `C_LEFT C_RIGHT C_UP C_DOWN`、`pack({x, y, attack, special, jump, shield, grab, cx, cy}): int`（`x` `y` `cx` `cy` は -1/0/1）、`unpack(int)`、`pressed(now, prev, bit): boolean`。

- [ ] **Step 1: 失敗するテストを書く**

```js
// tests/fix.test.js
assert.equal(div(7, 2), 3); assert.equal(div(-7, 2), -3);
assert.equal(cosd(0), 1024); assert.equal(sind(90), 1024); assert.equal(cosd(180), -1024);
assert.equal(sind(30), 512); assert.equal(cosd(60), 512); assert.equal(sind(270), -1024);
assert.equal(isqrt(1000000), 1000); assert.equal(isqrt(2), 1);
// tests/input.test.js
const i = pack({x: -1, y: 0, attack: true, special: false, jump: true, shield: false, grab: false, cx: 0, cy: 1});
assert.deepEqual(unpack(i), {x: -1, y: 0, attack: true, special: false, jump: true, shield: false, grab: false, cx: 0, cy: 1});
assert.equal(unpack(LEFT | RIGHT).x, 0);          // 左右同時は中立
assert.equal(unpack(UP | DOWN).y, 0);             // 上下同時は中立
assert.equal(pressed(ATTACK, 0, ATTACK), true); assert.equal(pressed(ATTACK, ATTACK, ATTACK), false);
```

- [ ] **Step 2:** `npm test` → FAIL（モジュールなし）。
- [ ] **Step 3:** 実装する。三角関数表は 0〜90 度の 91 個の整数をファイルに直書きする（実行時に `Math.sin` で作らない）。
- [ ] **Step 4:** `npm test` → PASS。コミット。

### Task 3: ステージとキャラの基本データ

**Files:**
- Create: `js/sim/stage.js`, `js/sim/chars.js`
- Test: `tests/data.test.js`

**Interfaces:**
- Produces（`stage.js`）: `STAGES.altar = {id: 'altar', name: '天空の祭壇', ground: {x0: -9000, x1: 9000, y: 0}, platforms: [{x0: -6500, x1: -2500, y: 2600}, {x0: 2500, x1: 6500, y: 2600}, {x0: -2000, x1: 2000, y: 5000}], blast: {x0: -24000, x1: 24000, y0: -11000, y1: 19000}, spawns: [{x: -4500, y: 0}, {x: 4500, y: 0}, {x: -1500, y: 0}, {x: 1500, y: 0}], respawn: {x: 0, y: 8500}}`。
- Produces（`chars.js`）: `CHARS.astral` と `CHARS.elfin`。キー: `walk dash airSpeed airAccel jumpSquat jumpV shortV airJumpV gravity fallMax fastFall weight height width friction`。初期値は下の表。

| | walk | dash | airSpeed | airAccel | jumpSquat | jumpV | shortV | airJumpV | gravity | fallMax | fastFall | weight | height | width |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| astral | 110 | 205 | 125 | 9 | 4 | 330 | 205 | 310 | 15 | 220 | 350 | 100 | 1700 | 420 |
| elfin | 100 | 185 | 135 | 11 | 4 | 345 | 215 | 330 | 12 | 185 | 300 | 86 | 1650 | 400 |

- [ ] **Step 1:** テスト: 2 キャラが全キーを整数で持つ／足場はすべて `blast` の内側／`spawns` が 4 つで地面の範囲内。
- [ ] **Step 2:** FAIL を確認 → データを書く → PASS → コミット。

### Task 4: ファイターの移動

**Files:**
- Create: `js/sim/fighter.js`
- Test: `tests/move.test.js`

**Interfaces:**
- Consumes: `fix.js`、`input.js`、`STAGES`、`CHARS`。
- Produces: `newFighter(slot, charId, spawn, stocks): Fighter`、`stepMovement(f, inp, prevInp, stage): void`。
- `Fighter` のキー: `slot char x y vx vy face(1|-1) ground(bool) plat(-1=地面, 0..=足場番号, -2=空中) st(状態名) t(状態の経過フレーム) jumps dmg stocks inv(無敵残り) hitlag hitstun move(技ID|'') hitIds(当てた相手の配列) gauge dropT lastInp`。
- 状態名（この段階）: `idle walk dash jumpsquat air land attack hitstun tumble dead respawn`。

- [ ] **Step 1: 失敗するテストを書く**（`run(f, n, inp)` は n フレーム進める補助）

```js
// 歩き: 右を60フレーム押すと x が増え、速度は walk を超えない
// ジャンプ: jumpSquat フレーム後に離陸、頂点を過ぎて同じ地面に着地し st が 'land' → 'idle'
// 小ジャンプ: 離陸前にジャンプを離すと最高到達点が大ジャンプより低い
// 空中ジャンプ: 空中で1回だけ出る（jumps が 0 になり2回目は出ない）、着地で回復
// 急降下: 落下中に下を弾く（前フレームは下なし）と vy = -fastFall
// すり抜け床: 下から通り抜け、上から着地し、床の上で下を弾くと降りる
// 端: 地面の端から歩いて出ると st が 'air' になる
// 同じ入力列を2回流すと JSON.stringify(f) が一致する
```

- [ ] **Step 2:** FAIL → 実装 → PASS → コミット。地上判定は「前フレームの足元 y ≥ 床 y かつ 今フレームの足元 y ≤ 床 y かつ vy ≤ 0」で行う。

### Task 5: 技データと攻撃

**Files:**
- Create: `js/sim/moves.js`
- Modify: `js/sim/fighter.js`（`attack` 状態の開始と終了）
- Test: `tests/moves.test.js`

**Interfaces:**
- Produces: `MOVES[charId][moveId] = {total, hits: [{f0, f1, x, y, r, dmg, angle, kb, kbg, lag}], landLag?, charge?: {from, max}, cancel?: {f, to}}`。`x y r` はキャラ基準（前方が +x、足元が y=0）の 1000 単位。`dmg` は 0.1％ 単位。`angle` は度（相手を前方へ飛ばす向きが 0〜90）。
- 技ID（この段階、各キャラ 15 個）: `jab1 jab2 jab3 dash ftilt utilt dtilt fsmash usmash dsmash nair fair bair uair dair`。
- Produces: `pickMove(f, inp, prevInp): moveId | ''`（入力と状態から出す技を決める）。スマッシュは「スマッシュ方向入力」または「方向を弾いた同じフレーム〜3フレーム以内に攻撃」。
- 初期の数値方針: 弱は発生 3〜5F・3％前後、強は 7〜9F・7〜10％、スマッシュは 14〜20F・14〜19％（ため最大 60F で 1.4 倍）、空中は 6〜12F・6〜13％。アストラルは判定が長く遅い、エルフィンは判定が短く速い。

- [ ] **Step 1:** テスト: 2 キャラが 15 技すべてを持つ／全 `hits` で `0 ≤ f0 ≤ f1 < total`、`r > 0`、`dmg > 0`、`0 ≤ angle ≤ 360`／地上で攻撃を押すと `jab1`、弱の `cancel.f` 以降に再度押すと `jab2`／空中で前＋攻撃は `fair`、向きの逆は `bair`／スマッシュ方向入力で `fsmash`、攻撃を押し続けると `charge.max` までため、離すと出る／空中攻撃中に着地すると `landLag` フレームの `land`。
- [ ] **Step 2:** FAIL → 実装 → PASS → コミット。

### Task 6: 当たり判定・吹っ飛び・試合の進行

**Files:**
- Create: `js/sim/combat.js`, `js/sim/match.js`
- Test: `tests/combat.test.js`, `tests/match.test.js`, `tests/determinism.test.js`

**Interfaces:**
- Produces（`combat.js`）: `resolveHits(state): void`、`knockback(dmgAfter, weight, hit, chargeMul): int`。
- 吹っ飛びの式（整数）: `kb = hit.kb + div(div(dmgAfter * hit.dmg, 100) * hit.kbg * 200, (weight + 100) * 100)`。速度は `v = kb * 30 / 1000` 単位/フレームを `cosd` `sind` で分ける。ひるみフレーム `hitstun = div(kb * 4, 10)`。`kb ≥ 800` で `tumble`。ヒットストップ `hit.lag`（既定 `4 + div(hit.dmg, 30)`）は当てた側と受けた側の両方に入る。
- やられ判定はキャラの胴の円 1 つ（中心 `y = height / 2`、半径 `width`）。同じ技の同じ発生では 1 人に 1 回だけ当たる。
- Produces（`match.js`）: `createMatch({stage: 'altar', stocks: 2 | 3, players: [{char}]}): State`、`step(state, inputs: int[]): State`（引数を書き換えず新しい状態を返す）、`clone(state)`、`hash(state): int`（32bit）、`result(state): null | {type: 'win', slot} | {type: 'draw'}`。
- `State` のキー: `frame`、`timer`（28800 から減る）、`stageId`、`fighters[]`、`events[]`（そのフレームに起きたこと: `{k: 'hit' | 'ko' | 'land' | 'jump', slot, x, y, v}`。毎フレーム空にしてから積む）、`over`（決着後は true）。
- 撃墜: `blast` の外に出たら `stocks - 1`、`dmg = 0`、`gauge = 0`。残っていれば 60F 後に `respawn` 位置へ、無敵 120F。
- 決着: 残り 1 人になったらその人の勝ち。同じフレームに全員が落ちたら引き分け。`timer` が 0 になったら、ストック最多 → 同数は `dmg` 最小 → それも同じなら引き分け。

- [ ] **Step 1: 失敗するテストを書く**

```js
// combat: 当たる距離で jab1 を出すと相手の dmg が技の dmg だけ増え、両者に hitlag が入る
// combat: 同じ技を 0％ と 150％ の相手に当てると、150％ の方が kb が大きい
// combat: 軽いキャラ(weight 86)の方が同条件で kb が大きい
// combat: 無敵中(inv > 0)の相手には当たらない
// match: 相手を blast の外へ置くと次の step で stocks が 1 減り dmg と gauge が 0
// match: stocks 2 で2回撃墜すると result が {type:'win', slot: 0}
// match: 2人が同フレームに最後のストックを失うと {type:'draw'}
// match: timer を 1 にして step すると、ストック差 → ％差 → 引き分けの順で決まる（3通り）
// match: timer 残り 1 のフレームで最後の撃墜が起きたら、撃墜による勝ちを優先する
// determinism: 種つきの擬似乱数で作った 3600 フレーム分の入力を2回流し、毎フレーム hash が一致
// determinism: 同じ入力で、60 フレームごとに 8 フレーム前の clone から流し直しても最終 hash が一致
// determinism: step は引数の state を書き換えない（JSON 文字列が呼ぶ前後で同じ）
```

- [ ] **Step 2:** FAIL → 実装 → PASS → コミット。

### Task 7: 見た目（ステージ、キャラ、カメラ）

**Files:**
- Create: `js/view/scene.js`, `js/view/stageview.js`, `js/view/poses.js`, `js/view/fighterview.js`, `js/view/fxview.js`
- Test: `tests/poses.test.js`

**Interfaces:**
- Consumes: `js/ra/girl.js` の `makeGirl(id, lite=true)`、`js/ra/rig.js` の `Rig`、`js/ra/motion.js` の `SWORD` `STAFF`、`js/ra/fx.js` の `FX`。
- Produces: `createScene(canvas): {scene, camera, render(), resize()}`、`buildStage(scene, stageData)`、`class FighterView { static async create(scene, charId, slot); sync(fighter, dt) }`、`class FxView { constructor(scene); consume(state) }`、`frameCamera(camera, fighters, stage, dt)`。
- 座標の対応: 計算の `(x, y)` → Three.js の `(x / 1000, y / 1000, 0)`。キャラは `face` に応じて ±90 度を向く。カメラは +Z 側から見る。
- `poses.js`: `POSE_OF[charId][moveId] = [{until: フレーム, pose: 'ポーズ名'}]`。10の試練の既存ポーズ（`a1w a1s a1f a2w a2s a2f a3w a3s` など）を弱・強・スマッシュに当て、空中攻撃 5 種とダッシュ攻撃のポーズを同じ書式で新しく書く。
- `FxView.consume` は `state.frame` と `events` の添字で「再生済み」を覚え、巻き戻しで同じイベントが再度来ても鳴らさない。

- [ ] **Step 1:** テスト（node で動く部分だけ）: `POSE_OF` が 2 キャラ × 15 技すべてを持つ／各技の最後の `until` が `MOVES` の `total` 以上／参照するポーズ名が `SWORD` `STAFF` か `poses.js` の追加分に存在する。
- [ ] **Step 2:** FAIL → 実装 → PASS。
- [ ] **Step 3: ブラウザで確認。** `python3 -m http.server 8000` で開き、(a) 2 体が床 3 枚のステージに立って見える、(b) 影と輪郭線が出ている、(c) コンソールにエラーがない、を画面写真で確かめる。
- [ ] **Step 4:** モデルの読み込みに失敗したら「読み込めませんでした」と「もう一度読み込む」ボタンを出す。回線を切った状態で開いて確かめる。
- [ ] **Step 5:** コミット。

### Task 8: 操作、ループ、HUD、メニュー

**Files:**
- Create: `js/app/controls.js`, `js/app/loop.js`, `js/app/main.js`, `js/view/hud.js`
- Modify: `index.html`
- Test: `tests/loop.test.js`

**Interfaces:**
- Produces（`controls.js`）: `class Controls { poll(): int[] }`（スロット順の入力整数）。P1 キーボード既定: WASD、J 攻撃、K 必殺技、スペース ジャンプ、L シールド、U 掴み、矢印キー スマッシュ方向。コントローラーは標準配置（ボタン 1=攻撃、0=必殺技、2 と 3=ジャンプ、6 と 7=シールド、4 と 5=掴み、左スティックと十字=移動、右スティック=スマッシュ方向、スティックのしきい値 0.5）。つないだ順に空きスロットへ割り当てる。
- Produces（`loop.js`）: `makeLoop({stepFn, renderFn, now}): {tick()}`、`framesToRun(elapsedMs, carryMs): {n, carry}`（1 フレーム 1000/60 ms、`n` は最大 5、超過分は捨てて `carry = 0`）。
- 画面の流れ: タイトル → 設定（P1 と P2 のキャラ、ストック 2 か 3、相手を「2P」か「動かない相手」）→ 3・2・1 の合図 → 試合 → 結果（勝者または引き分け、「もう一度」「設定に戻る」）。
- HUD: 各プレイヤーの％（0〜、高いほど赤く）、ストックの印、残り時間 `m:ss`。

- [ ] **Step 1:** テスト: `framesToRun(16.7, 0).n === 1`／`framesToRun(1000, 0)` は `{n: 5, carry: 0}`／`framesToRun(10, 0).n === 0` で `carry === 10`、続けて `framesToRun(10, 10).n === 1`。
- [ ] **Step 2:** FAIL → 実装 → PASS。
- [ ] **Step 3: ブラウザで通し確認。** キーボードで P1 を動かし、動かない相手を 2 回撃墜して結果画面まで進む。画面写真で HUD の％とストックが減ること、結果の文言を確かめる。
- [ ] **Step 4:** コントローラーを抜いたときに一時停止の文言が出る処理を入れる（`gamepaddisconnected`）。
- [ ] **Step 5:** `npm test` 全体 → PASS。コミット。

### Task 9: 公開

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** `README.md` に、遊ぶ URL、手元で動かす方法（`python3 -m http.server 8000`）、フォルダの説明、10の試練からのコピー元一覧を書く。
- [ ] **Step 2:** `main` を GitHub に push し、GitHub Pages を `main` のルートで有効にする（有効化はオーナーに依頼）。
- [ ] **Step 3:** 公開 URL を開き、Task 8 の通し確認をもう一度行う。URL をオーナーに渡す。
