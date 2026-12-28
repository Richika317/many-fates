// メニュー、試合の開始と終了、毎フレームの流れ
import {createScene} from '../view/scene.js';
import {buildStage} from '../view/stageview.js';
import {FighterView, SLOT_COLOR} from '../view/fighterview.js';
import {FxView} from '../view/fxview.js';
import {Hud} from '../view/hud.js';
import * as au from '../../ra/audio.js';
import {STAGES} from '../sim/stage.js';
import {CHARS} from '../sim/chars.js';
import {createMatch, step, result} from '../sim/match.js';
import {Controls} from './controls.js';
import {makeLoop} from './loop.js';
import {Profiles} from './profiles.js';
import {openKeyConfig} from './keyconfig.js';

const $ = id => document.getElementById(id), ui = $('ui');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const view = createScene($('cv')), controls = new Controls(), hud = new Hud(ui);
const stage = buildStage(view.scene, STAGES.altar), fx = new FxView(view.scene);
const size = () => { const s = view.resize(); fx.resize(s.h, s.pr); }; addEventListener('resize', size); size();

const cfg = {chars: ['astral', 'elfin'], stocks: 3, p2: 'dummy'};
const safeStorage = (() => { try { return window.localStorage; } catch { return {getItem: () => null, setItem() {}}; } })();
const profiles = new Profiles(safeStorage);
const useProfiles = () => controls.setProfiles([0, 1].map(i => profiles.get(profiles.selected(i))));
useProfiles();
let state = null, views = [], mode = 'menu', countdown = 0, paused = false, endT = 0;
const cache = new Map();   // スロットとキャラごとに、読み込んだ見た目を使い回す
window.__game = {get state() { return state; }, set state(s) { state = s; }, get mode() { return mode; }, cfg, controls, profiles};   // 動作確認用

