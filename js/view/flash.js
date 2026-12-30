// アストラルの横必殺「光の速さの連続斬り」の見え方。計算の上ではまっすぐ進むだけで、画面では相手のまわりを消えては現れて斬る
import {MOVES} from '../sim/moves.js';
const HITS = MOVES.astral.sspecial.hits.map((h, i) => i ? h.f0 : 16);   // 16, 23, 30, 37, 44 と、最後の 52
// 斬るたびの立ち位置: 相手から見て [前後, 高さ, 向き]（前後の − は、もともといた側）
const AT = [null, [.95, .30, -1], [-1.0, .75, 1], [.90, .95, -1], [-1.05, .05, 1], null];
const REACH = .9;   // 相手はこのぶん前にいる（moves.js の pull と同じ）
export const flashing = f => f.char === 'astral' && f.st === 'attack' && f.move === 'sspecial';
// いま何回目の斬りか。消えているコマは hide
export function flashAt(t) {
  let i = 0; while (i < HITS.length - 1 && t >= HITS[i] + 3) i++; const p = i ? HITS[i - 1] : 0;
  return {i, hide: i > 0 && t < p + 5, n: t - HITS[i]};
}
export function flashPos(f) {
  const s = flashAt(f.t), a = AT[s.i]; if (!a) return {...s, x: f.x, y: f.y, face: f.face, ground: f.ground};
  return {...s, x: Math.round(f.x + f.face * (REACH + a[0]) * 1000), y: f.y + a[1] * 1000, face: f.face * a[2], ground: f.ground && a[1] < .1};
}
