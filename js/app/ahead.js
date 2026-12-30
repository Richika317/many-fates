// CPU の答えが届くまでの遅れを、先読みで補う。今の状態から、自分がもう送った入力を入れて D コマ進めた「その時」を見て考える
import {step} from '../sim/match.js';
export const LEAD = 2;
export class Ahead {
  constructor(cpu, slot, lead = LEAD) { this.cpu = cpu; this.slot = slot; this.lead = lead; this.sent = new Map(); }
  // state を見て、frame + lead コマ目に使う入力を返す
  next(state) {
    let s = state; const at = state.frame + this.lead; for (const k of this.sent.keys()) if (k < state.frame) this.sent.delete(k);
    for (let k = 0; k < this.lead && !s.over; k++) { const mine = this.sent.get(state.frame + k); s = step(s, s.fighters.map((f, i) => i === this.slot && mine !== undefined ? mine : i === this.slot ? 0 : f.lastInp)); }
    const inp = this.cpu.think(s, this.slot); this.sent.set(at, inp); return {at, inp};
  }
}
