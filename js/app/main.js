// メニュー、試合の開始と終了、毎フレームの流れ
import * as THREE from 'three';
import {join} from '../view/grapple.js';
import {createScene} from '../view/scene.js';
import {buildStage, lightStage, LOOKS} from '../view/stageview.js';
import {FighterView, SLOT_COLOR, STRIDE} from '../view/fighterview.js';
import {FxView} from '../view/fxview.js';
import {scoreOf} from '../view/score.js';
import {Hud} from '../view/hud.js';
import * as au from '../../ra/audio.js';
import {setFine} from '../../ra/cape.js';
import {STAGES} from '../sim/stage.js';
import {CHARS} from '../sim/chars.js';
import {settle, art, okSkin, roll, any} from './skins.js';
import {share, paint, teamName} from './team.js';
import {tally, mates} from '../sim/teams.js';
import {createMatch, step, result, suddenDeath, lastSecond} from '../sim/match.js';
import {blastOf, viewOf} from '../sim/arena.js';
import {ATTACK, SPECIAL, JUMP, SHIELD, GRAB} from '../sim/input.js';
import {Controls} from './controls.js';
import {CpuLine, wake} from './cpuline.js';
const MANUAL = new URLSearchParams(location.search).has('manual');   // 動作確認用: 自動では進めない
import {makeLoop} from './loop.js';
import {Profiles} from './profiles.js';
import {dial} from './deco.js';
import {createMenu, HELP} from './menu.js';
import {createTouch} from './touch.js';
import * as quality from '../view/quality.js';
import {Crowd, CALLS} from './crowd.js';
import {createMusic} from './music.js';
import {createOnline} from './online.js';
import {Training} from './training.js';
import {Victory} from '../view/victory.js';
import {ENTRY, enterAt} from '../view/enter.js';

const $ = id => document.getElementById(id), ui = $('ui');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const view = createScene($('cv')), controls = new Controls(), hud = new Hud(ui);
const stages = Object.fromEntries(Object.keys(STAGES).map(id => [id, buildStage(view, STAGES[id], LOOKS[id])]));
const showStage = id => { for (const k in stages) stages[k].group.visible = k === id; view.lim = STAGES[id].cam; lightStage(view, LOOKS[id]); };
const fx = new FxView(view.scene); fx.warp = view.warp;
// 重い時の軽量化。スマホは最初から軽い段で始める
const pace = new quality.Pace(quality.firstLevel(matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches)), setQuality = () => quality.apply(pace.level, {view, stages, views, size});
const size = () => { const s = view.resize(); fx.resize(s.h, s.pr); }; addEventListener('resize', size); size();

// 参加する人数（2〜4）と、枠ごとの設定。kind: human = 人が操作 / cpu = コンピューター、lv: CPU の強さ 1〜9
const cfg = {count: 2, slots: [{kind: 'human', char: 'astral', lv: 3}, {kind: 'cpu', char: 'elfin', lv: 3}, {kind: 'cpu', char: 'astral', lv: 3}, {kind: 'cpu', char: 'elfin', lv: 3}], stocks: 3, time: 8, stage: 'altar',
  get chars() { return this.slots.slice(0, this.count).map(s => s.char); }, set chars(list) { list.forEach((c, i) => { this.slots[i].char = c; }); }};
const players = () => cfg.slots.slice(0, cfg.count);
let cpus = [];
showStage(cfg.stage);
const safeStorage = (() => { try { return window.localStorage; } catch { return {getItem: () => null, setItem() {}, removeItem() {}}; } })();
const profiles = new Profiles(safeStorage);
const useProfiles = () => controls.setProfiles([0, 1, 2, 3].map(i => profiles.get(profiles.selected(i))));
useProfiles();
const music = createMusic(au, safeStorage);
let sudden = false, next = null;
let state = null, views = [], mode = 'menu', countdown = 0, paused = false, endT = 0, stats = [], slowK = 0, final = null, victory = null;
let tr = null, keepT = null;   // トレーニング中だけ入る。keepT: 入る前の、対戦の設定
const training = new Training(ui, {controls, sfx: (n, o) => au.sfx(n, o)});
function onTrain(on) { if (on === !!cfg.training) return; cfg.training = on; if (on) { keepT = {count: cfg.count, kinds: cfg.slots.map(s => s.kind)}; cfg.count = 2; cfg.slots[0].kind = 'human'; cfg.slots[1].kind = 'cpu'; } else { cfg.count = keepT.count; keepT.kinds.forEach((k, i) => { cfg.slots[i].kind = k; }); keepT = null; } }
const cache = new Map();   // スロットとキャラごとに、読み込んだ見た目を使い回す
window.__game = {get net() { return net; }, get online() { return online; }, quick() { menu.screen = 'stage'; start(); }, get state() { return state; }, set state(s) { state = s; }, get mode() { return mode; }, cfg, controls, profiles};   // 動作確認用

