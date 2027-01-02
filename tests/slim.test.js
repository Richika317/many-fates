// キャラの面を減らす軽量化: 形が崩れず、元に戻せて、色ちがいでも正しく付く
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ready, slimGeometry} from '../js/view/slim.js';
const ball = () => new THREE.SphereGeometry(1, 80, 60);
test('面が減り、点はそのまま、はずせば元どおり', async () => {
  await ready(); const g = ball(), I = g.index, P = g.attributes.position; slimGeometry(g, true); assert.ok(g.index.count < I.count * .6, `${g.index.count} / ${I.count}`); assert.ok(g.index.count > 300); assert.equal(g.attributes.position, P); for (const i of g.index.array) assert.ok(i < P.count);
  const once = g.index; slimGeometry(g, true); assert.equal(g.index, once, '2 回かけても、さらに減らない'); slimGeometry(g, false); assert.equal(g.index, I);
});
test('色ちがい（点の色だけ別で、ほかは分け合う形）にも付き、はずせる', async () => {
  await ready(); const a = ball(), b = new THREE.BufferGeometry(); a.userData.hi = a.index; for (const k in a.attributes) b.setAttribute(k, a.attributes[k]); b.setIndex(a.index); b.userData = a.userData; const I = a.index;
  for (const g of [a, b]) slimGeometry(g, true); assert.notEqual(a.index, I); assert.equal(a.index, b.index); assert.equal(a.userData.hi, a.index, '影のあとに戻す番号表も、軽い方'); const c = new THREE.BufferGeometry(); for (const k in a.attributes) c.setAttribute(k, a.attributes[k]); c.setIndex(a.index); slimGeometry(c, true); assert.equal(c.index, a.index, '軽くした後に作った色ちがい'); for (const g of [a, b, c]) { slimGeometry(g, false); assert.equal(g.index, I); } assert.equal(a.userData.hi, I);
});
test('細かくない物には手を出さない', async () => { await ready(); const g = new THREE.BoxGeometry(1, 1, 1), I = g.index; slimGeometry(g, true); assert.equal(g.index, I); });
