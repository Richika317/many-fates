// 武器を構えへ戻す動きと、その場回避の武器の動き。どちらも本家の映像をコマ送りで見て写したもの
//   杖の戻り = パルテナの弱の終わり（YouTube NlDT06m2G0k、29.0〜29.7 秒）: 手を頭より高く上げ、杖の頭を 頭の上 → 後ろ と通してから、体の横へまっすぐ下ろす。顔の前は通さない
//   その場回避（YouTube z_kDWBHdpe8）: アストラル = マルス（123.5 秒）剣を前から頭の上へ引き上げ、体を後ろへそらす。エルフィン = ルフレ（307 秒）ひょいと跳ねて深くしゃがみ、武器を横に構える
import * as THREE from 'three';
import {point, aimKeys} from './aim.js';
import {solveLeg} from './footlock.js';
const V = () => new THREE.Vector3(), S = V(), P = V(), A = V(), B = V(), T = V(), D = V(), R = 180 / Math.PI, UP = [.03, 1, .02];
const ease = u => u * u * (3 - 2 * u), LEN = 18 / 60;   // 戻りの長さ（秒）
export class Recover {
  constructor() { this.t = -1; this.w = 0; }
  // f: 今の状態、m: 技の表（技でないときは null）
  update(n, f, m, dt) {
    if (f.st !== this.was) { this.stop = f.st === 'idle' && this.was === 'dash'; this.was = f.st; }
    // 何コマ目から戻し始めるか。-1 は戻す場面ではない
    let from = -1, id = f.st;
    if (m) { const last = Math.max(0, ...m.hits.map(h => h.f1), m.shoot ? m.shoot.f : 0); from = f.move === 'dash' ? -1 : Math.max(last + 3, m.total - 12); id = f.move; }   // ダッシュ攻撃は、原作のルフレのように前へ出したまま起こす（aim.js の表）
    else if (f.st === 'dodge' && f.dk === 'spot') from = f.lag - 11; else if (f.st === 'shieldoff') from = 1; else if (f.st === 'tech' || f.st === 'getup') from = f.lag - 10; else if (this.stop) from = 9;
    const tail = from >= 0 && f.ground && f.t >= from && f.hitlag <= 0;
    if (this.t < 0 && tail && this.key !== id) { this.key = id; this.t = 0; this.grab(n, f); }
    if (!f.ground || (from >= 0 ? !tail : f.st !== 'idle')) { this.t = -1; this.key = ''; return 0; }
    if (this.t < 0) return 0; this.t += dt; const u = Math.min(1, this.t / LEN); this.pose(n, f, u); if (u >= 1 && f.st === 'idle') { this.t = -1; this.stop = false; if (from < 0) this.key = ''; } return u;
  }
  // 戻り始めの、手の位置と杖の向きを覚える
  grab(n, f) { n.armR.getWorldPosition(S); n.handR.getWorldPosition(P); this.h = V().subVectors(P, S); this.h.x *= f.face; n.weaponR.localToWorld(A.set(0, 0, 0)); n.weaponR.localToWorld(B.set(0, 0, 1)); D.subVectors(B, A).normalize(); let e = Math.atan2(D.y, D.x * f.face) * R; if (e < -120) e += 360; this.e = e; this.z = D.z; }
  pose(n, f, u) {
    const k = ease(u), kx = ease(Math.min(1, u * 1.55)), front = this.e < 112, hi = !front ? .12 : this.e > 76 && this.h.y < 0 ? .55 : 1,   /* もう立っている杖は、少しだけ持ち上げる */ mid = front ? 164 : Math.min(this.e, 150), bump = Math.sin(Math.PI * Math.min(1, u * 1.2) ** .85);
    n.armR.getWorldPosition(S); n.handR.getWorldPosition(P); const len = S.distanceTo(n.foreR.getWorldPosition(A)) + A.distanceTo(P), px = (P.x - S.x) * f.face, py = P.y - S.y, pz = P.z - S.z;
    // 手: 覚えた位置 → 頭の前の高い所 → 立ち姿の手の位置
    const x = this.h.x + (px - this.h.x) * kx, y = this.h.y + (py - this.h.y) * k, z = this.h.z + (pz - this.h.z) * k, b = bump * hi;
    T.set(x + (len * .30 - x) * b * .6, y + (len * .72 - y) * b, z + (.10 - z) * b * .5); if (T.length() > len * .985) T.setLength(len * .985); T.x *= f.face; T.add(S); solveLeg(n.armR, n.foreR, n.handR, T);
    // 杖: 今の向き → 頭の後ろへ倒れる → 手が体の横へ来てから、後ろから起こす
    const e = (u < .42 ? this.e + (mid - this.e) * ease(u / .42) : u < .56 ? mid : mid + (88 - mid) * ease((u - .56) / .44)) / R, zz = this.z * (1 - k) + UP[2] * k, c = Math.sqrt(Math.max(0, 1 - zz * zz)); point(n, D.set(Math.cos(e) * c * f.face, Math.sin(e) * c, zz), 1);
  }
}
// その場回避の武器 [コマ, null, 刃の上下, 刃の左右, 腕ののび, 腕の上下, 腕の左右]（26 コマの回避を基準に、実際の長さへ合わせる）
const SPOT = {
  astral: [[0, null, -128, 12, .9, -78, 12], [2.6, null, -6, 8, .72, -34, 10], [4.4, null, 76, 4, .72, 8, 8], [6.4, null, 148, 6, .74, 34, 12], [9, null, 158, 10, .74, 42, 14], [15, null, 152, 10, .76, 36, 14], [18, null, 116, 8, .74, 14, 12], [21, null, 26, 8, .78, -28, 12], [26, null, -84, 14, .9, -68, 14]],
  elfin: [[0, null, 90, 0, .7, -72, 14], [3.5, null, 158, 10, .7, 14, 24], [7.5, null, 172, 12, .66, 6, 26], [12, null, 176, 12, .62, 0, 26], [16.5, null, 172, 12, .64, -4, 26], [21, null, 132, 6, .68, -34, 20], [26, null, 90, 0, .7, -72, 14]],
};
export function aimSpot(n, f) { const t = f.t * 26 / Math.max(1, f.lag); aimKeys(n, f, SPOT[f.char], t, Math.min(1, t / 2, (27 - t) / 3)); }
