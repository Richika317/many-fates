// メニュー: タイトル → モード → ファイター選択 → ステージ選択。マウス、キーボード、コントローラーのどれでも操作できる
import * as THREE from 'three';
import {SLOT_COLOR} from '../view/fighterview.js';
import {STAGES} from '../sim/stage.js';
import {STOCKS, TIMES} from '../sim/match.js';
import {CHARS} from '../sim/chars.js';
import {openKeyConfig} from './keyconfig.js';

const KEYS = `<table class="keys">
  <tr><th></th><th>キーボード</th><th>コントローラー</th></tr>
  <tr><td>移動</td><td>A D でダッシュ、左Shift を押しながらで歩き</td><td>左スティック。はじくとダッシュ</td></tr>
  <tr><td>攻撃</td><td>J。方向を入れたままで強攻撃</td><td>右のボタン</td></tr>
  <tr><td>ジャンプ</td><td>スペース</td><td>上・左のボタン、スティック上はじき</td></tr>
  <tr><td>必殺技</td><td>K。方向なし・横・上・下で4種類</td><td>下のボタン</td></tr>
  <tr><td>スマッシュ</td><td>矢印キー。方向と J の同時押しでも</td><td>右スティック、はじいて攻撃</td></tr>
  <tr><td>ガード・回避</td><td>L。押しながら左右・下で回避</td><td>ガードのボタンと左スティック</td></tr>
  <tr><td>盾を傾ける</td><td>L を押したまま K か左Shift を足して、方向</td><td>ガード中にスティックをゆっくり倒す。下のボタンを足せば速く倒してもよい</td></tr>
  <tr><td>床を降りる・急降下</td><td>S</td><td>スティック下</td></tr></table>`;
const NOTE = {altar: '足場が3枚。上を取り合う、読み合いの多いステージ', summit: '足場のない平らな床。まっすぐ向き合って戦うステージ'};
const FACE = {astral: 46, elfin: 53};   // 立ち絵の中で、顔のまん中がある位置（左から %）

