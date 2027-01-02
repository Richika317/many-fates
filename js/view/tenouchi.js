// 手の内: 剣は手の中で回さない。こぶしの骨が斬る方へ先に進むように、剣の軸のまわりに「手ごと」回し、手首・前腕・ひじをそれに合わせる
// 剣の場所と向き（軸）は変わらないので、当たる範囲も剣の軌跡も変わらない。表は tools/tenouchi.mjs → tools/tenouchi.py で計算（js/view/tenouchi_hyo.js）
// 決まりは 10の試練 の作者（本人）が教えてくれたもの: 小指とこぶしから斬る・持ちかえない（MANABI_3D 先頭）
import * as THREE from 'three';
import {solveLeg} from './footlock.js';
import {HYO} from './tenouchi_hyo.js';
import {HYO as ELFIN} from './tenouchi_elfin.js';   // 杖: こぶしの向きは問わず、手首と前腕が楽な回し方
const TABLE = {astral: HYO, elfin: ELFIN};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), G = V(), H = V(), S = V(), E = V(), T = V(), d = V(), a = V(), h = V(), u = V(), wq = Q(), q0 = Q(), q1 = Q(), r = Q(), w = Q(), qa = Q(), qf = Q(), D = Math.PI / 180;
// [手の回し, ひじの回し]（度）
export function tenouchi(char, move, face, t) { const R = TABLE[char] && TABLE[char][move]; if (!R) return [0, 0]; const L = face > 0 ? R.r : R.l, n = L[0].length, u = Math.max(0, Math.min(n - 1, t - 1)), i = Math.min(n - 2, Math.floor(u)), k = u - i; return L.map(c => c[i] + (c[i + 1] - c[i]) * k); }
tenouchi.has = (char, move) => !!(TABLE[char] && TABLE[char][move]);
const turn = (o, x) => { o.parent.getWorldQuaternion(w); o.quaternion.premultiply(w).premultiply(x).premultiply(w.invert()); o.updateMatrixWorld(true); };
const SLIP = 40, EASY = 56;   // 柄を手のひらに斜めに通す角度の上限。手首の曲げがここまでなら何もしない
const base = o => o.userData.b0 || (o.userData.b0 = {p: o.position.clone(), q: o.quaternion.clone()});
// 毎コマの初めに、斜めの持ち方を元へ戻しておく
export function freeHand(n) { const o = n.weaponR; if (o && o.userData.b0) { o.position.copy(o.userData.b0.p); o.quaternion.copy(o.userData.b0.q); } }
// rest: 休みの姿勢での、前腕から見た手の向き。w: 斜めに持つ強さ 0〜1
// free: 技の外（ジャンプや走り）。剣の向きは決まっていないので、手首が無理なぶんは剣ごと手を回して減らす
export function turnHand(n, rest, ph, sw, k = 1, free = false) {
  const o = n.weaponR; if (globalThis.__raw || !o || !n.handR || Math.abs(ph) + Math.abs(sw) + k < .02) { if (n.foreR) n.foreR.userData.tw = undefined; return; } base(o);
  o.localToWorld(G.set(0, 0, 0)); o.localToWorld(d.set(0, 0, 1)); d.sub(G).normalize(); n.handR.getWorldQuaternion(q0); n.handR.getWorldPosition(H); n.armR.getWorldPosition(S); o.getWorldQuaternion(wq);
  r.setFromAxisAngle(d, ph * D); q1.copy(r).multiply(q0); wq.premultiply(r); h.copy(H).sub(G).applyQuaternion(r);
  if (!n.handR.userData.fl) n.handR.userData.fl = n.handR.position.clone().normalize().applyQuaternion(r.copy(rest).invert()); const fl = n.handR.userData.fl;   // 手から見た、手首がまっすぐな時の前腕の向き
  qa.copy(n.armR.quaternion); qf.copy(n.foreR.quaternion);
  const arm = () => { n.armR.quaternion.copy(qa); n.foreR.quaternion.copy(qf); n.armR.updateMatrixWorld(true); T.copy(G).add(h); solveLeg(n.armR, n.foreR, n.handR, T); if (sw) turn(n.armR, r.setFromAxisAngle(a.copy(T).sub(S).normalize(), sw * D)); n.foreR.getWorldPosition(E); n.handR.getWorldPosition(H); a.copy(H).sub(E).normalize(); };
  // 何度計算し直しても、ひじの回し sw は元の腕から 1 回だけ（足し重ねると、ひじが人に無理な向きへ回る）
  arm(); let left = SLIP * k; for (let i = 0; i < 2 && left > .5; i++) { u.copy(fl).applyQuaternion(q1); const b = u.angleTo(a) / D; if (b <= EASY) break; const x = Math.min(left, (b - EASY) * .9 * k); left -= x; u.cross(a).normalize(); r.setFromAxisAngle(u, x * D); q1.premultiply(r); h.applyQuaternion(r); arm(); }
  if (free) { u.copy(fl).applyQuaternion(q1); const b = u.angleTo(a) / D - 58; if (b > 0) { u.cross(a).normalize(); r.setFromAxisAngle(u, b * D); q1.premultiply(r); wq.premultiply(r); G.sub(H).applyQuaternion(r).add(H); } }
  const set = () => { n.foreR.getWorldQuaternion(w); n.handR.quaternion.copy(w.invert().multiply(q1)); n.handR.updateMatrixWorld(true); }; set();
  // 手首のひねりの半分は前腕が受け持つ
  n.foreR.getWorldQuaternion(r); r.multiply(rest).invert().premultiply(q1); let t = 2 * Math.atan2(r.x * a.x + r.y * a.y + r.z * a.z, r.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI;
  // 半回転のあたりでは、右回りと左回りが 1 コマごとに入れかわる。前のコマと同じ回り方を続ける（200 度まで。それより先は、人の腕が回れる側へ戻す）
  const U = n.foreR.userData, t0 = U.tw; if (t0 !== undefined && Math.abs(t) > 1.9 && Math.abs(t0) > 1.9 && t * t0 < 0 && 2 * Math.PI - Math.abs(t) < 3.5) t += 2 * Math.PI * Math.sign(t0); U.tw = t;
  turn(n.foreR, r.setFromAxisAngle(a, t * .5)); set();
  o.parent.getWorldQuaternion(w); o.quaternion.copy(w.invert().multiply(wq)); o.position.copy(o.parent.worldToLocal(G)); o.updateMatrixWorld(true);   // 剣は動かさない
}
