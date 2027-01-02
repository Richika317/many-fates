// 重いときの軽量化: キャラの面の数を減らす。点はそのまま残し、面のつなぎ方（index）だけを粗いものに差し替えるので、骨・布・表情・色ちがいには影響しない
// 顔は減らさない。関節（骨の重みが変わる所）と絵の境目は、形と同じように守る
import * as THREE from 'three';
const MIN = 1500, memo = new WeakMap();   // 元の index → 粗い index
let tool = null;
export const ready = () => tool ? Promise.resolve() : import('../../lib/meshopt_simplifier.js').then(async m => { await m.MeshoptSimplifier.ready; tool = m.MeshoptSimplifier; });

// 骨ごとに決まった向きの矢印を持たせ、重みで混ぜる。近い値 = 同じ動きをする点
const arrow = (b, e) => { const s = Math.sin(b * 127.1 + e * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export function thin(g, ratio = .4, err = .012) {
  const I = g.index; if (!I || I.count / 3 < MIN) return null; if (memo.has(I)) return memo.get(I);
  const A = g.attributes, n = A.position.count, P = new Float32Array(n * 3), K = 8, Q = new Float32Array(n * K), v = new THREE.Vector3(), J = A.skinIndex, W = A.skinWeight, U = A.uv, N = A.normal;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(A.position, i).toArray(P, i * 3); if (N) v.fromBufferAttribute(N, i).toArray(Q, i * K); if (U) { Q[i * K + 3] = U.getX(i); Q[i * K + 4] = U.getY(i); }
    if (J) for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > 0) { const b = J.getComponent(i, k); for (let e = 0; e < 3; e++) Q[i * K + 5 + e] += w * arrow(b, e); } }
  }
  const [out] = tool.simplifyWithAttributes(Uint32Array.from(I.array), P, 3, Q, K, [.3, .3, .3, 1.2, 1.2, .5, .5, .5], null, Math.floor(I.count * ratio / 3) * 3, err);
  const r = new THREE.BufferAttribute(n > 65535 ? out : Uint16Array.from(out), 1); memo.set(I, r); return r;
}
// 体まるごとに付け外しする。色ちがいの形は userData を分け合っているので、印は index の方に持つ
const fullOf = new WeakMap();   // 粗い index → 元の index
export function slimGeometry(g, on) {
  const I = g.index; if (!I) return; let to = I;
  if (on && !fullOf.has(I)) { const t = thin(g); if (t) { fullOf.set(t, I); to = t; } } else if (!on && fullOf.has(I)) to = fullOf.get(I);
  if (to !== I) { g.index = to; if (g.userData.hi) g.userData.hi = to; }   // hi: 影を描いたあとに戻す index（ra/karui.js）
}
export function slim(root, on) { if (tool) root.traverse(o => { if (o.isMesh && !/face/i.test(o.name) && o.material.userData?.kind !== 'face') slimGeometry(o.geometry, on); }); }