export function createMenu({ui, cfg, controls, profiles, useProfiles, players, au, music, view, stages, showStage, showOverlay, hideOverlay, onStart, online}) {
  const box = document.createElement('div'); ui.append(box);
  let screen = 'title', active = 0, shots = null, T = 0, padWas = {}, padAt = 0, picked = -1;
  const who = (p, i) => p.kind === 'cpu' ? 'CPU' : i + 1 + 'P', M = {};
  const seg = (k, vals, unit) => `<div class="seg" role="group">${vals.map(v => `<button data-k="${k}" data-v="${v}" class="${cfg[k] === v ? 'on' : ''}">${k === 'time' && !v ? 'なし' : v + unit}</button>`).join('')}</div>`;
  const top = (back, title, right = '') => `<header class="top"><button class="back" data-go="${back}">もどる</button><h2>${title}</h2><div class="opts">${right}</div></header>`;

  const DRAW = {
    title: () => `<div class="logo"><h1><span>メニー</span><span>フェイツ</span></h1><p>宿命の塔の頂で、決着を。</p></div><button class="start" data-go="home">はじめる</button>`,
    home: () => `<div class="modes">
        <button class="mode m1" data-go="chars" style="--c:#c8283c"><i><img src="./img/cut_elfin.webp" alt="" class="b"><img src="./img/cut_astral.webp" alt=""></i><b>対戦</b><small>1台で2〜4人。CPUだけの観戦もできます</small></button>
        <button class="mode m2" data-go="online" style="--c:#2b59b8"><b>オンライン</b><small>はなれた人と2〜4人で</small></button>
        <button class="mode m3" data-cfg="0" style="--c:#e0a021"><b>操作設定</b><small>キーとボタンの割り当て</small></button>
        <button class="mode m4" data-help="1" style="--c:#2f8f63"><b>あそびかた</b><small>操作と基本のルール</small></button></div>
      <button class="back float" data-go="title">もどる</button><button class="back float snd" data-vol="1">音量</button>`,
    chars: () => {
      const P = players(), hum = P.filter(p => p.kind === 'human').length, need = hum - 1 - controls.padCount();
      const lane = (p, i) => `<section class="lane ${i === active ? 'act' : ''} ${i === picked ? 'new' : ''}" data-panel="${i}" style="--c:${SLOT_COLOR[i]}"><div class="in">
          <img class="art" src="./img/cut_${p.char}.webp" alt="" style="--fx:${FACE[p.char]}%">
          <div class="info"><div class="nm"><em>${who(p, i)}</em><b>${CHARS[p.char].name}</b></div>
          <div class="ctl"><div class="seg"><button data-kind="${i}:human" class="${p.kind === 'human' ? 'on' : ''}">人</button><button data-kind="${i}:cpu" class="${p.kind === 'cpu' ? 'on' : ''}">CPU</button></div>
          ${p.kind === 'cpu' ? `<div class="lv" aria-label="CPUのつよさ"><span>つよさ <b>${p.lv}</b></span><div>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-lvset="${i}:${n}" class="${n <= p.lv ? 'on' : ''}" aria-label="つよさ ${n}"></button>`).join('')}</div></div>`
            : `<div class="cfg"><select data-prof="${i}" aria-label="使う操作設定">${profiles.names().map(n => `<option ${n === profiles.selected(i) ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-cfg="${i}">変更</button></div>`}</div></div></div></section>`;
      return top('home', 'ファイターを選ぶ', `<span>人数</span>${seg('count', [2, 3, 4], '人')}<span>ストック</span>${seg('stocks', STOCKS, '')}<span>時間</span>${seg('time', TIMES, '分')}`)
        + `<div class="lanes n${cfg.count}">${P.map(lane).join('')}</div><svg class="threads" aria-hidden="true"></svg>
        <footer class="base"><p class="msg" style="--c:${SLOT_COLOR[active]}"><b>${who(P[active], active)}</b>のファイターを選んでください${hum === 0 ? '<small>全員CPUなので観戦になります</small>' : hum > 1 && need > 0 ? `<small>コントローラーがあと${need}台必要です</small>` : ''}</p>
        <div class="roster">${Object.keys(CHARS).map(c => `<button class="tile ${P[active].char === c ? 'on' : ''}" data-pick="${c}" style="--c:${SLOT_COLOR[active]}"><img src="./img/fc_${c}.webp" alt=""><b>${CHARS[c].name}</b></button>`).join('')}</div>
        <button class="go" data-go="stage">ステージへ</button></footer>`;
    },
    ...online.draw,
    stage: () => top('chars', 'ステージを選ぶ', players().map((p, i) => `<span class="chip" style="--c:${SLOT_COLOR[i]}"><img src="./img/fc_${p.char}.webp" alt=""><b>${who(p, i)}</b></span>`).join(''))
      + `<div class="sname"><h3>${STAGES[cfg.stage].name}</h3><p>${NOTE[cfg.stage] || ''}</p></div>
      <footer class="base st"><div class="cards">${Object.keys(STAGES).map(id => `<button class="scard ${cfg.stage === id ? 'on' : ''}" data-stage="${id}"><canvas width="480" height="270" data-shot="${id}"></canvas><b>${STAGES[id].name}</b></button>`).join('')}</div><button class="go" data-go="fight">対戦開始</button></footer>`,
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
      const a = R(box.querySelector(`[data-pick="${p.char}"]`)), L = box.querySelector('.lanes').getBoundingClientRect(), n = seen[p.char] = (seen[p.char] || 0) + 1, N = cfg.count, x0 = a.left + a.width * (.2 + .2 * (n - 1)), y0 = a.top, y1 = L.bottom, x1 = W * (i + .5) / N - H * .02;
      const d = `M${x0} ${y0}C${x0} ${y0 - (y0 - y1) * 1.1},${x1} ${y1 + (y0 - y1) * 1.1},${x1} ${y1}`;
      return `<g style="--c:${SLOT_COLOR[i]}" class="${i === active ? 'act' : ''} ${i === picked ? 'new' : ''}"><path d="${d}" class="o" pathLength="1"/><path d="${d}" pathLength="1"/><circle cx="${x0}" cy="${y0}" r="5.5"/><circle cx="${x1}" cy="${y1}" r="7"/></g>`;
    }).join('');
  }
  const sig = b => b && Object.entries(b.dataset).map(([k, v]) => k + v).join();
  function draw(enter = false) {
    const f = box.contains(document.activeElement) ? sig(document.activeElement) : null;
    box.className = `menu scr-${screen}${enter ? ' enter' : ''}`; box.innerHTML = DRAW[screen]();
    if (screen === 'stage') { const S = shoot(); for (const c of box.querySelectorAll('[data-shot]')) c.getContext('2d').drawImage(S[c.dataset.shot], 0, 0); }
    if (screen === 'chars') threads(); picked = -1;
    if (f) { const b = [...box.querySelectorAll('button,select,input')].find(e => sig(e) === f); if (b) b.focus({preventScroll: true}); }
  }
  const FIRST = {online: '[data-net="make"]', room: '.tile.on', title: '.start', home: '.m1', chars: '.tile.on', stage: '.scard.on'};
  function go(to, focus = false) {
    if (to === 'fight') { onStart(); return; }
    screen = to; T = 0; if (to !== 'title') { au.init(); au.sfx('step', {v: .5}); music.menu(to); } draw(true); if (focus) box.querySelector(FIRST[to])?.focus();
  }
  function volume(focus) {
    const row = (k, name) => `<div class="vrow"><span>${name}</span><div class="pips">${Array.from({length: 11}, (_, n) => `<button data-a="${k}:${n}" class="${n && n <= Math.round(music.get(k) * 10) ? 'on' : ''}" aria-label="${name} ${n}">${n ? '' : '×'}</button>`).join('')}</div></div>`;
    showOverlay(`<div class="help"><h3>音量</h3>${row('bgm', '曲')}${row('sfx', '効果音')}<button data-a="x">とじる</button></div>`, a => { if (a === 'x') { hideOverlay(); box.querySelector('.snd')?.focus(); return; } const [k, n] = a.split(':'); music.set(k, n / 10); if (k === 'sfx') au.sfx('hit', {v: .6}); volume(a); });
    ui.querySelector(`.overlay [data-a="${focus || 'bgm:' + Math.round(music.get('bgm') * 10)}"]`)?.focus();
  }
  function act(b) {
    const d = b.dataset;
    if (d.net) return online.act(d.net);
    if (d.go) return go(d.go, keyed);
    if (d.help) return showOverlay(`<div class="help"><h3>あそびかた</h3><p>攻撃を当てて％をためるほど、相手は遠くへ飛びます。画面の外まで飛ばすと撃墜です。先にストックがなくなった人の負け、8分たったら残りのストックが多い人の勝ちです。</p>${KEYS}<button data-a="x">とじる</button></div>`, () => { hideOverlay(); box.querySelector('.m4')?.focus(); });
    if (d.vol) return volume();
    if (d.cfg !== undefined) { box.hidden = true; openKeyConfig({root: ui, profiles, controls, slot: +d.cfg, onClose: () => { useProfiles(); box.hidden = false; draw(); }}); return; }
    if (d.pick) { cfg.slots[active].char = d.pick; picked = active; active = (active + 1) % cfg.count; au.sfx('ok', {v: .5}); }
    else if (d.kind) { const [i, k] = d.kind.split(':'); cfg.slots[+i].kind = k; active = +i; }
    else if (d.lvset) { const [i, n] = d.lvset.split(':'); cfg.slots[+i].lv = +n; active = +i; }
    else if (d.stage) { if (cfg.stage === d.stage && keyed) return go('fight'); cfg.stage = d.stage; showStage(cfg.stage); au.sfx('ok', {v: .4}); }
    else if (d.k) { cfg[d.k] = +d.v; if (active >= cfg.count) active = 0; }
    draw();
  }
  let keyed = false;
  box.addEventListener('pointerdown', () => { keyed = false; });
  box.addEventListener('click', e => { const b = e.target.closest('button'), p = e.target.closest('[data-panel]'); if (e.detail === 0) keyed = true; if (b) act(b); else if (p && !e.target.closest('select')) { active = +p.dataset.panel; draw(); } });
  box.addEventListener('change', e => { if (e.target.dataset.prof !== undefined) { profiles.select(+e.target.dataset.prof, e.target.value); useProfiles(); } });
  // 重ね画面（結果など）が出ていればその中、なければメニューの中を動かす
  const over = () => ui.querySelector('.overlay:not([hidden])'), root = () => over() || box;
  // 上下左右: 押した向きにいちばん近いボタンへ移る
  function move(dx, dy) {
    const box = root(), L = [...box.querySelectorAll('button:not(:disabled),select,input')], c = document.activeElement; keyed = true;
    if (!box.contains(c) || !L.includes(c)) { (over() ? L[0] : box.querySelector(FIRST[screen]) || L[0])?.focus(); return; }
    const r = e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width / 2, q.height / 2]; }, a = r(c); let best = null, bs = 1e9;
    for (const e of L) { if (e === c) continue; const q = r(e), x = q[0] - a[0], y = q[1] - a[1], f = x * dx + y * dy; if (f < 4) continue; const s = Math.max(0, Math.abs(x * dy + y * dx) - (dx ? q[3] : q[2]) * .6); if (s > f * 2.5) continue; const v = f + s * 2.2; if (v < bs) { bs = v; best = e; } }
    if (best) { best.focus({preventScroll: true}); au.sfx('step', {v: .25}); if (best.dataset.stage && screen === 'stage' && best.dataset.stage !== cfg.stage) act(best); }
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
  function pad() {
    for (const i of controls.padList()) {
      const g = navigator.getGamepads()[i]; if (!g) continue; const b = n => !!g.buttons[n]?.pressed, now = performance.now(), x = b(15) || g.axes[0] > .6 ? 1 : b(14) || g.axes[0] < -.6 ? -1 : 0, y = b(13) || g.axes[1] > .6 ? 1 : b(12) || g.axes[1] < -.6 ? -1 : 0, was = padWas[i] || (padWas[i] = {ok: true, no: true});
      const ok = b(1) || b(9), no = b(0), d = x || y; if (live()) { if (d && (!was.d || now > padAt)) { padAt = now + (was.d ? 130 : 320); move(x, x ? 0 : y); } if (ok && !was.ok) { keyed = true; const c = document.activeElement; if (screen === 'title' && !over()) go('home', true); else if (root().contains(c) && c.tagName === 'BUTTON') c.click(); else move(0, 0); } else if (no && !was.no && !over()) back(); }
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
