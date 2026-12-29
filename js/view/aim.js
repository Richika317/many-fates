// 武器を当たり判定に合わせる: 技の判定（js/sim/moves.js）の位置とフレームから武器の軌道を決め、腕と手首をそれに合わせて曲げ直す
// 向きは 2 つの角度で表す。e: 上下（0 = 前、90 = 真上、180 = 後ろ、-90 = 真下）、a: 左右（0 = 正面、90 = 武器を持つ側、180 = 真後ろ）
import * as THREE from 'three';
import {MOVES} from '../sim/moves.js';
import {solveLeg} from './footlock.js';
const D = Math.PI / 180, v = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
// キー: [フレーム, どの判定をねらうか（null なら e をそのまま使う）, e（ねらいからのずれ）, a]
const flat = (h, i, a0, a1) => [[h.f0 - 6, i, 8, a0 * 2.4], [h.f0, i, 0, a0], [h.f1, i, 0, a1], [h.f1 + 4, i, 4, a1 * 2]];      // 横に薙ぐ
const over = (h, i, e0, e1) => [[h.f0 - 6, i, e0 * 2.6, 0], [h.f0, i, e0, 0], [h.f1, i, e1, 0], [h.f1 + 4, i, e1 * 1.7, 0]];    // 縦に振る（e0 から e1 へ）
const back = (h, i, a0, a1) => [[h.f0 - 5, i, 10, a0 - 70], [h.f0, i, 0, a0], [h.f1, i, 0, a1], [h.f1 + 4, i, 4, a1 + 30]];     // 後ろを薙ぐ
const rise = (h, e0, e1) => [[h.f0 - 6, null, -50, 20], [h.f0, null, e0, 0], [h.f1, null, e1, 0], [h.f1 + 5, null, e1 + 25, 0]];  // 前の低い所から頭上へ振り上げる
const down = (h, i) => [[h.f0 - 6, null, 70, 10], [h.f0 - 2, i, 40, 0], [h.f0, i, 10, 0], [h.f1, i, -12, 0], [h.f1 + 5, i, -25, 0]];   // 真下へ突き下ろす
const PLAN = {
  jab2: m => flat(m.hits[0], 0, -30, 34), ftilt: m => flat(m.hits[0], 0, 42, -38), dtilt: m => flat(m.hits[0], 0, 26, -24), getupatk: m => flat(m.hits[0], 0, 50, -40),
  fsmash: m => over(m.hits[0], 0, 9, -26), fair: m => over(m.hits[0], 0, 20, -44), utilt: m => rise(m.hits[0], 30, 125), usmash: m => rise(m.hits[0], 34, 128),
  uair: m => rise(m.hits[0], -38, 135), bair: m => back(m.hits[0], 0, 145, 205), dair: m => down(m.hits[0], 0),
  dsmash: m => { const [p, q] = m.hits; return [[p.f0 - 6, 0, 10, 110], [p.f0, 0, 0, 34], [p.f1, 0, 0, -22], [(p.f1 + q.f0) / 2, 0, 6, 60], [q.f0, 1, 0, 152], [q.f1, 1, 0, 200], [q.f1 + 5, 1, 8, 220]]; },
};
// 飛び道具などの必殺技: [フレーム, null, e, a, 腕ののび（0〜1）]。撃つフレームに、武器の先が弾の出る所へ向く
const ONLY = {
  // 連続斬り: 下から上へ、左右に振り分けながら斬り上げ、最後は頭上から斜め下へ
  uspecial: {astral: () => [[4, null, -50, 120, .8], [9, null, -64, 70, .85], [11, null, 40, 20, .95], [12.5, null, 116, -10, .95], [13.6, null, 20, -100, .8], [14.6, null, -30, -60, .9], [16, null, 50, -10, .95], [17.6, null, 118, 30, .95], [19, null, 10, 100, .8], [20.4, null, -36, 50, .9], [22, null, 60, 6, .95], [23.6, null, 118, -20, .95], [25, null, 10, -90, .8], [26.4, null, -30, -50, .9], [28, null, 60, 0, .95], [30, null, 124, 10, .95], [34, null, 158, 10, .7], [36, null, 74, 0, .97], [38, null, -28, 0, .97], [40, null, -62, 0, .95], [48, null, -66, 4, .92]], elfin: m => rise(m.hits[0], -30, 80)},
  dspecial: {elfin: () => [[2, null, -10, 110, .8], [6, null, -14, 150, .88], [10, null, -14, 158, .88], [13, null, -4, 70, .95], [15, null, 4, 4, .97], [18, null, 14, -50, .95], [25, null, 18, -66, .9]]},
  nspecial: {elfin: m => { const s = m.shoot.f; return [[s - 8, null, 14, 30, .4], [s - 4, null, 8, 24, .35], [s, null, -4, 0, .97], [s + 9, null, -2, 0, .94]]; }},
  // 切り抜け: 右から左への薙ぎ → 返す刃 → 下から斜め上への斬り上げ
  sspecial: {astral: () => [[4, null, -8, 130, .8], [12, null, -6, 160, .85], [14, null, 2, 80, .95], [16, null, 4, -10, .97], [18, null, 0, -80, .95], [23, null, -4, -100, .9], [26, null, 0, -140, .7], [28, null, 4, -70, .95], [30, null, 4, 14, .97], [32, null, 0, 90, .95], [37, null, -6, 120, .9], [40, null, -34, 150, .85], [42, null, -20, 50, .95], [44, null, 40, 0, .97], [46, null, 92, -30, .95], [56, null, 104, -40, .9]], elfin: () => [[2, null, 70, 10, .8], [6, null, 96, 0, .92], [10, null, 98, 0, .94], [14, null, 2, 0, .97], [20, null, -3, 0, .95], [26, null, -4, 0, .92]]},
};
const plans = {};
const planOf = (c, id) => { const k = c + id; if (!(k in plans)) { const m = MOVES[c][id], p = ONLY[id] ? ONLY[id][c] : PLAN[id]; plans[k] = p && m ? p(m) : null; } return plans[k]; };
const at = (K, t, S, hits, face, x, y) => {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const [p, q] = [K[i], K[i + 1]], u = THREE.MathUtils.clamp((t - p[0]) / (q[0] - p[0]), 0, 1);
  const elev = k => { if (k[1] === null) return k[2]; const h = hits[k[1]], dx = Math.abs(x + h.x * face - S.x * 1000), dy = y + h.y - S.y * 1000; return Math.atan2(dy, Math.max(250, dx)) / D + k[2]; };
  const e = (elev(p) + (elev(q) - elev(p)) * u) * D, a = (p[3] + (q[3] - p[3]) * u) * D;
  at.reach = p[4] === undefined ? 0 : p[4] + (q[4] - p[4]) * u;
  return v().set(Math.cos(e) * Math.cos(a) * face, Math.sin(e), Math.cos(e) * Math.sin(a) * face);
};
const S = v(), P = v(), T = v(), B = v(), C = v(), pq = Q(), q = Q();
function turn(o, r) { o.parent.getWorldQuaternion(pq); q.copy(pq).invert().multiply(r).multiply(pq); o.quaternion.premultiply(q); o.updateMatrixWorld(true); }
const TIP = new THREE.Vector3(0, -.03, 1.12), GRIP = new THREE.Vector3(0, 0, 0);
// 武器の先を世界の向き d へ、強さ w だけ向ける
function point(n, d, w) { n.weaponR.localToWorld(B.copy(TIP)); n.weaponR.localToWorld(C.copy(GRIP)); B.sub(C).normalize(); q.setFromUnitVectors(B, d); const r = Q().slerp(q, w); turn(n.handR, r); }
// t: 技の何フレーム目か（小数可）
export function aimWeapon(n, f, t) {
  const K = planOf(f.char, f.move); if (f.skipAim || !K || !n.armR || !n.foreR || !n.handR || !n.weaponR) return;
  const t0 = K[0][0], t1 = K[K.length - 1][0], w0 = THREE.MathUtils.clamp(Math.min((t - t0 + 5) / 5, (t1 + 9 - t) / 9), 0, 1), w = w0 * w0 * (3 - 2 * w0); if (w <= 0) return;
  const hits = MOVES[f.char][f.move].hits; n.armR.getWorldPosition(S); n.handR.getWorldPosition(P);
  // 肩 → ひじ → 手首の順に動き、武器の先は少し遅れてついてくる
  const arm = at(K, t + 1, S, hits, f.face, f.x, f.y), blade = at(K, t, S, hits, f.face, f.x, f.y), hit = hits.some(h => t >= h.f0 - 2 && t <= h.f1 + 1), len = n.armR.getWorldPosition(v()).distanceTo(n.foreR.getWorldPosition(B)) + n.foreR.getWorldPosition(B).distanceTo(P);
  T.copy(S).addScaledVector(arm, len * (at.reach || (hit ? .95 : .78))).lerp(P, 1 - w); solveLeg(n.armR, n.foreR, n.handR, T); point(n, blade, w);
}
// 杖を立てて持つ（つかみ・投げ・ジャンプなど、杖で攻撃していない間）
const UP = v(); export function holdUp(n, face, w = 1) { if (n.handR && n.weaponR) point(n, UP.set(-.2 * face, 1, 0).normalize(), w); }

