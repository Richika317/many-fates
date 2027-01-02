// 腰のふさ: 長さが変わらず、上げたももの中へ入らず、立っている時は真下へ垂れること
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Fusa} from '../ra/fusa.js';
function body() { const B = (n, p) => { const b = new THREE.Bone(); b.name = n; b.position.set(...p); return b; }, root = new THREE.Group(), hips = B('hips', [0, .9, 0]), legR = B('legR', [-.1, -.03, 0]), shinR = B('shinR', [0, -.4, 0]), f = B('hj_fusa', [-.02, -.08, .21]), h = B('hj_legR1', [-.1, -.03, 0]); root.add(hips); hips.add(legR, h); legR.add(shinR); h.add(f); root.updateMatrixWorld(true); return {root, n: {hips, legR, shinR}, f, F: new Fusa(root, {hips, legR, shinR})}; }
const tip = b => b.f.localToWorld(new THREE.Vector3(0, -.155, 0));
test('立っている時は真下へ垂れる', () => { const b = body(); for (let i = 0; i < 90; i++) { b.F.update(1 / 60); b.root.updateMatrixWorld(true); } const r = b.f.getWorldPosition(new THREE.Vector3()), t = tip(b); assert.ok(Math.abs(t.y - (r.y - .155)) < .004 && Math.abs(t.x - r.x) < .01, `${t.toArray()}`); });
test('ももを急に上げても、ももの中へ入らず、長さも変わらない', () => { const b = body(); for (let i = 0; i < 80; i++) { b.n.legR.rotation.x = -Math.min(1.9, i * .2); b.root.updateMatrixWorld(true); b.F.update(1 / 60); b.root.updateMatrixWorld(true); const a = b.n.legR.getWorldPosition(new THREE.Vector3()), k = b.n.shinR.getWorldPosition(new THREE.Vector3()), L = new THREE.Line3(a, k), t = tip(b), q = L.closestPointToPoint(t, true, new THREE.Vector3()); assert.ok(q.distanceTo(t) > .085, `${i}: ${q.distanceTo(t)}`); } });
