// 肩の補助骨: 腕を上げても、肩の皮がつぶれないこと
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addFan, driveFan} from '../ra/hojo.js';

// 胸と腕の境目に、1 つの輪（半径 .05）を置いた小さな体。t = 腕への重み
function body(ts) {
  const up = new THREE.Bone(), arm = new THREE.Bone(); up.name = 'up'; arm.name = 'armR'; arm.position.set(-.1, 1.2, 0); arm.rotation.z = .2; up.add(arm); up.updateMatrixWorld(true);
  const P = [], J = [], W = []; for (const t of ts) for (let a = 0; a < 8; a++) { P.push(-.1 + .05 * Math.cos(a), 1.2, .05 * Math.sin(a)); J.push(0, 1, 0, 0); W.push(1 - t, t, 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()), root = new THREE.Group(); root.add(up, m); m.bind(new THREE.Skeleton([up, arm]), new THREE.Matrix4()); return {root, up, arm, m};
}
const thin = b => { b.root.updateMatrixWorld(true); let k = 9; const v = new THREE.Vector3(), o = b.arm.getWorldPosition(new THREE.Vector3()); for (let i = 0; i < b.m.geometry.attributes.position.count; i++) { v.fromBufferAttribute(b.m.geometry.attributes.position, i); b.m.applyBoneTransform(i, v); k = Math.min(k, v.distanceTo(o) / .05); } return k; };
const turn = (b, x, z = 0) => b.arm.quaternion.setFromEuler(new THREE.Euler(x * Math.PI / 180, 0, z * Math.PI / 180)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, .2)));
const made = () => { const b = body([0, .1, .25, .4, .5, .6, .75, .9, 1]); addFan(b.root); driveFan(b.root); return b; };

test('休みの形は変わらない', () => { const b = made(); b.root.updateMatrixWorld(true); const v = new THREE.Vector3(), p = b.m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = v.clone(); b.m.applyBoneTransform(i, v); assert.ok(v.distanceTo(r) < 1e-6); } });
test('腕を 90・150・180 度上げても、太さが 9 割残る', () => { for (const a of [90, 150, 180]) { const b = made(); turn(b, -a); assert.ok(thin(b) > .9, `${a} 度: ${thin(b)}`); } });
test('足さなければ 180 度でつぶれる（直す前の姿）', () => { const b = body([.5]); turn(b, -180); assert.ok(thin(b) < .7); });
test('重みの合計は 1 のまま', () => { const b = made(), W = b.m.geometry.attributes.skinWeight; for (let i = 0; i < W.count; i++) assert.ok(Math.abs(W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i) - 1) < 1e-6); });
test('真上を通りすぎても、肩がうら返らない', () => { const b = made(); let last = null; for (let a = 120; a <= 200; a++) { turn(b, -a); b.root.updateMatrixWorld(true); const h = b.up.children.find(o => /armR2$/.test(o.name)).quaternion.clone(); if (last) assert.ok(last.angleTo(h) < .12, `${a} 度で ${last.angleTo(h)}`); last = h; } });
test('100〜200 度の間を行き来しても、急に反対側へ回らない', () => { const b = made(); let last = null; for (let i = 0; i < 400; i++) { turn(b, -(150 + 50 * Math.sin(i * .09)), 35 * Math.sin(i * .05)); b.root.updateMatrixWorld(true); const h = b.up.children.find(o => /armR2$/.test(o.name)).quaternion.clone(); if (last) assert.ok(last.angleTo(h) < .3, `${i}: ${last.angleTo(h)}`); last = h; } });
test('腕がひねられても、肩が急に回らない', () => { const b = made(); let last = null; for (let a = -250; a <= 250; a += 2) { b.arm.quaternion.setFromEuler(new THREE.Euler(-1.6, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a * Math.PI / 180)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, .2))); b.root.updateMatrixWorld(true); const h = b.up.children.find(o => /armR2$/.test(o.name)).quaternion.clone(); if (last) assert.ok(last.angleTo(h) < .12, `${a}: ${last.angleTo(h)}`); last = h; } });

// ひじ・手首・もものつけ根・ひざ
function chain(par, kid, end) {
  const a = new THREE.Bone(), b = new THREE.Bone(), c = new THREE.Bone(); a.name = par; b.name = kid; c.name = end; b.position.y = -.2; c.position.y = -.2; a.add(b); b.add(c); a.updateMatrixWorld(true); const P = [], J = [], W = [];
  for (const t of [0, .1, .25, .4, .5, .6, .75, .9, 1]) for (let q = 0; q < 8; q++) { P.push(.04 * Math.cos(q), -.2, .04 * Math.sin(q)); J.push(0, 1, 0, 0); W.push(1 - t, t, 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()), root = new THREE.Group(); root.add(a, m); m.bind(new THREE.Skeleton([a, b, c]), new THREE.Matrix4()); addFan(root); driveFan(root); return {root, arm: b, m};
}
for (const [n, par, kid, end, x, want] of [['ひじ', 'armR', 'foreR', 'handR', -140, .7], ['手首', 'foreL', 'handL', 'palmL', 80, .9], ['もものつけ根', 'hips', 'legR', 'shinR', -125, .85], ['ひざ', 'legL', 'shinL', 'footL', 145, .7]]) test(`${n}を ${Math.abs(x)} 度曲げても、太さが ${want * 10} 割残る`, () => { const b = chain(par, kid, end); b.arm.quaternion.setFromEuler(new THREE.Euler(x * Math.PI / 180, 0, 0)); const k = thin(b) * .05 / .04; assert.ok(k > want, `${k}`); });
test('手首を 110 度ひねっても、しぼったように細くならない', () => { const b = chain('foreR', 'handR', 'palmR'); b.arm.quaternion.setFromEuler(new THREE.Euler(0, 110 * Math.PI / 180, 0)); const k = thin(b) * .05 / .04; assert.ok(k > .9, `${k}`); });
