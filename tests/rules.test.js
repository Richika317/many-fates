import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, ATTACK, JUMP, SHIELD} from '../js/sim/input.js';
import {GUARD} from '../js/sim/fighter.js';
import {createMatch} from '../js/sim/match.js';
import {staleMul, kbDamageMul, land} from '../js/sim/combat.js';
import {spawn, run} from './helpers.js';
test('ワンパターン相殺: 直近 9 回に無い技は 1.05 倍、9 回すべて同じなら 0.4695 倍、新しい記録ほど重い', () => {
  assert.equal(staleMul([], 'jab1'), 105000); assert.equal(staleMul(['ftilt', 'fair'], 'jab1'), 105000);
  assert.equal(staleMul(Array(9).fill('jab1'), 'jab1'), 46950);
  const newest = 100000 - staleMul(['a', 'a', 'jab1'], 'jab1'), oldest = 100000 - staleMul(['jab1', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a'], 'jab1');
  assert.equal(newest, 9000); assert.equal(oldest, 2500); assert.equal(newest * 10, oldest * 36);
});
test('吹っ飛ばしに使うダメージは、ワンパターン相殺の減りぶんの 0.3 倍だけ変わる', () => {
  assert.equal(kbDamageMul(100000), 100000); assert.equal(kbDamageMul(50000), 85000); assert.equal(kbDamageMul(105000), 101500);
});
test('ガードの耐久: 最大 50、出している間は毎フレーム 0.15 減り、解いている間は 0.08 戻る。受けた技のダメージ × 1.19 だけ減る', () => {
  assert.deepEqual([GUARD.max, GUARD.drain, GUARD.regen, GUARD.dmgMul, GUARD.stun], [5000, 15, 8, 119, 360]);
  const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.st = 'shield'; v.t = 9;
  land(s, a, v, {dmg: 100, angle: 45, kb: 40, kbg: 80}, 1000, 1, v.x, v.y + 1000); assert.equal(v.sh, 5000 - 1190);
});
test('ガードが割れて動けない時間: 0％ で 360F、％が高いほど短い。ボタンや方向を入れ直すたびに少し縮む', () => {
  const stun = dmg => { const f = spawn(); Object.assign(f, {y: 300, vy: -50, ground: false, plat: -2, st: 'break', dmg}); while (!f.ground) run(f, 1, 0); assert.equal(f.st, 'stun'); return f; };
  assert.equal(stun(0).lag, 360); assert.ok(stun(1000).lag < 360); assert.ok(stun(9990).lag >= 90);
  const f = stun(0); run(f, 1, ATTACK); assert.equal(f.lag, 356); run(f, 1, ATTACK); assert.equal(f.lag, 356, '押しっぱなしは数えない'); run(f, 1, ATTACK | LEFT); assert.equal(f.lag, 352); run(f, 1, JUMP | RIGHT); assert.equal(f.lag, 348, '同時に入れても 1 回ぶん');
});
import {LEDGE} from '../js/sim/fighter.js';
import {step, hash, clone} from '../js/sim/match.js';
import {GRABS, MOVES} from '../js/sim/moves.js';
import {GRAB, DOWN, SPECIAL} from '../js/sim/input.js';
import {altar} from './helpers.js';
const duo = (gap = 900) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; return s; };
const go = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
test('崖を離してから 60F は、つかみ直せない', () => { assert.equal(LEDGE.regrab, 60); });
test('上必殺技は、出してから 20F たつまで崖をつかめない', () => {
  const G = altar.ground, at = t => { const f = spawn(); Object.assign(f, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'attack', move: 'uspecial', t, noUp: true}); run(f, 1, 0); return f.st; };
  assert.equal(at(MOVES.astral.uspecial.move.f1 + 2), 'ledge'); const g = spawn('elfin'); Object.assign(g, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'attack', move: 'uspecial', t: 2}); g.char = 'astral'; g.move = 'uspecial';
  assert.equal(LEDGE.upWait, 20);
});
test('つかみ抜け: つかまれた側がボタンを押すと 14F、方向を入れ直すと 8F、つかまれる時間が縮む（1 フレームに 1 回、同時なら方向ぶん）', () => {
  let s = go(duo(), 1, GRAB); s = go(s, GRABS.stand.f1 + 1); const lag = s.fighters[0].lag; assert.equal(s.fighters[1].st, 'held');
  s = go(s, 1, 0, ATTACK); assert.equal(s.fighters[0].lag, lag - 14); s = go(s, 1, 0, ATTACK); assert.equal(s.fighters[0].lag, lag - 14, '押しっぱなしは数えない');
  s = go(s, 1, 0, LEFT); assert.equal(s.fighters[0].lag, lag - 22); s = go(s, 1, 0, RIGHT | JUMP); assert.equal(s.fighters[0].lag, lag - 30, '同時なら方向ぶんだけ');
});
test('復帰直後の無敵は最大 300F。攻撃・ガード・回避をすると、その場でほぼ切れる', () => {
  const dead = () => { let s = duo(); Object.assign(s.fighters[1], {x: 30000, ground: false, plat: -2, st: 'air'}); s = go(s, 1); while (s.fighters[1].st === 'dead') s = go(s, 1); return s; };
  let s = dead(); assert.equal(s.fighters[1].inv, 300); s = go(s, 20); assert.ok(s.fighters[1].inv > 250);
  for (const b of [ATTACK, SHIELD, SPECIAL]) { let t = go(dead(), 5); t = go(t, 1, 0, b); assert.ok(t.fighters[1].inv <= 8, String(t.fighters[1].inv)); }
  let m = go(dead(), 5); m = go(m, 10, 0, LEFT); assert.ok(m.fighters[1].inv > 250, '動くだけなら切れない');
});
