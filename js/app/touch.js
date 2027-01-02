// スマホの操作ボタン。指の動きを、コントローラー 1 台分の形（axes, buttons）に変えて、あとは本物のコントローラーと同じ道を通す
import {defaultProfile} from './profiles.js';

export const TOUCH_PROFILE = {...defaultProfile(), tapJump: false};
const BTN = {atk: [1], spc: [0], jump: [3], hop: [2, 3], shield: [7], grab: [5]};   // 番号は TOUCH_PROFILE（標準）の割り当て
const WAIT = 6, PULL = .35;   // スマッシュ: 引くのを待つコマ数と、引いたとみなす長さ（ボタンの半径に対して）

// 部品: 名前、文字、いちばん小さい辺に対する半径
export const PARTS = {stick: ['', .165], atk: ['弱', .095], spc: ['必殺', .088], smash: ['スマッシュ', .088], jump: ['ジャンプ', .088], hop: ['小<br>ジャンプ', .066], shield: ['ガード', .08], grab: ['つかみ', .07]};
// 場所は画面の左上からの割合。l: 横持ち、p: 縦持ち
const at = (x, y, s = 1) => ({x, y, s});
export const DEFAULT_LAYOUT = {op: .7,
  l: {stick: at(.135, .69), atk: at(.865, .8), spc: at(.765, .87), smash: at(.95, .62), jump: at(.855, .55), hop: at(.755, .62), shield: at(.945, .36), grab: at(.845, .32)},
  p: {stick: at(.22, .83), atk: at(.78, .87), spc: at(.56, .91), smash: at(.9, .76), jump: at(.7, .75), hop: at(.52, .8), shield: at(.9, .64), grab: at(.7, .645)}};
const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
export function cleanLayout(r) {
  const o = {op: num(r?.op, .15, 1, DEFAULT_LAYOUT.op)};
  for (const k of ['l', 'p']) { o[k] = {}; for (const n in PARTS) { const d = DEFAULT_LAYOUT[k][n], q = r?.[k]?.[n]; o[k][n] = q && Number.isFinite(q.x) && Number.isFinite(q.y) ? {x: num(q.x, 0, 1, d.x), y: num(q.y, 0, 1, d.y), s: num(q.s, .5, 2, 1)} : {...d}; } }
  return o;
}

// 指ごとの記録。画面の部品は持たないので、これだけでテストできる
export class Fingers {
  constructor() { this.on = false; this.map = new Map(); this.late = new Set(); this.face = () => 1; this.cs = null; }
  down(id, name, x, y, r) { this.map.set(id, {name, x0: x, y0: y, x, y, r}); if (name !== 'stick') this.late.add(name); if (name === 'smash') this.cs = {n: 0, dir: null, held: true, id}; }
  move(id, x, y) { const f = this.map.get(id); if (f) { f.x = x; f.y = y; } }
  up(id) { const f = this.map.get(id); if (!f) return; this.map.delete(id); if (f.name === 'smash' && this.cs && this.cs.id === id) { this.cs.held = false; this.cs.last = f; } }
  clear() { this.map.clear(); this.late.clear(); this.cs = null; }
  stick() { for (const f of this.map.values()) if (f.name === 'stick') { let x = (f.x - f.x0) / f.r, y = (f.y - f.y0) / f.r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return [x, y]; } return [0, 0]; }
  // 1 コマに 1 回呼ぶ
  read() {
    const buttons = Array.from({length: 16}, () => ({pressed: false})), held = new Set(this.late); this.late.clear(); for (const f of this.map.values()) held.add(f.name);
    for (const n of held) for (const b of BTN[n] || []) buttons[b].pressed = true;
    const [x, y] = this.stick(), s = this.cs; let cx = 0, cy = 0;
    if (s) {
      const f = this.map.get(s.id) || s.last; s.n++;
      if (!s.dir) { const dx = (f.x - f.x0) / f.r, dy = (f.y - f.y0) / f.r, pick = (a, b) => Math.abs(a) >= Math.abs(b) ? [Math.sign(a), 0] : [0, Math.sign(b)];
        if (Math.hypot(dx, dy) > PULL) s.dir = pick(dx, dy); else if (Math.hypot(x, y) > .5) s.dir = pick(x, y); else if (s.n > WAIT || !s.held) s.dir = [this.face() < 0 ? -1 : 1, 0]; }
      if (s.dir) { [cx, cy] = s.dir; if (!s.held) this.cs = null; }
    }
    return {axes: [x, y, cx, cy], buttons};
  }
}

