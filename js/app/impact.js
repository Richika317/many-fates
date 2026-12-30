// 当たった瞬間の演出（計算には触れない）。強い一発の白黒 2 コマと、試合を決める一撃のカットイン。
import {step} from '../sim/match.js';
const STRONG = {stun: 50, dmg: 80}, GAP = 50, BW = 3, CUT = 30;   // 白黒は 1 秒に 1 回くらいまで（まぶしさを抑える）。カットインは 0.5 秒
// 何も操作しなければ、この一撃で撃墜されるか（先に計算だけ進めてみる）
export function willKO(state, slot, max = 150) {
  let s = {...state, events: []}; const n = s.fighters[slot].stocks, idle = s.fighters.map(() => 0);
  for (let i = 0; i < max && !s.over; i++) { s = step(s, idle); const f = s.fighters[slot]; if (f.stocks < n) return true; if (i > 20 && f.hitlag <= 0 && f.st !== 'tumble' && f.st !== 'hitstun') return false; }
  return s.over && s.fighters[slot].stocks < n;
}
// この相手を落とせば試合が終わるか: 最後のストックで、ほかに残っているのが 1 人だけ
export const decisive = (state, slot) => state.fighters[slot].stocks === 1 && state.fighters.filter(f => f.stocks > 0).length === 2;
export class Impact {
  constructor(ui, canvas) {
    this.canvas = canvas; this.box = document.createElement('div'); this.box.className = 'cutin'; this.box.hidden = true; ui.append(this.box);
    this.calm = !!globalThis.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; this.clear();
  }
  clear() { this.hold = 0; this.bw = 0; this.last = -999; this.pair = null; this.canvas.style.filter = ''; this.box.hidden = true; }
  // 当たりの出来事を見て、演出を決める
  consume(state, colors) {
    for (const e of state.events) {
      if (e.k !== 'hit') continue; const v = state.fighters[e.slot]; if (v.hitstun < STRONG.stun || e.v < STRONG.dmg) continue;
      const a = state.fighters.find(f => f.slot !== v.slot && f.stocks > 0 && f.hitlag > 0 && f.st === 'attack') || state.fighters.find(f => f.slot !== v.slot && f.stocks > 0);
      if (a && !this.hold && decisive(state, v.slot) && willKO(state, v.slot)) { this.hold = CUT; this.pair = [a.slot, v.slot]; this.show(a, colors[a.slot]); this.bw = BW; this.last = state.frame; }
      else if (state.frame - this.last >= GAP) { this.bw = BW; this.last = state.frame; }
    }
  }
  show(a, color) {
    const b = this.box; b.style.setProperty('--c', color); b.innerHTML = `<div class="ci ci-${a.char} ${a.face > 0 ? 'l' : 'r'}"><i></i><b></b></div>`; b.hidden = false; b.classList.remove('slide'); void b.offsetWidth; b.classList.add('slide');
  }
  // 計算のコマごと。true の間は対戦を止める
  tick() { if (this.bw > 0) this.bw--; if (this.hold <= 0) return false; if (--this.hold === 0) { this.box.hidden = true; this.pair = null; this.bw = BW; } return this.hold > 0; }
  // 画面を描く前。1 コマ目は白黒を反転、2 コマ目は白黒
  paint() { const f = this.bw <= 0 || this.calm ? '' : this.bw >= BW - 1 ? 'grayscale(1) contrast(5) invert(1)' : 'grayscale(1) contrast(5)'; if (f !== this.cur) { this.cur = f; this.canvas.style.filter = f; } }
}
