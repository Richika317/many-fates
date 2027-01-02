import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {soroe, uraInk} from '../ra/mae.js';
// 茶色い布（胸についている）と、すぐ内側の紺の布（腕についている）を 1 枚ずつ
function cloth() {
  const bones = ['chest', 'armL'].map(n => Object.assign(new THREE.Bone(), {name: n})), g = new THREE.BufferGeometry(), P = [], N = [], C = [], J = [], W = [];
  for (const [z, nz, col, j] of [[-.10, -1, [.18, .06, .07], 0], [-.08, 1, [.04, .04, .07], 1]]) for (const [x, y] of [[0, 1], [.04, 1], [0, 1.04]]) { P.push(x, y, z); N.push(0, 0, nz); C.push(...col); J.push(j, j ? 0 : 1, 0, 0); W.push(.9, .1, 0, 0); }
  const F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('color', F(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', F(W, 4)); g.setIndex([0, 1, 2, 3, 4, 5]);
  const sc = new THREE.Group(), sk = new THREE.Skeleton(bones), add = mat => { const m = new THREE.SkinnedMesh(g, mat); m.bind(sk, new THREE.Matrix4()); sc.add(m); return m; }; bones.forEach(b => sc.add(b)); return {sc, g, body: add(new THREE.MeshBasicMaterial()), ink: add(new THREE.ShaderMaterial())};
}
test('肩の布の下の紺の布は、外側の茶色い布と同じ骨についていく', () => { const {sc, g} = cloth(); assert.equal(soroe(sc), 3); for (const i of [3, 4, 5]) assert.equal(g.attributes.skinIndex.getX(i), 0); });
test('裏地の輪郭線だけを外す。布そのものの形は変えない', () => { const {sc, body, ink} = cloth(); uraInk(sc); assert.equal(body.geometry.index.count, 6); assert.deepEqual([...ink.geometry.index.array], [0, 1, 2]); });
