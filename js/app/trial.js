// 試作: アドレスに ?jab を付けたときだけ、エルフィンの弱 4 段を 10の試練 の 4 つの振りにする（付けなければ今までのまま）
import {MOVES} from '../sim/moves.js';
export const on = search => new URLSearchParams(search || '').has('jab');
export const TRIAL = {
  // at: 杖の先端の飾りの真ん中 [前, 高さ, 半径]
  jab1: {total: 24, f: [7, 8], cancel: 9, kb: 34, at: [1250, 1050, 520]}, jab2: {total: 28, f: [10, 12], cancel: 13, kb: 30, at: [1250, 960, 480]}, jab3: {total: 26, f: [7, 9], cancel: 10, kb: 48, at: [1400, 900, 480]}, jab4: {total: 42, f: [15, 18], at: [880, 1450, 680]},
};
if (on(globalThis.location?.search)) { globalThis.__jab = 1; for (const id in TRIAL) { const m = MOVES.elfin[id], t = TRIAL[id], h = m.hits[0]; m.total = t.total; [h.f0, h.f1] = t.f; if (t.at) [h.x, h.y, h.r] = t.at; if (t.kb) h.kb = t.kb; if (m.cancel) m.cancel.f = t.cancel; } }
