// マントの前後: 布の計算は粗いあみ目なので、腰や ひじの ふくらみが少しだけマントを突き抜けて、穴があいたように見える。
// 描く時に「マントの外側の面は少し手前、裏地の面は少し奥」と数えて、体との前後をまちがえないようにする（形は動かさない）
import * as THREE from 'three';
// 頂点ごとの印 cpz: 外側の面 = +重み、裏地 = −重み、マントでない所 = 0
// back: 裏地だけ（アストラル。外側も動かすと、外側に重ねた金の刺しゅうが隠れる）
export function addMae(sc, back = false) {
  const done = new Set(), n = new THREE.Vector3(), p = new THREE.Vector3();
  sc.traverse(m => {
    if (!m.isSkinnedMesh || done.has(m.geometry)) return; const g = m.geometry, cp = new Set(m.skeleton.bones.map((b, i) => /^cp0_/.test(b.name) ? i : -1).filter(i => i >= 0)); done.add(g); if (!cp.size) return;
    const J = g.attributes.skinIndex, W = g.attributes.skinWeight, N = g.attributes.normal, P = g.attributes.position, A = new Float32Array(P.count); let any = 0;
    for (let i = 0; i < P.count; i++) { let w = 0; for (let e = 0; e < 4; e++) if (cp.has(J.getComponent(i, e))) w += W.getComponent(i, e); if (w < .005) continue; any = 1; p.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); n.fromBufferAttribute(N, i).transformDirection(m.bindMatrix); A[i] = Math.min(1, w * 3) * (n.x * p.x * .6 + n.z * (p.z - .02) >= 0 ? back ? 0 : 1 : -1); }
    if (any) g.setAttribute('cpz', new THREE.BufferAttribute(A, 1));
  });
}
// 肩の短い布（エルフィン）の下に隠れている紺の布: 腕の骨に 8〜9 割ついていて、腕を前へ振ると、胸についている茶色い布を突き抜け、黒く破れたように見えた。
// 隠れている紺の点を、いちばん近い茶色い布の点と同じ付き方にそろえて、いつも下に付いてくるようにする
export function soroe(sc, far = .06) {
  const done = new Set(); let n = 0;
  sc.traverse(m => {
    if (!m.isSkinnedMesh || done.has(m.geometry)) return; const g = m.geometry, C = g.attributes.color, J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position; done.add(g); if (!C || m.material.name === 'hair') return;
    const p = new THREE.Vector3(), out = [], inn = [], arm = new Set(m.skeleton.bones.map((b, i) => /^(arm|hj_arm)/.test(b.name) ? i : -1)), cp = new Set(m.skeleton.bones.map((b, i) => /^cp0_/.test(b.name) ? i : -1));
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); if (p.y < .88 || p.y > 1.14 || p.z > .06) continue; const r = C.getX(i), b = C.getZ(i), o = {i, x: p.x, y: p.y, z: p.z}; let a = 0, k = 0; for (let e = 0; e < 4; e++) { const j = J.getComponent(i, e), w = W.getComponent(i, e); if (arm.has(j)) a += w; if (cp.has(j)) k += w; }
      if (r > b * 1.5 && r > .12 && a + k > .05) out.push(o); else if (b > r * 1.05 && b < .2 && a > .05) inn.push(o);
    }
    for (const v of inn) {
      let best = null, d0 = far * far; for (const o of out) { const d = (o.x - v.x) ** 2 + (o.y - v.y) ** 2 + (o.z - v.z) ** 2; if (d < d0) { d0 = d; best = o; } }
      if (best) { n++; for (let e = 0; e < 4; e++) { J.setComponent(v.i, e, J.getComponent(best.i, e)); W.setComponent(v.i, e, W.getComponent(best.i, e)); } }
    }
    J.needsUpdate = W.needsUpdate = true;
  }); return sc.userData.soroe = n;
}
// 裏地の輪郭線を消す: 裏地は体の側を向いているので、輪郭線は要らない。布が細かくたわむと、その線だけが表の布の外へ出て黒い切れ目に見えた
//   肩の茶色い布の、すぐ内側にある紺の面だけを、輪郭線の三角形から外す（形の入れ物は分け合ったまま、三角形の番号表だけ別に持つ）
const noUra = new WeakMap();
export function uraInk(root) {
  root.traverse(m => {
    if (!m.isSkinnedMesh || m.material.type !== 'ShaderMaterial' || !m.geometry.index || !m.geometry.attributes.color) return; let h = noUra.get(m.geometry);
    if (!h) {
      const g = m.geometry, C = g.attributes.color, N = g.attributes.normal, P = g.attributes.position, p = new THREE.Vector3(), n = new THREE.Vector3(), out = [], ura = new Uint8Array(P.count);
      const at = i => { p.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); n.fromBufferAttribute(N, i).transformDirection(m.bindMatrix); return p.y > .88 && p.y < 1.16; };
      for (let i = 0; i < P.count; i++) if (C.getX(i) > C.getZ(i) * 1.5 && C.getX(i) > .12 && at(i)) out.push([p.x, p.y, p.z, n.x, n.y, n.z]);
      for (let i = 0; i < P.count; i++) if (C.getZ(i) > C.getX(i) * 1.05 && C.getZ(i) < .2 && at(i)) for (const o of out) { const x = o[0] - p.x, y = o[1] - p.y, z = o[2] - p.z; if (x * x + y * y + z * z < .0025 && x * o[3] + y * o[4] + z * o[5] > 0) { ura[i] = 1; break; } }
      const I = g.index.array, keep = []; for (let e = 0; e < I.length; e += 3) if (!(ura[I[e]] && ura[I[e + 1]] && ura[I[e + 2]])) keep.push(I[e], I[e + 1], I[e + 2]);
      h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) h.morphAttributes[k] = g.morphAttributes[k]; h.morphTargetsRelative = g.morphTargetsRelative; h.setIndex(keep); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; h.userData.cut = (I.length - keep.length) / 3; noUra.set(g, h);
    }
    m.geometry = h;
  });
}
// 細かいひだで裏地の面だけがこちらを向いた所（なめらかな向きは向こう向き）は、裏地をいっぱいまで奥へ（黒いマントに赤い点々が出ていた）
// 頂点シェーダーに足す分。vN（カメラから見た面の向き）が決まったあとに置く。D: ずらす量（m）
export const MAE = `{float vz=normalize(vN).z,cz=cpz*CPD*(cpz<0.?step(vz,-.05):clamp(vz*1.6,0.,1.));if(cz!=0.){vec4 cq=projectionMatrix*vec4(mvPosition.xyz+vec3(0.,0.,cz),1.);gl_Position.z=cq.z/cq.w*gl_Position.w;}}`;
