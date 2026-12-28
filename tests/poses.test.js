import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOVES} from '../js/sim/moves.js';
import {SETS} from '../ra/motion.js';
import {POSE_OF, EXTRA, segmentAt} from '../js/view/poses.js';
const CHARS = ['astral', 'elfin'];
test('2 キャラの全 15 技にポーズの並びがある', () => { for (const c of CHARS) assert.deepEqual(Object.keys(POSE_OF[c]).sort(), Object.keys(MOVES[c]).sort()); });
test('各技のポーズの並びは時間順で、最後が技の全体フレーム以上まで続く', () => {
  for (const c of CHARS) for (const [id, segs] of Object.entries(POSE_OF[c])) {
    assert.ok(segs.length > 0, `${c}.${id}`);
    for (let i = 1; i < segs.length; i++) assert.ok(segs[i].until > segs[i - 1].until, `${c}.${id} order`);
    assert.ok(segs[segs.length - 1].until >= MOVES[c][id].total, `${c}.${id} covers total`);
  }
});
test('使っているポーズ名は、10の試練のポーズか追加分に必ず存在する', () => {
  for (const c of CHARS) for (const [id, segs] of Object.entries(POSE_OF[c])) for (const s of segs) assert.ok(SETS[c][s.pose] || EXTRA[c][s.pose], `${c}.${id}: ${s.pose}`);
});
test('クリップを使う区間は、当たる時刻(clipAt)がクリップの長さの中にある', () => {
  for (const c of CHARS) for (const [id, segs] of Object.entries(POSE_OF[c])) for (const s of segs) if (s.clipAt !== undefined) {
    const p = SETS[c][s.pose]; assert.ok(p && p.K, `${c}.${id}: ${s.pose} はクリップではない`); assert.ok(s.clipAt > 0 && s.clipAt < p.K[p.K.length - 1][0], `${c}.${id}`);
  }
});
test('追加ポーズは関節ごとに [x, y, z] の数値を持つ', () => {
  for (const c of CHARS) for (const [n, p] of Object.entries(EXTRA[c])) for (const [j, v] of Object.entries(p)) {
    if (['Y', 'T', 'G', 'R'].includes(j)) assert.equal(typeof v, 'number', `${c}.${n}.${j}`);
    else if (j === 'N') assert.ok(v.n && v.t > 0);
    else assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${c}.${n}.${j}`);
  }
});
test('segmentAt は経過フレームに合う区間を返し、最後を過ぎたら最後の区間を返す', () => {
  const segs = [{until: 5, pose: 'a'}, {until: 12, pose: 'b'}, {until: 30, pose: 'c'}];
  assert.equal(segmentAt(segs, 0), 0); assert.equal(segmentAt(segs, 4), 0); assert.equal(segmentAt(segs, 5), 1); assert.equal(segmentAt(segs, 11), 1); assert.equal(segmentAt(segs, 12), 2); assert.equal(segmentAt(segs, 99), 2);
});
