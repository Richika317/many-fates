// 相手を見る。目が先にさっと動き、頭は遅れてついていき（一次遅れ）、頭が追いついた分だけ目は正面へ戻る
import * as THREE from 'three';
const TAU = .24, OFF = .09, MAXY = 52, MAXP = 22, SHARE = .62, EYE = 26;   // TAU: 頭の遅れ（秒）。SHARE: 頭が受け持つ割合。EYE: 目だけで見られる角度
const cl = (v, m) => Math.max(-m, Math.min(m, v)), D = Math.PI / 180;
export class Gaze {
  constructor() { this.yaw = 0; this.pitch = 0; this.w = 0; }
  // yaw・pitch: いまの顔の向きから相手までの角度（度）。on: 相手を見る場面か
  step(dt, yaw, pitch, on) {
    const ty = on ? cl(yaw * SHARE, MAXY) : 0, tp = on ? cl(pitch * SHARE, MAXP) : 0, k = 1 - Math.exp(-dt / (on ? TAU : OFF)); this.yaw += (ty - this.yaw) * k; this.pitch += (tp - this.pitch) * k;
    return {yaw: this.yaw, pitch: this.pitch, eyeX: on ? cl((yaw - this.yaw) / EYE, 1) : 0, eyeY: on ? cl((pitch - this.pitch) / EYE, 1) : 0};
  }
}
const F = new THREE.Vector3(), T = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), A = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// 顔の向きを測り、頭を回す。k: キャラの部品、to: 相手の頭の位置
export function gazeAt(g, k, to, on, dt) {
  const h = k.nodes.head; if (!h || !k.q || !k.q.head) return {eyeX: 0, eyeY: 0}; h.getWorldQuaternion(Q); h.getWorldPosition(P);
  F.set(0, 0, 1).applyQuaternion(R.copy(k.q.head.q).invert()).applyQuaternion(Q); let y = 0, p = 0;
  if (to) { T.copy(to).sub(P); y = (Math.atan2(T.x, T.z) - Math.atan2(F.x, F.z)) / D; y = ((y + 540) % 360) - 180; p = (Math.atan2(T.y, Math.hypot(T.x, T.z)) - Math.atan2(F.y, Math.hypot(F.x, F.z))) / D; }
  const o = g.step(dt, y, p, on && !!to); if (Math.abs(o.yaw) + Math.abs(o.pitch) < .05) return o;
  h.parent.getWorldQuaternion(R).invert(); const turn = new THREE.Quaternion().setFromAxisAngle(UP, o.yaw * D); A.crossVectors(UP, F).normalize().applyQuaternion(turn); turn.premultiply(Q.setFromAxisAngle(A, -o.pitch * D));
  h.getWorldQuaternion(Q); h.quaternion.copy(R.multiply(turn).multiply(Q)); h.updateWorldMatrix(false, true); return o;
}
