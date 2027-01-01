// 原作との差 4 つ（2027-01-01）: 壁受け身ジャンプ、崖の回避上がりの無敵、崖上がり攻撃の長さ、エルフィンの空中下
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {MOVES} from '../js/sim/moves.js';
import {LEDGE} from '../js/sim/fighter.js';
import {STAGES} from '../js/sim/stage.js';
import {JUMP, SHIELD} from '../js/sim/input.js';
const G = STAGES.summit.ground, mk = o => { const s = structuredClone(createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]})); Object.assign(s.fighters[0], {inv: 0, ...o}); s.fighters[1].x = 4000; return s; };
const wall = (side = 1, o = {}) => mk({st: 'tumble', ground: false, plat: -2, vx: 300 * side, vy: 20, hitstun: 60, tkT: 5, lgT: 60, x: side === 1 ? G.x0 - 60 : G.x1 + 60, y: G.y - 900, jumps: 0, ...o});
const go = (s, inp) => { for (const i of inp) s = step(s, [i, 0]); return s; };
test('壁で受け身を取ってすぐジャンプを押すと、壁を蹴って外へ跳ぶ。空中ジャンプは使わない', () => {
  for (const side of [1, -1]) { const s = go(wall(side), [0, 0, JUMP]), f = s.fighters[0]; assert.equal(f.st, 'air'); assert.ok(f.vy > 120, 'vy ' + f.vy); assert.ok(f.vx * side < -60, 'vx ' + f.vx); assert.equal(f.jumps, 0); assert.equal(f.inv, 0, '蹴ったら無敵は終わる'); }
});
test('ジャンプを押しながら壁で受け身を取っても蹴れる。押さなければ、いままでどおり落ちる', () => {
  const a = go(wall(1, {lastInp: JUMP}), [JUMP]).fighters[0]; assert.ok(a.vy > 120); const b = go(wall(), [0, 0, 0]).fighters[0]; assert.ok(b.vy < 0 && b.inv > 0);
});
test('壁を蹴れるのは受け身の直後だけ。続けて 2 回は蹴れない', () => {
  const late = go(wall(), [...Array(14).fill(0), JUMP]).fighters[0]; assert.ok(late.vy < 0); const twice = go(wall(), [0, JUMP, 0, 0, JUMP]).fighters[0], once = go(wall(), [0, JUMP, 0, 0, 0]).fighters[0]; assert.equal(twice.vy, once.vy);
});
test('崖の回避上がりは、はじめの 26 コマだけ無敵（つかみ直すと 21・13・0）。全体は 46 コマ', () => {
  for (const [lc, n] of [[1, 26], [2, 21], [3, 13], [4, 0]]) { let s = mk({st: 'ledge', t: 30, face: 1, x: G.x0 - LEDGE.hangX, y: G.y - LEDGE.hangY, ground: false, plat: -2, lc}); s = step(s, [SHIELD, 0]); let inv = 0, all = 0; while (s.fighters[0].st === 'getup' && all < 99) { if (s.fighters[0].inv > 0) inv++; all++; s = step(s, [0, 0]); } assert.ok(Math.abs(inv - n) <= 1, `${lc}: ${inv}`); assert.ok(Math.abs(all - 46) <= 1, 'all ' + all); }
});
test('崖上がり攻撃は全体 55 コマ。エルフィンの空中下は 13〜16 コマ・全体 59・着地 16', () => {
  for (const c of ['astral', 'elfin']) assert.equal(MOVES[c].getupatk.total, 55); const d = MOVES.elfin.dair; assert.deepEqual([d.hits[0].f0, d.hits[0].f1, d.total, d.landLag], [13, 16, 59, 16]);
});