// ---- 画面に出すところ ----
const KEY = 'manyfates.touch.v1', part = n => `<i class="tk tk-${n}" data-b="${n}">${n === 'stick' ? '<u></u>' : `<b>${PARTS[n][0]}</b>`}</i>`;
export function createTouch({root, storage, onPause}) {
  const F = new Fingers(), box = document.createElement('div'); box.className = 'touch'; box.hidden = true; root.append(box); box.innerHTML = Object.keys(PARTS).map(part).join('') + '<button class="tk-pause" aria-label="ポーズ"><i></i><i></i></button>';
  const els = Object.fromEntries([...box.querySelectorAll('.tk')].map(e => [e.dataset.b, e])); let L = load(), R = {}, used = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches, edit = null, want = false;
  function load() { try { return cleanLayout(JSON.parse(storage.getItem(KEY) || 'null')); } catch { return cleanLayout(null); } }
  const save = () => storage.setItem(KEY, JSON.stringify(L)), dir = () => innerWidth >= innerHeight ? 'l' : 'p';
  function place() { const u = Math.min(innerWidth, innerHeight), S = L[dir()]; box.style.setProperty('--op', L.op); for (const n in els) { const r = PARTS[n][1] * u * S[n].s, x = Math.max(r, Math.min(innerWidth - r, S[n].x * innerWidth)), y = Math.max(r, Math.min(innerHeight - r, S[n].y * innerHeight)); R[n] = {x, y, r}; els[n].style.cssText = `left:${x}px;top:${y}px;--r:${r}px`; } }
  const rest = () => { const q = R.stick; els.stick.style.left = q.x + 'px'; els.stick.style.top = q.y + 'px'; els.stick.firstChild.style.transform = ''; els.stick.classList.remove('on'); };
  // 押した場所にいちばん近いボタン。少し外れても拾う。左下の広い範囲はスティック
  function hit(x, y) { let b = null, v = 1.3; for (const n in R) { if (n === 'stick') continue; const d = Math.hypot(R[n].x - x, R[n].y - y) / R[n].r; if (d < v) { v = d; b = n; } } if (b) return b; return Math.hypot(R.stick.x - x, R.stick.y - y) < R.stick.r * 1.9 ? 'stick' : null; }
  box.addEventListener('pointerdown', e => { if (edit || e.target.closest('button')) return; e.preventDefault(); const n = hit(e.clientX, e.clientY); if (!n || n === 'stick' && [...F.map.values()].some(f => f.name === 'stick')) return; try { box.setPointerCapture(e.pointerId); } catch { /* 指がもう離れている */ }
    F.down(e.pointerId, n, e.clientX, e.clientY, R[n].r * (n === 'stick' ? .62 : 1)); els[n].classList.add('on'); if (n === 'stick') { els.stick.style.left = e.clientX + 'px'; els.stick.style.top = e.clientY + 'px'; } });
  box.addEventListener('pointermove', e => { const f = F.map.get(e.pointerId); if (!f) return; F.move(e.pointerId, e.clientX, e.clientY); if (f.name === 'stick') { const [x, y] = F.stick(); els.stick.firstChild.style.transform = `translate(${x * f.r}px,${y * f.r}px)`; } });
  const end = e => { const f = F.map.get(e.pointerId); if (!f) return; F.up(e.pointerId); if (f.name === 'stick') rest(); else if (![...F.map.values()].some(q => q.name === f.name)) els[f.name].classList.remove('on'); };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, end); box.addEventListener('contextmenu', e => e.preventDefault());
  const clear = () => { F.clear(); for (const n in els) els[n].classList.remove('on'); rest(); };
  const T = {fingers: F, layout: () => L, get used() { return used; },
    // 毎コマ。fight: 試合の画面か
    show(fight, watch = false) { want = fight; if (edit) return; box.classList.toggle('watch', watch); const on = used && fight; document.body.classList.toggle('usetouch', used); if (on === F.on && box.hidden === !on) return; F.on = on; box.hidden = !on; document.body.classList.toggle('touching', on); if (on) place(); clear(); },
    // 並べ方を変える画面
    edit(done) {
      if (edit) return; const was = {op: L.op, l: structuredClone(L.l), p: structuredClone(L.p)}; let sel = 'atk', drag = null; clear(); place(); box.hidden = false; box.classList.add('edit');
      const bar = document.createElement('div'); bar.className = 'tedit'; root.append(bar); edit = bar;
      const show = () => { for (const n in els) els[n].classList.toggle('sel', n === sel); bar.classList.toggle('low', R[sel].y < innerHeight * .42 && R[sel].y - R[sel].r < 130); bar.innerHTML = `<p><b>${PARTS[sel][0].replace('<br>', '') || 'スティック'}</b>指で動かせます</p><label>大きさ<input type="range" min="50" max="200" step="5" data-r="s" value="${Math.round(L[dir()][sel].s * 100)}"></label><label>濃さ<input type="range" min="15" max="100" step="5" data-r="op" value="${Math.round(L.op * 100)}"></label><div><button data-t="reset">最初に戻す</button><button data-t="undo">やめる</button><button data-t="ok" class="main">決定</button></div>`; };
      const down = e => { const n = hit(e.clientX, e.clientY); if (!n) return; e.preventDefault(); sel = n; drag = {id: e.pointerId, dx: R[n].x - e.clientX, dy: R[n].y - e.clientY}; box.setPointerCapture(e.pointerId); show(); };
      const move = e => { if (!drag || drag.id !== e.pointerId) return; const q = L[dir()][sel]; q.x = Math.max(0, Math.min(1, (e.clientX + drag.dx) / innerWidth)); q.y = Math.max(0, Math.min(1, (e.clientY + drag.dy) / innerHeight)); place(); els[sel].classList.add('sel'); }, upE = () => { drag = null; };
      box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', upE); box.addEventListener('pointercancel', upE);
      bar.addEventListener('input', e => { const k = e.target.dataset.r; if (k === 's') L[dir()][sel].s = e.target.value / 100; else if (k === 'op') L.op = e.target.value / 100; place(); });
      bar.addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (!t) return; if (t === 'reset') { const d = cleanLayout(null); L[dir()] = d[dir()]; L.op = d.op; place(); show(); return; } if (t === 'undo') L = was; else save();
        box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', upE); box.removeEventListener('pointercancel', upE); bar.remove(); edit = null; box.classList.remove('edit'); for (const n in els) els[n].classList.remove('sel'); place(); F.on = null; T.show(want); done(); });
      show();
    }};
  box.querySelector('.tk-pause').onclick = e => { e.currentTarget.blur(); clear(); onPause(); };
  // 指で触ったらボタンを出し、キーボードを押したらしまう
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !used) { used = true; T.show(want); } }, true);
  addEventListener('keydown', e => { if (used && e.isTrusted && !/^(INPUT|SELECT)$/.test(e.target?.tagName || '') && e.code) { used = false; T.show(want); } });
  addEventListener('blur', clear); addEventListener('resize', () => { place(); clear(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  place(); return T;
}