const overlay = el('div', 'overlay'); overlay.hidden = true; ui.append(overlay);
const splash = el('div', 'splash'); splash.hidden = true; ui.append(splash);   // 試合前の「誰 対 誰」
const flash = el('div', 'koflash'); ui.append(flash);                          // 撃墜の瞬間の光
const bigname = el('div', 'bigname'); bigname.hidden = true; ui.append(bigname);   // 勝ちポーズが決まった瞬間に出る名前
const wipe = el('div', 'wipe'); ui.append(wipe);                               // 場面を切り替えるときの白い光
const INTRO = 94, BEAT = 44, COUNT = 24 + BEAT * 3, SLOW = .25;   // 誰 対 誰 → 登場（ENTRY）→ 3・2・1
function showOverlay(html, onClick) { overlay.innerHTML = html; overlay.hidden = false; overlay.onclick = e => { const b = e.target.closest('button'); if (b && onClick) onClick(b.dataset.a); }; if (mode !== 'count') overlay.querySelector('button')?.focus(); }

// 通信対戦。net: 部屋にいて試合をしている間だけ入る {room, play}。keep: 部屋に入る前の、1 台用の設定
let net = null, keep = null;
// 実況: 大きな文字と一緒に声を出す。声がある時は、合図の音は小さくする
const call = (text, cls, v, rate = 1) => { hud.say(text, cls); const n = CALLS[text]; au.sfx('ready', {v: n && au.has(n) ? v * .35 : v, rate}); if (n) au.voice(n, 1); };
// 観客。同じ声が続かないよう、2 つあるものは交互に
let crowd = null; const turnOf = {}; const cheer = L => { for (const q of L) { const two = au.has(q.n + '2'), n = two && (turnOf[q.n] = !turnOf[q.n]) ? q.n + '2' : q.n; au.voice(n, q.v * .62); } };
const online = createOnline({storage: safeStorage, view, showStage, au,
  onStart: room => { const I = room.info; if (!keep) keep = {count: cfg.count, slots: cfg.slots.map(s => ({...s})), stocks: cfg.stocks, time: cfg.time, stage: cfg.stage, tm: cfg.tm, ta: cfg.ta}; cfg.count = I.players.length; cfg.tm = I.tm; cfg.ta = I.ta; cfg.stocks = I.stocks; cfg.time = I.time; cfg.stage = I.stage; I.players.forEach((p, i) => { cfg.slots[i] = {kind: 'net', char: p.char, skin: p.skin, team: p.team, name: p.name, lv: 3}; }); net = {room, g: I.g, play: null}; start(); },
  onLobby: () => { if (net) { net = null; toMenu('room'); } restore(); }, onEnd: () => { const was = !!net; net = null; restore(); if (was || menu.screen === 'room') toMenu('online'); else menu.redraw(); }});
