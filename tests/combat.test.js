import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ATTACK, RIGHT, LEFT} from '../js/sim/input.js';
import {MOVES} from '../js/sim/moves.js';
import {CHARS} from '../js/sim/chars.js';
import {knockback} from '../js/sim/combat.js';
import {createMatch, step} from '../js/sim/match.js';
// 0 番(アストラル)を x=0、1 番を x=gap に置いた試合を作る
const duel = (gap = 1100, other = 'elfin') => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: other}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; return s; };
const play = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
const jab = MOVES.astral.jab1.hits[0];
test('当たる距離で弱攻撃を出すと、相手の％が技のぶん増え、両者にヒットストップが入る', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0);
  const [a, v] = s.fighters;
  assert.equal(v.dmg, jab.dmg); assert.ok(a.hitlag > 0 && v.hitlag === a.hitlag); assert.equal(v.st, 'hitstun'); assert.ok(v.hitstun > 0);
  assert.deepEqual(a.hitIds, [1]); assert.ok(s.events.some(e => e.k === 'hit' && e.slot === 1 && e.v === jab.dmg));
});
test('同じ技は 1 人に 1 回しか当たらない', () => { let s = play(duel(), 1, ATTACK); s = play(s, 14, 0); assert.equal(s.fighters[1].dmg, jab.dmg); });
test('届かない距離では当たらない', () => { let s = play(duel(4000), 1, ATTACK); s = play(s, 16, 0); assert.equal(s.fighters[1].dmg, 0); assert.equal(s.fighters[0].hitlag, 0); });
test('無敵中の相手には当たらない', () => { let s = duel(); s.fighters[1].inv = 100; s = play(s, 1, ATTACK); s = play(s, 10, 0); assert.equal(s.fighters[1].dmg, 0); });
test('％が高い相手ほど大きく吹っ飛ぶ', () => {
  const h = MOVES.astral.fsmash.hits[0];
  const lo = knockback(h.dmg, 100, h, 1000), hi = knockback(1500 + h.dmg, 100, h, 1000);
  assert.ok(lo >= h.kb); assert.ok(hi > lo * 2, `lo=${lo} hi=${hi}`); assert.ok(Number.isInteger(hi));
});
test('軽いキャラほど大きく吹っ飛ぶ', () => { const h = MOVES.astral.fsmash.hits[0]; assert.ok(knockback(1000, CHARS.elfin.weight, h, 1000) > knockback(1000, CHARS.astral.weight, h, 1000)); });
test('吹っ飛びの式は設計どおりの値になる', () => {
  // kb = 基本 + (％ × ダメージ / 100) × 伸び × 200 / ((重さ + 100) × 100)
  assert.equal(knockback(1170, 100, {dmg: 170, kb: 480, kbg: 108}, 1000), 480 + Math.trunc(Math.trunc(1170 * 170 / 100) * 108 * 200 / 20000));
  assert.equal(knockback(1170, 100, {dmg: 170, kb: 480, kbg: 108}, 1000), 2628);
});
test('前へ飛ばす技は攻撃側の向きの方向へ飛ばす', () => {
  let s = duel(1500); s.fighters[1].dmg = 800; s = play(s, 1, RIGHT | ATTACK); while (s.fighters[1].dmg === 800) s = play(s, 1);
  assert.ok(s.fighters[1].vx > 0 && s.fighters[1].vy > 0); assert.equal(s.fighters[1].ground, false); assert.equal(s.fighters[1].st, 'tumble');
  let t = duel(-1500); t.fighters[1].dmg = 800; t = play(t, 1, LEFT | ATTACK); while (t.fighters[1].dmg === 800) t = play(t, 1);
  assert.ok(t.fighters[1].vx < 0); assert.equal(t.fighters[1].vx, -s.fighters[1].vx);
});
test('最大までためたスマッシュは 1.4 倍のダメージになる', () => {
  const m = MOVES.astral.fsmash; let s = duel(1500); s = play(s, 1, RIGHT | ATTACK); s = play(s, m.charge.from + m.charge.max, ATTACK); s = play(s, 20, 0);
  assert.equal(s.fighters[1].dmg, m.hits[0].dmg * 1400 / 1000);   // 170 → 238
});
test('同じフレームに当て合うと相打ちになり、両方が％を受ける', () => {
  let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'astral'}]});
  s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1100; s.fighters[1].face = -1;
  s = play(s, 1, ATTACK, ATTACK); s = play(s, jab.f0, 0, 0);
  assert.equal(s.fighters[0].dmg, jab.dmg); assert.equal(s.fighters[1].dmg, jab.dmg);
});
test('ヒットストップ中は両者とも動かない', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0); const [a, v] = s.fighters; const lag = a.hitlag;
  const n = play(s, 1, 0); assert.equal(n.fighters[0].t, a.t); assert.equal(n.fighters[1].x, v.x); assert.equal(n.fighters[0].hitlag, lag - 1);
});
test('ひるみが終わると動けるようになる', () => {
  let s = play(duel(), 1, ATTACK); s = play(s, jab.f0, 0); s = play(s, 60, 0);
  assert.equal(s.fighters[1].hitstun, 0); assert.ok(['idle', 'air', 'land'].includes(s.fighters[1].st), s.fighters[1].st);
});
test('しゃがむと、頭の高さを通る攻撃が当たらなくなる', () => {
  const high = MOVES.astral.utilt; let s = duel(300); s = play(s, 6, 0, 8); assert.equal(s.fighters[1].st, 'crouch');
  s.fighters[0].st = 'attack'; s.fighters[0].move = 'fair'; s.fighters[0].t = MOVES.astral.fair.hits[0].f0 - 1; s.fighters[0].y = 1250; s.fighters[0].ground = false; s.fighters[0].plat = -2; s.fighters[0].x = -1100;
  const t = play(s, 1, 0, 8); assert.equal(t.fighters[1].dmg, 0, 'しゃがみなら当たらない');
  const u = duel(300); Object.assign(u.fighters[0], s.fighters[0]); const v = play(u, 1, 0, 0); assert.ok(v.fighters[1].dmg > 0, '立っていれば当たる');
});
