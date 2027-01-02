import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, DOWN, ATTACK, JUMP, SHIELD} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES} from '../js/sim/moves.js';
import {GUARD} from '../js/sim/fighter.js';
import {createMatch, step, hash, clone} from '../js/sim/match.js';
import {spawn, run} from './helpers.js';
const duel = () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1100; return s; };
const play = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
const jab = MOVES.astral.jab1.hits[0];
test('ガードを押している間はガード状態になり、耐久が少しずつ減る', () => {
  const f = spawn(); assert.equal(f.sh, GUARD.max); run(f, 1, SHIELD); assert.equal(f.st, 'shield');
  run(f, 59, SHIELD); assert.equal(f.st, 'shield'); assert.equal(f.sh, GUARD.max - GUARD.drain * 59);
});
test('ガードを離すと少しの隙のあと待機に戻り、耐久は時間で回復して上限で止まる', () => {
  const f = spawn(); run(f, 60, SHIELD); run(f, 1, 0); assert.equal(f.st, 'shieldoff'); const low = f.sh;
  run(f, GUARD.release - 1, 0); assert.equal(f.st, 'shieldoff'); run(f, 1, 0); assert.equal(f.st, 'idle');
  run(f, 30, 0); assert.ok(f.sh > low); run(f, 2000, 0); assert.equal(f.sh, GUARD.max);
});
test('ガードは出してすぐには解けない（一瞬だけ押しても最低限の時間は出る）', () => { const f = spawn(); run(f, 1, SHIELD); run(f, 1, 0); assert.equal(f.st, 'shield'); run(f, GUARD.minHold, 0); assert.equal(f.st, 'shieldoff'); });
test('ガード中に攻撃を受けると、％は増えず、耐久が技の強さぶん減る', () => {
  let s = duel(); s = play(s, 3, 0, SHIELD); const before = s.fighters[1].sh; s = play(s, 1, ATTACK, SHIELD); s = play(s, jab.f0, 0, SHIELD);
  const [a, v] = s.fighters;
  assert.equal(v.dmg, 0); assert.equal(v.st, 'shield'); assert.equal(v.sh, before - GUARD.drain * (jab.f0 + 1) - Math.trunc(Math.trunc(jab.dmg * 1.05) * GUARD.dmgMul / 10));
  assert.ok(a.hitlag > 0 && v.hitlag > 0); assert.ok(v.hitstun > 0); assert.ok(v.vx > 0, '攻撃側から離れる向きに押される');
  assert.ok(s.events.some(e => e.k === 'guard' && e.slot === 1)); assert.ok(!s.events.some(e => e.k === 'hit'));
});
test('攻撃を受けた直後は、ガードを離しても硬直が解けるまでガードのまま', () => {
  let s = duel(); s = play(s, 3, 0, SHIELD); s = play(s, 1, ATTACK, SHIELD); s = play(s, jab.f0, 0, SHIELD);
  const lag = s.fighters[1].hitlag, stun = s.fighters[1].hitstun; s = play(s, lag + stun - 1, 0, 0); assert.equal(s.fighters[1].st, 'shield');
  s = play(s, 3, 0, 0); assert.equal(s.fighters[1].st, 'shieldoff');
});
test('耐久が尽きるとガードが割れて打ち上げられ、着地後しばらく動けない', () => {
  let s = duel(); s.fighters[1].sh = 300; s.fighters[1].x = 900;   // 1100 だと、小さくなった盾の上から頭に当たる（漏れ）
  s = play(s, 2, 0, SHIELD); s = play(s, 1, ATTACK, SHIELD); s = play(s, jab.f0, 0, SHIELD);
  let v = s.fighters[1]; assert.equal(v.st, 'break'); assert.equal(v.sh, 0); assert.equal(v.ground, false); assert.ok(v.vy > 0); assert.equal(v.dmg, 0);
  assert.ok(s.events.some(e => e.k === 'break' && e.slot === 1));
  while (!s.fighters[1].ground) s = play(s, 1, 0, LEFT | JUMP | ATTACK);
  assert.equal(s.fighters[1].st, 'stun'); const x = s.fighters[1].x;
  s = play(s, GUARD.stun - 2, 0, 0); assert.equal(s.fighters[1].st, 'stun'); assert.equal(s.fighters[1].x, x, '動けない');
  s = play(s, 3, 0, 0); assert.equal(s.fighters[1].st, 'idle'); assert.ok(s.fighters[1].sh >= GUARD.after && s.fighters[1].sh < GUARD.max);
});
test('ガードが割れて動けない間は攻撃が当たる', () => {
  let s = duel(); s.fighters[1].st = 'stun'; s.fighters[1].lag = GUARD.stun; s.fighters[1].sh = 0;
  s = play(s, 1, ATTACK, SHIELD); s = play(s, jab.f0 + 1, 0, SHIELD); assert.equal(s.fighters[1].dmg, Math.trunc(jab.dmg * 1.05));
});
test('押しっぱなしで耐久が尽きても割れる', () => { const f = spawn(); f.sh = GUARD.drain * 5; run(f, 4, SHIELD); assert.equal(f.st, 'shield'); run(f, 4, SHIELD); assert.equal(f.st, 'break'); assert.equal(f.sh, 0); });
test('ガードから方向を入れると前後回避、下でその場回避、ジャンプで跳べる', () => {
  let f = spawn(); run(f, 5, SHIELD); run(f, 1, SHIELD | RIGHT); assert.equal(f.dk, 'rollF');
  f = spawn(); run(f, 5, SHIELD); run(f, 1, SHIELD | LEFT); assert.equal(f.dk, 'rollB');
  f = spawn(); run(f, 5, SHIELD); run(f, 1, SHIELD | DOWN); assert.equal(f.dk, 'spot');
  f = spawn(); run(f, 5, SHIELD); run(f, 1, SHIELD | JUMP); assert.equal(f.st, 'jumpsquat');
});
test('空中や攻撃中はガードできない', () => {
  const f = spawn(); run(f, CHARS.astral.jumpSquat + 1, JUMP); run(f, 6, JUMP); run(f, 1, SHIELD); assert.notEqual(f.st, 'shield');
  const g = spawn(); run(g, 1, ATTACK); run(g, 3, SHIELD); assert.equal(g.st, 'attack');
});
test('ガードで押されても台の端からは落ちない', () => {
  let s = duel(); s.fighters[1].x = 6500; s.fighters[0].x = 5400; s = play(s, 3, 0, SHIELD); s = play(s, 1, ATTACK, SHIELD); s = play(s, 40, 0, SHIELD);
  assert.equal(s.fighters[1].ground, true); assert.ok(s.fighters[1].x <= 6600);
});
test('撃墜されて復帰すると耐久は満タンに戻る', () => {
  let s = duel(); s.fighters[1].sh = 100; Object.assign(s.fighters[1], {x: 20000, ground: false, plat: -2, st: 'air'}); s = play(s, 70); assert.equal(s.fighters[1].sh, GUARD.max);
});
test('耐久の違いはハッシュに表れる', () => { const s = duel(), t = clone(s); t.fighters[0].sh -= 1; assert.notEqual(hash(s), hash(t)); });
