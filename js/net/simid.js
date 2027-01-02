// 対戦の計算の指紋。技の数値や決まりが少しでも違う版どうしがつながると試合がずれるので、部屋に入るときに照合する
import {createMatch, step, hash} from '../sim/match.js';
import {MOVES, GRABS, THROWS} from '../sim/moves.js';
import {CHARS} from '../sim/chars.js';
import {STAGES} from '../sim/stage.js';
import {BLADES} from '../sim/blades.js';
import {BODY} from '../sim/body.js';
const PROTO = 12;   // 通信のやり取りの決まりを変えたら、1 つ増やす
let id = 0;
export function simId() {
  if (id) return id; let h = 2166136261; const mix = n => { h = Math.imul(h ^ n, 16777619) >>> 0; };
  for (const c of JSON.stringify([PROTO, MOVES, GRABS, THROWS, CHARS, STAGES, BLADES, BODY])) mix(c.charCodeAt(0));
  let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}], duel: true}), r = 9, a = [0, 0];
  for (let i = 0; i < 900; i++) { if (i % 6 === 0) a = a.map(() => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return (r >> 8) & 32767 & (r >> 3); }); s = step(s, a); if (i % 30 === 0) mix(hash(s)); }
  return id = h >>> 0;
}
