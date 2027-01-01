// 武器を当たり判定に合わせる: 技の判定（js/sim/moves.js）の位置とフレームから武器の軌道を決め、腕と手首をそれに合わせて曲げ直す
// 向きは 2 つの角度で表す。e: 上下（0 = 前、90 = 真上、180 = 後ろ、-90 = 真下）、a: 左右（0 = 正面、90 = 武器を持つ側、180 = 真後ろ）
import * as THREE from 'three';
import {MOVES} from '../sim/moves.js';
import {solveLeg} from './footlock.js';
import {smooth, BLADE} from './heavy.js';
const D = Math.PI / 180, v = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
// キー: [フレーム, どの判定をねらうか（null なら e をそのまま使う）, e（ねらいからのずれ）, a]
const flat = (h, i, a0, a1) => [[h.f0 - 6, i, 8, a0 * 2.4], [h.f0, i, 0, a0], [h.f1, i, 0, a1], [h.f1 + 4, i, 4, a1 * 2]];      // 横に薙ぐ
const over = (h, i, e0, e1) => [[h.f0 - 6, i, e0 * 2.6, 0], [h.f0, i, e0, 0], [h.f1, i, e1, 0], [h.f1 + 4, i, e1 * 1.7, 0]];    // 縦に振る（e0 から e1 へ）
const back = (h, i, a0, a1) => [[h.f0 - 5, i, 10, a0 - 70], [h.f0, i, 0, a0], [h.f1, i, 0, a1], [h.f1 + 4, i, 4, a1 + 30]];     // 後ろを薙ぐ
const rise = (h, e0, e1) => [[h.f0 - 6, null, -50, 20], [h.f0, null, e0, 0], [h.f1, null, e1, 0], [h.f1 + 5, null, e1 + 25, 0]];  // 前の低い所から頭上へ振り上げる
const down = (h, i) => [[h.f0 - 6, null, 70, 10], [h.f0 - 2, i, 40, 0], [h.f0, i, 10, 0], [h.f1, i, -12, 0], [h.f1 + 5, i, -25, 0]];   // 真下へ突き下ろす
const st = f => Math.max(1, f);
// 斬り下ろし / 斬り上げ（弱 1・2 段目）、突き（弱 3 段目など）。e は地面からの角度そのもの
const chop = (h, e0 = 34, e1 = -30) => [[st(h.f0 - 6), null, 118, 40, .7], [st(h.f0 - 1.6), null, e0 + 44, 20, .85], [h.f0, null, e0, 6, .95], [h.f1, null, e1, -10, .97], [h.f1 + 5, null, e1 - 22, -22, .92]];
const lift = (h, e0 = -20, e1 = 44) => [[st(h.f0 - 6), null, -58, -36, .8], [st(h.f0 - 1.6), null, e0 - 30, -26, .88], [h.f0, null, e0, -8, .95], [h.f1, null, e1, 10, .97], [h.f1 + 5, null, e1 + 34, 34, .86]];
const stab = (h, e = -8) => [[st(h.f0 - 7), null, e + 10, 34, .5], [st(h.f0 - 2), null, e + 4, 16, .36], [h.f0, null, e, 0, .96], [h.f1, null, e, 0, .99], [h.f1 + 6, null, e - 4, 0, .8]];
const PLAN = {
  /* 弱 4 段は 2 人とも 10の試練 の振りのまま（向きを直さない） */ dash: (m, c) => c === 'elfin' ? stab(m.hits[0], -12) : lift(m.hits[0], -34, 30),
  ftilt: m => [[st(m.hits[0].f0 - 8), null, 14, 130, .75], [st(m.hits[0].f0 - 3), null, 20, 120, .85], [m.hits[0].f0, null, -2, 46, .96], [m.hits[0].f1, null, -14, -40, .98], [m.hits[0].f1 + 6, null, -18, -66, .92]], dtilt: m => flat(m.hits[0], 0, 26, -24), getupatk: m => flat(m.hits[0], 0, 50, -40),
  // 溜めの間は、武器が体の後ろの低い所にある。そこから大きく回して当たる所へ
  fsmash: m => { const c = m.charge.from, a = m.hits[0].f0, b = m.hits[0].f1, u = (a - c) / 12; return [[2, null, 160, 40, .7], [c, null, 204, 26, .85], [c + 2 * u, null, 208, 24, .85], [a - 5 * u, null, 158, 10, .92], [a - 2 * u, null, 92, 4, .96], [a, null, 34, 0, .98], [(a + b) / 2, null, -8, 0, .98], [b, null, -32, 0, .97], [b + 12, null, -34, 0, .95]]; }, fair: m => over(m.hits[0], 0, 20, -44), utilt: m => rise(m.hits[0], 30, 125), usmash: m => { const c = m.charge.from, a = m.hits[0].f0, b = m.hits[0].f1, u = (a - c) / 11; return [[2, null, -90, 50, .8], [c, null, -166, 26, .85], [c + 2 * u, null, -170, 24, .85], [a - 5 * u, null, -110, 8, .92], [a - 2.4 * u, null, -44, 4, .96], [a, null, 26, 0, .98], [(a + b) / 2, null, 92, 0, .98], [b, null, 160, 0, .97], [b + 10, null, 176, 0, .9]]; },
  uair: m => rise(m.hits[0], -38, 135), bair: m => back(m.hits[0], 0, 145, 205), dair: m => down(m.hits[0], 0),
  dsmash: m => { const [p, q] = m.hits; return [[p.f0 - 6, 0, 10, 110], [p.f0, 0, 0, 34], [p.f1, 0, 0, -22], [(p.f1 + q.f0) / 2, 0, 6, 60], [q.f0, 1, 0, 152], [q.f1, 1, 0, 200], [q.f1 + 5, 1, 8, 220]]; },
};
// 飛び道具などの必殺技: [フレーム, null, e, a, 腕ののび（0〜1）]。撃つフレームに、武器の先が弾の出る所へ向く
const ONLY = {
  // 下から 1 回大きく切り上げ、剣を上へ掲げたまま昇る。頂点で背中まで振りかぶり、両手で足元まで叩き切る
  uspecial: {astral: () => [[4, null, -50, 60, .8], [9, null, -66, 30, .88], [11, null, 0, 4, .97], [13, null, 50, 0, .97], [17, null, 60, 0, .96], [28, null, 64, 0, .95], [32, null, 132, 0, .82], [35, null, 146, 0, .7], [36.5, null, 84, 0, .92], [38, null, 14, 0, .97], [40, null, -36, 0, .97], [41, null, -44, 0, .97], [48, null, -58, 0, .95], [54, null, -50, 0, .9]], elfin: m => rise(m.hits[0], -30, 80)},
  dspecial: {elfin: () => [[2, null, -10, 110, .8], [6, null, -14, 150, .88], [10, null, -14, 158, .88], [13, null, -4, 70, .95], [15, null, 4, 4, .97], [18, null, 14, -50, .95], [25, null, 18, -66, .9]]},
  nspecial: {elfin: m => { const s = m.shoot.f; return [[s - 8, null, 14, 30, .4], [s - 4, null, 8, 24, .35], [s, null, -4, 0, .97], [s + 9, null, -2, 0, .94]]; }},
  // 切り抜け: 右から左への薙ぎ → 返す刃 → 下から斜め上への斬り上げ
sspecial: {astral: () => [[4, null, -14, -60, .6], [11.5, null, -16, -122, .66], [14, null, -4, -80, .9], [16, null, 0, 0, .98], [18.4, null, 6, 96, .96], [21, null, 124, 30, .85], [24, null, 34, 4, .98], [26, null, -52, -8, .96], [31, null, -120, 26, .86], [33, null, -78, 8, .94], [34.5, null, -4, 0, .98], [36.5, null, 88, 0, .98], [39, null, 142, 0, .95], [47, null, 146, 4, .9], [54, null, 60, 20, .8], [59, null, -10, 30, .75]], elfin: () => [[2, null, 70, 10, .8], [6, null, 96, 0, .92], [10, null, 98, 0, .94], [14, null, 2, 0, .97], [20, null, -3, 0, .95], [26, null, -4, 0, .92]]},
};
// アストラルだけの振り。e は 90 が真上、180 が後ろ、-90 が真下、-180 が後ろ
const SWORD = {
  nair: () => [[2, null, 100, 20, .7], [5, null, 142, 12, .85], [6, null, 108, 6, .93], [7, null, 62, 2, .97], [8.5, null, 4, 0, .98], [10.5, null, -62, 0, .97], [13, null, -132, 0, .97], [16, null, -206, 0, .96], [19, null, -254, 0, .95], [24, null, -266, 6, .85]],
  downatk: () => [[4, null, -20, 150, .6], [11, null, -6, 128, .85], [14, null, -10, 96, .92], [16, null, -14, 48, .97], [18, null, -15, -44, .98], [21, null, -14, -142, .98], [25, null, -12, -226, .98], [28, null, -11, -296, .97], [31, null, -12, -346, .95], [36, null, -24, -372, .85]],
  fair: () => [[2, null, 170, 24, .75], [5.5, null, 196, 16, .8], [6.8, null, 140, 8, .9], [8, null, 70, 4, .96], [10, null, 3, 0, .98], [11.6, null, -42, 4, .98], [13.2, null, -104, 10, .96], [15, null, -156, 12, .93], [18, null, -194, 12, .9], [23, null, -206, 16, .8]],   // 振り下ろした剣は止まらず、体の下を通って背中側まで抜ける（マルス。MarthFAir の 6〜20 コマ目）
  bair: () => [[2, null, 20, 20, .8], [4, null, 30, 30, .9], [6, null, -36, 34, .92], [7.6, null, -96, 14, .9], [9, null, -140, 0, .96], [10, null, -168, 0, .98], [11.4, null, -200, 0, .98], [13, null, -226, 0, .97], [17, null, -244, 0, .93], [24, null, -262, 0, .84], [31, null, -284, 6, .72], [38, null, -312, 20, .6]],
  uair: () => [[2, null, -104, 10, .8], [7, null, -76, 8, .9], [9, null, -14, 4, .96], [11, null, 44, 0, .98], [14, null, 104, 0, .98], [18, null, 186, 0, .97], [21, null, 212, 6, .9], [25, null, 258, 14, .78], [29, null, 318, 16, .76], [33, null, 372, 16, .78], [37, null, 440, 18, .74], [40, null, 508, 22, .7]],   // 背中側まで振り切った勢いのまま、体ごと後ろへ宙返りする（マルス。MarthUAir の 10〜43 コマ目）。剣は体といっしょに回る
  dair: () => [[3, null, 100, 10, .8], [8, null, 150, 10, .8], [11, null, 184, 4, .9], [13, null, 222, 0, .97], [15, null, 270, 0, .98], [17, null, 320, 0, .97], [18.6, null, 356, 0, .98], [22, null, 364, 0, .97], [31, null, 366, 2, .96], [37, null, 378, 20, .8]],
  utilt: () => [[3, null, -70, 60, .8], [8, null, -128, 30, .85], [9.6, null, -84, 10, .92], [11, null, -16, 4, .97], [12.4, null, 36, 0, .98], [14, null, 100, 0, .98], [16, null, 160, 0, .97], [20, null, 182, 0, .92]],
  dtilt: () => [[2, null, -10, 110, .8], [4.5, null, -12, 128, .85], [7, null, -19, 48, .97], [9, null, -19, -30, .98], [13, null, -14, -68, .92]],
};
// エルフィンの杖
const ROD = {
  getupatk: () => [[14, null, 10, 60, .4, -50, 110], [19, null, 2, 24, .36, -40, 128], [21, null, 2, 10, .5, -20, 60], [22, null, 1, 0, .98, 2, 0], [26, null, 1, 0, .99, 2, 0], [43, null, 2, 0, .96, 3, 0], [49, null, 20, 12, .7, -16, 12]],
  // スマッシュ。横: 杖を頭の後ろへ引き、前へまっすぐ突き出して雷を放つ。上: 杖を真上へ掲げて風を呼ぶ。下: 高く掲げた杖を床へ突き立てる（6・7 番目は手の高さ）
  fsmash: m => { const c = m.charge.from, a = m.hits[0].f0; return [[3, null, 60, 30, .6], [c, null, 138, 26, .72], [a - 6, null, 146, 20, .74], [a - 2.5, null, 70, 6, .9], [a, null, 0, 0, .99], [a + 12, null, 0, 0, .98], [a + 18, null, -10, 6, .85]]; },
  usmash: m => { const c = m.charge.from, a = m.hits[0].f0; return [[3, null, -30, 40, .7], [c, null, -66, 24, .82], [a - 5, null, -60, 18, .86], [a - 2, null, 20, 6, .95], [a, null, 84, 0, .98], [a + 16, null, 92, 0, .98], [a + 22, null, 80, 6, .85]]; },
  dsmash: m => { const c = m.charge.from, a = m.hits[0].f0; return [[3, null, 84, 6, .6, 10, 10], [c, null, 88, 0, .8, 62, 0], [a - 5, null, 88, 0, .84, 70, 0], [a - 2, null, 88, 0, .84, 20, 0], [a, null, 90, 0, .84, -34, 0], [a + 18, null, 90, 0, .84, -34, 0], [a + 25, null, 84, 6, .7, -20, 6]]; },
  utilt: () => [[1.6, null, -40, 40, .6], [3.4, null, -38, 16, .8], [5, null, 12, 2, .96], [7.5, null, 92, 0, .98], [10, null, 164, 0, .98], [12.5, null, 204, 6, .95], [17, null, 236, 14, .8]],
  // 外へ払う振り（内側から前、武器を持つ側、背中側へ）。7 列: 腕と杖を別々に決める
  ftilt: () => [[2.4, null, 70, -50, .5, -10, -46], [5, null, 62, -64, .52, 0, -56], [6.2, null, 34, -34, .8, 6, -28], [7.2, null, 6, -8, .97, 2, -6], [8.6, null, -2, 16, .98, 0, 14], [10, null, -2, 52, .98, 4, 46], [11.4, null, 6, 122, .97, 12, 108], [13.2, null, 16, 160, .96, 20, 146], [22, null, 20, 166, .94, 22, 152]],
  dtilt: () => [[1.4, null, 96, 0, .6, 40, 10], [3.2, null, 84, -14, .62, 44, -4], [4.2, null, 30, -10, .86, 4, -6], [5, null, -14, -4, .97, -26, -2], [6.2, null, -16, 18, .98, -26, 20], [7.4, null, -6, 82, .97, -10, 72], [8.8, null, 20, 142, .96, 20, 128], [10.4, null, 36, 164, .95, 34, 148], [12, null, 38, 166, .9, 34, 150]],
  nair: () => [[2.4, null, 128, 16, .7], [4, null, 74, 6, .85], [19, null, -430, 6, .85], [22, null, -482, 14, .75]],
  fair: () => [[2, null, 138, 20, .7], [4.6, null, 206, 24, .8], [5.9, null, 262, 16, .92], [7, null, 314, 4, .97], [8, null, 344, 0, .98], [9.5, null, 366, 0, .98], [11, null, 380, 0, .98], [15, null, 388, 0, .98], [23, null, 390, 0, .94], [29, null, 418, 14, .75]],
  bair: () => [[2, null, 84, 20, .78], [5, null, 62, 16, .86], [7, null, 116, 10, .62], [8.2, null, 158, 2, .8], [9, null, 180, 0, .98], [13, null, 180, 0, .99], [20, null, 176, 0, .97], [26, null, 140, 20, .78]],
  dash: () => [[3, null, -30, 60, .4], [6, null, -18, 42, .34], [8.6, null, -8, 12, .5], [10, null, -6, 0, .98], [14, null, -3, 0, .99], [21, null, 0, 0, .97], [25, null, 18, 4, .86], [29, null, 66, 10, .62], [32, null, 88, 10, .5]],
  uair: () => [[2.4, null, -52, 16, .7], [7.8, null, -60, 10, .8], [9.2, null, -22, 2, .94], [10, null, 10, 0, .97], [11, null, 56, 0, .98], [12, null, 94, 0, .98], [13.2, null, 132, 0, .98], [14.8, null, 170, 0, .98], [18, null, 184, 0, .98], [23, null, 190, 0, .96], [30, null, 222, 14, .75]],
  // 原作のルフレ（RobinDAir）: 武器を頭の上まで振りかぶる → 体の前を通して真下へ突き、突いたまま長く落ちる
  dair: () => [[3, null, 60, 20, .7, 50, 20], [7, null, 128, 16, .84, 96, 14], [9.5, null, 124, 14, .84, 92, 12], [11, null, 30, 10, .6, 30, 10], [12.2, null, -62, 4, .6, -40, 4], [13, null, -88, 0, .97, -84, 0], [16, null, -88, 0, .99, -86, 0], [33, null, -88, 0, .96, -84, 0], [42, null, -50, 10, .7, -60, 10]],
};
const plans = {};
const planOf = (c, id) => { const k = c + id; if (!(k in plans)) { const m = MOVES[c][id], p = c === 'astral' && BLADE[id] ? () => BLADE[id] : (c === 'astral' ? SWORD : ROD)[id] || (ONLY[id] ? ONLY[id][c] : PLAN[id]); plans[k] = p && m ? p(m, c) : null; } return plans[k]; };
// part: 0 = 刃、1 = 腕（キーに腕の角度があればそれを使い、なければ刃と同じ通り道を少し先に通る）
const at = (K, t, S, hits, face, x, y, part = 0) => {
  const X = K.map(k => k[0]), elev = k => { if (k[1] === null) return k[2]; const h = hits[k[1]], dx = Math.abs(x + h.x * face - S.x * 1000), dy = y + h.y - S.y * 1000; return Math.atan2(dy, Math.max(250, dx)) / D + k[2]; };
  const own = part && K[0].length > 6, e = smooth(X, K.map(k => own ? k[5] : elev(k)), t) * D, a = smooth(X, K.map(k => own ? k[6] : k[3]), t) * D;
  at.reach = K[0][4] === undefined ? 0 : smooth(X, K.map(k => k[4]), t);
  return v().set(Math.cos(e) * Math.cos(a) * face, Math.sin(e), Math.cos(e) * Math.sin(a) * face);
};
// 腕ののび: 表の .98 では、ひじが 157° までしか開かない（2·asin(.98)）。当てる所では 170° をこえて伸び切るようにする。
// ひじが曲がったまま振ると、手首だけで振って見える（10の試練 MANABI_3D 16 章）
const full = r => r <= .9 ? r : .9975 - .0975 * Math.pow(Math.max(0, .98 - r) / .08, 1.6);
const S = v(), P = v(), T = v(), B = v(), C = v(), pq = Q(), q = Q();
function turn(o, r) { o.parent.getWorldQuaternion(pq); q.copy(pq).invert().multiply(r).multiply(pq); o.quaternion.premultiply(q); o.updateMatrixWorld(true); }
const TIP = new THREE.Vector3(0, -.03, 1.12), GRIP = new THREE.Vector3(0, 0, 0);
// 武器の先を世界の向き d へ、強さ w だけ向ける
export function point(n, d, w) { n.weaponR.localToWorld(B.copy(TIP)); n.weaponR.localToWorld(C.copy(GRIP)); B.sub(C).normalize(); q.setFromUnitVectors(B, d); const r = Q().slerp(q, w); turn(n.handR, r); }
// t: 技の何フレーム目か（小数可）
export function aimWeapon(n, f, t) {
  const K = planOf(f.char, f.move); if (f.skipAim || !K || !n.armR || !n.foreR || !n.handR || !n.weaponR) return;
  const t0 = K[0][0], t1 = K[K.length - 1][0], out = Math.max(9, MOVES[f.char][f.move].total - t1), ts = Math.max(0, t0 - 5), w0 = THREE.MathUtils.clamp(Math.min((t - ts) / Math.min(5, Math.max(2, t0 + 1.5 - ts)), (t1 + out - t) / out), 0, 1), w = w0 * w0 * (3 - 2 * w0); if (w <= 0) return;
  const hits = MOVES[f.char][f.move].hits; n.armR.getWorldPosition(S); n.handR.getWorldPosition(P);
  // 肩 → ひじ → 手首の順に動き、武器の先は少し遅れてついてくる
  // 振りはじめは腕が刃より大きく先に行き、当たるころに刃が追いつく
  const h0 = hits.length ? hits[0].f0 : 0, lead = !h0 ? 1 : f.char === 'astral' ? 1.9 : 1.4, arm = at(K, K[0].length > 6 ? t : t + lead, S, hits, f.face, f.x, f.y, 1), blade = at(K, t, S, hits, f.face, f.x, f.y), hit = hits.some(h => t >= h.f0 - 2 && t <= h.f1 + 1), len = n.armR.getWorldPosition(v()).distanceTo(n.foreR.getWorldPosition(B)) + n.foreR.getWorldPosition(B).distanceTo(P);
  T.copy(S).addScaledVector(arm, len * full(at.reach || (hit ? .97 : .78))).lerp(P, 1 - w); solveLeg(n.armR, n.foreR, n.handR, T); point(n, blade, w);
}
// 技以外で、武器を表のとおりに動かす。表は 7 列（刃と腕を別々に決める）
export function aimKeys(n, f, K, t, w) {
  if (w <= 0 || !n.armR || !n.foreR || !n.handR || !n.weaponR) return; w = w * w * (3 - 2 * w); n.armR.getWorldPosition(S); n.handR.getWorldPosition(P);
  const arm = at(K, t, S, null, f.face, 0, 0, 1), blade = at(K, t, S, null, f.face, 0, 0), len = S.distanceTo(n.foreR.getWorldPosition(B)) + B.distanceTo(P);
  T.copy(S).addScaledVector(arm, len * at.reach).lerp(P, 1 - w); solveLeg(n.armR, n.foreR, n.handR, T); point(n, blade, w);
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
// 両手持ち: 空いた手を柄へ添える
export function gripTwo(n, w) { if (w <= 0 || !n.armL || !n.weaponR) return; n.weaponR.localToWorld(E1.set(0, 0, -.10)); reachL(n, E1, w * w * (3 - 2 * w)); }