function restore() { if (!keep) return; cfg.slots.splice(0, 4, ...keep.slots); cfg.count = keep.count; cfg.stocks = keep.stocks; cfg.time = keep.time; cfg.stage = keep.stage; cfg.tm = keep.tm; cfg.ta = keep.ta; keep = null; }
// 枠の呼び名。通信対戦では、その人の名前（記号は取り除いてある）
const nameOf = i => cfg.slots[i].kind === 'cpu' ? 'CPU Lv.' + cfg.slots[i].lv : cfg.slots[i].kind === 'net' && cfg.slots[i].name !== 'ななし' ? cfg.slots[i].name : i + 1 + 'P';
const netbar = el('div', 'netbar', '<span></span><button>やめる</button>'), netwait = el('div', 'netwait', '通信を待っています…'); netbar.hidden = netwait.hidden = true; ui.append(netbar, netwait);
const askQuit = () => { if (net && /^(count|fight|sudden|end)$/.test(mode)) showOverlay('<h2>試合をやめますか</h2><p>やめると、部屋からも出ます。試合は止まりません。</p><button data-a="go">続ける</button><button data-a="quit">やめる</button>', a => { overlay.hidden = true; if (a === 'quit') { net = null; online.quit(); restore(); toMenu('online'); } }); };
// ポーズ（1 台で遊ぶとき）。Esc かコントローラーの右の小さいボタン。通信対戦は止められないので、やめるかどうかだけ聞く
let padPause = false, hush = false;   // hush: 設定を閉じた時のボタンが、そのまま技にならないように、離すまで数えない
const BTN = ATTACK | SPECIAL | JUMP | SHIELD | GRAB, quiet = a => { if (!hush) return a; let any = 0; const o = a.map(v => { any |= v & BTN; return v & ~BTN; }); if (!any) hush = false; return o; };
// トレーニングの設定画面
function trainMenu(focus) {
  paused = true; showOverlay(training.html(), a => {
    if (a === 'touch') { overlay.hidden = true; touch.edit(() => trainMenu('touch')); return; }
    if (training.set(a, state)) { au.sfx('step', {v: .25}); if (a.startsWith('act:') || a.startsWith('lv:')) { cpus[1] = null; if (training.o.act !== 'human') controls.takeLost(); } trainMenu(a); return; }
    paused = false; hush = true; overlay.hidden = true; loop.reset(); document.activeElement?.blur(); if (a === 'place') placeBack(); else if (a !== 'go') toMenu(a); });
  pause.go = () => overlay.querySelector('[data-a="go"]').click(); (overlay.querySelector(`[data-a="${focus}"]`) || overlay.querySelector('[data-a="go"]')).focus({preventScroll: true});
}
function placeBack() { state = training.d.place(state); before = null; fx.clear(); }
function pause() {
  if (net || paused || mode !== 'fight') return; if (tr) { au.sfx('step', {v: .5}); trainMenu(); return; } paused = true; au.sfx('step', {v: .5});
  const go = () => { paused = false; hush = true; overlay.hidden = true; loop.reset(); document.activeElement?.blur(); };
  showOverlay(`<div class="pz"><h2>ポーズ</h2><p>${STAGES[cfg.stage].name}<small>毎秒${pace.fps()}コマ</small></p>${[['go', '続ける'], ['again', 'はじめからやり直す'], ['help', 'あそびかた'], ...(touch.used ? [['touch', 'ボタンの配置']] : []), ['chars', 'ファイター選択へ'], ['stage', 'ステージ選択へ']].map(([a, t], i) => `<button data-a="${a}" style="--n:${i}">${t}</button>`).join('')}</div>`, a => {
    if (a === 'touch') { overlay.hidden = true; touch.edit(() => { paused = false; pause(); }); return; }
    if (a === 'go') go(); else if (a === 'again') { paused = false; start(true); } else if (a === 'help') showOverlay(`<div class="help"><h3>あそびかた</h3>${HELP}<button data-a="x">とじる</button></div>`, () => { paused = false; pause(); }); else { paused = false; toMenu(a); } });
  pause.go = go;
}
addEventListener('keydown', e => { if (e.code !== 'Escape' || e.repeat || net || mode !== 'fight') return; e.preventDefault(); if (!paused) pause(); else if (overlay.querySelector('.pz,.tp')) pause.go(); });
addEventListener('keydown', e => { if (!tr || paused || mode !== 'fight' || e.repeat) return; const a = tr.key(e.code); if (a && tr.act(a, state) === 'place') placeBack(); });
let padBack = false;
function padMenu() { let on = false, sel = false; for (const i of controls.padList()) { const b = navigator.getGamepads()[i]?.buttons; if (b?.[9]?.pressed) on = true; if (b?.[8]?.pressed) sel = true; } if (sel && !padBack && tr && mode === 'fight' && !paused) placeBack(); padBack = sel; if (on && !padPause && mode === 'fight' && !net) { if (!paused) pause(); else if (overlay.querySelector('.pz,.tp')) pause.go(); } padPause = on; }
netbar.querySelector('button').onclick = e => { e.currentTarget.blur(); askQuit(); };
addEventListener('keydown', e => { if (e.code === 'Escape' && net && mode !== 'menu' && mode !== 'result') { if (overlay.hidden) askQuit(); else overlay.hidden = true; } });
// スマホの操作ボタン。試合中だけ出す
const touch = createTouch({root: ui, storage: safeStorage, onPause: () => { if (net) askQuit(); else pause(); }}); controls.touch = touch.fingers; window.__game.touch = touch;
const mySlot = () => net ? net.room.slot : tr ? 0 : players().findIndex(p => p.kind === 'human');
touch.fingers.face = () => state?.fighters[mySlot()]?.face ?? 1;
const menu = createMenu({touch, online, onTrain, ui, cfg, controls, profiles, useProfiles, players, au, music, view, stages, showStage, showOverlay, hideOverlay: () => { overlay.hidden = true; }, onStart: () => start()});
overlay.remove(); ui.append(overlay);

