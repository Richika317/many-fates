// 投げられる側の体の通り道と、必殺技のモーション
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {throwPath, HOLD} from '../js/view/victim.js';
import {THROWS, MOVES} from '../js/sim/moves.js';
import {POSE_OF, EXTRA} from '../js/view/poses.js';
test('投げはつかんだ位置から始まり、投げる向きの側で手を離れる', () => {
  for (const id in THROWS) { const p = throwPath(id, 0); for (const k of ['x', 'y', 'z', 'r']) assert.ok(Math.abs(p[k] - HOLD[k]) < 1e-9, id + k); }
  assert.ok(throwPath('f', 1).x > HOLD.x); assert.ok(throwPath('b', 1).x < -.6); assert.ok(throwPath('u', 1).y > 1);
  assert.ok(throwPath('d', .5).y > 1 && throwPath('d', 1).y < .2);
});
test('投げられる体が 1 コマで大きく飛ばない（0.6 m 未満）', () => {
  for (const id in THROWS) for (let t = 1; t <= THROWS[id].at; t++) { const a = throwPath(id, (t - 1) / THROWS[id].at), b = throwPath(id, t / THROWS[id].at); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < .6, id + t); }
});
test('必殺技は、ほかの技と使い回さない専用の動きを持つ', () => {
  for (const c in POSE_OF) { const used = new Set(); for (const id in POSE_OF[c]) if (!/special/.test(id)) for (const s of POSE_OF[c][id]) used.add(s.pose);
    for (const id of ['nspecial', 'sspecial', 'uspecial', 'dspecial']) for (const s of POSE_OF[c][id]) { assert.ok(!used.has(s.pose), `${c} ${id} ${s.pose}`); assert.ok(EXTRA[c][s.pose]?.K, `${c} ${id} はクリップではない`); assert.ok(s.until >= MOVES[c][id].total); } }
});
