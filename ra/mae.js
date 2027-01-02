// マントの前後: 布の計算は粗いあみ目なので、腰や ひじの ふくらみが少しだけマントを突き抜けて、穴があいたように見える。
// 描く時に「マントの外側の面は少し手前、裏地の面は少し奥」と数えて、体との前後をまちがえないようにする（形は動かさない）
import * as THREE from 'three';
// 頂点ごとの印 cpz: 外側の面 = +重み、裏地 = −重み、マントでない所 = 0
export function addMae(sc) {
  const done = new Set(), n = new THREE.Vector3(), p = new THREE.Vector3();
  sc.traverse(m => {
    if (!m.isSkinnedMesh || done.has(m.geometry)) return; const g = m.geometry, cp = new Set(m.skeleton.bones.map((b, i) => /^cp0_/.test(b.name) ? i : -1).filter(i => i >= 0)); done.add(g); if (!cp.size) return;
    const J = g.attributes.skinIndex, W = g.attributes.skinWeight, N = g.attributes.normal, P = g.attributes.position, A = new Float32Array(P.count); let any = 0;
    for (let i = 0; i < P.count; i++) { let w = 0; for (let e = 0; e < 4; e++) if (cp.has(J.getComponent(i, e))) w += W.getComponent(i, e); if (w < .005) continue; any = 1; p.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); n.fromBufferAttribute(N, i).transformDirection(m.bindMatrix); A[i] = Math.min(1, w * 3) * (n.x * p.x * .6 + n.z * (p.z - .02) >= 0 ? 1 : -1); }
    if (any) g.setAttribute('cpz', new THREE.BufferAttribute(A, 1));
  });
}
// 頂点シェーダーに足す分。vN（カメラから見た面の向き）が決まったあとに置く。D: ずらす量（m）
export const MAE = `{float cz=cpz*CPD*clamp(normalize(vN).z*1.6,0.,1.);if(cz!=0.){vec4 cq=projectionMatrix*vec4(mvPosition.xyz+vec3(0.,0.,cz),1.);gl_Position.z=cq.z/cq.w*gl_Position.w;}}`;
