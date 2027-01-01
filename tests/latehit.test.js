// エルフィンのダッシュ攻撃と空中前・後ろ・上: 突き出したままの杖にも、弱い当たりが残る（原作のルフレ）。同じ相手には 1 回しか当たらない
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {MOVES} from '../js/sim/moves.js';
function dmgAt(move, t, face, dx, y) { let s = structuredClone(createMatch({stage: 'altar', stocks: 3, players: [{char: 'elfin'}, {char: 'astral'}]})); Object.assign(s.fighters[1], {x: dx, y, st: y ? 'air' : 'idle', ground: !y, plat: y ? -2 : -1, inv: 0});
  Object.assign(s.fighters[0], {x: 0, y, face, st: 'attack', move, t, ground: !y, plat: y ? -2 : -1, vx: 0, vy: 0, hitIds: [], inv: 0}); let hits = 0, d = 0; for (let i = 0; i < 40; i++) { s = step(s, [0, 0]); const n = s.fighters[1].dmg; if (n > d) { hits++; d = n; } } return [hits, d]; }
for (const [move, y, dx] of [['dash', 0, 1300], ['bair', 9000, -1300], ['fair', 9000, 1300]]) test(move + ': 早く当たれば強く、遅れて当たれば弱い。どちらも 1 回だけ', () => {
  const [a, late] = MOVES.elfin[move].hits; assert.ok(late && late.late && late.f0 === a.f1 + 1);
  const [n0, d0] = dmgAt(move, a.f0 - 2, 1, dx, y), [n1, d1] = dmgAt(move, a.f1, 1, dx, y); assert.equal(n0, 1); assert.equal(n1, 1); assert.ok(d1 > 0 && d1 < d0, `${d0} ${d1}`); });
test('空中上: 頭上は強く、背中側まで振り抜いた杖には弱い当たりが残る', () => {
  const H = MOVES.elfin.uair.hits, late = H[H.length - 1]; assert.ok(late.late && late.f0 === H[0].f1 + 1);
  const at = (t, dx, dy) => { let s = structuredClone(createMatch({stage: 'altar', stocks: 3, players: [{char: 'elfin'}, {char: 'astral'}]})); Object.assign(s.fighters[1], {x: dx, y: 9000 + dy, st: 'air', ground: false, plat: -2, inv: 0}); Object.assign(s.fighters[0], {x: 0, y: 9000, face: 1, st: 'attack', move: 'uair', t, ground: false, plat: -2, vx: 0, vy: 0, hitIds: [], inv: 0}); for (let i = 0; i < 20; i++) s = step(s, [0, 0]); return s.fighters[1].dmg; };
  const top = at(9, 0, 1900), behind = at(13, -1400, 400); assert.ok(behind > 0 && behind < top, `${top} ${behind}`); });
