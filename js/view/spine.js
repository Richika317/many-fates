// 背中と腰の分け方。人は、浅いおじぎでは背中がよく曲がり、深くなるほど股関節が主役になる
// 比は Esola 1996（41 人）: 30°まで 1.9:1、60°まで .9:1、90°まで .4:1。背中の範囲は 前 45°・反り 30°・ひねり 40°
// （まとめは CC0 の Karada Pose https://github.com/hanageruge/karada-pose から）。大げさに見せるゲームなので、少しの超過は残す
import * as THREE from 'three';
const D = Math.PI / 180, BACK = 30, TWIST = 40, KEEP = .25;   // KEEP: はみ出した分を、どれだけ残すか
export const spineShare = b => b <= 30 ? b * .655 : b <= 60 ? 19.66 + (b - 30) * .474 : b <= 90 ? 33.87 + (b - 60) * .286 : 42.44 + (b - 90) * .1;
const e = new THREE.Euler(), quat = v => new THREE.Quaternion().setFromEuler(e.set(v[0] * D, v[1] * D, (v[2] || 0) * D, 'XYZ')), deg = q => { e.setFromQuaternion(q, 'XYZ'); return [e.x / D, e.y / D, e.z / D]; };
const soft = (v, lim) => Math.abs(v) <= lim ? v : Math.sign(v) * (lim + (Math.abs(v) - lim) * KEEP);
// 胸の向きと脚の向きは変えずに、背中が受け持ちすぎている曲げ・反り・ひねりを腰（股関節）へ移す
export function hinge(p) {
  if (!Array.isArray(p.hips) || !Array.isArray(p.chest)) return p;
  const [cx, cy, cz = 0] = p.chest, b = p.hips[0] + cx, most = b > 0 ? spineShare(b) : 0; let x = cx, y = soft(cy, TWIST);
  if (cx > 0 && b > 20 && cx > most) x = most + (cx - most) * KEEP; else if (cx < 0) x = soft(cx, BACK);
  if (Math.abs(x - cx) < .5 && Math.abs(y - cy) < .5) return p;
  const H = quat(p.hips), all = H.clone().multiply(quat(p.chest));
  for (let w = 1; w > .1; w *= .7) {   // ももが曲がりきる（125°）ときは、移す量をへらす
    const chest = [cx + (x - cx) * w, cy + (y - cy) * w, cz], N = all.clone().multiply(quat(chest).invert()), back = N.clone().invert().multiply(H), out = {...p, hips: deg(N), chest};
    for (const l of ['legR', 'legL']) if (Array.isArray(p[l])) out[l] = deg(back.clone().multiply(quat(p[l])));
    if (Math.min(...['legR', 'legL'].map(l => out[l] ? out[l][0] : 0)) >= -125 && Math.max(...['legR', 'legL'].map(l => out[l] ? out[l][0] : 0)) <= 35) return out;
  }
  return p;
}
// ポーズの表ぜんぶに当てる。skip: そのまま残す名前
export function hingeAll(set, skip) { for (const n in set) { if (skip.test(n)) continue; const P = set[n], q = hinge(P); set[n] = P.K ? {...q, K: P.K.map(([t, k]) => [t, hinge(k)])} : q; } }
