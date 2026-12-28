import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, RUN, C_RIGHT, C_LEFT, C_UP, C_DOWN, CTILT} from '../js/sim/input.js';
import {MOVES} from '../js/sim/moves.js';
import {CHARS} from '../js/sim/chars.js';
import {spawn, run} from './helpers.js';
const IDS = ['jab1', 'jab2', 'jab3', 'dash', 'ftilt', 'utilt', 'dtilt', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair'];
const AIR = ['nair', 'fair', 'bair', 'uair', 'dair'];
const airborne = (char = 'astral') => { const f = spawn(char); run(f, CHARS[char].jumpSquat + 1, JUMP); run(f, 6, JUMP); return f; };
const SP = ['nspecial', 'sspecial', 'uspecial', 'dspecial'];
test('2 キャラが通常技 15 種と必殺技 4 種を持つ', () => { for (const c of ['astral', 'elfin']) assert.deepEqual(Object.keys(MOVES[c]).sort(), [...IDS, ...SP].sort()); });
test('すべての判定のフレームと数値が正しい範囲にある', () => {
  for (const c of ['astral', 'elfin']) for (const id of IDS) {
    const m = MOVES[c][id]; assert.ok(Number.isInteger(m.total) && m.total > 0 && m.hits.length > 0, `${c}.${id}`);
    for (const h of m.hits) {
      assert.ok(0 <= h.f0 && h.f0 <= h.f1 && h.f1 < m.total, `${c}.${id} frames`);
      assert.ok(h.r > 0 && h.dmg > 0 && h.angle >= 0 && h.angle <= 360 && h.kb >= 0 && h.kbg >= 0, `${c}.${id} values`);
      for (const k of ['f0', 'f1', 'x', 'y', 'r', 'dmg', 'angle', 'kb', 'kbg']) assert.ok(Number.isInteger(h[k]), `${c}.${id}.${k}`);
    }
  }
});
test('空中攻撃は着地硬直を持ち、スマッシュはため設定を持ち、弱は次の段へつながる', () => {
  for (const c of ['astral', 'elfin']) {
    for (const id of AIR) assert.ok(MOVES[c][id].landLag > 3, `${c}.${id}`);
    for (const id of ['fsmash', 'usmash', 'dsmash']) { const ch = MOVES[c][id].charge; assert.equal(ch.max, 60); assert.ok(ch.from > 0 && ch.from < MOVES[c][id].hits[0].f0); }
    assert.equal(MOVES[c].jab1.cancel.to, 'jab2'); assert.equal(MOVES[c].jab2.cancel.to, 'jab3');
  }
});
test('アストラルの空中攻撃は着地の隙が短め（通常 8F、上 9F）で、通常空中攻撃は出始めの方が強い', () => {
  const m = MOVES.astral; assert.equal(m.nair.landLag, 8); assert.equal(m.uair.landLag, 9); assert.equal(m.fair.landLag, 14); assert.equal(m.bair.landLag, 11); assert.equal(m.dair.landLag, 14);
  assert.equal(m.nair.hits.length, 2); assert.ok(m.nair.hits[0].dmg > m.nair.hits[1].dmg); assert.equal(m.nair.hits[0].f0, 10); assert.equal(m.nair.hits[1].f1, 22);
  assert.deepEqual([m.jab1.hits[0].f0, m.jab2.hits[0].f0, m.jab3.hits[0].f0], [4, 3, 5]); assert.deepEqual([m.jab1.hits[0].dmg, m.jab2.hits[0].dmg, m.jab3.hits[0].dmg], [30, 30, 60]);
});
test('アストラルの方が判定が長く、エルフィンの方が発生が速い', () => {
  for (const id of ['ftilt', 'fsmash', 'fair']) { assert.ok(MOVES.astral[id].hits[0].x > MOVES.elfin[id].hits[0].x); assert.ok(MOVES.astral[id].hits[0].f0 > MOVES.elfin[id].hits[0].f0); }
});
test('地上で攻撃を押すと弱攻撃が出て、終わると待機に戻る', () => {
  const f = spawn(); run(f, 1, ATTACK); assert.equal(f.st, 'attack'); assert.equal(f.move, 'jab1');
  run(f, MOVES.astral.jab1.total, 0); assert.equal(f.st, 'idle'); assert.equal(f.move, '');
});
test('弱攻撃はつなぎ時間以降にもう一度押すと次の段になる', () => {
  const f = spawn(), m = MOVES.astral;
  run(f, 1, ATTACK); run(f, m.jab1.cancel.f, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab2');
  run(f, m.jab2.cancel.f, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab3');
  run(f, 5, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab3', '3段目からはつながらない');
});
test('つなぎ時間より前に押しても次の段にならない', () => { const f = spawn(); run(f, 1, ATTACK); run(f, 2, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab1'); });
test('方向を入れてしばらくしてから攻撃すると強攻撃', () => {
  let f = spawn(); run(f, 8, RIGHT); run(f, 1, RIGHT | ATTACK); assert.equal(f.move, 'ftilt');
  f = spawn(); run(f, 8, UP); run(f, 1, UP | ATTACK); assert.equal(f.move, 'utilt');
  f = spawn(); run(f, 8, DOWN); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dtilt');
});
test('方向と攻撃を同時に押すとスマッシュ', () => {
  let f = spawn(); run(f, 1, LEFT | ATTACK); assert.equal(f.move, 'fsmash'); assert.equal(f.face, -1);
  f = spawn(); run(f, 2, UP); run(f, 1, UP | ATTACK); assert.equal(f.move, 'usmash');
  f = spawn(); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dsmash');
});
test('スマッシュ方向の入力だけでスマッシュが出る', () => {
  let f = spawn(); run(f, 1, C_RIGHT); assert.equal(f.move, 'fsmash'); assert.equal(f.face, 1);
  f = spawn(); run(f, 1, C_LEFT); assert.equal(f.move, 'fsmash'); assert.equal(f.face, -1);
  f = spawn(); run(f, 1, C_UP); assert.equal(f.move, 'usmash');
  f = spawn(); run(f, 1, C_DOWN); assert.equal(f.move, 'dsmash');
});
test('ダッシュ中に攻撃するとダッシュ攻撃', () => { const f = spawn('astral', -4000); run(f, 20, RIGHT | RUN); run(f, 1, RIGHT | RUN | ATTACK); assert.equal(f.move, 'dash'); });
test('空中では方向に応じた空中攻撃が出る', () => {
  let f = airborne(); run(f, 1, ATTACK); assert.equal(f.move, 'nair');
  f = airborne(); run(f, 1, RIGHT | ATTACK); assert.equal(f.move, 'fair'); assert.equal(f.face, 1, '空中では向きが変わらない');
  f = airborne(); run(f, 1, LEFT | ATTACK); assert.equal(f.move, 'bair'); assert.equal(f.face, 1);
  f = airborne(); run(f, 1, UP | ATTACK); assert.equal(f.move, 'uair');
  f = airborne(); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dair');
  f = airborne(); run(f, 1, C_LEFT); assert.equal(f.move, 'bair');
});
test('スマッシュは攻撃を押し続けると最大までたまり、離すと出る', () => {
  const m = MOVES.astral.fsmash;
  const full = spawn(); run(full, 1, RIGHT | ATTACK); let n = 1; while (full.st === 'attack' && n < 400) { run(full, 1, ATTACK); n++; }
  assert.equal(n - 1, m.total + m.charge.max, 'ため最大のぶんだけ長くなる');
  const none = spawn(); run(none, 1, RIGHT | ATTACK); run(none, m.charge.from + 2, 0); assert.equal(none.charge, 0);
  const half = spawn(); run(half, 1, RIGHT | ATTACK); run(half, m.charge.from + 30, ATTACK); assert.equal(half.charge, 30); run(half, 1, 0); run(half, 3, 0); assert.equal(half.charge, 30); assert.equal(half.t, m.charge.from + 4);
});
test('空中攻撃が終わると空中の状態に戻る', () => { const f = airborne('elfin'); run(f, 1, UP | ATTACK); run(f, MOVES.elfin.uair.total, 0); assert.equal(f.st, 'air'); assert.equal(f.move, ''); });
test('空中攻撃中に着地すると、その技の着地硬直になる', () => {
  const f = spawn(); run(f, CHARS.astral.jumpSquat + 1, 0 | JUMP); run(f, 1, 0); while (f.vy > -100) run(f, 1, 0);
  run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dair');
  while (!f.ground) run(f, 1, 0);
  assert.equal(f.st, 'land'); assert.equal(f.lag, MOVES.astral.dair.landLag); assert.equal(f.move, '');
  run(f, MOVES.astral.dair.landLag - 1, 0); assert.equal(f.st, 'land'); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('攻撃中はジャンプも移動もできない', () => {
  const f = spawn(); run(f, 8, RIGHT); run(f, 1, RIGHT | ATTACK); run(f, 5, LEFT | JUMP);
  assert.equal(f.st, 'attack'); assert.equal(f.ground, true); assert.equal(f.face, 1);
});
test('右スティックを強攻撃に設定していると、倒した方向の強攻撃が出る', () => {
  let f = spawn(); run(f, 1, C_RIGHT | CTILT); assert.equal(f.move, 'ftilt'); assert.equal(f.face, 1);
  f = spawn(); run(f, 1, C_LEFT | CTILT); assert.equal(f.move, 'ftilt'); assert.equal(f.face, -1);
  f = spawn(); run(f, 1, C_UP | CTILT); assert.equal(f.move, 'utilt');
  f = spawn(); run(f, 1, C_DOWN | CTILT); assert.equal(f.move, 'dtilt');
});
test('強攻撃の設定でも、空中では倒した方向の空中攻撃が出る', () => {
  let f = airborne(); run(f, 1, C_LEFT | CTILT); assert.equal(f.move, 'bair');
  f = airborne(); run(f, 1, C_UP | CTILT); assert.equal(f.move, 'uair');
});
test('強攻撃の設定は、ボタンでのスマッシュには影響しない', () => { const f = spawn(); run(f, 1, LEFT | ATTACK | CTILT); assert.equal(f.move, 'fsmash'); });
