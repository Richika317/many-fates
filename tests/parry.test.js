// ジャストガードの見た目: 構えの時間と、音・光の出方
import test from 'node:test';
import assert from 'node:assert/strict';
import {PARRY, parryPose, parryFx} from '../js/view/parry.js';
test('構えは受けた直後に決まり、止まっている間は保ち、そのあとほどける', () => {
  assert.equal(parryPose(-1), 0); assert.ok(parryPose(2) > .8); assert.equal(parryPose(10), 1); assert.equal(parryPose(PARRY.hold - 1), 1);
  const a = parryPose(PARRY.hold + 2), b = parryPose(PARRY.hold + 6); assert.ok(a > b && b > 0); assert.equal(parryPose(PARRY.hold + PARRY.back), 0);
});
// 光の板を記録するだけの代わりの入れ物
function rec() { const Q = [], W = []; const o = () => ({o: {layers: {set() {}}, material: {}, renderOrder: 0}}); return {Q, W, D: {emit() {}}, quad(n, pal, p) { Q.push([n, pal, p.x, p.y]); return o(); }, add(ob, life, f) { const i = {t: 0, life, f}; W.push(i); f && f(0, 0, i); return i; }, spark() {}, glitter() {}, streak(a, b, pal) { Q.push(['streak', pal, a.x, a.y]); }, slam(p) { Q.push(['slam', '', p.x, p.y]); }, dust(p) { Q.push(['dust', '', p.x, p.y]); }, go(t) { for (const i of [...W]) { i.t = t; i.f && i.f(Math.min(1, t / i.life), .016, i); } }}; }
test('はじめは体の後ろの光だけで、3 コマ後に当たった所の星と光の刃、そのあと床の風が出る', () => {
  const v = rec(), S = []; parryFx(v, {x: 2, y: 0}, 1.7, {x: 2.5, y: .9}, 1, n => S.push(n));
  assert.deepEqual(v.Q.map(q => q[0]), ['bloom', 'peel']); v.go(.06); assert.ok(v.Q.some(q => q[0] === 'thorn') && v.Q.some(q => q[0] === 'blades')); assert.ok(!v.Q.some(q => q[0] === 'dust'));
  v.go(.2); assert.ok(v.Q.some(q => q[0] === 'dust')); const n = v.Q.length; v.go(.25); assert.equal(v.Q.length, n, '二度は出さない'); assert.ok(!S.includes('guard'), 'ふつうのガードとは別の音');
});
test('足先や真上で受けても、星は体の近くに出る', () => {
  for (const [hx, hy] of [[9, 9], [2, -1], [-9, .5]]) { const v = rec(); parryFx(v, {x: 2, y: 0}, 1.7, {x: hx, y: hy}, -1, () => {}); v.go(.06); const t = v.Q.find(q => q[0] === 'thorn'); assert.ok(Math.abs(t[2] - 2) <= 1.7 * .62 + 1e-9 && Math.abs(t[2] - 2) >= 1.7 * .3 - 1e-9); assert.ok(t[3] >= .5 && t[3] <= 1.45); }
});
test('氷の技とまちがえる形を使わない: 床のぎざぎざ・結晶・水色のかけらは出ない', () => {
  const v = rec(), E = []; v.D.emit = (...a) => E.push([a[7], a[8]]); parryFx(v, {x: 0, y: 0}, 1.7, {x: .5, y: .9}, 1, () => {}); v.go(.06); v.go(.2);
  assert.ok(!v.Q.some(q => q[0] === 'slam' || q[0] === 'crystal' || /ice|frost/.test(q[1]))); assert.ok(E.length > 0 && !E.some(e => e[1] === 3 || /ice|frost/.test(e[0])));
});
