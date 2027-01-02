// アストラルの腰の赤いふさ: 元は腰と右ももに半分ずつ付いていて、ももを上げると丸まっていた。1 本の骨に付けかえ、重さで垂らし、ももに当たったら上に乗せる
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), BOX = [-.146, .630, .195, -.098, .800, .242], TOP = new THREE.Vector3(-.122, .792, .217), LEN = .155, R = .10, WIDE = 50 * Math.PI / 180;   // 休みの姿勢での場所（モデルから測った）
const a = V(), b = V(), d = V(), e = V(), q = Q(), p = Q(), DOWN = new THREE.Vector3(0, -1, 0);
export function addFusa(sc) {
  let par = null; sc.traverse(o => { if (o.name === 'hj_legR1') par = o; }); if (!par || sc.userData.fusa) return; sc.userData.fusa = 1; sc.updateMatrixWorld(true);
  const B = new THREE.Bone(); B.name = 'hj_fusa'; const w = new THREE.Matrix4().makeTranslation(TOP.x, TOP.y, TOP.z), inv = w.clone().invert(); w.premultiply(par.matrixWorld.clone().invert()).decompose(B.position, B.quaternion, B.scale); par.add(B); B.updateMatrixWorld(true);
  const sk = new Map(), done = new Map(); let n = 0;
  sc.traverse(m => { if (!m.isSkinnedMesh) return; const S = m.skeleton, g = m.geometry, P = g.attributes.position, C = g.attributes.color; if (!S.bones.some(x => x.name === 'hips')) return;
    if (!sk.has(S)) sk.set(S, new THREE.Skeleton([...S.bones, B], [...S.boneInverses, inv.clone()]));
    if (!done.has(g)) { done.set(g, 1); const J = g.attributes.skinIndex, W = g.attributes.skinWeight, i0 = S.bones.length; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < BOX[0] || x > BOX[3] || y < BOX[1] || y > BOX[4] || z < BOX[2] || z > BOX[5]) continue; if (!C || C.getX(i) < .1 || C.getY(i) > .35 * C.getX(i)) continue; J.setXYZW(i, i0, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); n++; } J.needsUpdate = W.needsUpdate = true; }
    m.bind(sk.get(S), m.bindMatrix); });
  sc.userData.fusaN = n;
}
// 毎コマ: 先の重りを振り子として動かす。ももの芯から R より近づかない
export class Fusa {
  constructor(sc, n) { this.B = null; sc.traverse(o => { if (o.name === 'hj_fusa') this.B = o; }); this.n = n; this.t = V(); this.v = V(); this.on = false; this.p0 = this.B && this.B.position.clone(); }
  update(dt) {
    const B = this.B, n = this.n; if (!B || !(dt > 0)) return; B.parent.updateWorldMatrix(true, false); a.copy(this.p0).applyMatrix4(B.parent.matrixWorld);
    n.legR.getWorldPosition(d); n.shinR.getWorldPosition(e); e.sub(d); const L2 = e.lengthSq(), out = (x, rad) => { const u = THREE.MathUtils.clamp(q3.copy(x).sub(d).dot(e) / L2, 0, 1); q3.copy(d).addScaledVector(e, u); q4.copy(x).sub(q3); const l = q4.length(); if (l >= rad) return; if (l < 1e-4) q4.set(0, 1, 0); x.copy(q3).add(q4.setLength(rad)); };
    out(a, R * .92); B.position.copy(B.parent.worldToLocal(q3.copy(a)));   // 付け根が、上げたももの中へ入らないように
    if (!this.on || this.t.distanceTo(a) > LEN * 4) { this.on = true; this.t.copy(a).addScaledVector(DOWN, LEN); this.v.set(0, 0, 0); }
    const h = Math.min(dt, .05), k = Math.exp(-h * 10); b.copy(this.t); this.v.y -= 14 * h; this.v.multiplyScalar(k); this.t.addScaledVector(this.v, h);
    this.t.sub(a).setLength(LEN); const g = Math.hypot(this.t.x, this.t.z), m = LEN * Math.sin(WIDE); if (this.t.y > -LEN * Math.cos(WIDE)) { const f = m / Math.max(g, 1e-4); this.t.set(this.t.x * f, -LEN * Math.cos(WIDE), this.t.z * f); } this.t.add(a);   // 勢いだけでは 50 度までしか上がらない
    for (let i = 0; i < 4; i++) { this.t.sub(a).setLength(LEN).add(a); out(this.t, R); }
    this.t.sub(a).setLength(LEN).add(a); this.v.copy(this.t).sub(b).divideScalar(h).clampLength(0, 9);
    q.setFromUnitVectors(DOWN, q3.copy(this.t).sub(a).normalize()); B.parent.getWorldQuaternion(p); const yaw = q4.set(0, 0, 1).applyQuaternion(n.hips.getWorldQuaternion(r)), y = Math.atan2(yaw.x, yaw.z); q.multiply(r.setFromAxisAngle(DOWN, -y)); B.quaternion.copy(p.invert().multiply(q)); B.updateMatrixWorld(true);
  }
}
const q3 = V(), q4 = V(), r = Q();