// ---- 試合 ----
// same: 同じ組み合わせのまま始める（やり直し・読み込み直し）。そうでなければ、おまかせをここで決める
const teams = () => !!cfg.tm && !cfg.training;
// 「誰 対 誰」の並び: チーム戦では、同じチームをとなりどうしにする
const rowOf = () => players().map((_, i) => i).sort((a, b) => teams() ? cfg.slots[a].team - cfg.slots[b].team || a - b : a - b);
// ％表示が画面の下をどれだけ使っているか。カメラは、足元がその上に来るように写す
const fitLow = () => { const h = hud.bar ? hud.bar.offsetHeight : 0; if (h) view.low = Math.min(-.2, Math.max(-.6, 2 * (h + innerHeight * .03) / innerHeight - 1)); };
addEventListener('resize', () => setTimeout(fitLow, 50));
async function start(same = false) {
  if (!net && !same) { roll(players(), Object.keys(CHARS)); if (cfg.stageRnd) cfg.stage = any(Object.keys(STAGES)); }
  tr = null; training.hide(); const N = net, stale = () => N !== net || (N && N.g !== N.room.info.g);
  au.init(); endVictory();
  menu.hide(); overlay.hidden = true; netbar.hidden = !N; netwait.hidden = true; if (!MANUAL && !N) wake(cfg.count);
  showOverlay('<p class="load">読み込み中…</p>');
  try {
    for (const v of views) v.hide();
    views = []; settle(players()); if (teams()) share(players()); paint(players(), teams());
    for (let i = 0; i < cfg.count; i++) {
      const key = i + ':' + cfg.chars[i];
      if (!cache.has(key)) cache.set(key, await FighterView.create(view.scene, cfg.chars[i], i));
      views.push(cache.get(key)); cache.get(key).dress(okSkin(cfg.slots[i].skin)); cache.get(key).recolor(teams()); cache.get(key).setLabel(i, cfg.training ? (i ? '相手' : '自分') : cfg.slots[i].kind === 'cpu' ? 'CPU' : nameOf(i));
    }
  } catch (e) {
    console.error(e); mode = 'menu'; if (N) { if (net === N) { net = null; online.quit(); restore(); toMenu('online'); } return; }
    showOverlay('<h2>読み込めませんでした</h2><p>通信の状態を確かめてから、もう一度お試しください。</p><button data-a="retry">もう一度読み込む</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'retry') start(true); else toMenu(); });
    return;
  }
  if (stale()) return;
  if (N) {   // 全員の読み込みが終わるまで待つ
    showOverlay('<p class="load">ほかの人の読み込みを待っています…</p>'); N.room.loaded();
    while (!stale() && N.room.info.phase !== 'play') await new Promise(r => setTimeout(r, 30)); if (stale()) return;
  }
  if (pace.level) { await quality.load(); if (stale()) return; } setQuality();
  overlay.hidden = true;
  showStage(cfg.stage); stats = cfg.chars.map(() => ({taken: 0, falls: 0}));
  cpus = cfg.training ? [null, null] : players().map((p, i) => p.kind === 'cpu' ? new CpuLine(p.lv, (Math.random() * 1e9 | 0) + i, i, !MANUAL) : null);
  state = createMatch({stage: cfg.stage, stocks: cfg.stocks, time: cfg.training ? 0 : cfg.time, players: cfg.chars.map((c, i) => teams() ? {char: c, team: cfg.slots[i].team} : {char: c}), ta: teams() && cfg.ta ? 1 : 0, duel: cfg.chars.length === 2});
  if (N) N.play = N.room.begin(0, state); before = null;
  crowd = new Crowd(STAGES[cfg.stage].blast, STAGES[cfg.stage].ground);
  setFine(cfg.chars.length > 2);   // 3 人以上のときは布の計算を軽くする
  fx.views = views; fx.clear(); fx.warm(view); view.snap(); hud.start(state, players().map((p, i) => cfg.training ? (i ? '相手' : '自分') : nameOf(i)), cfg.slots.map(s => s.skin), players().map((p, i) => net ? i === net.room.slot : p.kind === 'human')); hud.box.classList.remove('fin', 'pre'); hud.box.classList.toggle('train', !!cfg.training); fitLow();
  if (cfg.training) { tr = training; state = tr.start(state); splash.hidden = true; sudden = false; mode = 'fight'; paused = false; for (const v of views) v.ent = undefined; hud.say(''); music.battle(cfg.stage); loop.reset(); return; }
  // 試合前: 対戦する 2 人とステージ名を見せてから、カウントに入る
  const who = nameOf;
  const side = i => `<div class="sp sp${i}" style="--c:${SLOT_COLOR[i]}"><img src="${art('cut', cfg.chars[i], cfg.slots[i].skin)}" alt=""><div class="spn"><b>${who(i)}</b>${CHARS[cfg.chars[i]].name}</div></div>`;
  splash.className = 'splash n' + cfg.count;
  splash.innerHTML = `${rowOf().map((i, n) => side(i).replace('sp' + i + '"', 'sp' + n + '"')).join('')}${dial('', {num: false})}<div class="spv">VS</div><div class="sps">${STAGES[cfg.stage].name}</div>`; splash.hidden = false; splash.classList.remove('out'); void splash.offsetWidth; splash.classList.add('in');
  splash.querySelector('.sps').insertAdjacentHTML('beforeend', `<small>♪ ${music.battle(cfg.stage)}</small>`);
  hud.box.classList.add('pre'); au.sfx('ready', {v: .7});
  sudden = false; mode = 'count'; countdown = INTRO + ENTRY + COUNT; for (const v of views) v.ent = -1; paused = false; loop.reset();
}
function endVictory() { bigname.hidden = true; if (victory) victory.end(); victory = null; }
function toMenu(to = 'chars') { endVictory(); tr = null; training.hide(); if (to === 'home' && cfg.training) onTrain(false); netbar.hidden = netwait.hidden = true; mode = 'menu'; overlay.hidden = true; splash.hidden = true; hud.hide(); for (const v of views) v.hide(); state = null; menu.show(to); music.menu(to); }
// 決着のあと: 白い光で場面を切り替え、勝った人が勝ちポーズを取る。決まったところで成績を並べる
const winner = () => { const r = final && result(final); return r && r.type === 'win' ? r.slot : -1; };
// 並び順: 勝ったチーム → 残りの多いチーム。チームの中では残りの多い人から（個人戦は 1 人 = 1 チーム）
const place = () => { const w = winner() < 0 ? -1 : final.fighters[winner()].team; return tally(final.fighters).sort((a, b) => (b.team === w) - (a.team === w) || b.stocks - a.stocks || a.dmg - b.dmg); };
const order = () => place().flatMap(q => [...q.who].sort((a, b) => (b.slot === winner()) - (a.slot === winner()) || b.stocks - a.stocks || a.dmg - b.dmg));
function celebrate() {
  if (au.has('cend')) au.voice('cend', .5);
  wipe.classList.remove('on'); void wipe.offsetWidth; wipe.classList.add('on');
  hud.say(''); hud.hide(); fx.clear(); mode = 'result'; netbar.hidden = netwait.hidden = true; if (net) overlay.hidden = true; setFine(false);
  victory = new Victory(views, order().map(f => f.slot), winner(), {mates: winner() < 0 ? [] : final.fighters.filter(f => mates(f, final.fighters[winner()])).map(f => f.slot), fx, sfx: (n, o) => au.sfx(n, o), color: SLOT_COLOR[Math.max(0, winner())]}); if (winner() >= 0) music.win(); else music.menu('chars');
  if (winner() < 0) finish(); else { const f = final.fighters[winner()]; victory.onhit = () => { bigname.textContent = teams() ? teamName(f.team) : CHARS[f.char].name; bigname.style.setProperty('--c', SLOT_COLOR[f.slot]); bigname.hidden = false; }; }
}
function finish() {
  const win = winner(), state = final, why = state.timer <= 0 ? 'タイムアップ' : 'ゲームセット', list = order(), P = place(), wt = win < 0 ? -1 : final.fighters[win].team, rank = f => win < 0 ? '-' : P.findIndex(q => q.team === f.team) + 1; victory.shown = true; bigname.hidden = true;
  const row = f => `<div class="rrow ${f.team === wt ? 'win' : ''}" style="--c:${SLOT_COLOR[f.slot]}"><span class="rk">${rank(f)}</span><img src="${art('fc', f.char, cfg.slots[f.slot].skin)}" alt=""><div class="rn"><b>${nameOf(f.slot)}</b>${CHARS[f.char].name}</div>
      <dl><dt>残り<wbr>ストック</dt><dd>${f.stocks}</dd><dt>撃墜<wbr>された回数</dt><dd>${stats[f.slot].falls}</dd><dt>受けた<wbr>ダメージ</dt><dd>${(stats[f.slot].taken / 10).toFixed(1)}%</dd></dl></div>`;
  showOverlay(`<div class="res ${win < 0 ? 'draw' : ''}" style="--c:${win >= 0 ? SLOT_COLOR[win] : '#f3d58a'}"><div class="rbg"></div>${dial()}
      <div class="rmain"><p class="why">${why}</p><h2>${win >= 0 && teams() ? `<small>${P[0].who.length > 1 ? 'チーム' : nameOf(win)}の勝ち</small>${teamName(wt)}` : win >= 0 ? `<small>${cfg.slots[win].kind === 'cpu' ? 'CPU' : nameOf(win)} の勝ち</small>${CHARS[state.fighters[win].char].name}` : '引き分け'}</h2>
      <div class="rrows">${list.map(row).join('')}</div>
      <div class="rbtn">${net ? (net.room.host ? '<button data-a="nagain">もう一度</button><button data-a="nroom">部屋に戻る</button>' : '<button data-a="wait" disabled>部屋を作った人が次を選んでいます</button>') + '<button data-a="nquit">部屋を出る</button>' : '<button data-a="again">もう一度</button><button data-a="chars">ファイター選択へ</button><button data-a="stage">ステージ選択へ</button>'}</div></div></div>`, a => {
    if (a === 'again') start(); else if (a === 'nagain') net.room.start(); else if (a === 'nroom') net.room.lobby(); else if (a === 'nquit') { net = null; online.quit(); restore(); toMenu('online'); } else if (a !== 'wait') toMenu(a); });
}
// 撃墜・ダメージの、画面の揺れや数の記録
function react(e, count = true, s = state) {
  const pad = net ? (e.slot === net.room.slot ? 0 : -1) : e.slot;   // 通信対戦では、自分のコントローラーは 1 台目
  if (e.k === 'hit') { if (count) stats[e.slot].taken += e.v; hud.hurt(e.slot, e.v); controls.rumble(pad, Math.min(1, .25 + e.v / 180), 90 + e.v); }
  else if (e.k === 'clash' || e.k === 'guard') controls.rumble(pad, .25, 70);
  else if (e.k === 'ko') {
    stats[e.slot].falls++; hud.ko(e.slot); { const n = !sudden && !tr && scoreOf(s); if (n) hud.score(n); } controls.rumble(pad, 1, 420);
    if (e.v) return;   // 星になる撃墜は、光が差さない
    // 撃墜の光: 飛ばされた側の色で、画面のその方向から光が差す
    const b = blastOf(state), px = (e.x - b.x0) / (b.x1 - b.x0) * 100, py = (1 - (e.y - b.y0) / (b.y1 - b.y0)) * 100;
    flash.style.setProperty('--c', SLOT_COLOR[e.slot]); flash.style.setProperty('--x', Math.max(0, Math.min(100, px)) + '%'); flash.style.setProperty('--y', Math.max(0, Math.min(100, py)) + '%');
    flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
  }
}
// 通信対戦の 1 コマ。撃墜と決着は、全員の入力がそろって確定してから見せる
function netStep() {
  controls.takeLost(); const P = net.play, r = P.tick(controls.poll(1, [true])[0]); before = r.moved ? state : r.state; state = r.state;
  netwait.hidden = P.stall < 40; if (state.frame % 30 === 0) netbar.firstChild.textContent = net.room.rtt ? `通信 ${Math.round(net.room.rtt)}ミリ秒` : '';
  for (const q of r.plays) if (q.e.k !== 'ko') { fx.play(q.e, q.state); react(q.e, false); }
  if (crowd && r.moved) { crowd.net = true; cheer(crowd.step({...state, events: r.plays.map(q => q.e)})); }   // 撃墜の歓声だけは、確定してから
  for (const s of r.final) { if (crowd && s.events.some(e => e.k === 'ko')) cheer(crowd.ko()); for (const e of s.events) if (e.k === 'hit') stats[e.slot].taken += e.v; else if (e.k === 'ko') { fx.play(e, s); react(e, true, s); } if (s.over) { state = s; before = null; P.sealed = true; break; } }
}
function stepFn() {
  if (net && net.play && mode !== 'fight') net.play.pump();
  if (mode === 'count') {
    countdown--;
    if (countdown > COUNT + ENTRY) return;   // まだ「誰 対 誰」を見せている
    if (!splash.hidden && !splash.classList.contains('out')) { splash.classList.add('out'); setTimeout(() => { splash.hidden = true; }, 350); }
    const e = COUNT + ENTRY - countdown; if (!sudden && e >= 0) views.forEach((v, i) => { if (v.ent === undefined) return; v.ent = e - enterAt(i, views.length); if (v.ent === 0) { const f = state.fighters[i]; fx.v.arrive(new THREE.Vector3(f.x / 1000, f.y / 1000, 0)); au.sfx('cast', {v: .7, rate: 1.15}); } });
    if (countdown > COUNT) return;   // 登場
    hud.box.classList.remove('pre');
    const n = Math.ceil((countdown - 24) / BEAT);
    if (countdown > 24) { if (hud.shown !== n) { hud.shown = n; call(String(n), 'num', .5); } }
    else if (hud.shown !== 0) { hud.shown = 0; call('GO!', 'call', .8, 1.4); cheer([{n: 'cko', v: .55}]); }
    if (countdown <= 0) { mode = 'fight'; for (const v of views) v.ent = undefined; hud.shown = -1; setTimeout(() => { if (mode === 'fight') hud.say(''); }, 500); }
    return;
  }
  if (mode === 'sudden') {
    // 引き分け: 同点の人だけで、300％ の一発勝負
    if (--countdown === 75) { state = next; before = null; fx.clear(); view.snap(); for (const v of views) v.hide(); call('SUDDEN DEATH', 'call', .9, .7); crowd = null; }
    if (countdown <= 0) { mode = 'count'; countdown = 30; hud.shown = -1; } return;
  }
  if (mode === 'end') {
    // 決着のあとも、入力なしのまま 1/4 の速さで計算を進める。止めてしまうと、走っている足だけがその場で回り続ける
    if (--endT <= 0) { celebrate(); return; }
    slowK += SLOW; if (slowK >= 1) { slowK -= 1; before = state; state = step({...state, over: false, res: null, timer: Math.max(2, state.timer)}, state.fighters.map(() => 0)); state = {...state, over: true, res: final.res, timer: final.timer}; fx.consume(state); }
    return;
  }
  if (mode !== 'fight' || paused) return;
  if (!net && controls.takeLost() && players().some(p => p.kind === 'human')) { paused = true; showOverlay('<h2>コントローラーが外れました</h2><p>つなぎ直してから再開してください。</p><button data-a="go">再開</button><button data-a="menu">設定に戻る</button>', a => { if (a === 'go') { paused = false; overlay.hidden = true; loop.reset(); } else toMenu(); }); return; }
  if (net) { netStep(); if (!net || !(net.play.sealed)) return; }
  else {
    // 人の入力と CPU の入力を、枠ごとに合わせる
    if (tr && !tr.gate()) return;
    const inp = quiet(controls.poll(state.fighters.length, tr ? [true, tr.o.act === 'human'] : players().map(p => p.kind === 'human')));
    if (tr) { tr.d.before(state); if (tr.o.act === 'cpu') { if (!cpus[1]) cpus[1] = new CpuLine(tr.o.lv, Math.random() * 1e9 | 0, 1, !MANUAL); } else if (tr.o.act !== 'human') inp[1] = tr.d.input(state); }
    cpus.forEach((c, i) => { if (c) inp[i] = c.think(state); });
    before = state; state = step(state, inp); if (tr) tr.d.after(before, state);
    fx.consume(state); for (const e of state.events) react(e); if (crowd && !tr) cheer(crowd.step(state));
  }
  // 時間切れの 5 秒前から、残りの秒を大きく出す（サドンデスとトレーニングには制限時間が無い）
  const left = lastSecond(state); if (left && left !== hud.shown && !tr) { hud.shown = left; call(String(left), 'num last', .55, left === 1 ? 1.25 : 1); }
  if (state.over && !sudden && state.res.type === 'draw' && (next = suddenDeath(state))) { sudden = true; if (net) net.play = net.room.begin(1, next); mode = 'sudden'; countdown = 130; call(state.timer <= 0 ? 'TIME UP' : 'DRAW', 'call', .8); return; }
  if (state.over) { mode = 'end'; endT = 118; slowK = 0; final = state; music.stop(1.2); call(state.timer <= 0 ? 'TIME UP' : 'GAME SET', 'call fin', 0); hud.box.classList.add('fin'); }
}
// 60Hz より速い画面では、計算のコマとコマの間も動かして見せる（計算は毎秒 60 回のまま）
let before = null;
const between = (f, i, k) => {
  const p = before && before.fighters[i]; if (!p || k <= 0 || f.hitlag > 0 || f.st !== p.st || f.move !== p.move || f.t === p.t) return f; const dx = f.x - p.x, dy = f.y - p.y; if (Math.abs(dx) > 600 || Math.abs(dy) > 600) return f;
  return {...f, x: f.x + dx * k, y: f.ground ? f.y : f.y + dy * k, t: f.t + k};
};
function renderFn(dt, k = 0) {
  // 重いパソコンでは、描く細かさを自動で少しずつ下げる
  if (dt > 0 && mode === 'fight' && !paused && pace.tick(dt)) quality.load().then(setQuality);
  const sp = tr && mode === 'fight' && !paused ? tr.rate() : 1; if (sp < 1) k = tr.o.speed ? Math.min(1, tr.acc + k * sp) : 0;
  if (mode === 'end') k = slowK; else if (pace.ema > 13.5 || mode !== 'fight') k = 0;
  dt = Math.min(dt, .05) * sp; if (tr && !tr.o.speed && sp) dt = 1 / 60; const wasPad = padPause; padMenu(); menu.pad(padPause !== wasPad && mode === 'fight'); touch.show(!paused && overlay.hidden && (mode === 'fight' || mode === 'sudden' || mode === 'count' && splash.hidden), mySlot() < 0); if (paused && mode === 'fight') dt = 0;
  for (const k in stages) if (stages[k].group.visible) stages[k].update(dt);
  if (victory) { victory.update(dt); victory.camera(view.camera, dt); if (!victory.shown && victory.t > victory.show) finish(); }
  else if (state) {
    if (mode === 'end') dt *= SLOW;
    for (let i = 0; i < views.length; i++) { views[i].cam = view.camera; views[i].sync(between(state.fighters[i], i, k), dt, state, views); }
    for (let i = 0; i < views.length; i++) { const f = state.fighters[i], p = f.partner; if (p >= 0 && (f.st === 'hold' || f.st === 'throw') && state.fighters[p].st === 'held') join(views[i], views[p], between(f, i, k), state.fighters[p], state, dt); }
    // 決着の瞬間は、勝った人へゆっくり寄る
    const w = mode === 'end' ? winner() : -1;
    const E1 = mode === 'count' && !sudden && views.length === 2 ? COUNT + ENTRY - countdown : 99;   // 2 人のときは、登場する人を順に寄って写す
    if (state.sd && w < 0) view.frameArena(viewOf(state), dt); else view.frameCamera(w >= 0 ? [state.fighters[w]] : E1 < 41 ? [state.fighters[0]] : E1 < 84 ? [state.fighters[1]] : state.fighters, mode === 'end' ? dt * 1.6 : dt, E1 < 84); hud.update(state); if (mode !== 'count') hud.lens(state, view.camera); if (tr) { tr.update(); tr.zones(state, view.camera, true); }
    const dc = window.__game.cam; if (dc) { view.camera.position.set(dc.x, dc.y + dc.d * .06, dc.d); view.camera.lookAt(dc.x, dc.y, 0); }   // 動作確認用の固定カメラ
  } else menu.camera(view, dt);
  fx.syncProjs(mode === 'menu' || victory ? null : state, performance.now() / 1000);
  view.warp.step(dt); fx.update(mode === 'end' ? dt * 2.4 : dt, view.camera);   // 決着のスローの間も、光は長く残しすぎない
  view.render(!!victory || !!state && (fx.v.active || fx.projs.size > 0 || state.sd || views.some(v => v.trail.m.visible)));
}
const loop = makeLoop({stepFn, renderFn, now: () => performance.now()});
window.__game.tick = () => loop.tick();
window.__game.quality = n => { pace.level = n; return quality.load().then(setQuality); }; window.__game.pace = pace;
window.__game.render = () => renderFn(1 / 60);
window.__game.view = () => ({views, STRIDE, fx});
window.__game.scene = () => view.scene;
window.__game.step1 = () => stepFn();
window.__game.debug = () => ({cam: view.camera.position.toArray().map(v => Math.round(v * 100) / 100), fx: fx.fx.items.length, projs: fx.projs.size, tris: view.renderer.info.render.triangles, calls: view.renderer.info.render.calls});
// 動作確認用: n フレーム進める。draw が true なら毎フレーム描く
window.__game.advance = (n, draw = true) => { for (let i = 0; i < n; i++) { stepFn(); if (draw || i === n - 1) renderFn(1 / 60); } };
// 動作確認用: ?manual を付けると自動では進めない
// 途中で何か失敗しても画面が止まったままにならないよう、次のフレームは必ず予約する
let drawn = 0;   // 最後に描いた時刻
if (!MANUAL) (function frame() { requestAnimationFrame(frame); drawn = performance.now(); try { loop.tick(); } catch (e) { console.error(e); } })();
// 通信対戦の間は、タブが裏に回っても計算を続ける（止まると相手まで待たせてしまう）
// 裏にいると申告しないブラウザもあるので、描画が止まっているかどうかで見る
const behind = () => { if (net && !MANUAL && performance.now() - drawn > 150) loop.run(); };
if (!MANUAL) setInterval(behind, 100);
online.wake = behind;
document.addEventListener('visibilitychange', () => { loop.reset(); if (!au.idle() || !document.hidden) au.suspend(document.hidden); });
