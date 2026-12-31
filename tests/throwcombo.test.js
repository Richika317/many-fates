// 投げのあとに、本当に攻撃がつながるか。投げた側の入力を総当たりで試し、相手がひるんだままの間に当たるものがあるかを調べる
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, stepMut, clone} from '../js/sim/match.js';
import {GRABS} from '../js/sim/moves.js';
import {LEFT, RIGHT, UP, DOWN, JUMP, GRAB} from '../js/sim/input.js';
const C_RIGHT = 1024, C_LEFT = 512, C_UP = 2048, CTILT = 16384;
// 投げた直後（投げた側が動ける 1 フレーム前）の状態
const thrown = (c, dir, pct) => {
  let s = createMatch({stage: 'altar', stocks: 2, players: [{char: c}, {char: c === 'astral' ? 'elfin' : 'astral'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: 900, dmg: pct * 10});
  s = step(s, [GRAB, 0]); for (let i = 0; i < GRABS[c].stand.f1 + 8; i++) s = step(s, [0, 0]); s = step(s, [dir, 0]); for (let i = 0; i < 120 && s.fighters[0].st !== 'idle'; i++) s = step(s, [0, 0]);
  return s;
};
// つながった入力の名前を返す（なければ空）
const follow = s0 => {
  const v0 = s0.fighters[1].dmg, dir = s0.fighters[1].x >= s0.fighters[0].x ? RIGHT : LEFT, cs = dir === RIGHT ? C_RIGHT : C_LEFT, found = new Set();
  const run = (name, plan) => { if (found.has(name)) return; const s = clone(s0); for (let i = 0; i < 60; i++) { const hs = s.fighters[1].hitstun, st = s.fighters[1].st; if (hs <= 0 || !(st === 'hitstun' || st === 'tumble')) return; stepMut(s, [plan(i), 0]); if (s.fighters[1].dmg > v0) { found.add(name); return; } } };
  for (const w of [0, 3, 6, 9, 12]) { const mv = i => i < w ? dir : 0;
    run('横強', i => i < w ? dir : i === w ? cs | CTILT : 0); run('上強', i => i < w ? dir : i === w ? C_UP | CTILT : 0);
    for (const hold of [1, 8]) for (let k = 4; k <= 26; k += 2) for (const [n, atk] of [['空中前', cs], ['空中上', C_UP]]) run(n, i => i < w ? mv(i) : i < w + hold ? JUMP | dir : i === w + k ? atk | dir : dir); }
  return [...found];
};
test('下投げ: 相手は浮き上がり（アストラルは斜め前、エルフィンは真上）、アストラルは 0〜60％、エルフィンは 0〜40％で次の攻撃がつながる', () => {
  for (const c of ['astral', 'elfin']) for (const p of c === 'astral' ? [0, 20, 40, 60] : [0, 20, 40]) { const s = thrown(c, DOWN, p), v = s.fighters[1]; if (c === 'astral') assert.ok(v.x > 1100, 'ななめ前へ動いている ' + v.x); else assert.ok(v.y > 800, '真上へ浮いている ' + v.y); assert.ok(follow(s).length > 0, `${c} 下投げ @${p}%`); }
});
test('上投げ: 真上へ高く飛ぶ。投げたあとの隙が長く、つながらない（原作のマルス・ルフレと同じ）', () => {
  for (const c of ['astral', 'elfin']) for (const p of [0, 40]) { const s = thrown(c, UP, p), v = s.fighters[1]; assert.ok(v.y > 2000 && Math.abs(v.x) < 1700, `${c} ${v.x} ${v.y}`); assert.deepEqual(follow(s), [], `${c} 上投げ @${p}%`); }
});
test('前投げと後ろ投げ: 投げた向きへ遠くに飛び、どの％でもつながらない', () => {
  for (const c of ['astral', 'elfin']) for (const [d, sign] of [[RIGHT, 1], [LEFT, -1]]) for (const p of [0, 20, 40, 60, 100]) { const s = thrown(c, d, p); assert.ok(s.fighters[1].x * sign > 2500, `${c} 距離 ${s.fighters[1].x}`); assert.deepEqual(follow(s), [], `${c} ${sign > 0 ? '前' : '後ろ'}投げ @${p}%`); }
});
