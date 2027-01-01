// 原作のマルスは、空中後ろを出すと体の向きが逆になる（着地しても、出し終わっても）。ルフレは元の向きへ戻る
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {MOVES} from '../js/sim/moves.js';
function start(char, y) { let s = createMatch({stage: 'altar', stocks: 3, players: [{char}, {char: 'elfin'}]}); s = structuredClone(s); Object.assign(s.fighters[1], {x: 6000});
  Object.assign(s.fighters[0], {x: 0, y, face: 1, st: 'attack', move: 'bair', t: 0, ground: false, plat: -2, vx: 0, vy: 0, hitIds: [], inv: 0}); return s; }
const run = (s, n, stop) => { for (let i = 0; i < n; i++) { s = step(s, [0, 0]); if (stop(s.fighters[0])) break; } return s; };
test('アストラル: 空中で出し終わると、向きが逆になる', () => { const s = run(start('astral', 12000), 80, f => f.st !== 'attack'); assert.equal(s.fighters[0].st, 'air'); assert.equal(s.fighters[0].face, -1); });
test('アストラル: 振ったあとに着地しても、向きが逆になる。出始めの 2 コマで着地したら変わらない', () => {
  let s = start('astral', 1500); s.fighters[0].t = 12; s.fighters[0].vy = -100; s = run(s, 30, f => f.ground); assert.equal(s.fighters[0].st, 'land'); assert.equal(s.fighters[0].face, -1);
  s = start('astral', 60); s.fighters[0].vy = -100; s = run(s, 3, f => f.ground); assert.equal(s.fighters[0].face, 1); });
test('エルフィン: 空中後ろのあとも、向きは変わらない', () => { const s = run(start('elfin', 12000), 80, f => f.st !== 'attack'); assert.equal(s.fighters[0].face, 1); assert.ok(!MOVES.elfin.bair.turn); });
