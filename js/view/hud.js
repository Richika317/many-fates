// 画面の表示: ％、ストック、残り時間、合図、結果
import {CHARS} from '../sim/chars.js';
import {SLOT_COLOR} from './fighterview.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
export const clock = timer => { const s = Math.ceil(Math.max(0, timer) / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// ％が高いほど白 → 黄 → 赤 → 暗い赤
export const dmgColor = d => { const p = d / 10; return p < 40 ? '#ffffff' : p < 80 ? '#ffe27a' : p < 120 ? '#ff9a4a' : p < 170 ? '#ff5a4a' : '#d0203a'; };

export class Hud {
  constructor(root) { this.root = root; this.box = el('div', 'hud'); this.box.hidden = true; root.append(this.box); this.ps = []; }
  start(state, labels = []) {
    this.box.innerHTML = ''; this.box.hidden = false;
    this.clock = el('div', 'clock'); this.big = el('div', 'big'); this.bar = el('div', 'bar');
    this.box.append(this.clock, this.big, this.bar); this.bar.className = 'bar n' + state.fighters.length;
    this.ps = state.fighters.map(f => {
      const p = el('div', 'pl'); p.style.setProperty('--c', SLOT_COLOR[f.slot]);
      const face = el('img', 'face'); face.src = `./img/fc_${f.char}.webp`; face.alt = '';
      const info = el('div', 'info'), name = el('div', 'nm', `<b>${labels[f.slot] || f.slot + 1 + 'P'}</b>${CHARS[f.char].name}`), dmg = el('div', 'dmg'), st = el('div', 'st');
      info.append(dmg, name); p.append(face, info, st); this.bar.append(p); return {p, dmg, st, last: -1, stocks: -1, char: f.char};
    });
    this.update(state);
  }
  update(state) {
    this.clock.textContent = clock(state.timer);
    this.clock.classList.toggle('low', state.timer <= 600);
    state.fighters.forEach((f, i) => {
      const o = this.ps[i];
      if (f.dmg !== o.last) { const p = f.dmg / 10; o.dmg.innerHTML = Math.floor(p) + '<small>.' + (f.dmg % 10) + '%</small>'; o.dmg.style.color = dmgColor(f.dmg); if (f.dmg > o.last && o.last >= 0) { o.dmg.classList.remove('pop'); void o.dmg.offsetWidth; o.dmg.classList.add('pop'); } o.last = f.dmg; }
      if (f.stocks !== o.stocks) { o.st.innerHTML = `<i style="background-image:url(./img/fc_${o.char}.webp)"></i>`.repeat(Math.max(0, f.stocks)); o.stocks = f.stocks; o.p.classList.toggle('out', f.stocks <= 0); }
    });
  }
  say(text, cls = '') { this.big.className = 'big ' + cls; this.big.textContent = text; if (text) { this.big.classList.remove('in'); void this.big.offsetWidth; this.big.classList.add('in'); } }
  // 攻撃を受けた: ダメージの大きさに応じて枠を揺らす
  hurt(slot, dmg) { const o = this.ps[slot]; if (!o) return; o.p.style.setProperty('--amp', Math.min(14, 3 + dmg / 12) + 'px'); o.p.classList.remove('hurt'); void o.p.offsetWidth; o.p.classList.add('hurt'); }
  // 撃墜された: 枠が大きく弾ける
  ko(slot) { const o = this.ps[slot]; if (!o) return; o.p.classList.remove('ko'); void o.p.offsetWidth; o.p.classList.add('ko'); }
  hide() { this.box.hidden = true; }
}
