// メニュー: タイトル → モード → ファイター選択 → ステージ選択。マウス、キーボード、コントローラーのどれでも操作できる
import * as THREE from 'three';
import {SLOT_COLOR} from '../view/fighterview.js';
import {STAGES} from '../sim/stage.js';
import {STOCKS, TIMES} from '../sim/match.js';
import {CHARS} from '../sim/chars.js';
import {settle, art, free, dots, veil, QTILE} from './skins.js';
import {share, split, paint, flag, rule} from './team.js';
import {openKeyConfig} from './keyconfig.js';
import {dial} from './deco.js';

const k = t => t.split(' ').map(x => `<kbd>${x}</kbd>`).join(''), b = (t, c = '') => `<i class="pb ${c}">${t}</i>`;
export const HELP = `<p>攻撃を当てて％をためるほど、相手は遠くへ飛びます。画面の外まで飛ばすと撃墜。先にストックがなくなった人の負けです。</p>
  <table class="keys"><tr><th></th><th>キーボード</th><th>コントローラー</th></tr>
  <tr><td>移動・ダッシュ</td><td>${k('A D')}<small>歩きは ${k('左Shift')} を足す</small></td><td>${b('左スティック', 'w')}<small>はじくとダッシュ</small></td></tr>
  <tr><td>攻撃</td><td>${k('J')}<small>方向を足すと強攻撃。弱は押しっぱなしでも続く</small></td><td>${b('右')}</td></tr>
  <tr><td>スマッシュ</td><td>${k('← → ↑ ↓')}<small>長く押すとため</small></td><td>${b('右スティック', 'w')}</td></tr>
  <tr><td>必殺技</td><td>${k('K')}<small>方向なし・横・上・下の4種類</small></td><td>${b('下')}</td></tr>
  <tr><td>ジャンプ</td><td>${k('スペース')}<small>空中でもう1回。小ジャンプは ${k('I')}</small></td><td>${b('上')}${b('左')}<small>2つ同時押しで小ジャンプ</small></td></tr>
  <tr><td>つかみ</td><td>${k('U')}<small>つかんだら方向で投げ</small></td><td>${b('L1')}${b('R1')}</td></tr>
  <tr><td>ガード・回避</td><td>${k('L')}<small>押しながら左右・下で回避</small></td><td>${b('L2')}${b('R2')}</td></tr>
  <tr><td>盾を傾ける</td><td>${k('L K')}<small>を押したまま方向</small></td><td>ガード中にスティックをゆっくり倒す</td></tr>
  <tr><td>床を降りる・急降下</td><td>${k('S')}</td><td>スティック下</td></tr></table>`;
const NOTE = {rnd: '始める時に、どれか1つに決まります', altar: '足場が3枚。上を取り合う、読み合いの多いステージ', summit: '足場のない平らな床。まっすぐ向き合って戦うステージ'};
const MODES = [['対戦', '1台で2〜4人。CPUだけの観戦もできます', 'data-go="chars"'], ['トレーニング', '相手の％や動きを決めて、技をためせます', 'data-go="train"'], ['オンライン', 'はなれた人と2〜4人で', 'data-go="online"'], ['操作設定', 'キーとボタンの割り当て', 'data-cfg="0"'], ['あそびかた', '操作と基本のルール', 'data-help="1"'], ['音量', '曲と効果音の大きさ', 'data-vol="1"']];
const FACE = {astral: 46, elfin: 53};   // 立ち絵の中で、顔のまん中がある位置（左から %）

