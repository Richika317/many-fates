// メニュー: タイトル → モード → ルール → ステージ → ファイター（コマを置く）→ 準備完了。マウス、キーボード、コントローラーのどれでも操作できる
import * as THREE from 'three';
import {SLOT_COLOR} from '../view/fighterview.js';
import {STAGES} from '../sim/stage.js';
import {STOCKS, TIMES} from '../sim/match.js';
import {CHARS} from '../sim/chars.js';
import {settle, free, QTILE} from './skins.js';
import {share, split, paint} from './team.js';
import {tiles, panel, dots, Hands, Table, step} from './fsel.js';
import {openKeyConfig} from './keyconfig.js';
import {dial} from './deco.js';

const k = t => t.split(' ').map(x => `<kbd>${x}</kbd>`).join(''), b = (t, c = '') => `<i class="pb ${c}">${t}</i>`;
export const HELP = `<p>攻撃を当てて％をためるほど、相手は遠くへ飛びます。画面の外まで飛ばすと撃墜。先にストックがなくなった人の負けです。</p>
  <p>スマホでは、試合中に画面のボタンが出ます。位置・大きさ・濃さは、ポーズの「ボタンの配置」で変えられます。</p>
  <table class="keys"><tr><th></th><th>キーボード</th><th>コントローラー</th></tr>
  <tr><td>移動・ダッシュ</td><td>${k('A D')}<small>歩きは ${k('左Shift')} を足す</small></td><td>${b('左スティック', 'w')}<small>はじくとダッシュ</small></td></tr>
  <tr><td>攻撃</td><td>${k('J')}<small>方向を足すと強攻撃。弱は押しっぱなしでも続く</small></td><td>${b('右')}</td></tr>
  <tr><td>スマッシュ</td><td>${k('← → ↑ ↓')}<small>長く押すとため</small></td><td>${b('右スティック', 'w')}</td></tr>
  <tr><td>必殺技</td><td>${k('K')}<small>方向なし・横・上・下の4種類</small></td><td>${b('下')}</td></tr>
  <tr><td>ジャンプ</td><td>${k('スペース')}<small>空中でもう1回。小ジャンプは ${k('I')}</small></td><td>${b('上')}${b('左')}<small>2つ同時押しで小ジャンプ</small></td></tr>
  <tr><td>つかみ</td><td>${k('U')}<small>つかんだら方向で投げ</small></td><td>${b('L1')}${b('R1')}</td></tr>
  <tr><td>ガード・回避</td><td>${k('L')}<small>押しながら左右・下で回避</small></td><td>${b('L2')}${b('R2')}</td></tr>
  <tr><td>盾を傾ける</td><td>${k('L K')}<small>を押したまま方向</small></td><td>ガード中にスティックをゆっくり倒す</td></tr>
  <tr><td>床を降りる・急降下</td><td>${k('S')}</td><td>スティック下</td></tr></table>
  <p class="cred">実況の声: Kenney（kenney.nl）、観客の声: Freesound の録音（どちらも CC0）。効果音: ElevenLabs（elevenlabs.io）</p>`;
const NOTE = {rnd: '始める時に、どれか1つに決まります', altar: '足場が3枚。上を取り合う、読み合いの多いステージ', summit: '足場のない平らな床。まっすぐ向き合って戦うステージ'};
const MODES = [['対戦', '1台で2〜4人。CPUだけの観戦もできます', 'data-go="rule"'], ['トレーニング', '相手の％や動きを決めて、技をためせます', 'data-go="train"'], ['オンライン', 'はなれた人と2〜4人で', 'data-go="online"'], ['操作設定', 'キーとボタンの割り当て', 'data-cfg="0"'], ['あそびかた', '操作と基本のルール', 'data-help="1"'], ['音量', '曲と効果音の大きさ', 'data-vol="1"']];
// ルールの行: [印, 名前, 選べる値, 値の見せ方, 説明]
const RULES = [['tm', '形式', [0, 1], v => ['個人戦', 'チーム戦'][v], v => v ? '2つ以上のチームに分かれて戦います' : '全員が敵。最後まで残った人の勝ちです'],
  ['ta', '味方への攻撃', [0, 1], v => ['なし', 'あり'][v], v => v ? '味方にも攻撃が当たります' : '味方には攻撃が当たりません'],
  ['stocks', 'ストック', STOCKS, v => String(v), v => `${v}回撃墜されると負けです`],
  ['time', '制限時間', TIMES, v => v ? v + '分' : 'なし', v => v ? `${v}分たつと終わり。残りストックと％で勝敗が決まります` : '時間切れはありません']];

