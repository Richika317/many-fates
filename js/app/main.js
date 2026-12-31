// メニュー、試合の開始と終了、毎フレームの流れ
import {join} from '../view/grapple.js';
import {createScene} from '../view/scene.js';
import {buildStage, lightStage, LOOKS} from '../view/stageview.js';
import {FighterView, SLOT_COLOR, STRIDE} from '../view/fighterview.js';
import {FxView} from '../view/fxview.js';
import {Hud} from '../view/hud.js';
import * as au from '../../ra/audio.js';
import {setFine} from '../../ra/cape.js';
import {hair as HAIR} from '../../ra/girl.js';
import {STAGES} from '../sim/stage.js';
import {CHARS} from '../sim/chars.js';
import {createMatch, step, result, suddenDeath} from '../sim/match.js';
import {Controls} from './controls.js';
import {CpuLine, wake} from './cpuline.js';
const MANUAL = new URLSearchParams(location.search).has('manual');   // 動作確認用: 自動では進めない
import {makeLoop} from './loop.js';
import {Profiles} from './profiles.js';
import {createMenu} from './menu.js';
import {createMusic} from './music.js';
import {Victory, SHOW} from '../view/victory.js';

const $ = id => document.getElementById(id), ui = $('ui');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const view = createScene($('cv')), controls = new Controls(), hud = new Hud(ui);
const stages = Object.fromEntries(Object.keys(STAGES).map(id => [id, buildStage(view, STAGES[id], LOOKS[id])]));
const showStage = id => { for (const k in stages) stages[k].group.visible = k === id; lightStage(view, LOOKS[id]); };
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
const music = createMusic(au, safeStorage);
let sudden = false, next = null;
// 髪の作り: 'old' = 前からの髪、'new' = 毛束を曲線で描き直した髪。選んだほうを覚えておく
const hair = {get: () => HAIR.mode, set(v) { HAIR.mode = v === 'new' ? 'new' : 'old'; try { safeStorage.setItem('mf.hair', HAIR.mode); } catch {} }}; hair.set(new URLSearchParams(location.search).get('hair') || safeStorage.getItem('mf.hair'));
let state = null, views = [], mode = 'menu', countdown = 0, paused = false, endT = 0, stats = [], slowK = 0, final = null, victory = null;
const cache = new Map();   // スロットとキャラごとに、読み込んだ見た目を使い回す
window.__game = {quick() { menu.screen = 'stage'; start(); }, get state() { return state; }, set state(s) { state = s; }, get mode() { return mode; }, cfg, controls, profiles};   // 動作確認用

const overlay = el('div', 'overlay'); overlay.hidden = true; ui.append(overlay);
const splash = el('div', 'splash'); splash.hidden = true; ui.append(splash);   // 試合前の「誰 対 誰」
const flash = el('div', 'koflash'); ui.append(flash);                          // 撃墜の瞬間の光
const wipe = el('div', 'wipe'); ui.append(wipe);                               // 場面を切り替えるときの白い光
const INTRO = 110, COUNT = 150, SLOW = .25;
function showOverlay(html, onClick) { overlay.innerHTML = html; overlay.hidden = false; overlay.onclick = e => { const b = e.target.closest('button'); if (b && onClick) onClick(b.dataset.a); }; if (mode !== 'count') overlay.querySelector('button')?.focus(); }

const menu = createMenu({ui, cfg, controls, profiles, useProfiles, players, au, music, view, stages, hair, showStage, showOverlay, hideOverlay: () => { overlay.hidden = true; }, onStart: () => start()});
overlay.remove(); ui.append(overlay);