// ---- メニュー ----
const menu = el('div', 'menu');
function drawMenu() {
  const opt = (k, v, label) => `<button data-k="${k}" data-v="${v}" class="${String(cfg[k] ?? '') === String(v) ? 'on' : ''}">${label}</button>`;
  const card = i => `<section class="card" style="--c:${SLOT_COLOR[i]}"><div class="who">${i + 1}P${i === 1 && cfg.p2 === 'dummy' ? '<small>動かない相手</small>' : ''}</div>
      <img src="./img/cut_${cfg.chars[i]}.webp" alt=""><div class="name">${CHARS[cfg.chars[i]].name}</div>
      <div class="pick">${Object.keys(CHARS).map(c => `<button data-c="${i}" data-v="${c}" class="${cfg.chars[i] === c ? 'on' : ''}"><img src="./img/fc_${c}.webp" alt="">${CHARS[c].name}</button>`).join('')}</div>
      <div class="prof"><span>操作</span><select data-prof="${i}">${profiles.names().map(n => `<option ${n === profiles.selected(i) ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-cfg="${i}">キーコンフィグ</button></div></section>`;
  menu.innerHTML = `<header><p class="kana">メニーフェイツ</p><h1>MANY <i>FATES</i></h1></header>
    <div class="cards">${card(0)}<div class="vs">VS</div>${card(1)}</div>
    <div class="opts">
      <div class="row"><span>相手</span>${opt('p2', 'dummy', '動かない相手')}${opt('p2', 'human', '2人で対戦')}</div>
      <div class="row"><span>ストック</span>${opt('stocks', 2, '2')}${opt('stocks', 3, '3')}<span class="fixed">制限時間 8分</span></div>
    </div>
    <button class="go">対戦開始</button>
    <p class="note" id="padnote"></p>
    <details><summary>操作方法</summary><table>
      <tr><th></th><th>キーボード</th><th>コントローラー</th></tr>
      <tr><td>移動</td><td>A D でダッシュ、左Shift を押しながらで歩き</td><td>左スティック（倒し具合で歩く速さが変わり、はじくとダッシュ）</td></tr>
      <tr><td>攻撃</td><td>J</td><td>右のボタン</td></tr>
      <tr><td>ジャンプ</td><td>スペース</td><td>上・左のボタン／スティック上はじき</td></tr>
      <tr><td>スマッシュ</td><td>矢印キー／方向と J を同時</td><td>右スティック／はじいて攻撃</td></tr>
      <tr><td>床を降りる・急降下</td><td>S</td><td>スティック下</td></tr>
      <tr><td>ガード</td><td>L を押している間。耐久が減ると小さくなり、尽きると割れてしばらく動けません</td><td>ガードのボタン</td></tr>
      <tr><td>回避</td><td>L を押しながら 左右（前後回避）／下（その場回避）。空中で L（方向も可）</td><td>ガードのボタンと左スティック</td></tr>
    </table><p>上は「標準」の配置です。「キーコンフィグ」で名前ごとに変えられます。</p><p>方向を入れたまま J で強攻撃、空中で J と方向で空中攻撃。必殺技・奥義・つかみは次の更新で入ります。</p></details>`;
  const n = controls.padCount();
  $('padnote').textContent = cfg.p2 === 'human' ? (n >= 2 ? 'コントローラー2台で対戦します。' : n === 1 ? '1P はキーボード、2P はコントローラーで操作します。' : '2人で対戦するにはコントローラーをつないでください（ボタンを押すと認識されます）。') : n ? 'キーボードとコントローラーのどちらでも操作できます。' : '';
}
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cfg !== undefined) { menu.hidden = true; openKeyConfig({root: ui, profiles, controls, slot: +b.dataset.cfg, onClose: () => { useProfiles(); menu.hidden = false; drawMenu(); }}); return; }
  if (b.dataset.c !== undefined) cfg.chars[+b.dataset.c] = b.dataset.v;
  else if (b.dataset.k) cfg[b.dataset.k] = b.dataset.k === 'stocks' ? +b.dataset.v : b.dataset.v;
  else if (b.classList.contains('go')) { start(); return; }
  drawMenu();
});
menu.addEventListener('change', e => { if (e.target.dataset.prof !== undefined) { profiles.select(+e.target.dataset.prof, e.target.value); useProfiles(); } });
addEventListener('gamepadconnected', () => { if (mode === 'menu' && !menu.hidden) drawMenu(); });
ui.append(menu); drawMenu();

const overlay = el('div', 'overlay'); overlay.hidden = true; ui.append(overlay);
function showOverlay(html, onClick) { overlay.innerHTML = html; overlay.hidden = false; overlay.onclick = e => { const b = e.target.closest('button'); if (b && onClick) onClick(b.dataset.a); }; }

// ---- 試合 ----
async function start() {
  au.init();
  menu.hidden = true; overlay.hidden = true;
  showOverlay('<p class="load">読み込み中…</p>');
  try {
    for (const v of views) v.hide();
    views = [];
    for (let i = 0; i < 2; i++) {
      const key = i + ':' + cfg.chars[i];
      if (!cache.has(key)) cache.set(key, await FighterView.create(view.scene, cfg.chars[i], i));
      views.push(cache.get(key));
    }
  } catch (e) {
    console.error(e); mode = 'menu';
    showOverlay('<h2>読み込めませんでした</h2><p>通信の状態を確かめてから、もう一度お試しください。</p><button data-a="retry">もう一度読み込む</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'retry') start(); else toMenu(); });
    return;
  }
  overlay.hidden = true;
  state = createMatch({stage: 'altar', stocks: cfg.stocks, players: cfg.chars.map(c => ({char: c}))});
  fx.views = views; fx.clear(); view.snap(); hud.start(state);
  mode = 'count'; countdown = 150; paused = false; loop.reset();
}
function toMenu() { mode = 'menu'; overlay.hidden = true; hud.hide(); for (const v of views) v.hide(); state = null; menu.hidden = false; drawMenu(); }
function finish() {
  const r = result(state), who = r.type === 'win' ? `${r.slot + 1}P ${CHARS[state.fighters[r.slot].char].name} の勝ち` : '引き分け';
  const why = state.timer <= 0 ? '時間切れ' : '決着';
  showOverlay(`<p class="why">${why}</p><h2 style="color:${r.type === 'win' ? SLOT_COLOR[r.slot] : '#fff'}">${who}</h2><button data-a="again">もう一度</button><button data-a="menu">設定に戻る</button>`, a => { if (a === 'again') start(); else toMenu(); });
  au.sfx('win', {v: .8}); mode = 'result';
}

function stepFn() {
  if (mode === 'count') {
    countdown--;
    const n = Math.ceil((countdown - 30) / 40);
    if (countdown > 30) { if (hud.shown !== n) { hud.shown = n; hud.say(String(n)); au.sfx('ready', {v: .5}); } }
    else if (hud.shown !== 0) { hud.shown = 0; hud.say('はじめ！', 'go'); }
    if (countdown <= 0) { mode = 'fight'; hud.shown = -1; setTimeout(() => { if (mode === 'fight') hud.say(''); }, 500); }
    return;
  }
  if (mode === 'end') { if (--endT <= 0) finish(); return; }
  if (mode !== 'fight' || paused) return;
  if (controls.takeLost()) { paused = true; showOverlay('<h2>コントローラーが外れました</h2><p>つなぎ直してから再開してください。</p><button data-a="go">再開</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'go') { paused = false; overlay.hidden = true; loop.reset(); } else toMenu(); }); return; }
  state = step(state, controls.poll(state.fighters.length, cfg.p2 === 'human' ? 2 : 1));
  fx.consume(state);
  if (state.over) { mode = 'end'; endT = 90; hud.say(state.timer <= 0 ? 'タイムアップ' : 'そこまで！', 'go'); }
}
function renderFn(dt) {
  dt = Math.min(dt, .05);
  stage.update(dt);
  if (state) {
    for (let i = 0; i < views.length; i++) views[i].sync(state.fighters[i], mode === 'result' ? 0 : dt);
    view.frameCamera(state.fighters, dt); hud.update(state);
    const dc = window.__game.cam; if (dc) { view.camera.position.set(dc.x, dc.y + dc.d * .06, dc.d); view.camera.lookAt(dc.x, dc.y, 0); }   // 動作確認用の固定カメラ
  } else view.frameCamera([], dt);
  fx.update(dt, view.camera);
  view.render();
}
const loop = makeLoop({stepFn, renderFn, now: () => performance.now()});
window.__game.tick = () => loop.tick();
// 動作確認用: n フレーム進める。draw が true なら毎フレーム描く
window.__game.advance = (n, draw = true) => { for (let i = 0; i < n; i++) { stepFn(); if (draw || i === n - 1) renderFn(1 / 60); } };
// 動作確認用: ?manual を付けると自動では進めない
if (!new URLSearchParams(location.search).has('manual')) (function frame() { loop.tick(); requestAnimationFrame(frame); })();
document.addEventListener('visibilitychange', () => loop.reset());