export function createMenu({ui, cfg, controls, profiles, useProfiles, players, au, music, view, stages, touch, showStage, showOverlay, hideOverlay, onStart, online, onTrain}) {
  const box = document.createElement('div'); ui.append(box);
  let screen = 'title', active = 0, shots = null, T = 0, padWas = {}, padAt = 0, picked = -1, keyed = false, sel = 0, row = 0;
  const who = (p, i) => cfg.training ? (i ? '相手' : '自分') : p.kind === 'cpu' ? 'CPU' : i + 1 + 'P', M = {};
  const top = (back, title, right = '', tab = '') => `<header class="cs-top"><button class="back" data-go="${back}">もどる</button><div class="cs-tab">${tab || `<span>${title}</span>`}</div>${right}</header>`;
  const rows = () => RULES.filter(r => r[0] !== 'ta' || cfg.tm), ar = l => `<i class="ar ${l ? 'l' : ''}"></i>`;
  const ruleText = () => `<button class="cs-rule" data-go="rule" aria-label="ルールを変える">ルール <b>${cfg.stocks}</b>ストック <b>${cfg.time || 'なし'}</b>${cfg.time ? '分' : ''}</button>`;
  // コマ: 置いてあるか、どの手が持っているか
  const table = new Table(), hands = new Hands(ui), mouse = hands.hand('m', 0); let band = false, moved = false, pinch = null;
  const seenP = i => players().map((p, j) => j !== i && !table.on[j] && !over1(j) ? {...p, rnd: 1} : p);   // まだ置いていない人の色は、ふさがっていない事にする
  const pan = (i, P = players()) => { const p = P[i], wait = !table.on[i] && !over1(i), tr = cfg.training;
    return panel({i, p, wait, act: i === active, cls: i === picked ? 'new' : '', attr: `data-panel="${i}"`, team: cfg.tm && !tr ? {attr: `data-team="${i}"`} : null, skins: dots(seenP(i), i, n => `data-skin="${i}:${n}"`),
      tag: tr ? who(p, i) : `${who(p, i)}`, tagAttr: tr ? '' : `data-kind="${i}:${p.kind === 'cpu' ? 'human' : 'cpu'}" aria-label="${who(p, i)}。押すと、人と CPU が入れ替わる"`,
      extra: p.kind === 'cpu' ? (tr ? '' : `<span class="cs-lv">つよさ<button data-lvset="${i}:${Math.max(1, p.lv - 1)}" aria-label="弱くする">${ar(1)}</button><b>${p.lv}</b><button data-lvset="${i}:${Math.min(9, p.lv + 1)}" aria-label="強くする">${ar()}</button></span>`)
        : `${profiles.names().length > 1 ? `<button data-prof="${i}" aria-label="操作設定を切り替える">${profiles.selected(i).replace(/[<>&"]/g, '')}</button>` : ''}<button data-cfg="${i}">操作設定</button>`}); };
  const hov = new Map(), over1 = i => hov.has(i);   // 持ったコマが、いま顔の札の上にあるか

  const DRAW = {
    title: () => `${dial('td')}<div class="tart"><img src="./img/cut_elfin.webp" alt="" class="b"><img src="./img/cut_astral.webp" alt="" class="a"></div>
      <div class="logo"><h1><span>メニー</span><span>フェイツ</span></h1><p>MANY FATES</p></div><button class="start" data-go="home">はじめる</button>`,
    home: () => `${dial('hd')}<div class="hart"><img src="./img/cut_elfin.webp" alt="" class="b"><img src="./img/cut_astral.webp" alt="" class="a"></div>
      <nav class="wheel">${MODES.map((m, i) => `<button class="mode m${i + 1}" ${m[2]} style="--i:${i}"><b>${m[0]}</b><small>${m[1]}</small></button>`).join('')}</nav>
      <button class="back float" data-go="title">もどる</button>`,
    rule: () => { const R = rows(), r = R[Math.min(row, R.length - 1)], v = r[3](cfg[r[0]] || 0);
      return top('home', 'ルール') + `<div class="rl-pic">${dial()}<b class="${v.length > 2 ? 'w' : ''}">${v}</b></div><div class="rl">${R.map((q, n) => `<div class="rl-r ${q === r ? 'cur' : ''}" style="--n:${n}" data-rown="${n}"><button data-row="${n}">${q[1]}</button><span class="v"><button data-step="${q[0]}:-1" tabindex="-1" aria-label="${q[1]}を前へ">${ar(1)}</button><b>${q[3](cfg[q[0]] || 0)}</b><button data-step="${q[0]}:1" tabindex="-1" aria-label="${q[1]}を次へ">${ar()}</button></span></div>`).join('')}</div>
        <footer class="sel-foot"><p>${r[4](cfg[r[0]] || 0)}</p><button class="sel-go" data-go="stage">ステージへ</button></footer>`; },
    chars: () => {
      const tm = cfg.tm && !cfg.training, P = players(); table.fit(P.length); settle(P.filter((p, i) => table.on[i] || over1(i))); if (tm) share(P); const hum = P.filter(p => p.kind === 'human').length, need = hum - 1 - controls.padCount(), ok = table.ready(), was = band; band = ok;
      const c = holding(), tell = ok ? (hum > 1 && need > 0 ? `コントローラーがあと<b>${need}台</b>必要です` : hum === 0 ? '全員CPUなので観戦になります' : '') : `<b>${who(P[c] || P[0], Math.max(0, c))}</b>のコマを、使うファイターに置いてください`;
      return top(cfg.training ? 'home' : 'stage', 'トレーニング', cfg.training ? '' : ruleText(), cfg.training ? '' : ['個人戦', 'チーム戦'].map((t, n) => `<button data-tm="${n}" class="${(cfg.tm || 0) === n ? 'on' : ''}">${t}</button>`).join(''))
        + tiles(c => `data-pick="${c}"`, P.filter((p, i) => table.on[i]).map(p => p.rnd ? 'rnd' : p.char)) + `<p class="cs-say" role="status">${tell}</p>
        <div class="cs-panels n${P.length}">${P.map((p, i) => pan(i, P)).join('')}${cfg.training ? '' : `<div class="cs-add"><button data-k="count" data-v="${P.length + 1}" ${P.length > 3 ? 'disabled' : ''} aria-label="1人ふやす">+</button><button data-k="count" data-v="${P.length - 1}" ${P.length < 3 ? 'disabled' : ''} aria-label="1人へらす"><i class="mn"></i></button></div>`}</div>
        ${ok ? `<button class="cs-ready ${was ? 'still' : ''}" data-go="${cfg.training ? 'stage' : 'fight'}">準備完了<small>${cfg.training ? '押すとステージへ' : '押すと対戦開始'}</small></button>` : ''}`;
    },
    ...online.draw,
    stage: () => top(cfg.training ? 'chars' : 'rule', 'ステージ', cfg.training ? '' : ruleText()) + `<div class="st-name"><h3></h3><p></p></div><button class="sel-go st-go" data-go="${cfg.training ? 'fight' : 'chars'}">${cfg.training ? 'はじめる' : 'ファイターへ'}</button>
      <div class="st-grid">${Object.keys(STAGES).map(id => `<button class="scard" data-stage="${id}"><canvas width="480" height="270" data-shot="${id}"></canvas><b>${STAGES[id].name}</b></button>`).join('')}<button class="scard rnd" data-stage="rnd">${QTILE}</button></div>`,
  };

  // ステージの小さな絵は、本物の3Dを一度だけ描いて写し取る
  function shoot() {
    if (shots) return shots; shots = {}; const cam = new THREE.PerspectiveCamera(30, 16 / 9, .1, 600), el = view.renderer.domElement;
    for (const id in stages) {
      showStage(id); stages[id].update(.01); cam.position.set(-3, 5.2, 30); cam.lookAt(0, 2.3, 0); view.renderer.setRenderTarget(null); view.renderer.render(view.scene, cam);
      const c = document.createElement('canvas'); c.width = 480; c.height = 270; const a = el.width / el.height, w = a > 16 / 9 ? el.height * 16 / 9 : el.width, h = w * 9 / 16; cam.aspect = a; cam.updateProjectionMatrix(); view.renderer.render(view.scene, cam);
      c.getContext('2d').drawImage(el, (el.width - w) / 2, (el.height - h) / 2, w, h, 0, 0, 480, 270); shots[id] = c;
    }
    showStage(cfg.stage); return shots;
  }
  // ステージ: 札の上に来るだけで、後ろの大きな見本が替わる
  const stNow = () => cfg.stageRnd ? 'rnd' : cfg.stage;
  function stMark() { const n = stNow(); box.querySelectorAll('.scard').forEach(e => e.classList.toggle('on', e.dataset.stage === n)); box.querySelector('.st-name h3').textContent = n === 'rnd' ? 'おまかせ' : STAGES[n].name; box.querySelector('.st-name p').textContent = NOTE[n] || ''; }
  function stAim(id) { if (id === stNow()) return; cfg.stageRnd = id === 'rnd'; if (!cfg.stageRnd) { cfg.stage = id; showStage(id); } au.sfx('step', {v: .25}); stMark(); }

  // ---- ファイター選択の手 ----
  const SZ = () => Math.max(34, Math.min(innerHeight * .088, innerWidth * .1)), padOwn = i => Object.values(ownPad()).includes(i);
  // コントローラー番号 → 持ち主の枠。試合中の割り当てと同じ決まり
  const ownPad = () => { const L = controls.padList(), W = players().map((p, i) => i).filter(i => players()[i].kind === 'human'), o = {}; if (!W.length) L.forEach(g => { o[g] = 0; }); else if (W.length === 1) L.forEach(g => { o[g] = W[0]; }); else L.forEach((g, k) => { const s = W[L.length >= W.length ? k : k + 1]; if (s !== undefined) o[g] = s; }); return o; };
  const holding = () => mouse.hold >= 0 ? mouse.hold : table.next(0, players(), i => !!hands.holder(i), () => false);
  const at = (x, y) => { const e = document.elementFromPoint(x, y); return e && box.contains(e) ? e : null; };
  const tileAt = (x, y) => at(x, y)?.closest('[data-pick]')?.dataset.pick || '';
  function choose(i, c) { const p = cfg.slots[i], P = seenP(i), was = p.rnd; p.rnd = c === 'rnd' ? 1 : 0; if (!p.rnd && (was || p.char !== c)) { p.char = c; p.skin = [0, 1, 2, 3].find(n => free(P, i, n)) || 0; } }
  const repanel = i => { const e = box.querySelector(`[data-panel="${i}"]`); if (e) e.outerHTML = pan(i); };
  function lift(h, i) { if (h.hold >= 0) hov.delete(h.hold); table.lift(i); h.hold = i; active = i; moved = true; au.sfx('step', {v: .5}); draw(); }
  function put(h, c) { const i = h ? h.hold : holding(); if (i < 0) return; choose(i, c); hov.delete(i); table.put(i); picked = active = i; for (const q of hands.hands.values()) if (q.hold === i) q.hold = -1; moved = false; const n = table.next(h ? h.own : 0, players(), j => !!hands.holder(j), j => h !== mouse && padOwn(j)); if (h && h.seen) h.hold = n; if (n >= 0) active = n;
    au.sfx('ok', {v: .6}); draw(); box.querySelector(`[data-tile="${c}"]`)?.classList.add('hit'); if (table.ready()) au.sfx('ready', {v: .6}); }
  // 手のある場所で「決定」を押した
  function tap(h, lone = false) {
    if (table.ready() && !moved && lone) return go(cfg.training ? 'stage' : 'fight'); const e = at(h.x, h.y); if (!e) return; const bt = e.closest('button'), t = e.closest('[data-pick]');
    if (h.hold < 0) { const c = hands.near(h.x, h.y, SZ() * .62, i => table.on[i]); if (c && (!bt || t)) return lift(h, c.i); }
    if (t) { if (h.hold < 0) { const i = active; if (!table.on[i]) return put(null, t.dataset.pick); lift(h, i); } return put(h, t.dataset.pick); }
    if (bt) return void (bt.disabled || act(bt)); const q = e.closest('[data-panel]'); if (q && table.on[+q.dataset.panel]) lift(h, +q.dataset.panel);
  }
  const cancel = h => { const own = h && table.on[h.own] ? h.own : active; if (table.on[own] && !(h && h.hold >= 0)) { if (h) lift(h, own); } else back(); };
  function table1() {   // 毎コマ: コマと手を、いまの場所に描く
    const show = screen === 'chars' && !box.hidden && !over() && !ui.querySelector('.kc'); hands.el.hidden = !(show || (screen === 'room' && !box.hidden && !over())); if (hands.el.hidden) return; const R = e => e && e.getBoundingClientRect(), z = SZ();
    if (!show) { const P = online.room ? online.room.info.players : []; for (const h of hands.hands.values()) h.seen = false; hands.set(P.map((p, i) => ({i, label: i + 1 + 'P'}))); hands.paint(); hands.layout(i => spot(P[i], i, R, z), z); return; }
    const P = players(); hands.set(P.map((p, i) => ({i, label: cfg.training ? who(p, i) : p.kind === 'cpu' ? 'CPU' : i + 1 + 'P'})));
    for (const h of hands.hands.values()) { if (h.hold >= P.length) h.hold = -1; if (!h.seen) continue;
      if (h.hold < 0 && moved) { const n = table.next(h.own, P, i => !!hands.holder(i), i => h !== mouse && padOwn(i)); if (n >= 0) { h.hold = active = n; draw(); } }
      const c = h.hold >= 0 ? tileAt(h.x, h.y) : ''; if (h.hold >= 0 && (hov.get(h.hold) || '') !== c) { const i = h.hold; if (c) { choose(i, c); hov.set(i, c); au.sfx('step', {v: .25}); } else hov.delete(i); picked = i; active = i; for (let k = 0; k < P.length; k++) repanel(k); picked = -1; } }
    const on = new Set(); for (const h of hands.hands.values()) if (h.seen) { const b = at(h.x, h.y)?.closest('button'); if (b) on.add(b); } for (const b of box.querySelectorAll('.over')) if (!on.has(b)) b.classList.remove('over'); for (const b of on) b.classList.add('over');
    hands.paint(); hands.layout(i => table.on[i] ? spot(P[i], i, R, z) : (r => r && [r.left + r.width * .5, r.top + r.height * .4, 1])(R(box.querySelector(`[data-panel="${i}"]`))), z);
  }
  const spot = (p, i, R, z) => { const r = p && R(box.querySelector(`[data-tile="${p.rnd ? 'rnd' : p.char}"]`)); return r && [r.left + r.width * (.17 + .22 * i), r.bottom - r.height * .2 - z * .5]; };
  const sig = b => b && Object.entries(b.dataset).map(([k, v]) => k + v).join();
  function draw(enter = false) {
    if (screen === 'chars' || screen === 'stage' || screen === 'rule') { const on = cfg.tm && !cfg.training; if (on) share(players()); paint(players(), on); } else if (screen !== 'room') paint([], false);
    const f = box.contains(document.activeElement) ? sig(document.activeElement) : null;
    box.className = `menu scr-${screen}${enter ? ' enter' : ''}${screen === 'chars' && mouse.seen ? ' hover-hand' : ''}`; box.innerHTML = DRAW[screen]();
    if (screen === 'stage') { const S = shoot(); for (const c of box.querySelectorAll('[data-shot]')) c.getContext('2d').drawImage(S[c.dataset.shot], 0, 0); stMark(); }
    if (screen === 'home') mark(); picked = -1;
    if (f) { const b = [...box.querySelectorAll('button,select,input')].find(e => sig(e) === f); if (b) b.focus({preventScroll: true}); }
  }
  const FIRST = {online: '[data-net="make"]', room: '.cs-tile.on', title: '.start', home: '.m1', rule: '[data-row]', stage: '.scard.on'};
  const enterPick = () => { hov.clear(); band = false; moved = false; for (const h of hands.hands.values()) h.hold = -1; mouse.seen = false; const n = table.on.indexOf(false); active = n < 0 ? 0 : n; };
  function go(to, focus = false) {
    if (to === 'fight') { onStart(); return; }
    if (to === 'train') { onTrain(true); active = 0; table.fit(2); table.clear(); to = 'chars'; } else if (to === 'home' && cfg.training) onTrain(false); else if (to === 'rule' && screen === 'home') { table.clear(); row = 0; }
    enterPick();
    screen = to; T = 0; if (to !== 'title') { au.init(); au.sfx('step', {v: .5}); music.menu(to); } draw(true); if (focus) box.querySelector(FIRST[to])?.focus();
  }
  function volume(focus) {
    const row = (k, name) => `<div class="vrow"><span>${name}</span><div class="pips">${Array.from({length: 11}, (_, n) => `<button data-a="${k}:${n}" class="${n && n <= Math.round(music.get(k) * 10) ? 'on' : ''}" aria-label="${name} ${n}">${n ? '' : '×'}</button>`).join('')}</div></div>`;
    showOverlay(`<div class="help"><h3>音量</h3>${row('bgm', '曲')}${row('sfx', '効果音')}<button data-a="x">とじる</button></div>`, a => { if (a === 'x') { hideOverlay(); box.querySelector('.m6')?.focus(); return; } const [k, n] = a.split(':'); music.set(k, n / 10); if (k === 'sfx') au.sfx('hit', {v: .6}); volume(a); });
    ui.querySelector(`.overlay [data-a="${focus || 'bgm:' + Math.round(music.get('bgm') * 10)}"]`)?.focus();
  }
  function act(b) {
    const d = b.dataset;
    if (d.net) return online.act(d.net);
    if (d.go) return go(d.go, keyed);
    if (d.help) return showOverlay(`<div class="help"><h3>あそびかた</h3>${HELP}<button data-a="x">とじる</button></div>`, () => { hideOverlay(); box.querySelector('.m5')?.focus(); });
    if (d.vol) return volume();
    if (d.cfg !== undefined) { box.hidden = true; openKeyConfig({root: ui, profiles, controls, touch, slot: +d.cfg, onClose: () => { useProfiles(); box.hidden = false; draw(); if (screen === 'home') box.querySelector('.m4')?.focus(); }}); return; }
    if (d.row) { row = +d.row; if (keyed) return go('stage', true); }
    else if (d.step) { const [k, n] = d.step.split(':'), R = rows(); row = R.findIndex(r => r[0] === k); set(k, step(R[row][2], cfg[k] || 0, +n)); au.sfx('ok', {v: .4}); }
    else if (d.tm) { set('tm', +d.tm); au.sfx('ok', {v: .4}); }   // 2 人ではチームにならないので、4 人にする
    else if (d.team) { const p = cfg.slots[+d.team]; for (let k = 0; k < 4; k++) { p.team = (p.team + 1) % 4; if (split(players())) break; } active = +d.team; au.sfx('ok', {v: .5}); }
    else if (d.pick) { if (mouse.hold < 0 && table.on[active] && table.ready()) table.lift(active); return put(mouse.hold >= 0 ? mouse : null, d.pick); }
    else if (d.skin) { const [i, n] = d.skin.split(':').map(Number); if (free(seenP(i), i, n)) cfg.slots[i].skin = n; active = i; au.sfx('ok', {v: .4}); }
    else if (d.kind) { const [i, k] = d.kind.split(':'); cfg.slots[+i].kind = k; active = +i; }
    else if (d.lvset) { const [i, n] = d.lvset.split(':'); cfg.slots[+i].lv = +n; active = +i; }
    else if (d.prof) { const L = profiles.names(); profiles.select(+d.prof, step(L, profiles.selected(+d.prof), 1)); useProfiles(); au.sfx('ok', {v: .4}); }
    else if (d.stage) { if (stNow() !== d.stage) return stAim(d.stage); au.sfx('ok', {v: .5}); return go(cfg.training ? 'fight' : 'chars', keyed); }
    else if (d.k) { cfg[d.k] = +d.v; table.fit(cfg.count); if (active >= cfg.count) active = 0; if (!table.ready()) { active = table.on.indexOf(false); moved = true; } au.sfx('ok', {v: .4}); }
    draw();
  }
  const set = (k, v) => { cfg[k] = v; if (k === 'tm' && v && cfg.count === 2) { cfg.count = 4; table.fit(4); moved = true; } };
  // モード選択: 選んでいる項目へ、札がせり出して、絵が替わる
  const aim = b => { const i = b && b.classList.contains('mode') ? +b.style.getPropertyValue('--i') : -1; if (i < 0) return; if (i !== sel) au.sfx('step', {v: .2}); sel = i; mark(); };
  const mark = () => { box.dataset.sel = sel; box.querySelectorAll('.mode').forEach((m, i) => m.classList.toggle('cur', i === sel)); };
  const rowTo = n => { if (n === row || n < 0) return; row = n; const r = rows()[n], v = r[3](cfg[r[0]] || 0), b = box.querySelector('.rl-pic b'); box.querySelectorAll('.rl-r').forEach((e, i) => e.classList.toggle('cur', i === n)); b.textContent = v; b.classList.toggle('w', v.length > 2); box.querySelector('.sel-foot p').textContent = r[4](cfg[r[0]] || 0); au.sfx('step', {v: .2}); };
  const rowOf = e => { const r = e.target.closest('[data-rown]'); if (r) rowTo(+r.dataset.rown); };
  box.addEventListener('pointerover', e => { aim(e.target.closest('.mode')); rowOf(e); const s = e.target.closest('[data-stage]'); if (s && screen === 'stage' && e.pointerType === 'mouse') stAim(s.dataset.stage); }); box.addEventListener('focusin', e => { aim(e.target.closest('.mode')); rowOf(e); });
  // コマは、つかんで動かして離しても、1 回ずつ押しても置ける
  const point = e => { const m = e.pointerType === 'mouse'; mouse.x = e.clientX; mouse.y = e.clientY; if (m) { if (!mouse.seen) box.classList.add('hover-hand'); mouse.seen = true; } };
  box.addEventListener('pointerdown', e => { keyed = false; pinch = null; if (screen !== 'chars' || e.button) return; point(e); if (mouse.hold >= 0 && e.pointerType === 'mouse') return;
    const c = hands.near(e.clientX, e.clientY, SZ() * .62, () => true); if (!c || e.target.closest('button:not([data-pick])')) return; pinch = {x: e.clientX, y: e.clientY, far: false}; box.setPointerCapture(e.pointerId); lift(mouse, c.i); });
  box.addEventListener('pointermove', e => { if (screen !== 'chars') return; if (e.pointerType === 'mouse') { point(e); moved = true; } else if (pinch) { mouse.x = e.clientX - SZ() * .34; mouse.y = e.clientY - SZ() * .9; } if (pinch && !pinch.far && Math.hypot(e.clientX - pinch.x, e.clientY - pinch.y) > 10) { pinch.far = true; mouse.seen = true; } });
  const drop = e => { if (!pinch || screen !== 'chars') return; const m = e.pointerType === 'mouse'; if (pinch.far && mouse.hold >= 0) { const c = tileAt(mouse.x, mouse.y) || tileAt(e.clientX, e.clientY); if (!m) mouse.seen = false; if (c) put(mouse, c); else if (!m) { hov.clear(); draw(); } } };
  box.addEventListener('dragstart', e => e.preventDefault()); box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop); box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && screen === 'chars' && !pinch) { mouse.seen = false; hov.clear(); draw(); } });
  box.addEventListener('click', e => {
    if (pinch) { pinch = null; if (screen === 'chars') return; }
    if (e.detail === 0) keyed = true; const b = e.target.closest('button'); if (screen !== 'chars' || e.detail === 0) { if (b) act(b); return; } mouse.x = e.clientX; mouse.y = e.clientY; tap(mouse);
  });
  // キーボードの矢印でも、手が動く
  const keys = new Set(), fly = (h, x, y, dt) => { if (!x && !y) return; if (!h.seen) { const i = h.hold >= 0 ? h.hold : h === mouse ? active : h.own, c = hands.coins.find(c => c.i === i); if (c) { h.x = c.x; h.y = c.y; } h.seen = true; if (h === mouse) box.classList.add('hover-hand'); } moved = true; h.x = Math.max(0, Math.min(innerWidth - 2, h.x + x * dt * innerHeight * 1.15)); h.y = Math.max(0, Math.min(innerHeight - 2, h.y + y * dt * innerHeight * 1.15)); };
  const KEY = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}, handKeys = dt => { let x = 0, y = 0; for (const k of keys) { x += KEY[k][0]; y += KEY[k][1]; } const l = Math.hypot(x, y) || 1; fly(mouse, x / l, y / l, dt); };
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  // 重ね画面（結果など）が出ていればその中、なければメニューの中を動かす
  const over = () => ui.querySelector('.overlay:not([hidden])'), root = () => over() || box;
  // 上下左右: 押した向きにいちばん近いボタンへ移る
  function move(dx, dy) {
    if (screen === 'rule' && !over()) { keyed = true; const q = document.activeElement?.closest?.('.rl-r'), L = [...box.querySelectorAll('[data-row]')]; if (q && box.contains(q)) { const n = +q.dataset.rown; if (dx) act({dataset: {step: `${rows()[n][0]}:${dx}`}}); else { (L[n + dy] || box.querySelector(dy > 0 ? '.sel-go' : '.back')).focus(); au.sfx('step', {v: .2}); } return; } if (dy < 0 && document.activeElement === box.querySelector('.sel-go')) { L.at(-1).focus(); return; } }
    const area = root(), L = [...area.querySelectorAll('button:not(:disabled),select,input')], c = document.activeElement; keyed = true;
    if (!area.contains(c) || !L.includes(c)) { (over() ? L[0] : box.querySelector(FIRST[screen]) || L[0])?.focus(); return; }
    const r = e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width / 2, q.height / 2]; }, a = r(c), grp = e => e.closest('.cs-grid,.cs-panels,.cs-top,.rm-rule,.st-grid,.top,.tl,.tb,.rbtn'); let best = null, bs = 1e9;   // 左右は、まず同じ帯の中で探す
    for (const e of L) { if (e === c) continue; const q = r(e), x = q[0] - a[0], y = q[1] - a[1], f = x * dx + y * dy; if (f < 4) continue; const s = Math.max(0, Math.abs(x * dy + y * dx) - (dx ? q[3] : q[2]) * .6); if (s > f * 2.5) continue; const v = f + s * 2.2 + (dx && grp(e) !== grp(c) ? innerWidth : 0); if (v < bs) { bs = v; best = e; } }
    if (best) { best.focus({preventScroll: true}); au.sfx('step', {v: .25}); if (best.dataset.stage && screen === 'stage' && best.dataset.stage !== stNow()) act(best); }
  }
  const back = () => { const b = box.querySelector('.back'); if (b) { keyed = true; act(b); } };
  box.addEventListener('input', e => { if (e.target.dataset.in) online.input(e.target); });
  const live = () => (over() || !box.hidden) && !ui.querySelector('.kc');
  addEventListener('keydown', e => {
    if (!live()) return; if (e.target.tagName === 'INPUT' && box.contains(e.target)) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); online.enterKey(e.target); } if (!/^(ArrowUp|ArrowDown|Escape)$/.test(e.code)) return; }
    const D = KEY[e.code];
    if (screen === 'chars' && !over()) { if (e.code === 'Tab') { mouse.seen = false; return; } if (D) { e.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur(); keys.add(e.code); return; }
      if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !(box.contains(document.activeElement) && !mouse.seen)) { e.preventDefault(); keyed = true; if (mouse.seen || table.ready()) tap(mouse, true); else fly(mouse, .001, 0, 0); return; }
      if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); if (!e.repeat) cancel(mouse); return; } }
    if (screen === 'title' && !over()) { if (!e.repeat && !/^(Shift|Control|Alt|Meta|Tab)/.test(e.key) && document.activeElement !== box.querySelector('.start')) { e.preventDefault(); go('home', true); } return; }
    if (D && !(e.target.tagName === 'SELECT' && D[1])) { e.preventDefault(); move(...D); } else if (!over() && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); back(); }
  });
  // コントローラー: スティックか十字で移動、右のボタンで決定、下のボタンでもどる
  // skip: この押しは、もうポーズの開け閉めに使ったので、覚えるだけで何もしない
  function pad(skip = false) {
    for (const i of controls.padList()) {
      const g = navigator.getGamepads()[i]; if (!g) continue; const b = n => !!g.buttons[n]?.pressed, now = performance.now(), x = b(15) || g.axes[0] > .6 ? 1 : b(14) || g.axes[0] < -.6 ? -1 : 0, y = b(13) || g.axes[1] > .6 ? 1 : b(12) || g.axes[1] < -.6 ? -1 : 0, was = padWas[i] || (padWas[i] = {ok: true, no: true});
      const ok = b(1) || b(9), no = b(0), d = x || y;
      if (screen === 'chars' && !over()) { const own = ownPad()[i] ?? -1, h = hands.hand('p' + i, own), dz = v => Math.abs(v) < .22 ? 0 : v, dt = Math.min(.05, (now - (was.now || now)) / 1000); was.now = now;
        if (live() && !skip) { if (own >= 0) fly(h, dz(g.axes[0] || 0) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0), dz(g.axes[1] || 0) || (b(13) ? 1 : 0) - (b(12) ? 1 : 0), dt); if (ok && !was.ok) { keyed = true; if (b(9) && table.ready()) go(cfg.training ? 'stage' : 'fight', true); else if (h.seen || table.ready()) tap(h, true); else fly(h, .001, 0, 0); } else if (no && !was.no) { keyed = true; cancel(h); } } was.ok = ok; was.no = no; was.d = !!d; continue; }
      if (live() && !skip) { if (d && (!was.d || now > padAt)) { padAt = now + (was.d ? 130 : 320); move(x, x ? 0 : y); } if (ok && !was.ok) { keyed = true; const c = document.activeElement; if (screen === 'title' && !over()) go('home', true); else if (root().contains(c) && c.tagName === 'BUTTON') c.click(); else move(0, 0); } else if (no && !was.no) { if (over()) over().querySelector('[data-a="go"],[data-a="x"]')?.click(); else back(); } }
      was.ok = ok; was.no = no; was.d = !!d;
    }
  }
  addEventListener('gamepadconnected', () => { if (!box.hidden) draw(); }); 
  Object.assign(M, {pad, go, redraw() { if (!box.hidden) draw(); },
    hide() { box.hidden = true; }, show(to) { box.hidden = false; screen = to; T = 0; keys.clear(); enterPick(); draw(true); },
    // 後ろの3D: タイトルとステージ選択では、ステージのまわりをゆっくり動く
    camera(v, dt) {
      T += dt; handKeys(Math.min(dt, .05)); table1(); const t = performance.now() / 1000, c = v.camera;
      if (screen === 'title') { c.position.set(Math.sin(t * .12) * 5, 2.0 + Math.sin(t * .1) * .6, 25); c.lookAt(0, .2, 0); }
      else { const k = 1 - Math.exp(-T * 1.6), a = Math.sin(t * .16) * .2; c.position.set(Math.sin(a) * 30, 6.5 - 1.6 * k + Math.sin(t * .2) * .3, (36 - 7 * k) * Math.cos(a)); c.lookAt(0, 1.0, 0); }
    },
  });
  Object.defineProperty(M, 'screen', {get: () => screen, set: s => { screen = s; }});   // Object.assign では、取り出した時の値で固まってしまう
  online.menu = M; if (online.invited) screen = 'online'; draw(true); return M;
}
