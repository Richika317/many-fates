// 歩き。足の通り道を先に決めて、そこから脚の曲げを逆算する（足が床から浮いたり、すべったりしない）
//   手本: 本家のアイクとクロムの歩き（大股・上体は少し前・剣は低く前へ下げる）。ふつうの人の歩きの決まりも守る:
//   1 周のうち 58％ は足が床に着いている / かかとから着いて、つま先で蹴る / 片足で立つ真ん中で腰がいちばん高い / 腰と肩は逆にひねる
import * as THREE from 'three';
import {solveLeg, turn} from './footlock.js';
const v = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), D = Math.PI / 180, cl = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
const H = v(), K = v(), A = v(), T = v(), P = v(), HL = v(), TO = v(), MD = v(), N1 = v(), fq = Q(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
export const STANCE = .58, FULL = 92;   // 床に着いている割合、いっぱいに倒したときの速さ（計算の単位）
// 1 周で進む距離。速いほど大股になり、足の回転も上がる
export const strideOf = s => .92 + 1.30 * cl(s / FULL, 0, 1.2);
// 1 本の足。p: 周の中の割合（0 = かかとが着く）、reach: 床に着いている間に動く距離。x: 平らに置いたときの足首の前後、pitch: かかとの上がり（度。− はつま先が上がる）、lift: 床からの浮き
export function footAt(p, reach, u) {
  p -= Math.floor(p); const xf = reach * .43, xb = reach * .57;
  if (p < STANCE) { const s = p / STANCE; return {x: xf - reach * s, pitch: s < .16 ? -18 * u * (1 - s / .16) : s > .5 ? 50 * (.55 + .45 * u) * ((s - .5) / .5) ** 1.6 : 0, lift: 0, down: true}; }
  const w = (p - STANCE) / (1 - STANCE), e = w * w * (3 - 2 * w), top = 50 * (.55 + .45 * u), pitch = w < .14 ? top + 8 * w / .14 : w < .62 ? (top + 8) * (1 - ss(w, .14, .62)) : -18 * u * ss(w, .62, .94);
  return {x: -xb + reach * e, pitch, lift: (.035 + .035 * u) * Math.sin(Math.PI * Math.min(1, w * 1.06)) ** 1.2, down: false};
}
export class Gait {
  constructor(nodes, ft) { this.n = nodes; this.ph = STANCE; this.w = 0; this.P = {R: [], L: []}; for (const [o, p] of ft || []) for (const k of 'RL') if (p && o === nodes['foot' + k]) this.P[k].push(p.clone()); }
  // 足の形: 足首の高さ ah、つま先まで ft、かかとまで hb、脚の長さ len
  measure(k) {
    const n = this.n, foot = n['foot' + k], [p0, p1] = this.P[k]; foot.getWorldPosition(A); foot.localToWorld(HL.copy(p0)).sub(A); foot.localToWorld(TO.copy(p1)).sub(A); MD.copy(TO).sub(HL).normalize();
    const ft = TO.dot(MD), hb = -HL.dot(MD), ah = P.copy(TO).addScaledVector(MD, -ft).length(); n['leg' + k].getWorldPosition(H); n['shin' + k].getWorldPosition(K); return {ft, hb, ah, len: H.distanceTo(K) + K.distanceTo(A)};
  }
  // floor: 床の高さ、dist: このコマで進んだ距離（向いている方へ）、sp: 速さ（計算の単位）。着いたコマは true を返す
  update(floor, face, on, dist, sp, dt) {
    if (!on && this.w <= 0) return false; this.w = cl(this.w + (on ? 9 : -9) * dt, 0, 1); if (on && this.off) { this.ph = STANCE; this.off = false; } if (this.w <= 0) { this.off = true; return false; }
    const n = this.n, W = this.w * this.w * (3 - 2 * this.w), u = cl(sp / FULL, .25, 1.1); if (this.P.R.length < 2 || this.P.L.length < 2 || !n.hips) return false;
    if (on) this.u = u; const U = this.u || u, S = strideOf(sp || 1), old = this.ph; if (on) this.ph += Math.max(0, dist) / S;
    if (!this.m) this.m = {R: this.measure('R'), L: this.measure('L')}; const M = this.m, len = Math.min(M.R.len, M.L.len), reach = Math.min(STANCE * S, len * 1.36), TAU = Math.PI * 2, c = Math.cos(this.ph * TAU), c1 = Math.cos((this.ph - .04) * TAU);
    // 腰と肩: 右足が前のとき、腰の右側が前へ、肩は左側が前へ
    const rot = (o, ax, a) => { if (o && a) turn(o, Q().setFromAxisAngle(ax, a * D * W)); };
    rot(n.hips, Y, 9 * U * c); rot(n.chest, Y, -20 * U * c1); rot(n.head, Y, 10 * U * c1); rot(n.armL, Z, face * 24 * U * c1); rot(n.foreL, Z, face * 8 * U * (c1 - .2)); rot(n.armR, Z, -face * 8 * U * c1);
    // 足首の行き先
    const goal = {}; for (const k of 'RL') { const q = M[k], f = footAt(this.ph + (k === 'L' ? .5 : 0), reach, U), a = f.pitch * D, C = Math.cos(a), s = Math.sin(a);
      goal[k] = f.pitch >= 0 ? {x: f.x + q.ft - q.ft * C + q.ah * s, y: f.lift + q.ft * s + q.ah * C, a} : {x: f.x - q.hb + q.hb * C + q.ah * s, y: f.lift - q.hb * s + q.ah * C, a}; }
    // 腰の高さ: 両脚が届く、いちばん高い所（片足で立つ真ん中でいちばん高くなる）
    let h = 9; for (const k of 'RL') { const g = goal[k], r = M[k].len * .985; h = Math.min(h, g.y + Math.sqrt(Math.max(.05, r * r - g.x * g.x)), M[k].ah + M[k].len * .972); } this.h = this.h === undefined || dt <= 0 ? h : this.h + (h - this.h) * Math.min(1, dt * 34);
    n.legR.getWorldPosition(H); n.legL.getWorldPosition(K); n.hips.getWorldPosition(P); const mid = (H.x + K.x) / 2; P.y += (floor + this.h - (H.y + K.y) / 2) * W; n.hips.parent.worldToLocal(P); n.hips.position.copy(P); n.hips.updateMatrixWorld(true);
    for (const k of 'RL') {
      const g = goal[k], leg = n['leg' + k], shin = n['shin' + k], foot = n['foot' + k], pts = this.P[k]; leg.getWorldPosition(H); foot.getWorldPosition(A); T.set(mid + face * g.x, floor + g.y, H.z * .72); T.lerpVectors(A, T, W);
      foot.localToWorld(HL.copy(pts[0])); foot.localToWorld(TO.copy(pts[1])); MD.copy(TO).sub(HL).normalize(); foot.getWorldQuaternion(fq); const keep = fq.clone();
      N1.set(face * Math.cos(g.a), -Math.sin(g.a), .13 * (k === 'R' ? face : -face)).normalize(); const want = Q().setFromUnitVectors(MD, N1).multiply(keep);
      solveLeg(leg, shin, foot, T); foot.getWorldQuaternion(fq); turn(foot, keep.slerp(want, W).multiply(fq.invert()));
    }
    return Math.floor(this.ph * 2) !== Math.floor(old * 2);
  }
}
