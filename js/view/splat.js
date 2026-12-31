// 画面に張りつく撃墜（原作の Screen KO）。上へ消えて半秒後、手前へ大きく落ちてきて画面にぶつかり、少し張りついてから、ずり落ちる。
// 時間は YouTube Vv6AsI68oV8（マルス 107.7〜109.3 秒）から: 出る 30F・当たる 36F・張りつく 26F・落ちる 22F・光の柱 92F
import * as THREE from 'three';
export const SPLAT = {in: 30, hit: 36, slip: 62, out: 84, pillar: 90};
// 星になる撃墜のうち、5 回に 2 回はこちら。状態だけから決まる（通信対戦でも全員同じ絵になる）
export const isSplat = f => !!f.star && Math.abs((f.x | 0) + f.stocks * 7) % 5 < 2;
// 画面の中の高さ（0 = まん中、1 = 上の端）と、ぶつかった衝撃の強さ
export function splatAt(t) {
  if (t < SPLAT.in || t >= SPLAT.out) return null; if (t < SPLAT.hit) { const u = (t - SPLAT.in) / (SPLAT.hit - SPLAT.in); return {y: 1.9 * (1 - u * u), near: 1 + .5 * (1 - u), hit: 0}; }
  if (t < SPLAT.slip) { const u = t - SPLAT.hit; return {y: -.02 - .0025 * u, near: 1, hit: Math.exp(-u * .22)}; } const u = (t - SPLAT.slip) / (SPLAT.out - SPLAT.slip); return {y: -.085 - 2.1 * u * u, near: 1, hit: 0};
}
const F = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
export const frontAt = (cam, h) => h * 1.12 / (2 * Math.tan(cam.fov * Math.PI / 360));
export function placeSplat(g, cam, h, t, side) {
  const S = splatAt(t); if (!S) return false; const d = frontAt(cam, h) * S.near, half = Math.tan(cam.fov * Math.PI / 360) * d, tilt = side * (.16 + .05 * Math.max(0, (t - SPLAT.slip) / 22)) + S.hit * .05 * Math.sin(t * 2.4);
  F.set(0, 0, -1).applyQuaternion(cam.quaternion); g.quaternion.copy(cam.quaternion).multiply(Q.setFromAxisAngle(Z, tilt)); U.set(0, 1, 0).applyQuaternion(g.quaternion);
  g.position.copy(cam.position).addScaledVector(F, d).addScaledVector(U.clone().set(0, 1, 0).applyQuaternion(cam.quaternion), half * S.y).addScaledVector(U, -h * .52); g.updateMatrixWorld(true); return true;
}
