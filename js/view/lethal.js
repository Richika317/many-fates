// この一撃で撃墜になるか。当たった直後の状態を写し、先へ進めて確かめる（見た目だけに使う）
import {clone, stepMut} from '../sim/match.js';
// 何もしない・助かろうとスティックを倒す（上、斜め上）の、どれでも撃墜になるときだけ true
export const lethal = (state, slot, frames = 110) => { const v = state.fighters[slot]; return !!v && v.st === 'tumble' && [0, 4, 5, 6].every(inp => dies(state, slot, inp, frames)); };
function dies(state, slot, inp, frames) {
  const s = clone(state), all = s.fighters.map((f, i) => i === slot ? inp : 0); let after = 0;
  for (let i = 0; i < frames; i++) { stepMut(s, all); if (s.events.some(e => e.k === 'ko' && e.slot === slot)) return true; const f = s.fighters[slot]; if (f.ground || (f.st !== 'tumble' && ++after > 12)) return false; }
  return false;
}
