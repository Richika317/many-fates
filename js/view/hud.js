// 画面の表示: ％、ストック、残り時間、合図、結果
import * as THREE from 'three';
import {CHARS} from '../sim/chars.js';
import {art} from '../app/skins.js';
import {blastOf} from '../sim/arena.js';
import {lender} from '../sim/teams.js';
import {SLOT_COLOR} from './fighterview.js';

const P = new THREE.Vector3();
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export const clock = timer => { if (timer >= 1e9) return ''; const s = Math.ceil(Math.max(0, timer) / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// ％が高いほど白 → 黄 → 赤 → 暗い赤
export const dmgColor = d => { const p = d / 10; return p < 40 ? '#ffffff' : p < 80 ? '#ffe27a' : p < 120 ? '#ff9a4a' : p < 170 ? '#ff5a4a' : '#d0203a'; };

export class Hud {
  constructor(root) { this.root = root; this.box = el('div', 'hud'); this.box.hidden = true; root.append(this.box); this.ps = []; }
  start(state, labels = [], skins = [], mine = []) { const face1 = f => art('fc', f.char, skins[f.slot]);
    this.box.innerHTML = ''; this.box.hidden = false;
    this.clock = el('div', 'clock'); this.big = el('div', 'big'); this.bar = el('div', 'bar'); this.pts = el('div', 'pts');
    this.box.append(this.clock, this.big, this.pts, this.bar); this.bar.className = 'bar n' + state.fighters.length;
    this.ps = state.fighters.map(f => {
      const p = el('div', 'pl'); p.style.setProperty('--c', SLOT_COLOR[f.slot]);
      const face = el('div', 'face', `<svg class="ring" viewBox="-50 -50 100 100"><circle r="48" class="bg"/><circle r="43" class="tk"/><circle r="43" class="vl" pathLength="150" stroke-dasharray="0 400"/></svg><img src="${face1(f)}" alt="">`);
      const info = el('div', 'info'), name = el('div', 'nm', `<b>${labels[f.slot] || f.slot + 1 + 'P'}</b>${CHARS[f.char].name}`), dmg = el('div', 'dmg'), st = el('div', 'st');
      info.append(dmg, name); const ask = mine[f.slot] ? el('div', 'ask', '攻撃＋必殺で<wbr>味方から1つ借りる') : null; if (ask) ask.hidden = true;
      p.append(face, info, st); if (ask) p.append(ask); this.bar.append(p); return {p, dmg, st, ask, ring: face.querySelector('.vl'), last: -1, stocks: -1, face: face1(f)};
    });
    // 画面の外に出た人の虫めがね
    this.glass = state.fighters.map(f => { const g = el('div', 'glass', `<i></i><img src="${face1(f)}" alt="">`); g.style.setProperty('--c', SLOT_COLOR[f.slot]); g.hidden = true; this.box.append(g); return g; });
    this.update(state);
  }
  // 画面の外にいる人を、画面の端の丸い枠で知らせる。撃墜ラインに近いほど小さくなり、危ないときは黄色く光る
  lens(state, camera) {
    if (!this.glass) return; const b = blastOf(state);
    state.fighters.forEach((f, i) => {
      const g = this.glass[i]; if (!g) return; if (state.sd || f.st === 'dead' || f.st === 'revive') { g.hidden = true; return; }
      P.set(f.x / 1000, f.y / 1000 + .85, 0).project(camera); const out = Math.abs(P.x) > 1.03 || P.y > 1.06 || P.y < -1.06; g.hidden = !out; if (!out) return;
      const x = Math.max(-.92, Math.min(.92, P.x)), y = Math.max(-.62, Math.min(.84, P.y)), near = Math.min(b.x1 - Math.abs(f.x), b.y1 - f.y, f.y - b.y0) / 5000, k = Math.max(.55, Math.min(1, .55 + .45 * near));
      g.style.left = (x + 1) * 50 + '%'; g.style.top = (1 - y) * 50 + '%'; g.style.setProperty('--s', k); g.style.setProperty('--a', Math.atan2(-(P.y - y), P.x - x) + 'rad'); g.classList.toggle('risk', near < .5);
    });
  }
  update(state) {
    this.clock.textContent = clock(state.timer);
    this.clock.classList.toggle('low', state.timer <= 600);
    for (const e of state.events) if (e.k === 'parry' && this.ps[e.slot]) { const c = this.ps[e.slot].p.classList; c.remove('glint'); void this.ps[e.slot].p.offsetWidth; c.add('glint'); }   // ジャストガード: 顔の絵に金色の光が走る
    state.fighters.forEach((f, i) => {
      const o = this.ps[i];
      if (f.dmg !== o.last) { const p = f.dmg / 10; o.dmg.innerHTML = Math.floor(p) + '<small>.' + (f.dmg % 10) + '%</small>'; o.dmg.style.color = o.ring.style.stroke = dmgColor(f.dmg); o.ring.setAttribute('stroke-dasharray', Math.min(150, p) + ' 400'); if (f.dmg > o.last && o.last >= 0) { o.dmg.classList.remove('pop'); void o.dmg.offsetWidth; o.dmg.classList.add('pop'); } o.last = f.dmg; }
      if (o.ask) o.ask.hidden = !(f.st === 'dead' && f.t >= 60 && f.stocks <= 0 && !state.over && lender(state, f));
      if (f.stocks !== o.stocks) { o.st.innerHTML = `<i style="background-image:url(${o.face})"></i>`.repeat(Math.max(0, f.stocks)); o.stocks = f.stocks; o.p.classList.toggle('out', f.stocks <= 0); }
    });
  }
  say(text, cls = '') { this.big.className = 'big ' + cls; this.big.textContent = text; if (text) { this.big.classList.remove('in'); void this.big.offsetWidth; this.big.classList.add('in'); } }
  // 攻撃を受けた: ダメージの大きさに応じて枠を揺らす
  hurt(slot, dmg) { const o = this.ps[slot]; if (!o) return; o.p.style.setProperty('--amp', Math.min(14, 3 + dmg / 12) + 'px'); o.p.classList.remove('hurt'); void o.p.offsetWidth; o.p.classList.add('hurt'); }
  // 撃墜された: 枠が大きく弾ける
  // 1 対 1 の撃墜: 残りストックを画面のまん中に出す（原作の「3 - 2」）
  score(n) { this.pts.innerHTML = n.map((v, i) => `<b style="--c:${SLOT_COLOR[i]}">${v}</b>`).join('<i>-</i>'); this.pts.classList.remove('in'); void this.pts.offsetWidth; this.pts.classList.add('in'); }
  ko(slot) { const o = this.ps[slot]; if (!o) return; o.p.classList.remove('ko'); void o.p.offsetWidth; o.p.classList.add('ko'); }
  hide() { this.box.hidden = true; }
}