// 両手で持つ構え: 武器の手を肩から見た位置 (x 前, y 上, z 手前) へ、武器の向きを e へ合わせ、空いた手を武器の s の所へ添える
export const STANCE = {
  astral: {guard: {x: .34, y: -.24, e: 104, s: .52}, plant: {x: .34, y: -.12, e: -86, s: -.06}},
  elfin: {guard: {x: .36, y: -.2, e: 92, s: .22}, plant: {x: .4, y: -.42, e: 90, s: 0}},
};
const O = v(), W = v();
export function stance(n, face, h, w, both = true, lift = 0) {
  if (w <= 0 || !n.armR || !n.handR || !n.weaponR) return; w = w * w * (3 - 2 * w);
  n.armR.getWorldPosition(S); n.handR.getWorldPosition(P); if (both) { n.armL.getWorldPosition(O); S.lerp(O, .5); }
  T.set(S.x + h.x * face, S.y + h.y + lift, S.z).lerp(P, 1 - w); solveLeg(n.armR, n.foreR, n.handR, T);
  const e = h.e * D; point(n, W.set(Math.cos(e) * face, Math.sin(e), 0), w); if (!both) return;
  n.weaponR.localToWorld(T.set(0, 0, h.s)); n.handL.getWorldPosition(P); T.lerp(P, 1 - w); solveLeg(n.armL, n.foreL, n.handL, T);
}
// 空いた手を世界の点 p へのばす（つかんだ相手の胸元をはなさない）
export function reachL(n, p, w = 1) { if (!n.armL || !n.handL) return; n.handL.getWorldPosition(P); T.copy(p).lerp(P, 1 - w); solveLeg(n.armL, n.foreL, n.handL, T); }

