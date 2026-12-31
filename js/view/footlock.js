// 足の固定（IK）: 歩き・走りで、床に着いた足をその場所に止める。体が前へ進む間、ももとひざを曲げ直して足を残し、
// 届かなくなる手前でかかとが上がり、つま先が離れて、元の動きへなめらかに戻る
import * as THREE from 'three';
const NEAR = .035, HEEL = .2, OUT = 9;   // 着いたとみなす高さ、かかとの上がる上限、離れてから元の動きへ戻るまでのフレーム
const v = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const H = v(), K = v(), A = v(), T = v(), a = v(), b = v(), ax = v(), q = Q(), pq = Q(), fq = Q(), Z = new THREE.Vector3(0, 0, 1);
// 骨 o を、世界の向きで r だけ回す
export function turn(o, r) { o.parent.getWorldQuaternion(pq); q.copy(pq).invert().multiply(r).multiply(pq); o.quaternion.premultiply(q); o.updateMatrixWorld(true); }
// 2 本の骨（もも・すね）を曲げ直して、足首を t へ持っていく
export function solveLeg(leg, shin, foot, t) {
  leg.getWorldPosition(H); shin.getWorldPosition(K); foot.getWorldPosition(A);
  const l1 = H.distanceTo(K), l2 = K.distanceTo(A), d = Math.min(H.distanceTo(t), (l1 + l2) * .998), ang = c => Math.acos(THREE.MathUtils.clamp(c, -1, 1));
  a.copy(K).sub(H).normalize(); b.copy(A).sub(K).normalize(); ax.crossVectors(a, b); const now = ang(a.dot(b)); if (ax.lengthSq() < 1e-6) ax.copy(Z).negate(); ax.normalize();
  const want = Math.PI - ang((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)), r = Q().setFromAxisAngle(ax, want - now); turn(shin, r);
  foot.getWorldPosition(A); a.copy(A).sub(H).normalize(); b.copy(t).sub(H).normalize(); turn(leg, Q().setFromUnitVectors(a, b));
}
export class FootLock {
  constructor(nodes) { this.n = nodes; this.s = {R: {}, L: {}}; this.rest = null; }
  reset() { for (const k of 'RL') this.s[k] = {}; }
  // floor: 床の高さ、face: 向き、step: このフレームで時間が進んだか（ヒットストップ中は false）
  update(floor, face, step) {
    this.swing(floor, face, step);
    for (const k of 'RL') {
      const n = this.n, leg = n['leg' + k], shin = n['shin' + k], foot = n['foot' + k], s = this.s[k]; if (!leg || !shin || !foot) return;
      leg.getWorldPosition(H); shin.getWorldPosition(K); foot.getWorldPosition(A); const L = (H.distanceTo(K) + K.distanceTo(A)) * .985, y = A.y - floor;
      s.lo = s.lo === undefined ? y : Math.min(s.lo + .0004, y); if (s.lo > .2) s.lo = .16;   // 足首がいちばん低くなる高さ
      const low = y < s.lo + NEAR, fwd = (A.x - H.x) * face; let lift = 0;
      if (y > s.lo + .1) s.up = true;                                   // 一度しっかり上がったら、次に着ける
      if (s.x === undefined && low && s.up && fwd > 0) { s.x = A.x; s.y = floor + s.lo; s.up = false; s.out = 0; }
      if (s.x !== undefined) {
        const dx = s.x - H.x; let ty = s.y; if (Math.abs(dx) < L) ty = Math.max(ty, H.y - Math.sqrt(L * L - dx * dx)); lift = ty - s.y;
        if (Math.abs(dx) >= L || lift > HEEL) { s.out = OUT; s.x = undefined; lift = s.pl || 0; if (s.ql) { s.dl = s.ql.clone().multiply(leg.quaternion.clone().invert()); s.ds = s.qs.clone().multiply(shin.quaternion.clone().invert()); } }
        else { T.set(s.x, ty, A.z); s.px = s.x; s.py = ty; s.pl = lift; }
      }
      if (s.x === undefined) {
        if (!(s.out > 0) && !(s.pitch > .5)) continue;
        // 離れた瞬間の曲がり方との差を、角度のまま少しずつ消す（位置で戻すと、のびきったひざが一気に曲がる）
        if (step && s.out > 0) s.out--; const w = Math.max(0, s.out || 0) / OUT, e = w * w * (3 - 2 * w); lift = (s.pl || 0) * e;
        foot.getWorldQuaternion(fq); const keep = fq.clone();
        if (e > 0 && s.dl) { leg.quaternion.premultiply(Q().slerp(s.dl, e)); shin.quaternion.premultiply(Q().slerp(s.ds, e)); leg.updateMatrixWorld(true); foot.getWorldPosition(A); if (A.y < floor + s.lo) { T.set(A.x, floor + s.lo, A.z); solveLeg(leg, shin, foot, T); } }
        this.pitch(foot, keep, s, lift, face, step); continue;
      }
      foot.getWorldQuaternion(fq); const keep = fq.clone(); solveLeg(leg, shin, foot, T); s.ql = leg.quaternion.clone(); s.qs = shin.quaternion.clone(); this.pitch(foot, keep, s, lift, face, step);
    }
  }
  // 着いていない足: 蹴ったらすぐ引き上げ、前へ運ぶ間は床から離しておき、最後に真下へ下ろす（床すれすれを引きずらない）
  swing(floor, face, step) {
    for (const k of 'RL') { const n = this.n, leg = n['leg' + k], shin = n['shin' + k], foot = n['foot' + k], s = this.s[k]; if (!foot) return; if (s.x !== undefined) { s.air = 0; s.r0 = undefined; s.h = 0; continue; }
      foot.getWorldPosition(A); leg.getWorldPosition(H); const r = (A.x - H.x) * face, dr = s.r0 === undefined ? 0 : r - s.r0; if (step) { s.r0 = r; s.air = (s.air || 0) + 1; }
      const y = A.y - floor, back = r < -.15, need = back ? Math.min(.52, .17 + s.air * .085) : .37, to = !back && (r > .36 || r > .12 && dr < .055) ? 0 : Math.max(0, need - y); s.h = (s.h || 0) + THREE.MathUtils.clamp(to - (s.h || 0), -.10, .085); if (s.h < .004 || !s.up && !back && s.air < 2) continue;
      foot.getWorldQuaternion(fq); const keep = fq.clone(); T.set(A.x, A.y + s.h, A.z); solveLeg(leg, shin, foot, T); foot.getWorldQuaternion(fq); turn(foot, keep.multiply(fq.invert())); }
  }
  // 足の向きは元のまま。かかとが上がったぶんだけつま先を下げる。足首が急に回らないよう、1 フレームに回す量を抑える
  pitch(foot, keep, s, lift, face, step) {
    const goal = Math.min(38, lift / HEEL * 38); if (step) s.pitch = (s.pitch || 0) + THREE.MathUtils.clamp(goal - (s.pitch || 0), -9, 11);
    foot.getWorldQuaternion(fq); turn(foot, keep.multiply(fq.invert())); if (s.pitch > 0) turn(foot, Q().setFromAxisAngle(Z, -face * s.pitch * Math.PI / 180));
  }
}

