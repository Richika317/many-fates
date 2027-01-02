// 本家（SP）との差を埋めた決まり（2026-12-31 の 2 回目の点検）
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, stepMut} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
import {LEDGE, TECH, DODGE, stepMovement} from '../js/sim/fighter.js';
import {CHARS} from '../js/sim/chars.js';
import {SHIELD, DOWN, RIGHT, JUMP} from '../js/sim/input.js';
import {spawn, run, altar} from './helpers.js';
const G = altar.ground;
const hit = (kb, angle = 45, char = 'elfin') => {
  const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char}]}); for (let i = 0; i < 400 && s.fighters[0].st !== 'idle'; i++) stepMut(s, [0, 0]);
  const [a, v] = s.fighters; a.x = -6000; Object.assign(v, {x: -4000, y: 3000, ground: false, plat: -2, dmg: 0, inv: 0, st: 'air'});
  land(s, a, v, {dmg: 10, angle, kb, kbg: 0, f0: 1, f1: 1}, 1000, 1, -4000, 3000, true); return {s, v};
};
test('強い吹っ飛びの硬直は本家の式どおり: 90 で 33F、145 で 41F。200 を超えた分は 1 につき 0.25F', () => {
  const free = kb => { const {s, v} = hit(kb), hl = v.hitlag; let n = 0; while ((v.hitstun > 0 || v.hitlag > 0) && n < 300) { v.x = 0; v.y = 5000; stepMut(s, [0, 0]); n++; } return n - hl; };
  assert.equal(free(90), 33); assert.equal(free(145), 41); assert.equal(free(200), 49); assert.equal(free(240), 59);
  let p = 0; for (let k = 80; k <= 200; k += 5) { const n = free(k); assert.ok(n >= p, `${k}: ${n} >= ${p}`); p = n; }
});
test('その場回避を続けると、全体が長くなり、無敵は始まりだけ遅れる（26F・3〜17 → 34F・6〜17）', () => {
  const f = spawn(), log = []; for (let i = 0; i < 7; i++) { run(f, 1, SHIELD | DOWN); log.push([f.lag, f.di0, f.di1]); run(f, f.lag, 0); assert.equal(f.st, 'idle'); }
  assert.deepEqual(log[0], [26, 3, 17]); assert.deepEqual(log[5], [34, 6, 17]); assert.deepEqual(log[6], [34, 6, 17]);
  for (let i = 1; i < 6; i++) assert.ok(log[i][0] > log[i - 1][0] - 1 && log[i][1] >= log[i - 1][1]);
});
test('回避の疲れは、1 秒使わなければ全部消える。使い続けている間は消えない', () => {
  const f = spawn(); for (let i = 0; i < 5; i++) { run(f, 1, SHIELD | DOWN); run(f, f.lag, 0); } assert.equal(f.stale, 5);
  run(f, 50, 0); assert.equal(f.stale, 5); run(f, 12, 0); assert.equal(f.stale, 0); run(f, 1, SHIELD | DOWN); assert.equal(f.lag, 26);
  const a = spawn(); a.stale = 5; a.staleT = 60; run(a, 4, JUMP); run(a, 6, JUMP); run(a, 1, SHIELD); assert.equal(a.lag, CHARS.astral.air.n, '空中回避の隙は増えない'); assert.equal(a.di0, CHARS.astral.air.i0 + 3); assert.equal(a.di1, CHARS.astral.air.i1);
});
test('勢いが強すぎると、受け身は取れない（床・壁・天井）', () => {
  const floor = vy => { const f = spawn(); Object.assign(f, {st: 'tumble', ground: false, plat: -2, vy, vx: 0, hitstun: 60, tkT: 5, y: G.y - (vy >> 1)}); run(f, 1, 0); return f.st; };
  assert.equal(floor(-200), 'tech'); assert.equal(floor(-(TECH.maxFloor + 100)), 'down');
  const wall = vx => { const f = spawn(); Object.assign(f, {st: 'tumble', ground: false, plat: -2, vx, vy: 20, hitstun: 60, tkT: 5, x: G.x0 - 60, y: G.y - CHARS.astral.height - 100}); f.y = G.y - 900; run(f, 1, 0); return f; };
  assert.equal(wall(300).inv > 0, true); assert.equal(wall(TECH.maxWall + 100).inv > 0, false); assert.equal(TECH.maxWall, 600);
});
test('背中側の崖は、前より 4 割短い距離でしかつかめない', () => {
  const at = (d, face) => { const f = spawn(); Object.assign(f, {x: G.x0 - d, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0, lgT: 0, face}); run(f, 1, 0); return f.st; };
  const back = LEDGE.reachX * 6 / 10; assert.equal(at(LEDGE.reachX - 10, 1), 'ledge'); assert.equal(at(back - 10, -1), 'ledge'); assert.equal(at(back + 10, -1), 'air');
});
test('着地せずに崖をつかみ直すと、3 回目から動けるまでが長くなる', () => {
  const wait = lc => { const f = spawn(); Object.assign(f, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0, lgT: 0, lc: lc - 1}); run(f, 1, 0); assert.equal(f.st, 'ledge'); for (let n = 1; n < 60; n++) { const g = {...f}; stepMovement(g, RIGHT, 0, altar); if (g.st !== 'ledge') return f.t; run(f, 1, 0); } };
  const w = [1, 2, 3, 4, 5, 6].map(wait); assert.equal(w[0], w[1]); assert.deepEqual(w.map(n => n - w[0]), [0, 0, 1, 3, 4, 6]);
});
test('真上へ飛ばされたときの落ちる速さは、どのキャラも同じ 1.8', () => {
  const low = (char, ang) => { const {s, v} = hit(100, ang, char); let m = 0; for (let i = 0; i < 60 && v.st === 'tumble'; i++) { if (v.hitlag === 0 && v.rush === 0) { v.vy = -175; } stepMut(s, [0, 0]); if (v.st === 'tumble') m = Math.min(m, v.vy); v.y = 5000; } return m; };
  assert.equal(low('astral', 90), -180); assert.equal(low('elfin', 90), -180); assert.ok(low('elfin', 45) > -180);
});
test('回避の疲れ: 前転は 40F・8〜14、後ろは 53F・9〜14 まで重くなる（原作のアイク・ルフレ）', () => {
  const end = dir => { const f = spawn(); let last; for (let i = 0; i < 8; i++) { f.x = 0; f.face = 1; run(f, 1, SHIELD); run(f, 3, SHIELD); run(f, 1, SHIELD | (dir > 0 ? RIGHT : 1)); last = [f.dk, f.lag, f.di0, f.di1]; run(f, f.lag + 1, 0); } return last; };
  const one = dir => { const f = spawn(); run(f, 4, SHIELD); run(f, 1, SHIELD | (dir > 0 ? RIGHT : 1)); return [f.dk, f.lag, f.di0, f.di1]; };
  assert.deepEqual(one(1), ['rollF', 30, 4, 15]); assert.deepEqual(one(-1), ['rollB', 35, 5, 16]); assert.deepEqual(end(1), ['rollF', 40, 8, 14]); assert.deepEqual(end(-1), ['rollB', 53, 9, 14]);
});
test('倒れたまま放っておくと、245F で起き上がる', () => { assert.equal(TECH.downAuto, 245); const f = spawn(); Object.assign(f, {st: 'down', t: 0}); run(f, 244, 0); assert.equal(f.st, 'down'); run(f, 2, 0); assert.equal(f.st, 'tech'); });
test('起き上がり攻撃は 6％', async () => { const {MOVES} = await import('../js/sim/moves.js'); for (const c in MOVES) for (const h of MOVES[c].downatk.hits) assert.equal(h.dmg, 60); });
test('吹っ飛んで壁にぶつかると、0.8 倍の勢いで跳ね返る。受け身を取れば止まる', () => {
  const hitWall = o => { const f = spawn(), ev = []; Object.assign(f, {st: 'tumble', ground: false, plat: -2, vx: 400, vy: 20, hitstun: 60, x: G.x0 * (G.depth - 3000) / G.depth - 200 | 0, y: G.y - 3000, tkT: 0, ...o}); stepMovement(f, 0, 0, altar, ev); return {f, ev}; };
  const a = hitWall({}); assert.ok(a.f.vx < -290 && a.f.vx > -330, String(a.f.vx)); assert.equal(a.f.st, 'tumble'); assert.ok(a.ev.some(e => e.k === 'wall'));
  const t = hitWall({tkT: 5}); assert.equal(t.f.vx, 0); assert.equal(t.f.st, 'air');
  const slow = hitWall({vx: 90}); assert.equal(slow.f.vx, 0, 'ゆっくり触れただけなら跳ね返らない');
  const up = hitWall({x: -3000, y: G.y - 4300, vx: 0, vy: 420}); assert.ok(up.f.vy < -250, '天井でも跳ね返る ' + up.f.vy);
  const air = hitWall({st: 'air', hitstun: 0}); assert.equal(air.f.vx, 0, 'ふつうに触れたら止まるだけ');
});
