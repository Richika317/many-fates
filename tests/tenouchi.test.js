// 手の内: 剣は動かさずに手だけ回すこと。表が技の長さに合い、急に回らず、終わりで元の持ち方に戻ること
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {tenouchi, turnHand, freeHand} from '../js/view/tenouchi.js';
import {HYO} from '../js/view/tenouchi_hyo.js';
import {HYO as ELF} from '../js/view/tenouchi_elfin.js';
import {MOVES} from '../js/sim/moves.js';
const mod = a => a - Math.round(a / 360) * 360;
test('表: 剣を振る技は全部あり、1 コマに 50 度をこえて回らず、終わりは元の持ち方', () => {
  for (const id of ['jab1', 'jab2', 'jab3', 'jab4', 'dash', 'ftilt', 'utilt', 'dtilt', 'getupatk', 'downatk', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair', 'sspecial', 'uspecial']) for (const s of ['r', 'l']) { const [p, e] = HYO[id][s], n = MOVES.astral[id].total; assert.ok(Math.abs(p.length - n) <= 2, `${id} ${p.length} ${n}`); assert.equal(p.length, e.length); for (let i = 1; i < p.length; i++) assert.ok(Math.abs(p[i] - p[i - 1]) <= 50 && Math.abs(e[i] - e[i - 1]) <= 40, `${id} ${s} ${i}`); assert.ok(Math.abs(mod(p[0])) <= 100 && Math.abs(mod(p[p.length - 1])) <= 90, id); assert.ok(e.every(x => Math.abs(x) <= 84)); }
});
test('エルフィンの杖の手も、全部の技に表がある', () => { for (const id of Object.keys(ELF)) for (const q of ['r', 'l']) { const [p, e] = ELF[id][q]; assert.equal(p.length, e.length); assert.ok(Math.abs(p.length - MOVES.elfin[id].total) <= 2 || /air$/.test(id), id); for (let i = 1; i < p.length; i++) assert.ok(Math.abs(p[i] - p[i - 1]) <= 50 && Math.abs(e[i] - e[i - 1]) <= 40, `${id} ${q} ${i}`); } assert.ok(Object.keys(ELF).length >= 18); });
function arm() { const B = n => Object.assign(new THREE.Bone(), {name: n}), root = new THREE.Group(), armR = B('armR'), foreR = B('foreR'), handR = B('handR'), weaponR = new THREE.Group(); root.add(armR); armR.add(foreR); foreR.add(handR); handR.add(weaponR); foreR.position.y = -.21; handR.position.y = -.22; weaponR.position.set(0, -.07, .01); weaponR.rotation.x = .2; armR.rotation.set(-.9, .1, .3); foreR.rotation.x = -.6; handR.rotation.x = .3; root.updateMatrixWorld(true); return {root, n: {armR, foreR, handR, weaponR}}; }
test('手を回しても、剣の場所と向きは変わらない（刃の面だけが回る）。次のコマでは元の持ち方に戻る', () => {
  const rest = new THREE.Quaternion(); for (const [ph, sw] of [[0, 0], [60, 20], [-120, -30], [180, 10], [350, 0]]) { const {root, n} = arm(), g0 = n.weaponR.getWorldPosition(new THREE.Vector3()), d0 = n.weaponR.localToWorld(new THREE.Vector3(0, 0, 1)), q = n.weaponR.quaternion.clone(); turnHand(n, rest, ph, sw); root.updateMatrixWorld(true); assert.ok(n.weaponR.getWorldPosition(new THREE.Vector3()).distanceTo(g0) < 1e-5, `${ph}`); assert.ok(n.weaponR.localToWorld(new THREE.Vector3(0, 0, 1)).distanceTo(d0) < 1e-5); freeHand(n); assert.ok(n.weaponR.quaternion.angleTo(q) < 1e-6); }
});
test('手首の曲げを減らす計算で、ひじの回しが二重に足されない', () => {
  const rest = new THREE.Quaternion(), look = sw => { const {root, n} = arm(); n.handR.rotation.x = 1.5; root.updateMatrixWorld(true); turnHand(n, rest, 0, sw, 1); root.updateMatrixWorld(true); const S = n.armR.getWorldPosition(new THREE.Vector3()), E = n.foreR.getWorldPosition(new THREE.Vector3()), H = n.handR.getWorldPosition(new THREE.Vector3()), a = H.clone().sub(S).normalize(), e = E.sub(S); return {e: e.sub(a.clone().multiplyScalar(e.dot(a))).normalize(), a}; };
  const A = look(0), B = look(60), deg = A.e.angleTo(B.e) * 180 / Math.PI; assert.ok(Math.abs(deg - 60) < 12, 'ひじの回り ' + deg);
});