// 立っている・技を出している間、浮いた足を床へ下ろす。後ろへ引いた足は、かかとを上げてつま先で支える
const O = v(), HL = v(), TO = v(), N1 = v(), MD = v();
export class FootPlant {
  constructor(nodes, ft) { this.n = nodes; this.w = 0; this.s = {R: {o: v(), w: 0}, L: {o: v(), w: 0}}; this.P = {R: [], L: []}; for (const [o, p] of ft || []) for (const k of 'RL') if (p && o === nodes['foot' + k]) this.P[k].push(p.clone()); }
  update(floor, face, on, dt) {
    this.w = THREE.MathUtils.clamp(this.w + (on ? 12 : -14) * dt, 0, 1); if (this.w <= 0) { this.s.R.w = this.s.L.w = 0; return; } const W = this.w * this.w * (3 - 2 * this.w), S = THREE.MathUtils.smoothstep;
    for (const k of 'RL') {
      const n = this.n, leg = n['leg' + k], shin = n['shin' + k], foot = n['foot' + k], s = this.s[k], pts = this.P[k]; if (!leg || !shin || !foot || pts.length < 2) continue;
      leg.getWorldPosition(H); shin.getWorldPosition(K); foot.getWorldPosition(A); const L = (H.distanceTo(K) + K.distanceTo(A)) * .992, back = (H.x - A.x) * face, up = S(back, .28, .62);
      // 足の裏の向き（かかと → つま先）を水平に。引いた足はかかとを上げる
      foot.localToWorld(HL.copy(pts[0])); foot.localToWorld(TO.copy(pts[1])); MD.copy(TO).sub(HL); const len = Math.hypot(MD.x, MD.z) || 1e-3, pitch = up * .62; N1.set(MD.x / len * Math.cos(pitch), -Math.sin(pitch), MD.z / len * Math.cos(pitch)); MD.normalize(); const rot = Q().setFromUnitVectors(MD, N1);
      foot.getWorldQuaternion(fq); const goal = rot.clone().multiply(fq), keep = fq.clone();
      const low = Math.min(HL.sub(A).applyQuaternion(rot).y, TO.sub(A).applyQuaternion(rot).y), ty = floor - low, gap = A.y - ty, want = this.free === k ? 0 : 1 - S(gap, .56, .80);   // 大きく上げている足は、そういう動きなので触らない
      s.w += (want - s.w) * Math.min(1, dt * 16 + (s.w === 0 ? 1 : 0)); const w = s.w * W; if (w < .01) continue;
      T.set(A.x, A.y + (ty - A.y) * w, A.z); const dy = H.y - T.y, dz = T.z - H.z, m = L * L - dy * dy - dz * dz, mx = m > 0 ? Math.sqrt(m) : 0; if (Math.abs(T.x - H.x) > mx) T.x = H.x + Math.sign(T.x - H.x) * mx;
      O.copy(T).sub(A); s.o.lerp(O, dt > 0 ? Math.min(1, dt * 38) : 1); T.copy(A).add(s.o); if (T.y < ty) T.y = ty; solveLeg(leg, shin, foot, T); foot.getWorldQuaternion(fq); turn(foot, keep.slerp(goal, w).multiply(fq.invert()));
    }
  }
}