// ---- 試合 ----
async function start() {
  au.init(); endVictory();
  menu.hide(); overlay.hidden = true; if (!MANUAL) wake(cfg.count);
  showOverlay('<p class="load">読み込み中…</p>');
  try {
    for (const v of views) v.hide();
    views = [];
    for (let i = 0; i < cfg.count; i++) {
      const key = i + ':' + cfg.chars[i] + ':' + HAIR.mode;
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
  cpus = players().map((p, i) => p.kind === 'cpu' ? new CpuLine(p.lv, (Math.random() * 1e9 | 0) + i, i, !MANUAL) : null);
  state = createMatch({stage: cfg.stage, stocks: cfg.stocks, players: cfg.chars.map(c => ({char: c})), duel: cfg.chars.length === 2});
  setFine(cfg.chars.length > 2);   // 3 人以上のときは布の計算を軽くする
  fx.views = views; fx.clear(); fx.warm(view); view.snap(); hud.start(state, players().map((p, i) => p.kind === 'cpu' ? 'CPU Lv.' + p.lv : i + 1 + 'P')); hud.box.classList.remove('fin');
  // 試合前: 対戦する 2 人とステージ名を見せてから、カウントに入る
  const who = i => cfg.slots[i].kind === 'cpu' ? 'CPU Lv.' + cfg.slots[i].lv : i + 1 + 'P';
  const side = i => `<div class="sp sp${i}" style="--c:${SLOT_COLOR[i]}"><img src="./img/cut_${cfg.chars[i]}.webp" alt=""><div class="spn"><b>${who(i)}</b>${CHARS[cfg.chars[i]].name}</div></div>`;
  splash.className = 'splash n' + cfg.count;
  splash.innerHTML = `${players().map((_, i) => side(i)).join('')}<div class="spv">VS</div><div class="sps">${STAGES[cfg.stage].name}</div>`; splash.hidden = false; splash.classList.remove('out'); void splash.offsetWidth; splash.classList.add('in');
  splash.querySelector('.sps').insertAdjacentHTML('beforeend', `<small>♪ ${music.battle(cfg.stage)}</small>`);
  hud.box.classList.add('pre'); au.sfx('ready', {v: .7});
  sudden = false; mode = 'count'; countdown = INTRO + COUNT; paused = false; loop.reset();
}
function endVictory() { if (victory) victory.end(); victory = null; }
function toMenu(to = 'chars') { endVictory(); mode = 'menu'; overlay.hidden = true; splash.hidden = true; hud.hide(); for (const v of views) v.hide(); state = null; menu.show(to); music.menu(to); }
// 決着のあと: 白い光で場面を切り替え、勝った人が勝ちポーズを取る。決まったところで成績を並べる
const winner = () => { const r = final && result(final); return r && r.type === 'win' ? r.slot : -1; };
const order = () => [...final.fighters].sort((a, b) => (b.slot === winner()) - (a.slot === winner()) || b.stocks - a.stocks || a.dmg - b.dmg);
function celebrate() {
  wipe.classList.remove('on'); void wipe.offsetWidth; wipe.classList.add('on');
  hud.say(''); hud.hide(); fx.clear(); mode = 'result'; setFine(false);
  victory = new Victory(views, order().map(f => f.slot), winner(), {fx, sfx: (n, o) => au.sfx(n, o)}); if (winner() >= 0) music.win(); else music.menu('chars');
  if (winner() < 0) finish();
}
function finish() {
  const win = winner(), state = final, why = state.timer <= 0 ? 'タイムアップ' : 'ゲームセット', list = order(), rank = f => win < 0 ? '-' : list.indexOf(f) + 1; victory.shown = true;
  const row = f => `<div class="rrow ${f.slot === win ? 'win' : ''}" style="--c:${SLOT_COLOR[f.slot]}"><span class="rk">${rank(f)}</span><img src="./img/fc_${f.char}.webp" alt=""><div class="rn"><b>${cfg.slots[f.slot].kind === 'cpu' ? 'CPU Lv.' + cfg.slots[f.slot].lv : f.slot + 1 + 'P'}</b>${CHARS[f.char].name}</div>
      <dl><dt>残りストック</dt><dd>${f.stocks}</dd><dt>撃墜された回数</dt><dd>${stats[f.slot].falls}</dd><dt>受けたダメージ</dt><dd>${(stats[f.slot].taken / 10).toFixed(1)}%</dd></dl></div>`;
  showOverlay(`<div class="res ${win < 0 ? 'draw' : ''}" style="--c:${win >= 0 ? SLOT_COLOR[win] : '#f3d58a'}"><div class="rbg"></div>
      <div class="rmain"><p class="why">${why}</p><h2>${win >= 0 ? `<small>${cfg.slots[win].kind === 'cpu' ? 'CPU' : win + 1 + 'P'} の勝ち</small>${CHARS[state.fighters[win].char].name}` : '引き分け'}</h2>
      <div class="rrows">${list.map(row).join('')}</div>
      <div class="rbtn"><button data-a="again">もう一度</button><button data-a="chars">ファイター選択へ</button><button data-a="stage">ステージ選択へ</button></div></div></div>`, a => { if (a === 'again') start(); else toMenu(a); });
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
  if (mode === 'sudden') {
    // 引き分け: 同点の人だけで、300％ の一発勝負
    if (--countdown === 75) { state = next; before = null; fx.clear(); view.snap(); for (const v of views) v.hide(); hud.say('SUDDEN DEATH', 'call'); au.sfx('ready', {v: .9, rate: .7}); }
    if (countdown <= 0) { mode = 'count'; countdown = 30; hud.shown = -1; } return;
  }
  if (mode === 'end') {
    // 決着のあとも、入力なしのまま 1/4 の速さで計算を進める。止めてしまうと、走っている足だけがその場で回り続ける
    if (--endT <= 0) { celebrate(); return; }
    slowK += SLOW; if (slowK >= 1) { slowK -= 1; before = state; state = step({...state, over: false, res: null, timer: Math.max(2, state.timer)}, state.fighters.map(() => 0)); state = {...state, over: true, res: final.res, timer: final.timer}; fx.consume(state); }
    return;
  }
  if (mode !== 'fight' || paused) return;
  if (controls.takeLost() && players().some(p => p.kind === 'human')) { paused = true; showOverlay('<h2>コントローラーが外れました</h2><p>つなぎ直してから再開してください。</p><button data-a="go">再開</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'go') { paused = false; overlay.hidden = true; loop.reset(); } else toMenu(); }); return; }
  // 人の入力と CPU の入力を、枠ごとに合わせる
  const inp = controls.poll(state.fighters.length, players().map(p => p.kind === 'human'));
  cpus.forEach((c, i) => { if (c) inp[i] = c.think(state); });
  before = state; state = step(state, inp);
  fx.consume(state);
  for (const e of state.events) {
    if (e.k === 'hit') { stats[e.slot].taken += e.v; hud.hurt(e.slot, e.v); controls.rumble(e.slot, Math.min(1, .25 + e.v / 180), 90 + e.v); }
    else if (e.k === 'clash' || e.k === 'guard') controls.rumble(e.slot, .25, 70);
    else if (e.k === 'ko') {
      stats[e.slot].falls++; hud.ko(e.slot); controls.rumble(e.slot, 1, 420);
      if (e.v) continue;   // 星になる撃墜は、光が差さない
      // 撃墜の光: 飛ばされた側の色で、画面のその方向から光が差す
      const b = STAGES[state.stageId].blast, px = (e.x - b.x0) / (b.x1 - b.x0) * 100, py = (1 - (e.y - b.y0) / (b.y1 - b.y0)) * 100;
      flash.style.setProperty('--c', SLOT_COLOR[e.slot]); flash.style.setProperty('--x', Math.max(0, Math.min(100, px)) + '%'); flash.style.setProperty('--y', Math.max(0, Math.min(100, py)) + '%');
      flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    }
  }
  if (state.over && !sudden && state.res.type === 'draw' && (next = suddenDeath(state))) { sudden = true; mode = 'sudden'; countdown = 130; hud.say(state.timer <= 0 ? 'TIME UP' : 'DRAW', 'call'); au.sfx('ready', {v: .8}); return; }
  if (state.over) { mode = 'end'; endT = 118; slowK = 0; final = state; music.stop(1.2); hud.say(state.timer <= 0 ? 'TIME UP' : 'GAME SET', 'call fin'); hud.box.classList.add('fin'); }
}
// 60Hz より速い画面では、計算のコマとコマの間も動かして見せる（計算は毎秒 60 回のまま）
let lite = false, ema = 16.7, slow = 0, before = null;
const between = (f, i, k) => {
  const p = before && before.fighters[i]; if (!p || k <= 0 || f.hitlag > 0 || f.st !== p.st || f.move !== p.move || f.t === p.t) return f; const dx = f.x - p.x, dy = f.y - p.y; if (Math.abs(dx) > 600 || Math.abs(dy) > 600) return f;
  return {...f, x: f.x + dx * k, y: f.ground ? f.y : f.y + dy * k, t: f.t + k};
};
function renderFn(dt, k = 0) {
  // 重いパソコンでは、描く細かさを自動で少しずつ下げる
  if (dt > 0 && dt < .2 && mode === 'fight') { ema += (dt * 1000 - ema) * .04; slow = ema > 21 ? slow + 1 : 0; if (slow > 80 && view.q > .5) { view.q *= .8; if (view.q < .7 && !lite) { lite = true; for (const k in stages) stages[k].lite(); } slow = 0; ema = 16.7; size(); } }
  if (mode === 'end') k = slowK; else if (ema > 13.5 || mode !== 'fight') k = 0;
  dt = Math.min(dt, .05); menu.pad();
  for (const k in stages) if (stages[k].group.visible) stages[k].update(dt);
  if (victory) { victory.update(dt); victory.camera(view.camera, dt); if (!victory.shown && victory.t > SHOW) finish(); }
  else if (state) {
    if (mode === 'end') dt *= SLOW;
    for (let i = 0; i < views.length; i++) { views[i].cam = view.camera; views[i].sync(between(state.fighters[i], i, k), dt, state, views); }
    for (let i = 0; i < views.length; i++) { const f = state.fighters[i], p = f.partner; if (p >= 0 && (f.st === 'hold' || f.st === 'throw') && state.fighters[p].st === 'held') join(views[i], views[p], between(f, i, k), state.fighters[p], state, dt); }
    // 決着の瞬間は、勝った人へゆっくり寄る
    const w = mode === 'end' ? winner() : -1;
    view.frameCamera(w >= 0 ? [state.fighters[w]] : state.fighters, mode === 'end' ? dt * 1.6 : dt); hud.update(state); hud.lens(state, view.camera);
    const dc = window.__game.cam; if (dc) { view.camera.position.set(dc.x, dc.y + dc.d * .06, dc.d); view.camera.lookAt(dc.x, dc.y, 0); }   // 動作確認用の固定カメラ
  } else menu.camera(view, dt);
  fx.syncProjs(mode === 'menu' || victory ? null : state, performance.now() / 1000);
  fx.update(mode === 'end' ? dt * 2.4 : dt, view.camera);   // 決着のスローの間も、光は長く残しすぎない
  view.render(!!victory || !!state && (fx.v.active || fx.projs.size > 0 || views.some(v => v.trail.m.visible)));
}
const loop = makeLoop({stepFn, renderFn, now: () => performance.now()});
window.__game.tick = () => loop.tick();
window.__game.render = () => renderFn(1 / 60);
window.__game.view = () => ({views, STRIDE});
window.__game.scene = () => view.scene;
window.__game.step1 = () => stepFn();
window.__game.debug = () => ({cam: view.camera.position.toArray().map(v => Math.round(v * 100) / 100), fx: fx.fx.items.length, projs: fx.projs.size, tris: view.renderer.info.render.triangles, calls: view.renderer.info.render.calls});
// 動作確認用: n フレーム進める。draw が true なら毎フレーム描く
window.__game.advance = (n, draw = true) => { for (let i = 0; i < n; i++) { stepFn(); if (draw || i === n - 1) renderFn(1 / 60); } };
// 動作確認用: ?manual を付けると自動では進めない
// 途中で何か失敗しても画面が止まったままにならないよう、次のフレームは必ず予約する
if (!MANUAL) (function frame() { requestAnimationFrame(frame); try { loop.tick(); } catch (e) { console.error(e); } })();
document.addEventListener('visibilitychange', () => { loop.reset(); if (!au.idle() || !document.hidden) au.suspend(document.hidden); });
