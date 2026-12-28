import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNIT, div, clamp, sign, cosd, sind, isqrt} from '../js/sim/fix.js';
test('div は 0 の方向へ切り捨てる', () => { assert.equal(div(7, 2), 3); assert.equal(div(-7, 2), -3); assert.equal(div(6, 3), 2); });
test('clamp と sign', () => { assert.equal(clamp(5, 0, 3), 3); assert.equal(clamp(-5, 0, 3), 0); assert.equal(clamp(2, 0, 3), 2); assert.equal(sign(-9), -1); assert.equal(sign(0), 0); assert.equal(sign(4), 1); });
test('UNIT は 1000', () => assert.equal(UNIT, 1000));
test('cosd と sind は 1024 倍の整数を返す', () => {
  assert.equal(cosd(0), 1024); assert.equal(sind(90), 1024); assert.equal(cosd(180), -1024);
  assert.equal(sind(30), 512); assert.equal(cosd(60), 512); assert.equal(sind(270), -1024);
  assert.equal(cosd(90), 0); assert.equal(sind(180), 0); assert.equal(sind(45), cosd(45)); assert.equal(sind(45), 724);
  assert.equal(cosd(360), 1024); assert.equal(sind(-90), -1024); assert.equal(cosd(450), 0);
  for (let d = 0; d <= 360; d++) { assert.ok(Number.isInteger(sind(d))); const s = sind(d), c = cosd(d); assert.ok(Math.abs(s * s + c * c - 1024 * 1024) < 3000, 'deg ' + d); }
});
test('isqrt は整数の平方根（切り捨て）', () => { assert.equal(isqrt(1000000), 1000); assert.equal(isqrt(2), 1); assert.equal(isqrt(0), 0); assert.equal(isqrt(99), 9); assert.equal(isqrt(100), 10); assert.equal(isqrt(2000000000), 44721); });
