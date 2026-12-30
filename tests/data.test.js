import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STAGES} from '../js/sim/stage.js';
import {CHARS} from '../js/sim/chars.js';
const KEYS = ['walk', 'dash', 'airSpeed', 'airAccel', 'jumpSquat', 'jumpV', 'shortV', 'airJumpV', 'gravity', 'fallMax', 'fastFall', 'weight', 'height', 'width', 'friction'];
test('2 キャラが基本性能を整数ですべて持つ', () => {
  for (const id of ['astral', 'elfin']) for (const k of KEYS) assert.ok(Number.isInteger(CHARS[id][k]) && CHARS[id][k] > 0, `${id}.${k}`);
});
test('キャラの性能は設計の値どおり', () => {
  assert.equal(CHARS.astral.walk, 110); assert.equal(CHARS.astral.weight, 106); assert.equal(CHARS.astral.jumpSquat, 3); assert.equal(CHARS.astral.fallMax, 165); assert.equal(CHARS.astral.fastFall, 264);
  assert.equal(CHARS.elfin.walk, 100); assert.equal(CHARS.elfin.weight, 86); assert.equal(CHARS.elfin.gravity, 9); assert.equal(CHARS.astral.gravity, 10); assert.equal(CHARS.elfin.fallMax, 148);
});
test('天空の祭壇は地面と床3枚を持ち、すべて撃墜ラインの内側にある', () => {
  const s = STAGES.altar, b = s.blast;
  assert.equal(s.name, '天空の祭壇'); assert.equal(s.platforms.length, 3); assert.equal(s.ground.y, 0);
  for (const p of [s.ground, ...s.platforms]) { assert.ok(p.x0 < p.x1); assert.ok(p.x0 > b.x0 && p.x1 < b.x1 && p.y > b.y0 && p.y < b.y1); }
  for (const p of s.platforms) assert.ok(p.y > 0 && p.x0 >= s.ground.x0 && p.x1 <= s.ground.x1);
});
test('初期位置は 4 つあり、地面の上にある', () => {
  const s = STAGES.altar;
  assert.equal(s.spawns.length, 4);
  for (const p of s.spawns) { assert.equal(p.y, s.ground.y); assert.ok(p.x > s.ground.x0 && p.x < s.ground.x1); }
  assert.ok(s.respawn.y > 5000 && s.respawn.y < s.blast.y1);
});
test('ステージはキャラの身長の 8 倍ほどの幅で、床は大ジャンプで届く高さにある', () => {
  const s = STAGES.altar, w = s.ground.x1 - s.ground.x0;
  assert.ok(w >= 12000 && w <= 14000, 'w=' + w);
  const apex = c => Math.trunc(c.jumpV * c.jumpV / (2 * c.gravity)) + 4 * c.rise;
  assert.equal(s.platforms[1].y, s.platforms[0].y);
  for (const c of [CHARS.astral, CHARS.elfin]) {
    const a = apex(c), a2 = Math.trunc(c.airJumpV * c.airJumpV / (2 * c.gravity));
    assert.ok(a >= s.platforms[0].y + 300 && a <= s.platforms[0].y + 800, '大ジャンプは左右の床にちょうど乗れる高さ ' + a);
    assert.ok(a < s.platforms[2].y, '上の床は 1 回のジャンプでは届かない'); assert.ok(a + a2 > s.platforms[2].y + 200, '空中ジャンプを足せば届く');
  }
  assert.ok(s.blast.x1 - s.ground.x1 >= 8000 && s.blast.x1 - s.ground.x1 <= 10000);
});
test('塔の頂は床のない平らな浮島で、初期位置と撃墜ラインを持つ', () => {
  const s = STAGES.summit; assert.equal(s.name, '塔の頂'); assert.equal(s.platforms.length, 0); assert.equal(s.spawns.length, 4);
  assert.ok(s.ground.x0 < s.ground.x1 && s.blast.x1 > s.ground.x1 && s.respawn.y > 4000);
});
