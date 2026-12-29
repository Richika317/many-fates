// メニュー、試合の開始と終了、毎フレームの流れ
import {createScene} from '../view/scene.js';
import {buildStage, LOOKS} from '../view/stageview.js';
import {FighterView, SLOT_COLOR, STRIDE} from '../view/fighterview.js';
import {FxView} from '../view/fxview.js';
import {Hud} from '../view/hud.js';
import * as au from '../../ra/audio.js';
import {STAGES} from '../sim/stage.js';
import {CHARS} from '../sim/chars.js';
import {createMatch, step, result} from '../sim/match.js';
import {Controls} from './controls.js';
import {Cpu} from './ai.js';
import {makeLoop} from './loop.js';
import {Profiles} from './profiles.js';
import {openKeyConfig} from './keyconfig.js';

const $ = id => document.getElementById(id), ui = $('ui');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const view = createScene($('cv')), controls = new Controls(), hud = new Hud(ui);
const stages = Object.fromEntries(Object.keys(STAGES).map(id => [id, buildStage(view.scene, STAGES[id], LOOKS[id])]));
const showStage = id => { for (const k in stages) stages[k].group.visible = k === id; };
const fx = new FxView(view.scene);
const size = () => { const s = view.resize(); fx.resize(s.h, s.pr); }; addEventListener('resize', size); size();

// 参加する人数（2〜4）と、枠ごとの設定。kind: human = 人が操作 / cpu = コンピューター、lv: CPU の強さ 1〜9
const cfg = {count: 2, slots: [{kind: 'human', char: 'astral', lv: 3}, {kind: 'cpu', char: 'elfin', lv: 3}, {kind: 'cpu', char: 'astral', lv: 3}, {kind: 'cpu', char: 'elfin', lv: 3}], stocks: 3, stage: 'altar',
  get chars() { return this.slots.slice(0, this.count).map(s => s.char); }, set chars(list) { list.forEach((c, i) => { this.slots[i].char = c; }); }};
const players = () => cfg.slots.slice(0, cfg.count);
let cpus = [];
showStage(cfg.stage);
const safeStorage = (() => { try { return window.localStorage; } catch { return {getItem: () => null, setItem() {}}; } })();
const profiles = new Profiles(safeStorage);
const useProfiles = () => controls.setProfiles([0, 1, 2, 3].map(i => profiles.get(profiles.selected(i))));
useProfiles();
let state = null, views = [], mode = 'menu', countdown = 0, paused = false, endT = 0, screen = 'title', active = 0, stats = [];
const cache = new Map();   // スロットとキャラごとに、読み込んだ見た目を使い回す
window.__game = {quick() { screen = 'stage'; start(); }, get state() { return state; }, set state(s) { state = s; }, get mode() { return mode; }, cfg, controls, profiles};   // 動作確認用

// ---- 画面: タイトル → ファイター選択 → ステージ選択 ----
const menu = el('div', 'menu');
const KEY_HELP = `<details><summary>操作方法（標準の配置）</summary><table>
      <tr><th></th><th>キーボード</th><th>コントローラー</th></tr>
      <tr><td>移動</td><td>A D でダッシュ、左Shift を押しながらで歩き</td><td>左スティック（倒し具合で歩く速さが変わり、はじくとダッシュ）</td></tr>
      <tr><td>攻撃</td><td>J（方向を入れたままで強攻撃、空中で空中攻撃）</td><td>右のボタン</td></tr>
      <tr><td>ジャンプ</td><td>スペース</td><td>上・左のボタン／スティック上はじき</td></tr>
      <tr><td>必殺技</td><td>K。方向なし・横・上・下で 4 種類</td><td>下のボタン</td></tr>
      <tr><td>スマッシュ</td><td>矢印キー／方向と J を同時</td><td>右スティック／はじいて攻撃</td></tr>
      <tr><td>ガード・回避</td><td>L。押しながら 左右・下 で回避、空中で L</td><td>ガードのボタンと左スティック</td></tr>
      <tr><td>床を降りる・急降下</td><td>S</td><td>スティック下</td></tr>
    </table></details>`;
