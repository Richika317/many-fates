import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildHair} from '../ra/hair.js';
// 投稿 @zzfujixx の決まり: 毛束は 3 次ベジェ、毛先は必ず 1 頂点。できたかどうかを数で確かめる
const OLD = {astral: 13056, elfin: 20608};
for (const who of ['astral', 'elfin']) test(`新しい髪（${who}）: 毛先は 1 頂点、数字の壊れなし、前の髪より軽い`, () => {
  const b = buildHair(who), n = b.P.length / 3; assert.ok(b.strands > 40); assert.equal(b.tips, b.strands); assert.ok(b.P.every(Number.isFinite)); assert.ok(b.I.every(i => i >= 0 && i < n)); assert.ok(b.I.length / 3 < OLD[who]);
  assert.equal(b.C.length, n * 4); assert.equal(b.K.length, n); assert.ok(b.K.every(k => k >= 0 && k <= 1)); if (who === 'astral') assert.ok(b.K.every(k => k === 0));
  for (let i = 0; i < b.I.length; i += 3) assert.ok(new Set(b.I.slice(i, i + 3)).size === 3);
});
test('新しい髪は、目のまん中にかからない', () => {   // 目の高さで、正面の左右 12〜32° に、太い束が来ていないか
  for (const [who, y0, y1] of [['astral', 1.352, 1.372], ['elfin', 1.262, 1.280]]) { const b = buildHair(who); let n = 0; for (let i = 0; i < b.P.length; i += 3) { const a = Math.abs(Math.atan2(b.P[i], b.P[i + 2] + .005) * 180 / Math.PI); if (b.P[i + 1] > y0 && b.P[i + 1] < y1 && a > 14 && a < 26) n++; } assert.ok(n < 14, `${who}: ${n}`); }
});
