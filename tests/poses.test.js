import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOVES} from '../js/sim/moves.js';
import {SETS} from '../ra/motion.js';
import {POSE_OF, EXTRA, segmentAt} from '../js/view/poses.js';
const CHARS = ['astral', 'elfin'];
test('2 キャラの全技にポーズの並びがある', () => { for (const c of CHARS) assert.deepEqual(Object.keys(POSE_OF[c]).sort(), Object.keys(MOVES[c]).sort()); });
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
    const p = SETS[c][s.pose] || EXTRA[c][s.pose]; assert.ok(p && p.K, `${c}.${id}: ${s.pose} はクリップではない`); assert.ok(s.clipAt > 0 && s.clipAt < p.K[p.K.length - 1][0], `${c}.${id}`);
  }
});
test('追加ポーズは関節ごとに [x, y, z] の数値を持つ', () => {
  for (const c of CHARS) for (const [n, p] of Object.entries(EXTRA[c])) for (const [j, v] of Object.entries(p)) {
    if (j === 'K') { let last = 0; for (const [t, o] of v) { assert.ok(t > last, `${c}.${n} の時刻は増えていく`); last = t; for (const [jn, a] of Object.entries(o)) if (!['B', 'Y', 'T', 'G', 'R', 'F', 'H2', 'F2'].includes(jn)) assert.ok(Array.isArray(a) && a.length === (jn === 'M' ? 2 : 3) && a.every(Number.isFinite), `${c}.${n}.${jn}`); } continue; }
    if (['P', 'H', 'Z', 'W', 'D'].includes(j)) { let last = -1; for (const [t, x] of v) { assert.ok(t > last && Number.isFinite(x), `${c}.${n}.${j}`); last = t; } continue; }
    if (j === 'plant') { assert.equal(typeof v, 'boolean'); continue; } if (j === 'turn' || j === 'hop') { assert.ok(v.every(k => k.every(Number.isFinite))); continue; }
    if (['sync', 'from', 'bob', 'jog', 'raw', 'BL'].includes(j) || (j === 'N' && typeof v === 'number')) { assert.equal(typeof v, 'number'); continue; }
    if (['Y', 'T', 'G', 'R'].includes(j)) assert.equal(typeof v, 'number', `${c}.${n}.${j}`);
    else if (j === 'N') assert.ok(v.n && v.t > 0);
    else assert.ok(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), `${c}.${n}.${j}`);
  }
});
test('segmentAt は経過フレームに合う区間を返し、最後を過ぎたら最後の区間を返す', () => {
  const segs = [{until: 5, pose: 'a'}, {until: 12, pose: 'b'}, {until: 30, pose: 'c'}];
  assert.equal(segmentAt(segs, 0), 0); assert.equal(segmentAt(segs, 4), 0); assert.equal(segmentAt(segs, 5), 1); assert.equal(segmentAt(segs, 11), 1); assert.equal(segmentAt(segs, 12), 2); assert.equal(segmentAt(segs, 99), 2);
});
test('上・下方向の地上技は、構え→振り→振り抜き→戻りがつながった動き（クリップ）で作ってある', () => {
  for (const c of CHARS) for (const id of ['utilt', 'usmash', 'uair', 'dtilt', 'dsmash']) { const seg = POSE_OF[c][id][0]; assert.ok(seg.clipAt > 0 || EXTRA[c][seg.pose].sync, `${c}.${id}`); assert.ok(EXTRA[c][seg.pose].K.length >= 5, `${c}.${id} のコマ数`); }
});