// ステージの小さな絵（形のデータからそのまま描く）
function thumb(id) {
  const st = STAGES[id], L = LOOKS[id], u = v => v / 1000, g = st.ground;
  return `<svg viewBox="-9 -6.5 18 9.5" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky_${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a8c"/><stop offset=".7" stop-color="#8f96d8"/><stop offset="1" stop-color="${L.halo}"/></linearGradient></defs>
    <rect x="-9" y="-6.5" width="18" height="9.5" fill="url(#sky_${id})"/><circle cx="0" cy="-2.6" r="3.4" fill="none" stroke="${L.halo}" stroke-width=".12"/>
    <path d="M${u(g.x0)} 0H${u(g.x1)}L0 ${u(g.depth)}Z" fill="${L.rock}"/><rect x="${u(g.x0)}" y="-.28" width="${u(g.x1 - g.x0)}" height=".5" fill="${L.slab}"/><rect x="${u(g.x0)}" y=".14" width="${u(g.x1 - g.x0)}" height=".12" fill="${L.trim}"/>
    ${st.platforms.map(p => `<rect x="${u(p.x0)}" y="${-u(p.y) - .12}" width="${u(p.x1 - p.x0)}" height=".2" rx=".06" fill="${L.slab}" stroke="${L.trim}" stroke-width=".05"/>`).join('')}</svg>`;
}
const STAGE_NOTE = {altar: 'すり抜けられる床が3枚', summit: '床のない平らな浮島'};
function drawMenu() {
  menu.className = 'menu scr-' + screen;
  if (screen === 'title') {
    menu.innerHTML = `<div class="t-logo"><p class="kana">メニーフェイツ</p><h1>MANY <i>FATES</i></h1><p class="t-sub">宿命の塔の頂で、決着を</p></div><button class="t-start" data-go="home">PRESS START</button><p class="t-hint">クリック、またはどれかキーを押す</p>`;
    return;
  }
  if (screen === 'home') {
    // モードを選ぶ画面: 大きなパネルを斜めに並べる
    menu.innerHTML = `<header class="bar"><button class="back" data-go="title">もどる</button><h2>メインメニュー</h2><div class="rules"><span class="fixed">MANY FATES</span></div></header>
      <div class="home">
        <button class="hm big" data-go="chars" style="--c:#e0342f"><em>VS</em><b>対戦</b><small>1台で遊ぶ。ストック制・8分</small><img src="./img/cut_astral.webp" alt=""></button>
        <button class="hm" disabled style="--c:#3d7ff0"><em>NET</em><b>オンライン</b><small>準備中</small><img src="./img/cut_elfin.webp" alt=""></button>
        <div class="hcol">
          <button class="hm sm" data-cfg="0" style="--c:#d9a441"><em>KEY</em><b>操作設定</b><small>キーとボタンの割り当て</small></button>
          <button class="hm sm" data-help="1" style="--c:#3fae7a"><em>HOW</em><b>あそびかた</b><small>操作と基本のルール</small></button>
        </div>
      </div>
      <p class="note">遊びたいモードを選んでください</p>`;
    return;
  }
  if (screen === 'chars') {
    const P = players();
    const opt = (k, v, label) => `<button data-k="${k}" data-v="${v}" class="${String(cfg[k]) === String(v) ? 'on' : ''}">${label}</button>`;
    const tile = c => `<button class="tile ${P.some((x, i) => x.char === c && i === active) ? 'pa' : ''}" data-pick="${c}" style="--c:${SLOT_COLOR[active]}"><img src="./img/fc_${c}.webp" alt=""><b>${CHARS[c].name}</b><span class="marks">${P.map((x, i) => x.char === c ? `<i style="background:${SLOT_COLOR[i]}">${x.kind === 'cpu' ? 'CPU' : i + 1 + 'P'}</i>` : '').join('')}</span></button>`;
    const panel = (p, i) => `<section class="panel ${active === i ? 'act' : ''} ${p.kind}" data-panel="${i}" style="--c:${SLOT_COLOR[i]}"><img class="cut" src="./img/cut_${p.char}.webp" alt="">
        <div class="pinfo"><div class="who">${p.kind === 'cpu' ? 'CPU' : i + 1 + 'P'}<span class="kind"><button data-kind="${i}:human" class="${p.kind === 'human' ? 'on' : ''}">プレイヤー</button><button data-kind="${i}:cpu" class="${p.kind === 'cpu' ? 'on' : ''}">CPU</button></span></div><div class="pname">${CHARS[p.char].name}</div>
        ${p.kind === 'cpu' ? `<div class="lv"><span>つよさ</span><button data-lv="${i}:-1" aria-label="弱くする">◀</button><b>Lv.${p.lv}</b><button data-lv="${i}:1" aria-label="強くする">▶</button><input type="range" min="1" max="9" value="${p.lv}" data-lvr="${i}" aria-label="CPU のつよさ"></div>`
          : `<div class="prof"><span>操作</span><select data-prof="${i}">${profiles.names().map(n => `<option ${n === profiles.selected(i) ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-cfg="${i}">キーコンフィグ</button></div>`}</div></section>`;
    menu.innerHTML = `<header class="bar"><button class="back" data-go="home">もどる</button><h2>ファイターを選ぶ</h2><div class="rules"><span>人数</span>${opt('count', 2, '2')}${opt('count', 3, '3')}${opt('count', 4, '4')}<span>ストック</span>${opt('stocks', 2, '2')}${opt('stocks', 3, '3')}<span class="fixed">制限時間 8分</span></div></header>
      <div class="roster">${Object.keys(CHARS).map(tile).join('')}${'<div class="tile lock"><b>？</b></div>'.repeat(6)}</div>
      <p class="note" id="padnote"></p>
      <div class="panels n${cfg.count}">${P.map(panel).join('')}</div>
      <footer class="foot">${KEY_HELP}<button class="next" data-go="stage">ステージ選択へ</button></footer>`;
    const n = controls.padCount(), humans = P.filter(p => p.kind === 'human').length;
    $('padnote').textContent = (P[active].kind === 'cpu' ? 'CPU' : active + 1 + 'P') + ' のファイターを選んでいます。下の枠を押すと選ぶ枠が切り替わります。'
      + (humans === 0 ? ' 全員 CPU なので、観戦になります。' : humans > 1 && n < humans - 1 ? ` プレイヤー ${humans} 人で遊ぶには、コントローラーがあと ${humans - 1 - n} 台必要です。` : '');
    return;
  }
  menu.innerHTML = `<header class="bar"><button class="back" data-go="chars">もどる</button><h2>ステージを選ぶ</h2><div class="rules">${players().map((p, i) => `<span style="color:${SLOT_COLOR[i]}">${CHARS[p.char].name}</span>`).join('<em>VS</em>')}</div></header>
    <div class="stages">${Object.keys(STAGES).map(id => `<button class="stg ${cfg.stage === id ? 'on' : ''}" data-stage="${id}">${thumb(id)}<b>${STAGES[id].name}</b><small>${STAGE_NOTE[id] || ''}</small></button>`).join('')}</div>
    <footer class="foot"><span></span><button class="next go" data-go="fight">対戦開始</button></footer>`;
}
function go(to) { if (to === 'fight') { start(); return; } screen = to; if (to !== 'title') { au.init(); au.sfx('step', {v: .5}); } drawMenu(); }
menu.addEventListener('click', e => {
  const b = e.target.closest('button'), pn = e.target.closest('[data-panel]');
  if (!b) { if (pn) { active = +pn.dataset.panel; drawMenu(); } return; }
  if (b.dataset.go) { go(b.dataset.go); return; }
  if (b.dataset.help) { showOverlay(`<div class="help"><h3>あそびかた</h3><p>相手を攻撃して％をためると、よく吹っ飛ぶようになります。画面の外まで飛ばすと撃墜。ストックがなくなった方の負けです。</p>${KEY_HELP.replace('<details>', '<details open>')}<button data-a="x">とじる</button></div>`, () => { overlay.hidden = true; }); return; }
  if (b.dataset.cfg !== undefined) { menu.hidden = true; openKeyConfig({root: ui, profiles, controls, slot: +b.dataset.cfg, onClose: () => { useProfiles(); menu.hidden = false; drawMenu(); }}); return; }
  if (b.dataset.pick) { cfg.slots[active].char = b.dataset.pick; active = (active + 1) % cfg.count; }
  else if (b.dataset.kind) { const [i, k] = b.dataset.kind.split(':'); cfg.slots[+i].kind = k; active = +i; }
  else if (b.dataset.lv) { const [i, d] = b.dataset.lv.split(':'); cfg.slots[+i].lv = Math.max(1, Math.min(9, cfg.slots[+i].lv + +d)); active = +i; }
  else if (b.dataset.stage) { cfg.stage = b.dataset.stage; showStage(cfg.stage); }
  else if (b.dataset.k) { cfg[b.dataset.k] = +b.dataset.v; if (active >= cfg.count) active = 0; }
  drawMenu();
});
menu.addEventListener('change', e => { if (e.target.dataset.prof !== undefined) { profiles.select(+e.target.dataset.prof, e.target.value); useProfiles(); } });
menu.addEventListener('input', e => { const i = e.target.dataset.lvr; if (i !== undefined) { cfg.slots[+i].lv = +e.target.value; e.target.parentNode.querySelector('b').textContent = 'Lv.' + e.target.value; } });
addEventListener('keydown', e => { if (mode === 'menu' && screen === 'title' && !menu.hidden && !e.repeat) go('home'); });
addEventListener('gamepadconnected', () => { if (mode === 'menu' && !menu.hidden) drawMenu(); });
ui.append(menu); drawMenu();

const overlay = el('div', 'overlay'); overlay.hidden = true; ui.append(overlay);
const splash = el('div', 'splash'); splash.hidden = true; ui.append(splash);   // 試合前の「誰 対 誰」
const flash = el('div', 'koflash'); ui.append(flash);                          // 撃墜の瞬間の光
const INTRO = 110, COUNT = 150;
function showOverlay(html, onClick) { overlay.innerHTML = html; overlay.hidden = false; overlay.onclick = e => { const b = e.target.closest('button'); if (b && onClick) onClick(b.dataset.a); }; }

// ---- 試合 ----
async function start() {
  au.init();
  menu.hidden = true; overlay.hidden = true;
  showOverlay('<p class="load">読み込み中…</p>');
  try {
    for (const v of views) v.hide();
    views = [];
    for (let i = 0; i < cfg.count; i++) {
      const key = i + ':' + cfg.chars[i];
      if (!cache.has(key)) cache.set(key, await FighterView.create(view.scene, cfg.chars[i], i));
      views.push(cache.get(key)); cache.get(key).setLabel(i, cfg.slots[i].kind === 'cpu' ? 'CPU' : i + 1 + 'P');
    }
  } catch (e) {
    console.error(e); mode = 'menu';
    showOverlay('<h2>読み込めませんでした</h2><p>通信の状態を確かめてから、もう一度お試しください。</p><button data-a="retry">もう一度読み込む</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'retry') start(); else toMenu(); });
    return;
  }
  overlay.hidden = true;
  showStage(cfg.stage); stats = cfg.chars.map(() => ({taken: 0, falls: 0}));
  cpus = players().map((p, i) => p.kind === 'cpu' ? new Cpu(p.lv, (Math.random() * 1e9 | 0) + i) : null);
  state = createMatch({stage: cfg.stage, stocks: cfg.stocks, players: cfg.chars.map(c => ({char: c}))});
  fx.views = views; fx.clear(); fx.warm(view.renderer, view.camera); view.snap(); hud.start(state, players().map((p, i) => p.kind === 'cpu' ? 'CPU Lv.' + p.lv : i + 1 + 'P')); hud.box.classList.remove('fin');
  // 試合前: 対戦する 2 人とステージ名を見せてから、カウントに入る
  const who = i => cfg.slots[i].kind === 'cpu' ? 'CPU Lv.' + cfg.slots[i].lv : i + 1 + 'P';
  const side = i => `<div class="sp sp${i}" style="--c:${SLOT_COLOR[i]}"><img src="./img/cut_${cfg.chars[i]}.webp" alt=""><div class="spn"><b>${who(i)}</b>${CHARS[cfg.chars[i]].name}</div></div>`;
  splash.className = 'splash n' + cfg.count;
  splash.innerHTML = `${players().map((_, i) => side(i)).join('')}<div class="spv">VS</div><div class="sps">${STAGES[cfg.stage].name}</div>`; splash.hidden = false; splash.classList.remove('out'); void splash.offsetWidth; splash.classList.add('in');
  hud.box.classList.add('pre'); au.sfx('ready', {v: .7});
  mode = 'count'; countdown = INTRO + COUNT; paused = false; loop.reset();
}
function toMenu(to = 'chars') { mode = 'menu'; overlay.hidden = true; splash.hidden = true; hud.hide(); for (const v of views) v.hide(); state = null; screen = to; menu.hidden = false; drawMenu(); }
// 結果: 勝った人の立ち絵を大きく出し、全員の成績を並べる
function finish() {
  const r = result(state), win = r.type === 'win' ? r.slot : -1, why = state.timer <= 0 ? 'TIME UP' : 'GAME SET';
  const order = [...state.fighters].sort((a, b) => (b.slot === win) - (a.slot === win) || b.stocks - a.stocks || a.dmg - b.dmg), rank = f => win < 0 ? '-' : order.indexOf(f) + 1;
  const row = f => `<div class="rrow ${f.slot === win ? 'win' : ''}" style="--c:${SLOT_COLOR[f.slot]}"><span class="rk">${rank(f)}</span><img src="./img/fc_${f.char}.webp" alt=""><div class="rn"><b>${cfg.slots[f.slot].kind === 'cpu' ? 'CPU Lv.' + cfg.slots[f.slot].lv : f.slot + 1 + 'P'}</b>${CHARS[f.char].name}</div>
      <dl><dt>残りストック</dt><dd>${f.stocks}</dd><dt>撃墜された回数</dt><dd>${stats[f.slot].falls}</dd><dt>受けたダメージ</dt><dd>${(stats[f.slot].taken / 10).toFixed(1)}%</dd></dl></div>`;
  showOverlay(`<div class="res" style="--c:${win >= 0 ? SLOT_COLOR[win] : '#f3d58a'}"><div class="rbg"></div><div class="rword">${win >= 0 ? 'WINNER' : 'DRAW'}</div>${win >= 0 ? `<img class="rcut" src="./img/cut_${state.fighters[win].char}.webp" alt="">` : ''}
      <div class="rmain"><p class="why">${why}</p><h2>${win >= 0 ? `<small>${cfg.slots[win].kind === 'cpu' ? 'CPU' : win + 1 + 'P'} WIN!</small>${CHARS[state.fighters[win].char].name}` : '引き分け'}</h2>
      <div class="rrows">${order.map(row).join('')}</div>
      <div class="rbtn"><button data-a="again">もう一度</button><button data-a="chars">ファイター選択へ</button><button data-a="stage">ステージ選択へ</button></div></div></div>`, a => { if (a === 'again') start(); else toMenu(a); });
  hud.say(''); hud.hide();
  au.sfx('win', {v: .8}); mode = 'result';
}
function stepFn() {
  if (mode === 'count') {
    countdown--;
    if (countdown > COUNT) return;   // まだ「誰 対 誰」を見せている
    if (!splash.hidden && !splash.classList.contains('out')) { splash.classList.add('out'); hud.box.classList.remove('pre'); setTimeout(() => { splash.hidden = true; }, 350); }
    const n = Math.ceil((countdown - 30) / 40);
    if (countdown > 30) { if (hud.shown !== n) { hud.shown = n; hud.say(String(n), 'num'); au.sfx('ready', {v: .5}); } }
    else if (hud.shown !== 0) { hud.shown = 0; hud.say('GO!', 'call'); au.sfx('ready', {v: .8, rate: 1.4}); }
    if (countdown <= 0) { mode = 'fight'; hud.shown = -1; setTimeout(() => { if (mode === 'fight') hud.say(''); }, 500); }
    return;
  }
  if (mode === 'end') { if (--endT <= 0) finish(); return; }
  if (mode !== 'fight' || paused) return;
  if (controls.takeLost() && players().some(p => p.kind === 'human')) { paused = true; showOverlay('<h2>コントローラーが外れました</h2><p>つなぎ直してから再開してください。</p><button data-a="go">再開</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'go') { paused = false; overlay.hidden = true; loop.reset(); } else toMenu(); }); return; }
  // 人の入力と CPU の入力を、枠ごとに合わせる
  const inp = controls.poll(state.fighters.length, players().map(p => p.kind === 'human'));
  cpus.forEach((c, i) => { if (c) inp[i] = c.think(state, i); });
  before = state; state = step(state, inp);
  fx.consume(state);
  for (const e of state.events) {
    if (e.k === 'hit') { stats[e.slot].taken += e.v; hud.hurt(e.slot, e.v); }
    else if (e.k === 'ko') {
      stats[e.slot].falls++; hud.ko(e.slot);
      // 撃墜の光: 飛ばされた側の色で、画面のその方向から光が差す
      const b = STAGES[state.stageId].blast, px = (e.x - b.x0) / (b.x1 - b.x0) * 100, py = (1 - (e.y - b.y0) / (b.y1 - b.y0)) * 100;
      flash.style.setProperty('--c', SLOT_COLOR[e.slot]); flash.style.setProperty('--x', Math.max(0, Math.min(100, px)) + '%'); flash.style.setProperty('--y', Math.max(0, Math.min(100, py)) + '%');
      flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    }
  }
  if (state.over) { mode = 'end'; endT = 130; hud.say(state.timer <= 0 ? 'TIME UP' : 'GAME SET', 'call fin'); hud.box.classList.add('fin'); }
}
// 60Hz より速い画面では、計算のコマとコマの間も動かして見せる（計算は毎秒 60 回のまま）
let ema = 16.7, slow = 0, before = null;
const between = (f, i, k) => {
  const p = before && before.fighters[i]; if (!p || k <= 0 || f.hitlag > 0 || f.st !== p.st || f.move !== p.move || f.t === p.t) return f; const dx = f.x - p.x, dy = f.y - p.y; if (Math.abs(dx) > 600 || Math.abs(dy) > 600) return f;
  return {...f, x: f.x + dx * k, y: f.ground ? f.y : f.y + dy * k, t: f.t + k};
};
function renderFn(dt, k = 0) {
  // 重いパソコンでは、描く細かさを自動で少しずつ下げる
  if (dt > 0 && dt < .2 && mode === 'fight') { ema += (dt * 1000 - ema) * .04; slow = ema > 21 ? slow + 1 : 0; if (slow > 80 && view.q > .5) { view.q *= .8; slow = 0; ema = 16.7; size(); } }
  if (ema > 13.5 || mode !== 'fight') k = 0;
  dt = Math.min(dt, .05);
  for (const k in stages) if (stages[k].group.visible) stages[k].update(dt);
  if (state) {
    for (let i = 0; i < views.length; i++) views[i].sync(between(state.fighters[i], i, k), mode === 'result' ? 0 : dt, state, views);
    // 決着の瞬間は、勝った人へゆっくり寄る
    const r = mode === 'end' || mode === 'result' ? result(state) : null, focus = r && r.type === 'win' ? [state.fighters[r.slot]] : state.fighters;
    view.frameCamera(focus, r ? dt * .35 : dt); hud.update(state);
    const dc = window.__game.cam; if (dc) { view.camera.position.set(dc.x, dc.y + dc.d * .06, dc.d); view.camera.lookAt(dc.x, dc.y, 0); }   // 動作確認用の固定カメラ
  } else { view.frameCamera([], dt); if (screen === 'title' && mode === 'menu') { const t = performance.now() / 1000; view.camera.position.set(Math.sin(t * .15) * 5, 3.2 + Math.sin(t * .1), 19); view.camera.lookAt(0, 2.2, 0); } }
  fx.syncProjs(mode === 'menu' ? null : state, performance.now() / 1000);
  fx.update(dt, view.camera);
  view.render(!!state && (fx.v.active || fx.projs.size > 0 || views.some(v => v.trail.m.visible)));
}
const loop = makeLoop({stepFn, renderFn, now: () => performance.now()});
window.__game.tick = () => loop.tick();
window.__game.render = () => renderFn(1 / 60);
window.__game.view = () => ({views, STRIDE});
window.__game.step1 = () => stepFn();
window.__game.debug = () => ({cam: view.camera.position.toArray().map(v => Math.round(v * 100) / 100), fx: fx.fx.items.length, projs: fx.projs.size, tris: view.renderer.info.render.triangles, calls: view.renderer.info.render.calls});
// 動作確認用: n フレーム進める。draw が true なら毎フレーム描く
window.__game.advance = (n, draw = true) => { for (let i = 0; i < n; i++) { stepFn(); if (draw || i === n - 1) renderFn(1 / 60); } };
// 動作確認用: ?manual を付けると自動では進めない
// 途中で何か失敗しても画面が止まったままにならないよう、次のフレームは必ず予約する
if (!new URLSearchParams(location.search).has('manual')) (function frame() { requestAnimationFrame(frame); try { loop.tick(); } catch (e) { console.error(e); } })();
document.addEventListener('visibilitychange', () => loop.reset());