// 武器が床へめり込むときは、床に沿わせて寝かせる（転がる・倒れるなど）
const LEN = {astral: [-.16, 1.12], elfin: [-.62, 1.12]}, E1 = v(), E2 = v(), GR = v();
export function clearFloor(n, char, floor) {
  if (!n.weaponR || !n.handR) return; const [b, t] = LEN[char];
  n.weaponR.localToWorld(E1.set(0, 0, t)); n.weaponR.localToWorld(E2.set(0, 0, b)); n.weaponR.localToWorld(GR.set(0, 0, 0));
  const lo = floor + .025; if (E1.y >= lo && E2.y >= lo) return;
  const d = E1.sub(GR), L = d.length(), Lb = E2.sub(GR).length(); d.normalize(); const h = Math.hypot(d.x, d.z) || 1e-4;
  let mn = Math.max(-1, Math.min(1, (lo - GR.y) / L)), mx = Math.max(-1, Math.min(1, (GR.y - lo) / Lb)); if (mn > mx) mn = mx = (mn + mx) / 2;
  const y = Math.max(mn, Math.min(mx, d.y)), k = Math.sqrt(Math.max(0, 1 - y * y)) / h; point(n, W.set(d.x * k, y, d.z * k).normalize(), 1);
}
// 倒れている間: 武器は手から力が抜けて、床に横たわる
export function layWeapon(n, w) { if (w <= 0 || !n.weaponR || !n.handR) return; n.weaponR.localToWorld(E1.set(0, 0, 1)); n.weaponR.localToWorld(GR.set(0, 0, 0)); E1.sub(GR); const x = Math.abs(E1.x) < .2 ? .2 : E1.x; point(n, W.set(x, -.12, .55 * Math.abs(x) + .1).normalize(), w * w * (3 - 2 * w)); }