export function createMenu({ui, cfg, controls, profiles, useProfiles, players, au, music, view, stages, showStage, showOverlay, hideOverlay, onStart, online, onTrain}) {
  const box = document.createElement('div'); ui.append(box);
  let screen = 'title', active = 0, shots = null, T = 0, padWas = {}, padAt = 0, picked = -1;
  const who = (p, i) => cfg.training ? (i ? '相手' : '自分') : p.kind === 'cpu' ? 'CPU' : i + 1 + 'P', M = {};
  const seg = (k, vals, unit) => `<div class="seg" role="group">${vals.map(v => `<button data-k="${k}" data-v="${v}" class="${cfg[k] === v ? 'on' : ''}">${k === 'time' && !v ? 'なし' : v + unit}</button>`).join('')}</div>`;
  const top = (back, title, right = '') => `<header class="top"><button class="back" data-go="${back}">もどる</button><h2>${title}</h2><div class="opts">${right}</div></header>`;

  const DRAW = {
    title: () => `${dial('td')}<div class="tart"><img src="./img/cut_elfin.webp" alt="" class="b"><img src="./img/cut_astral.webp" alt="" class="a"></div>
      <div class="logo"><h1><span>メニー</span><span>フェイツ</span></h1><p>MANY FATES</p></div><button class="start" data-go="home">はじめる</button>`,
    home: () => `${dial('hd')}<div class="hart"><img src="./img/cut_elfin.webp" alt="" class="b"><img src="./img/cut_astral.webp" alt="" class="a"></div>
      <nav class="wheel">${MODES.map((m, i) => `<button class="mode m${i + 1}" ${m[2]} style="--i:${i}"><b>${m[0]}</b><small>${m[1]}</small></button>`).join('')}</nav>
      <button class="back float" data-go="title">もどる</button>`,
    chars: () => {
      const tm = cfg.tm && !cfg.training, P = settle(players()); if (tm) share(P); const hum = P.filter(p => p.kind === 'human').length, need = hum - 1 - controls.padCount();
      const lane = (p, i) => `<section class="lane ${i === active ? 'act' : ''} ${i === picked ? 'new' : ''}" data-panel="${i}" style="--c:${SLOT_COLOR[i]}"><div class="in">${tm ? flag(p, `data-team="${i}"`) : ''}<s class="ghost" aria-hidden="true">${p.rnd ? 'random' : p.char}</s>
          ${p.rnd ? veil() : `<img class="art" src="${art('cut', p.char, p.skin)}" alt="" style="--fx:${FACE[p.char]}%">`}
          <div class="info"><div class="nm"><em>${who(p, i)}</em><b>${p.rnd ? 'おまかせ' : CHARS[p.char].name}</b></div>${p.rnd ? '' : dots(P, i, n => `data-skin="${i}:${n}"`)}
          <div class="ctl">${cfg.training && i ? '<small class="tnote">動きや％は、始めてから選べます</small>' : ''}<div class="seg" ${cfg.training ? 'hidden' : ''}><button data-kind="${i}:human" class="${p.kind === 'human' ? 'on' : ''}">人</button><button data-kind="${i}:cpu" class="${p.kind === 'cpu' ? 'on' : ''}">CPU</button></div>
          ${cfg.training && i ? '' : p.kind === 'cpu' ? `<div class="lv" aria-label="CPUのつよさ"><span>つよさ <b>${p.lv}</b></span><div>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-lvset="${i}:${n}" class="${n <= p.lv ? 'on' : ''}" aria-label="つよさ ${n}"></button>`).join('')}</div></div>`
            : `<div class="cfg"><select data-prof="${i}" aria-label="使う操作設定">${profiles.names().map(n => `<option ${n === profiles.selected(i) ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-cfg="${i}">変更</button></div>`}</div></div></div></section>`;
      return top('home', cfg.training ? 'トレーニング' : 'ファイターを選ぶ', cfg.training ? '' : `<span>人数</span>${seg('count', [2, 3, 4], '人')}<span>ストック</span>${seg('stocks', STOCKS, '')}<span>時間</span>${seg('time', TIMES, '分')}`)
        + `<div class="lanes n${cfg.count}">${P.map(lane).join('')}</div><svg class="threads" aria-hidden="true"></svg>
        <footer class="base"><p class="msg" style="--c:${SLOT_COLOR[active]}"><b>${who(P[active], active)}</b>のファイターを選んでください${cfg.training ? '' : hum === 0 ? '<small>全員CPUなので観戦になります</small>' : hum > 1 && need > 0 ? `<small>コントローラーがあと${need}台必要です</small>` : ''}${cfg.training ? '' : rule(cfg, (k, n) => `data-${k}="${n}"`)}</p>
        <div class="roster">${Object.keys(CHARS).map(c => `<button class="tile ${!P[active].rnd && P[active].char === c ? 'on' : ''}" data-pick="${c}" style="--c:${SLOT_COLOR[active]}"><img src="./img/fc_${c}.webp" alt=""><b>${CHARS[c].name}</b></button>`).join('')}<button class="tile rnd ${P[active].rnd ? 'on' : ''}" data-pick="rnd" style="--c:${SLOT_COLOR[active]}">${QTILE}</button></div>
        <button class="go" data-go="stage">ステージへ</button></footer>`;
    },
    ...online.draw,
    stage: () => top('chars', 'ステージを選ぶ', players().map((p, i) => `<span class="chip" style="--c:${SLOT_COLOR[i]}">${p.rnd ? '<i class="q">？</i>' : `<img src="${art('fc', p.char, p.skin)}" alt="">`}<b>${who(p, i)}</b></span>`).join(''))
      + `<div class="sname"><h3>${cfg.stageRnd ? 'おまかせ' : STAGES[cfg.stage].name}</h3><p>${NOTE[cfg.stageRnd ? 'rnd' : cfg.stage] || ''}</p></div>
      <footer class="base st"><div class="cards">${Object.keys(STAGES).map(id => `<button class="scard ${!cfg.stageRnd && cfg.stage === id ? 'on' : ''}" data-stage="${id}"><canvas width="480" height="270" data-shot="${id}"></canvas><b>${STAGES[id].name}</b></button>`).join('')}<button class="scard rnd ${cfg.stageRnd ? 'on' : ''}" data-stage="rnd">${QTILE}</button></div><button class="go" data-go="fight">${cfg.training ? 'はじめる' : '対戦開始'}</button></footer>`,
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
  // 運命の糸: 選んだキャラの札から、その人の柱の名前まで糸を結ぶ
  function threads() {
    const s = box.querySelector('.threads'); if (!s) return; const R = e => e.getBoundingClientRect(), W = innerWidth, H = innerHeight; s.setAttribute('viewBox', `0 0 ${W} ${H}`); const seen = {};
    s.innerHTML = players().map((p, i) => {
      const a = R(box.querySelector(`[data-pick="${p.rnd ? 'rnd' : p.char}"]`)), L = box.querySelector('.lanes').getBoundingClientRect(), q = p.rnd ? 'rnd' : p.char, n = seen[q] = (seen[q] || 0) + 1, N = cfg.count, x0 = a.left + a.width * (.2 + .2 * (n - 1)), y0 = a.top, y1 = L.bottom, x1 = W * (i + .5) / N - H * .02;
      const d = `M${x0} ${y0}C${x0} ${y0 - (y0 - y1) * 1.1},${x1} ${y1 + (y0 - y1) * 1.1},${x1} ${y1}`;
      return `<g style="--c:${SLOT_COLOR[i]}" class="${i === active ? 'act' : ''} ${i === picked ? 'new' : ''}"><path d="${d}" class="o" pathLength="1"/><path d="${d}" pathLength="1"/><circle cx="${x0}" cy="${y0}" r="5.5"/><circle cx="${x1}" cy="${y1}" r="7"/></g>`;
    }).join('');
  }
  const sig = b => b && Object.entries(b.dataset).map(([k, v]) => k + v).join();
  function draw(enter = false) {
    if (screen === 'chars' || screen === 'stage') { const on = cfg.tm && !cfg.training; if (on) share(players()); paint(players(), on); } else if (screen !== 'room') paint([], false);
    const f = box.contains(document.activeElement) ? sig(document.activeElement) : null;
    box.className = `menu scr-${screen}${enter ? ' enter' : ''}`; box.innerHTML = DRAW[screen]();
    if (screen === 'stage') { const S = shoot(); for (const c of box.querySelectorAll('[data-shot]')) c.getContext('2d').drawImage(S[c.dataset.shot], 0, 0); }
    if (screen === 'chars') threads(); if (screen === 'home') mark(); picked = -1;
    if (f) { const b = [...box.querySelectorAll('button,select,input')].find(e => sig(e) === f); if (b) b.focus({preventScroll: true}); }
  }
  const FIRST = {online: '[data-net="make"]', room: '.tile.on', title: '.start', home: '.m1', chars: '.tile.on', stage: '.scard.on'};
  function go(to, focus = false) {
    if (to === 'fight') { onStart(); return; }
    if (to === 'train') { onTrain(true); active = 0; to = 'chars'; } else if (to === 'home' && cfg.training) onTrain(false);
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
    if (d.cfg !== undefined) { box.hidden = true; openKeyConfig({root: ui, profiles, controls, slot: +d.cfg, onClose: () => { useProfiles(); box.hidden = false; draw(); if (screen === 'home') box.querySelector('.m4')?.focus(); }}); return; }
    if (d.tm) { cfg.tm = +d.tm; if (cfg.tm && cfg.count === 2) cfg.count = 4; if (active >= cfg.count) active = 0; au.sfx('ok', {v: .4}); }   // 2 人ではチームにならないので、4 人にする
    else if (d.ta) { cfg.ta = +d.ta; au.sfx('ok', {v: .4}); }
    else if (d.team) { const p = cfg.slots[+d.team]; for (let k = 0; k < 4; k++) { p.team = (p.team + 1) % 4; if (split(players())) break; } active = +d.team; au.sfx('ok', {v: .5}); }
    else if (d.pick) { const p = cfg.slots[active], P = players(), was = p.rnd; p.rnd = d.pick === 'rnd' ? 1 : 0; if (!p.rnd && (was || p.char !== d.pick)) { p.char = d.pick; p.skin = [0, 1, 2, 3].find(n => free(P, active, n)) || 0; } picked = active; active = (active + 1) % cfg.count; au.sfx('ok', {v: .5}); }
    else if (d.skin) { const [i, n] = d.skin.split(':').map(Number); if (free(players(), i, n)) cfg.slots[i].skin = n; active = i; au.sfx('ok', {v: .4}); }
    else if (d.kind) { const [i, k] = d.kind.split(':'); cfg.slots[+i].kind = k; active = +i; }
    else if (d.lvset) { const [i, n] = d.lvset.split(':'); cfg.slots[+i].lv = +n; active = +i; }
    else if (d.stage) { const now = cfg.stageRnd ? 'rnd' : cfg.stage; if (now === d.stage && keyed) return go('fight'); cfg.stageRnd = d.stage === 'rnd'; if (!cfg.stageRnd) { cfg.stage = d.stage; showStage(cfg.stage); } au.sfx('ok', {v: .4}); }
    else if (d.k) { cfg[d.k] = +d.v; if (active >= cfg.count) active = 0; }
    draw();
  }
  let keyed = false, sel = 0;
  // モード選択: 選んでいる項目へ、札がせり出して、絵が替わる
  const aim = b => { const i = b && b.classList.contains('mode') ? +b.style.getPropertyValue('--i') : -1; if (i < 0) return; if (i !== sel) au.sfx('step', {v: .2}); sel = i; mark(); };
  const mark = () => { box.dataset.sel = sel; box.querySelectorAll('.mode').forEach((m, i) => m.classList.toggle('cur', i === sel)); };
  box.addEventListener('pointerover', e => aim(e.target.closest('.mode'))); box.addEventListener('focusin', e => aim(e.target.closest('.mode')));
  box.addEventListener('pointerdown', () => { keyed = false; });
  box.addEventListener('click', e => { const b = e.target.closest('button'), p = e.target.closest('[data-panel]'); if (e.detail === 0) keyed = true; if (b) act(b); else if (p && !e.target.closest('select')) { active = +p.dataset.panel; draw(); } });
  box.addEventListener('change', e => { if (e.target.dataset.prof !== undefined) { profiles.select(+e.target.dataset.prof, e.target.value); useProfiles(); } });
  // 重ね画面（結果など）が出ていればその中、なければメニューの中を動かす
  const over = () => ui.querySelector('.overlay:not([hidden])'), root = () => over() || box;
  // 上下左右: 押した向きにいちばん近いボタンへ移る
  function move(dx, dy) {
    const box = root(), L = [...box.querySelectorAll('button:not(:disabled),select,input')], c = document.activeElement; keyed = true;
    if (!box.contains(c) || !L.includes(c)) { (over() ? L[0] : box.querySelector(FIRST[screen]) || L[0])?.focus(); return; }
    const r = e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width / 2, q.height / 2]; }, a = r(c), grp = e => e.closest('.base,.lanes,.top,.tl,.tb,.rbtn'); let best = null, bs = 1e9;   // 左右は、まず同じ帯の中で探す
    for (const e of L) { if (e === c) continue; const q = r(e), x = q[0] - a[0], y = q[1] - a[1], f = x * dx + y * dy; if (f < 4) continue; const s = Math.max(0, Math.abs(x * dy + y * dx) - (dx ? q[3] : q[2]) * .6); if (s > f * 2.5) continue; const v = f + s * 2.2 + (dx && grp(e) !== grp(c) ? innerWidth : 0); if (v < bs) { bs = v; best = e; } }
    if (best) { best.focus({preventScroll: true}); au.sfx('step', {v: .25}); if (best.dataset.stage && screen === 'stage' && best.dataset.stage !== (cfg.stageRnd ? 'rnd' : cfg.stage)) act(best); }
  }
  const back = () => { const b = box.querySelector('.back'); if (b) { keyed = true; act(b); } };
  box.addEventListener('input', e => { if (e.target.dataset.in) online.input(e.target); });
  const live = () => (over() || !box.hidden) && !ui.querySelector('.kc');
  addEventListener('keydown', e => {
    if (!live()) return; if (e.target.tagName === 'INPUT' && box.contains(e.target)) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); online.enterKey(e.target); } if (!/^(ArrowUp|ArrowDown|Escape)$/.test(e.code)) return; }
    const D = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
    if (screen === 'title' && !over()) { if (!e.repeat && !/^(Shift|Control|Alt|Meta|Tab)/.test(e.key) && document.activeElement !== box.querySelector('.start')) { e.preventDefault(); go('home', true); } return; }
    if (D && !(e.target.tagName === 'SELECT' && D[1])) { e.preventDefault(); move(...D); } else if (!over() && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); back(); }
  });
  // コントローラー: スティックか十字で移動、右のボタンで決定、下のボタンでもどる
  // skip: この押しは、もうポーズの開け閉めに使ったので、覚えるだけで何もしない
  function pad(skip = false) {
    for (const i of controls.padList()) {
      const g = navigator.getGamepads()[i]; if (!g) continue; const b = n => !!g.buttons[n]?.pressed, now = performance.now(), x = b(15) || g.axes[0] > .6 ? 1 : b(14) || g.axes[0] < -.6 ? -1 : 0, y = b(13) || g.axes[1] > .6 ? 1 : b(12) || g.axes[1] < -.6 ? -1 : 0, was = padWas[i] || (padWas[i] = {ok: true, no: true});
      const ok = b(1) || b(9), no = b(0), d = x || y; if (live() && !skip) { if (d && (!was.d || now > padAt)) { padAt = now + (was.d ? 130 : 320); move(x, x ? 0 : y); } if (ok && !was.ok) { keyed = true; const c = document.activeElement; if (screen === 'title' && !over()) go('home', true); else if (root().contains(c) && c.tagName === 'BUTTON') c.click(); else move(0, 0); } else if (no && !was.no) { if (over()) over().querySelector('[data-a="go"],[data-a="x"]')?.click(); else back(); } }
      was.ok = ok; was.no = no; was.d = !!d;
    }
  }
  addEventListener('gamepadconnected', () => { if (!box.hidden) draw(); }); addEventListener('resize', () => { if (!box.hidden) threads(); });
  document.fonts?.ready.then(() => threads());
  Object.assign(M, {pad, go, redraw() { if (!box.hidden) draw(); },
    hide() { box.hidden = true; }, show(to) { box.hidden = false; screen = to; T = 0; draw(true); },
    // 後ろの3D: タイトルとステージ選択では、ステージのまわりをゆっくり動く
    camera(v, dt) {
      T += dt; const t = performance.now() / 1000, c = v.camera;
      if (screen === 'title') { c.position.set(Math.sin(t * .12) * 5, 2.0 + Math.sin(t * .1) * .6, 25); c.lookAt(0, .2, 0); }
      else { const k = 1 - Math.exp(-T * 1.6), a = Math.sin(t * .16) * .2; c.position.set(Math.sin(a) * 30, 6.5 - 1.6 * k + Math.sin(t * .2) * .3, (36 - 7 * k) * Math.cos(a)); c.lookAt(0, 1.0, 0); }
    },
  });
  Object.defineProperty(M, 'screen', {get: () => screen, set: s => { screen = s; }});   // Object.assign では、取り出した時の値で固まってしまう
  online.menu = M; if (online.invited) screen = 'online'; draw(true); return M;
}
