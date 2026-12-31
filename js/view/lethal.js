// この一撃で撃墜になるか。当たった直後の状態を写し、だれも操作しないものとして先へ進めて確かめる（見た目だけに使う）
import {clone, stepMut} from '../sim/match.js';
export function lethal(state, slot, frames = 110) {
  const v = state.fighters[slot]; if (!v || v.st !== 'tumble') return false; const s = clone(state), none = s.fighters.map(() => 0); let after = 0;
  for (let i = 0; i < frames; i++) { stepMut(s, none); if (s.events.some(e => e.k === 'ko' && e.slot === slot)) return true; const f = s.fighters[slot]; if (f.ground || (f.st !== 'tumble' && ++after > 12)) return false; }
  return false;
}
