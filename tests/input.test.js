import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, C_LEFT, C_RIGHT, C_UP, C_DOWN, RUN, CTILT, SOFT, pack, unpack, pressed} from '../js/sim/input.js';
test('pack した入力は unpack で元に戻る', () => {
  const o = {x: -1, y: 0, attack: true, special: false, jump: true, shield: false, grab: false, cx: 0, cy: 1, run: false, ctilt: false, lv: 3, soft: false};
  const i = pack(o);
  assert.ok(Number.isInteger(i));
  assert.deepEqual(unpack(i), o);
  const o2 = {x: 1, y: -1, attack: false, special: true, jump: false, shield: true, grab: true, cx: -1, cy: 0, run: true, ctilt: true, lv: 1, soft: true};
  assert.deepEqual(unpack(pack(o2)), o2);
});
test('左右同時押しは中立になる', () => assert.equal(unpack(LEFT | RIGHT).x, 0));
test('上下同時押しは中立になる', () => assert.equal(unpack(UP | DOWN).y, 0));
test('スマッシュ方向も同時押しは中立になる', () => { assert.equal(unpack(C_LEFT | C_RIGHT).cx, 0); assert.equal(unpack(C_UP | C_DOWN).cy, 0); });
test('ビットはすべて別々', () => { const all = [LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, C_LEFT, C_RIGHT, C_UP, C_DOWN, RUN, CTILT]; assert.equal(new Set([...all, SOFT]).size, 16); assert.equal(all.reduce((a, b) => a | b, 0), 32767);
  for (const lv of [1, 2, 3]) { const i = pack({x: 1, y: 0, lv}); assert.equal(unpack(i).lv, lv); assert.ok(i <= 131071); } });
test('pressed は押した瞬間だけ true', () => { assert.equal(pressed(ATTACK, 0, ATTACK), true); assert.equal(pressed(ATTACK, ATTACK, ATTACK), false); assert.equal(pressed(0, ATTACK, ATTACK), false); });
test('0 は何も押していない', () => assert.deepEqual(unpack(0), {x: 0, y: 0, attack: false, special: false, jump: false, shield: false, grab: false, cx: 0, cy: 0, run: false, ctilt: false, lv: 3, soft: false}));
