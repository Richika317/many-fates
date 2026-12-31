// 投げられる側の体の通り道と、必殺技のモーション
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gripAt, turnAt, throwClock, HOLD} from '../js/view/grapple.js';
import {THROWS, MOVES} from '../js/sim/moves.js';
import {POSE_OF, EXTRA} from '../js/view/poses.js';
const each = fn => { for (const c of ['astral', 'elfin']) for (const id in THROWS[c]) fn(c, id, t => gripAt(c, 'throw', id, t), THROWS[c][id].at); };
test('投げはつかんだ位置から始まり、投げる向きの側で手を離れる', () => {
  each((c, id, g, at) => { const a = g(0), b = g(at); HOLD.forEach((x, i) => assert.ok(Math.abs(a[i] - x) < 1e-9, c + id + i));
    if (id === 'f') assert.ok(b[0] > .5 && b[3] > 10, '前へ押し倒す'); if (id === 'b') assert.ok(b[0] < -.6, '背中の側'); if (id === 'u') assert.ok(b[1] > 1.65, '頭の上'); if (id === 'd') assert.ok(g(at / 2)[1] > 1.65 && b[1] < .4, '頭上から床へ'); });
});
test('襟元をつかむ手は 1 コマで大きく飛ばず、いつも腕の届くあたりにある', () => {
  each((c, id, g, at) => { for (let t = 1; t <= at; t++) { const a = g(t - 1), b = g(t); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .45, c + id + t); assert.ok(Math.hypot(b[0], b[2]) < .85 && b[1] > .3 && b[1] < 1.8, c + id + t); } });
});
test('つかんでいる間、相手は襟元をつかまれ、床に立ったまま引かれている。つかみ攻撃では引き寄せる', () => {
  for (const c of ['astral', 'elfin']) for (let t = 6; t < 90; t++) assert.ok(gripAt(c, 'hold', '', t, 0, t)[1] > 1.1); assert.ok(gripAt('astral', 'hold', '', 20, 15, 0)[0] < gripAt('astral', 'hold', '', 20, 0, 0)[0] - .08);
});
test('後ろ投げは、手を離す瞬間にちょうど真後ろを向いている', () => { assert.equal(turnAt('b', 0), 0); for (const c of ['astral', 'elfin']) assert.ok(Math.abs(turnAt('b', throwClock(c, 'b', THROWS[c].b.at)) - 1) < 1e-9); assert.equal(turnAt('f', 9), 0); });
test('必殺技は、ほかの技と使い回さない専用の動きを持つ', () => {
  for (const c in POSE_OF) { const used = new Set(); for (const id in POSE_OF[c]) if (!/special/.test(id)) for (const s of POSE_OF[c][id]) used.add(s.pose);
    for (const id of ['nspecial', 'sspecial', 'uspecial', 'dspecial']) for (const s of POSE_OF[c][id]) { assert.ok(!used.has(s.pose), `${c} ${id} ${s.pose}`); assert.ok(EXTRA[c][s.pose]?.K, `${c} ${id} はクリップではない`); assert.ok(s.until >= MOVES[c][id].total); } }
});
test('投げの時計: 手を離すコマで動きの離す瞬間に合い、逆戻りせず、最後まで進む', () => {
  const end = {f: 39, b: 43, u: 25, d: 27}, rel = {f: 15, b: 16, u: 13, d: 16};
  for (const c of ['astral', 'elfin']) for (const id in THROWS[c]) { const T = THROWS[c][id]; assert.ok(Math.abs(throwClock(c, id, T.at) - rel[id]) < 1e-9); assert.ok(Math.abs(throwClock(c, id, T.total) - end[id]) < 1e-6, c + id); for (let t = 1; t <= T.total; t++) { const d = throwClock(c, id, t) - throwClock(c, id, t - 1); assert.ok(d > 0 && d < 1.8, `${c}${id} ${t}: ${d}`); } }
});
