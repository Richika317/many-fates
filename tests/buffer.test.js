import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, DOWN, ATTACK, JUMP, SHIELD, RUN, C_RIGHT} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {BUFFER} from '../js/sim/fighter.js';
import {createMatch, hash, clone, step} from '../js/sim/match.js';
import {spawn, run} from './helpers.js';
const A = CHARS.astral;
// その場回避（全体 25F）を出す。0 フレーム目に出して、26 フレーム目が最初に動けるフレーム
const dodge = () => { const f = spawn(); run(f, 1, SHIELD | DOWN); assert.equal(f.st, 'dodge'); return f; };
// 回避の at フレーム目に btn を 1 回だけ押し、最初に動けるフレームまで進める（ほかは hold を押し続ける）
const during = (at, btn, hold = 0) => { const f = dodge(); run(f, at - 1, hold); run(f, 1, btn | hold); run(f, 26 - at, hold); return f; };
test('先行入力: 動けるようになる 9F 前から（押したフレームを含めて 10F）受け付ける', () => {
  assert.equal(BUFFER.frames, 10);
  assert.equal(during(17, JUMP).st, 'jumpsquat'); assert.equal(during(25, JUMP).st, 'jumpsquat');
  assert.equal(during(16, JUMP).st, 'idle', '10F 前は早すぎる');
});
test('先行入力で攻撃・スマッシュ・ガード・回避が出る', () => {
  const j = during(12, ATTACK); assert.equal(j.st, 'idle'); const a = during(18, ATTACK); assert.equal(a.st, 'attack'); assert.equal(a.move, 'jab1');
  const s = during(18, C_RIGHT); assert.equal(s.move, 'fsmash');
  const t = during(18, ATTACK, RIGHT); assert.equal(t.move, 'ftilt', '倒しっぱなし + 攻撃は強攻撃');
  const fs = during(18, ATTACK | RIGHT); assert.equal(fs.move, 'fsmash', 'はじきと同時の攻撃はスマッシュ');
  const r = during(18, SHIELD | LEFT); assert.equal(r.st, 'dodge'); assert.equal(r.dk, 'rollB');
});
test('先行入力は 1 回だけ使われる', () => { const f = during(18, ATTACK); run(f, 60, 0); assert.equal(f.st, 'idle'); run(f, 5, 0); assert.equal(f.st, 'idle'); });
test('押しっぱなし: 動ける最初のフレームにジャンプ・弱攻撃・ガードが出る', () => {
  const j = dodge(); run(j, 26, JUMP); assert.equal(j.st, 'jumpsquat');
  const a = dodge(); run(a, 1, 0); run(a, 25, ATTACK); assert.equal(a.st, 'attack'); assert.equal(a.move, 'jab1');
  const d = dodge(); run(d, 1, 0); run(d, 25, ATTACK | RIGHT); assert.notEqual(d.st, 'attack', '押しっぱなしで出るのは弱攻撃だけ');
  const s = dodge(); run(s, 1, 0); run(s, 25, SHIELD); assert.equal(s.st, 'shield');
});
test('押しっぱなしのジャンプで、勝手に空中ジャンプはしない。着地したらまた跳ぶ', () => {
  const f = spawn(); run(f, A.jumpSquat + 1, JUMP); run(f, 10, JUMP); assert.equal(f.jumps, 1);
  while (!f.ground) run(f, 1, JUMP); assert.equal(f.st, 'land'); run(f, f.lag + 1, JUMP); assert.equal(f.st, 'jumpsquat');
});
test('押しっぱなしで空中回避: ひるみが解けた最初のフレームに出る', () => {
  const f = spawn(); Object.assign(f, {y: 5000, ground: false, plat: -2, st: 'hitstun', hitstun: 6, vy: 100}); run(f, 7, SHIELD); assert.equal(f.st, 'dodge'); assert.equal(f.dk, 'air');
});
test('ダッシュの先行入力: 動ける 6F 前から、2F 以上倒し続けているとダッシュになる', () => {
  const at = (from, to = 26) => { const f = dodge(); run(f, from - 1, 0); run(f, to - from + 1, RIGHT); return f; };   // from フレーム目から右を倒し続ける（はじき入力の印 RUN は付けない）
  assert.equal(at(22).st, 'dash'); assert.equal(at(25).st, 'dash'); assert.equal(at(20).st, 'dash');
  assert.equal(at(26).st, 'walk', '倒して 1F 目はまだ'); assert.equal(at(10).st, 'walk', '早くから倒しっぱなしは歩き');
  const flick = dodge(); run(flick, 22, 0); run(flick, 1, RIGHT | RUN); run(flick, 3, 0); assert.equal(flick.st, 'idle', '1F だけのはじきでは出ない');
});
test('ヒットストップ中に押したボタンも先行入力になる', () => {
  let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1100;
  s = step(s, [ATTACK, 0]); while (s.fighters[0].hitlag === 0) s = step(s, [0, 0]); s = step(s, [JUMP, 0]); assert.ok(s.fighters[0].bt > 0);
});
test('先行入力の中身も指紋に入る', () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); for (const k of ['bi', 'bt', 'bx', 'by', 'fr']) { const c = clone(s); c.fighters[0][k] = 3; assert.notEqual(hash(c), hash(s), k); } });
