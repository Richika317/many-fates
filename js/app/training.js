// トレーニングの画面: 左上の数字、下のキー案内、設定の一覧、当たる範囲の表示
import * as THREE from 'three';
import {Drill, ACTS, SPOTS, DIS, SPEEDS, MAX} from './drill.js';
import {MOVES, PROJ} from '../sim/moves.js';
import {BLADES} from '../sim/blades.js';
import {CHARS} from '../sim/chars.js';
import {bodyOf, shieldAt, shieldR, hittable} from '../sim/combat.js';

const el = (cls, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; return e; };
const KEYS = {KeyR: 'place', Digit1: 'down', Digit2: 'up', Digit3: 'speed', Digit4: 'step'};
const pct = v => (v / 10).toFixed(1) + '%', nameOf = (list, v) => list.find(x => x[0] === v)[1], P = new THREE.Vector3();
export const advText = n => n === null ? '-' : n === 0 ? '同時に動ける' : Math.abs(n) + 'コマ' + (n > 0 ? '早く動ける' : 'おそい');

export class Training {
  constructor(root, {controls, sfx}) {
    this.d = new Drill(); this.controls = controls; this.sfx = sfx; this.acc = 0; this.once = 0; this.held = 0;
    this.box = el('tr', '<div class="trn"><b></b><span>ヒット</span><i></i></div><dl></dl><div class="trk"></div>'); this.box.hidden = true;
    this.cv = document.createElement('canvas'); this.cv.className = 'trz'; root.append(this.cv, this.box); this.cv.hidden = true;
    addEventListener('keyup', e => { if (e.code === 'Digit4') this.held = 0; });
  }
  get o() { return this.d.o; }
  start(s) { this.d.clear(); this.acc = 0; this.once = 0; this.seen = ''; this.box.hidden = false; return this.d.place(s); }
  hide() { this.box.hidden = this.cv.hidden = true; }
  // この計算のコマを進めるか。遅くしている間は、何回かに 1 回だけ進める
  gate() {
    const v = this.o.speed; if (v === 0) { if (this.held && ++this.held > 24 && this.held % 5 === 0) this.once = 1; if (!this.once) return false; this.once = 0; this.drew = 1; return true; }
    this.acc += v; if (this.acc < 1) return false; this.acc -= 1; return true;
  }
  // 見た目を進める時間の倍率
  rate() { if (this.o.speed) return this.o.speed; const r = this.drew ? 1 : 0; this.drew = 0; return r; }
  key(code) { if (Object.values(this.controls.profs[0].kb).includes(code)) return ''; return KEYS[code] || ''; }
  act(a, s) {
    const o = this.o;
    if (a === 'place') { this.sfx('step', {v: .4}); return 'place'; }
    if (a === 'down' || a === 'up') this.d.setDmg(s, o.dmg + (a === 'up' ? 10 : -10));
    else if (a === 'speed') { const i = SPEEDS.findIndex(x => x[0] === o.speed); o.speed = SPEEDS[(i + 1) % SPEEDS.length][0]; this.acc = 0; }
    else if (a === 'step') { if (o.speed !== 0) o.speed = 0; else this.once = 1; this.held = 1; }
    this.sfx('step', {v: .25}); return '';
  }
  update() {
    const d = this.d, o = d.o, sig = [d.news, d.n, d.sum, d.adv, d.live, o.act, o.lv, o.dmg, o.speed, o.keep].join(); if (sig === this.seen) return; this.seen = sig;
    const n = this.box.querySelector('.trn'); n.classList.toggle('off', d.n < 2); n.classList.toggle('end', !d.live); n.querySelector('b').textContent = d.n; n.querySelector('i').textContent = pct(d.sum);
    if (d.n > 1 && d.news !== this.was) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } this.was = d.news;
    const row = (k, v, c = '') => `<dt>${k}</dt><dd class="${c}">${v}</dd>`;
    this.box.querySelector('dl').innerHTML = row('当てた技', d.move ? d.move + (d.guard ? '<small>ガード</small>' : `<small>${pct(d.hit)}</small>`) : '-') + row('自分は', d.wait ? '…' : advText(d.adv), d.adv > 0 ? 'good' : d.adv < 0 ? 'bad' : '') + row('最大', d.best[0] ? `${d.best[0]}ヒット<small>${pct(d.best[1])}</small>` : '-')
      + row('相手', nameOf(ACTS, o.act) + (o.act === 'cpu' ? ' ' + o.lv : '') + `<small>${o.dmg}%${o.keep ? '' : ' から'}</small>`) + row('速さ', nameOf(SPEEDS, o.speed), o.speed < 1 ? 'hot' : '');
    const use = c => this.key(c), k = (c, t, s) => use(c) ? `<span><kbd>${t}</kbd>${s}</span>` : '';
    this.box.querySelector('.trk').innerHTML = k('KeyR', 'R', '位置を戻す') + (use('Digit1') ? '<span><kbd>1</kbd><kbd>2</kbd>相手の％</span>' : '') + k('Digit3', '3', '速さ') + k('Digit4', '4', '1コマ進める') + '<span><kbd>Esc</kbd>設定</span>';
  }
  // 設定の一覧
  html() {
    const o = this.o, seg = (k, list, fmt = x => x) => `<div class="seg">${list.map(([v, t]) => `<button data-a="${k}:${v}" class="${String(o[k]) === String(v) ? 'on' : ''}">${fmt(t)}</button>`).join('')}</div>`, yes = [[true, 'する'], [false, 'しない']];
    const row = (t, h) => `<div class="tl"><span>${t}</span>${h}</div>`, num = (k, v) => `<div class="seg num"><button data-a="${k}-:10">-10</button><button data-a="${k}-:1">-1</button><b>${v}%</b><button data-a="${k}+:1">+1</button><button data-a="${k}+:10">+10</button>${[0, 50, 100, 150].map(n => `<button data-a="${k}:${n}" class="${v === n ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    return `<div class="tp"><h2>トレーニング</h2><div class="tls">
      ${row('相手の動き', seg('act', ACTS))}${o.act === 'cpu' ? row('CPUの強さ', seg('lv', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, n]))) : ''}
      ${row('相手の％', num('dmg', o.dmg))}${row('自分の％', num('me', o.me))}
      ${row('コンボのあと％を戻す', seg('keep', yes))}${row('位置', seg('spot', SPOTS))}
      ${row('相手のベクトル変更', seg('di', DIS))}${row('相手の受け身', seg('tech', yes))}
      ${row('同じ技で弱くなる', seg('stale', yes))}${row('当たる範囲を見せる', seg('show', yes))}${row('速さ', seg('speed', SPEEDS))}</div>
      <div class="tb"><button data-a="go">続ける</button><button data-a="place">位置を戻して続ける</button><button data-a="touch" class="tbt">ボタンの配置</button><button data-a="chars">ファイター選択へ</button><button data-a="home">やめる</button></div></div>`;
  }
  // 押されたボタン。画面を描き直すだけなら true
  set(a, s) {
    const m = a.match(/^(\w+)([-+]?):(.+)$/); if (!m) return false; const [, k, sg, v] = m, o = this.o;
    if (k === 'dmg' || k === 'me') { const n = Math.max(0, Math.min(MAX, sg === '+' ? o[k] + +v : sg === '-' ? o[k] - +v : +v)); if (k === 'dmg') this.d.setDmg(s, n); else { o.me = n; s.fighters[0].dmg = n * 10; } }
    else o[k] = v === 'true' ? true : v === 'false' ? false : /^(lv|speed)$/.test(k) ? +v : v;
    this.acc = 0; return true;
  }
  // 当たる範囲: 体は黄（無敵は青）、攻撃は赤、盾は水色
  zones(s, cam, on) {
    const show = on && this.o.show; if (this.cv.hidden === show) this.cv.hidden = !show; if (!show) return; const w = innerWidth, h = innerHeight, c = this.cv, g = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.clearRect(0, 0, w, h); g.lineWidth = Math.max(2, h * .003);
    const at = (x, y) => { P.set(x / 1000, y / 1000, 0).project(cam); return [(P.x + 1) * w / 2, (1 - P.y) * h / 2]; }, o = at(0, 0), u = at(1000, 0), k = Math.hypot(u[0] - o[0], u[1] - o[1]) / 1000;
    const pill = (x0, y0, x1, y1, r, f) => { const a = at(x0, y0), b = at(x1, y1), t = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); g.arc(a[0], a[1], r * k, t + Math.PI / 2, t - Math.PI / 2); g.arc(b[0], b[1], r * k, t - Math.PI / 2, t + Math.PI / 2); g.closePath(); g.fillStyle = f + '55'; g.strokeStyle = f; g.fill(); g.stroke(); };
    for (const f of s.fighters) { if (/^(dead|revive)$/.test(f.st)) continue; const b = bodyOf(f); for (let i = 0; i + 3 < b.length; i += 2) pill(b[i], b[i + 1], b[i + 2], b[i + 3], CHARS[f.char].hurt, hittable(f) ? '#ffd84a' : '#5aa8ff'); if (f.st === 'shield') { const [x, y] = shieldAt(f); pill(x, y, x + 1, y, shieldR(f), '#6fe3ff'); } }
    for (const f of s.fighters) { const m = f.st === 'attack' ? MOVES[f.char][f.move] : null; if (!m) continue; const B = BLADES[f.char]?.[f.move], L = m.hits.filter(q => f.t >= q.f0 && f.t <= q.f1 && !(q.need && f.charge < q.need)); for (const q of L) if (!B || q.free) pill(f.x + q.x * f.face, f.y + q.y, f.x + q.x * f.face + 1, f.y + q.y, q.r, '#ff3b4e');
      if (B && L.some(q => !q.free)) for (const i of [f.t - B.f0 - 1, f.t - B.f0]) { const q = B.s[i]; if (q) pill(f.x + f.face * q[0], f.y + q[1], f.x + f.face * q[2], f.y + q[3], 130, '#ff3b4e'); } }
    for (const p of s.projs) pill(p.x, p.y, p.x + 1, p.y, PROJ[p.kind].r * p.pw / 1000, '#ff3b4e');
  }
}
