// つかみと投げ。原作（スマブラSP）のマルスとルフレのつかみ・投げを、コマごとの画面で見て決めた作り
//  - 投げる側の手が主役。相手は襟元をつかまれ、その手にぶら下がってついてくる（手と体が離れることはない）
//  - 剣士: 襟をつかんで持ち上げ、ひざ蹴り。前 = ひじ打ち、後ろ = 足をかけて背後へ、上 = しゃがんで片手で放る、下 = 頭上から床へ
//  - 魔法使い: 手のひらと光の輪でとらえる。前 = 押し出す、後ろ = 振り返って放る、上 = ひざをついて打ち上げる、下 = 持ち上げて叩きつける
// 位置は投げる人の足もとから [前, 上, 手前]。コマは対戦の計算のコマ
import * as THREE from 'three';
import {GRABS, THROWS} from '../sim/moves.js';
import {solveLeg} from './footlock.js';
import {point} from './aim.js';
import {smooth, chain} from './heavy.js';
const v = () => new THREE.Vector3(), A = v(), B = v(), C = v(), T = v(), W = v(), D2R = Math.PI / 180, cl = THREE.MathUtils.clamp;

// ---- 相手の襟元の通り道: [コマ, 前, 上, 手前, 傾き（度。＋は投げる人から離れるほうへ倒れる）] ----
export const HOLD = [.62, 1.24, .05, -4];
const H0 = [0, ...HOLD];
export const PATH = {
  astral: {
    f: [H0, [4, .50, 1.30, .04, 5], [9, .41, 1.19, .04, -3], [12, .42, 1.18, .04, -3], [15, .60, 1.26, .04, 24]],
    b: [H0, [4, .48, 1.27, .10, 0], [8, .38, 1.16, .34, -20], [12, -.12, 1.13, .50, -52], [16, -.70, 1.20, .16, -82]],
    u: [H0, [4, .52, 1.12, .06, 30], [8, .47, 1.03, .06, 42], [10, .46, 1.24, .06, 52], [13, .27, 1.74, .04, 84]],
    d: [H0, [4, .46, 1.62, .06, 18], [8, .36, 1.76, .10, 30], [10, .37, 1.75, .12, 34], [13, .54, 1.22, .32, 66], [16, .60, .36, .44, 88]],
  },
  elfin: {
    f: [H0, [5, .50, 1.44, .04, 4], [10, .44, 1.46, .04, -2], [15, .74, 1.34, .04, 26]],
    b: [H0, [5, .46, 1.52, .20, -6], [10, .06, 1.66, .26, -46], [16, -.68, 1.38, .08, -84]],
    u: [H0, [4, .52, 1.14, .06, 30], [8, .48, 1.05, .06, 42], [10, .46, 1.28, .06, 54], [13, .27, 1.70, .04, 86]],
    d: [H0, [4, .46, 1.58, .06, 14], [8, .38, 1.70, .10, 22], [10, .39, 1.70, .12, 26], [13, .56, 1.18, .32, 62], [16, .62, .38, .44, 88]],
  },
};
const at = (K, t, e) => smooth(K.map(k => k[0]), K.map(k => k[e]), t);
export function gripAt(char, st, id, t, pc = 0, frame = 0) {
  if (st === 'throw') { const K = PATH[char][id], q = throwClock(char, id, t); return [1, 2, 3, 4].map(e => at(K, q, e)); }
  // つかんでいる間: もがくので少し揺れる。つかみ攻撃のときは、ぐっと引き寄せる
  const e = GRABS[char].pummelGap - pc, k = pc > 0 ? Math.max(0, Math.min(1, e / 2, (12 - e) / 7)) : 0, s = Math.sin(frame * .33), q = Math.exp(-t * .16);
  return [HOLD[0] - .13 * k + .008 * s, HOLD[1] - .05 * k + .03 * Math.sin(Math.min(1, t / 10) * Math.PI) + .010 * Math.sin(frame * .21), HOLD[2], HOLD[3] - 15 * k + 2.4 * s + 12 * q * Math.sin(t * .45)];
}
// 対戦の計算のコマ → 動きのコマ。手を離すまでは、離すコマがぴったり合うように伸び縮みさせる。
// 離したあとは、ふつうの速さで振り抜いて（follow まで）、長い技はその形のまま残り、最後の数コマで構えへ戻る（原作の上投げと同じ）
const REL = {f: [15, 20, 39], b: [16, 22, 43], u: [13, 18, 25], d: [16, 20, 27]};
export function throwClock(char, id, t) {
  const T = THROWS[char][id], [r, fo, end] = REL[id]; if (t <= T.at) return t / T.at * r;
  const e = t - T.at, n = T.total - T.at, m = end - r; if (n <= m) return r + e / n * m;
  const a = fo - r, back = end - fo, wait = n - a - back; return e <= a ? r + e : e <= a + wait ? fo + (e - a) / wait * .6 : fo + .6 + (e - a - wait) / back * (back - .6);
}
// 投げる人の体の向き: 0 = 相手のほう、1 = 真後ろ（カメラの側を通って振り向く）
const TURN = {b: [[0, 0], [4, .10], [8, .42], [12, .78], [16, 1]], d: [[0, 0], [4, .10], [10, .16], [16, .24], [21, .20], [27, 0]]};
export const turnAt = (id, t) => TURN[id] ? smooth(TURN[id].map(k => k[0]), TURN[id].map(k => k[1]), t) : 0;

// ---- 投げる人の体: [コマ, 腰[前後, ひねり], 胸[前後, ひねり], 左脚, 右脚, 腰の移動, 右腕[腕, 開き, ひじ], 武器の向き[前, 上, 手前]] ----
// ひねりの − は左肩が前。つかむ左手をいちばん遠くへ出せて、胸がこちらへ開くので、つかんでいるのがよく見える
const BACK = [42, -30, -44], LOW = [-.78, -.42, .34], STF = [-.42, .86, .26];
const BODY = {
  astral: {
    grab: [[2, [8, 16], [8, 22], [-24, 50], [0, 50], -.05, [6, -22, -60], LOW], [6, [22, -32], [24, -30], [-88, 72], [34, 16], .26, BACK, LOW], [9, [26, -36], [28, -32], [-92, 78], [35, 14], .29, BACK, LOW], [14, [24, -26], [24, -22], [-88, 78], [34, 18], .27, BACK, LOW], [23, [18, -14], [18, -12], [-74, 72], [30, 24], .20, BACK, LOW], [33]],
    hold: [[2, [18, -34], [18, -30], [-82, 72], [32, 20], .18, BACK, LOW], [7, [0, -32], [-3, -30], [-54, 48], [22, 32], .03, BACK, LOW], [11, [5, -30], [2, -30], [-56, 52], [25, 30], .06, BACK, LOW]],
    pummel: [[1, [2, -26], [2, -20], [-10, 20], [-40, 90], .0, BACK, LOW], [2.6, [12, -6], [24, -10], [6, 14], [-104, 100], .10, BACK, LOW], [6, [13, -4], [26, -8], [7, 15], [-106, 96], .11, BACK, LOW], [13, [2, -28], [-2, -26], [-50, 48], [22, 34], .0, BACK, LOW]],
    f: [[2, [0, -30], [0, -26], [-48, 48], [18, 40], -.02, BACK, LOW], [7, [20, -60], [20, -44], [-70, 86], [-24, 96], -.10, [-20, -50, -120], [-.9, .1, .4]], [11, [24, -64], [22, -46], [-76, 94], [-30, 104], -.12, [-24, -52, -128], [-.9, .2, .4]], [15, [24, 34], [20, 34], [33, 22], [-100, 84], .34, [-88, -14, -138], [-.86, -.1, .5]], [20, [28, 40], [24, 38], [34, 18], [-106, 94], .37, [-84, -16, -130], [-.9, -.2, .4]], [27, [24, 34], [20, 32], [33, 22], [-98, 90], .34, [-60, -18, -110], [-.85, -.4, .35]], [39]],
    b: [[2, [4, -28], [4, -26], [-50, 54], [16, 44], .0, BACK, LOW], [7, [20, -14], [16, -16], [-66, 92], [-34, 62], -.02, [20, -40, -50], [.3, -.6, .7]], [11, [26, -8], [20, -20], [-62, 90], [-52, 30], .0, [24, -46, -44], [.1, -.7, .7]], [16, [26, -34], [28, -34], [-78, 74], [35, 24], .24, [40, -40, -30], [-.6, -.6, .4]], [22, [30, -38], [32, -36], [-84, 82], [35, 40], .28, [44, -42, -26], [-.7, -.5, .4]], [30, [24, -26], [24, -24], [-70, 70], [33, 30], .20, BACK, LOW], [43]],
    u: [[2, [14, -26], [10, -22], [-60, 70], [0, 70], .0, BACK, LOW], [7, [36, -22], [28, -20], [-108, 130], [-60, 128], .02, [30, -34, -50], [-.8, -.1, .5]], [9, [34, -20], [26, -20], [-104, 126], [-56, 124], .03, [30, -34, -50], [-.8, -.1, .5]], [13, [-8, -14], [-16, -18], [-6, 6], [10, 6], .05, [34, -36, -30], [-.5, -.8, .3]], [18, [-9, -12], [-18, -14], [-6, 6], [10, 6], .05, [32, -38, -30], [-.5, -.8, .3]], [25]],
    d: [[2, [-2, -26], [-4, -24], [-34, 34], [18, 30], .0, BACK, LOW], [7, [-10, -18], [-16, -16], [-22, 16], [16, 18], -.04, [34, -40, -40], [-.7, -.5, .5]], [10, [-10, -18], [-18, -18], [-22, 18], [16, 20], -.03, [30, -44, -40], [-.7, -.4, .5]], [16, [44, -30], [38, -30], [-114, 116], [-6, 104], .16, [60, -50, -30], [-.6, .75, .3]], [20, [46, -30], [40, -30], [-117, 120], [-8, 108], .16, [62, -52, -28], [-.6, .75, .3]], [27]],
  },
  elfin: {
    // その場のつかみ: 原作のルフレは踏みこまず、立ったまま片手を前へ出すだけ（RobinGrab）。踏みこむのはダッシュつかみ
    grabS: [[2, [0, 10], [0, 16], [-10, 20], [2, 22], -.02, [10, -26, -60], STF], [6, [4, -26], [6, -28], [-34, 30], [18, 16], .08, [30, -34, -56], STF], [9, [5, -30], [7, -30], [-36, 32], [19, 16], .09, [32, -34, -56], STF], [14, [4, -24], [6, -22], [-32, 30], [17, 18], .08, [30, -32, -56], STF], [23, [2, -12], [3, -12], [-22, 24], [12, 18], .04, [20, -28, -58], STF], [33]],
    grab: [[2, [2, 14], [2, 20], [-18, 38], [2, 40], -.05, [10, -26, -60], STF], [6, [14, -32], [16, -32], [-74, 62], [30, 14], .22, [34, -34, -50], STF], [9, [16, -36], [18, -34], [-78, 66], [31, 12], .24, [36, -34, -50], STF], [14, [14, -26], [16, -24], [-74, 66], [30, 16], .22, [34, -32, -50], STF], [23, [10, -14], [12, -12], [-58, 56], [26, 22], .15, [20, -28, -56], STF], [33]],
    hold: [[2, [12, -34], [12, -30], [-70, 62], [28, 18], .16, [30, -34, -50], STF], [7, [0, -30], [-3, -28], [-46, 40], [20, 28], .03, [24, -34, -56], STF], [11, [5, -30], [3, -30], [-50, 44], [23, 26], .07, [22, -34, -56], STF]],
    pummel: [[1, [-4, -34], [-6, -30], [-44, 40], [18, 32], -.03, [30, -40, -70], [-.6, .75, .3]], [2.8, [10, -4], [12, 4], [-52, 52], [26, 22], .08, [-66, -16, -50], [.62, .76, .2]], [6, [11, -2], [13, 6], [-54, 54], [27, 20], .09, [-68, -16, -46], [.66, .72, .2]], [13, [0, -26], [-3, -24], [-42, 40], [20, 28], .0, [22, -34, -56], STF]],
    f: [[2, [-2, -26], [-4, -24], [-40, 38], [18, 28], -.02, [24, -36, -50], STF], [7, [-10, -6], [-14, -2], [-30, 40], [-6, 52], -.12, [44, -56, -60], [-.72, .62, .3]], [10, [-11, -4], [-16, 0], [-30, 44], [-8, 56], -.14, [46, -58, -60], [-.76, .58, .3]], [15, [20, -30], [22, -22], [-96, 78], [34, 14], .32, [-62, -18, -26], [.72, .66, .2]], [21, [23, -32], [25, -22], [-100, 84], [34, 14], .34, [-66, -18, -22], [.76, .62, .2]], [28, [18, -26], [19, -18], [-86, 74], [32, 18], .28, [-30, -24, -40], [.3, .9, .3]], [39]],
    b: [[2, [0, -26], [-2, -24], [-42, 42], [18, 30], .0, [22, -36, -52], STF], [7, [-4, -14], [-10, -14], [-28, 32], [4, 30], .0, [10, -50, -50], [-.2, .9, .4]], [11, [-6, -14], [-16, -18], [-26, 28], [6, 24], .02, [0, -54, -40], [0, .95, .3]], [16, [18, -32], [20, -30], [-78, 66], [33, 18], .24, [34, -46, -34], [-.5, .8, .3]], [22, [22, -36], [24, -32], [-84, 74], [34, 18], .27, [38, -46, -32], [-.55, .78, .3]], [30, [16, -24], [16, -22], [-66, 62], [31, 24], .18, [26, -36, -46], STF], [43]],
    u: [[2, [12, -26], [8, -22], [-56, 66], [0, 66], .0, [24, -36, -50], STF], [7, [34, -22], [26, -20], [-106, 128], [-58, 126], .02, [36, -44, -50], [-.6, .74, .3]], [9, [32, -20], [24, -20], [-102, 124], [-54, 122], .03, [36, -44, -50], [-.6, .74, .3]], [13, [-8, -14], [-16, -18], [-6, 6], [10, 6], .05, [-110, -34, -30], [.12, .98, .2]], [18, [-9, -12], [-18, -14], [-6, 6], [10, 6], .05, [-116, -34, -26], [.12, .98, .2]], [25]],
    d: [[2, [-2, -26], [-4, -24], [-34, 34], [18, 28], .0, [10, -40, -50], STF], [7, [-10, -18], [-16, -16], [-20, 14], [14, 16], -.04, [-90, -44, -30], [-.1, .98, .2]], [10, [-10, -18], [-18, -18], [-20, 16], [14, 18], -.03, [-100, -46, -30], [-.2, .96, .2]], [16, [42, -26], [36, -26], [-112, 114], [-4, 102], .16, [-30, -34, -30], [.6, .7, .3]], [20, [44, -26], [38, -26], [-115, 118], [-6, 106], .16, [-28, -34, -30], [.62, .68, .3]], [27]],
  },
};
const pose = ([, h, b, l, r, m, a]) => ({hips: [h[0], h[1], 0], chest: [b[0], b[1], 0], head: [cl(-(h[0] + b[0]) * .74, -49, 40), cl(-(h[1] + b[1]) * .80, -79, 79), 0],
  armL: [-84, 0, 6], foreL: [-34, 0, 0], armR: [a[0], 0, a[1]], foreR: [a[2], 0, 0], handR: [20, 0, 0], legL: [l[0], 0, 8], shinL: [l[1], 0, 0], legR: [r[0], 0, -8], shinR: [r[1], 0, 0], M: [0, m]});
// 空振りの左手: 引く → 前へ伸ばす → つかみそこねて、こぶしを胸へ引き戻す（原作と同じ）
const MISS = {2: [[24, 0, 26], [-90, 0, 0]], 6: [[-138, 0, 2], [-3, 0, 0]], 9: [[-136, 0, -4], [-8, 0, 0]], 14: [[-92, 0, -14], [-92, 0, 0]], 23: [[-48, 0, 0], [-86, 0, 0]]};
const clip = (c, id) => chain(BODY[c][id].map(k => { if (k.length === 1) return [k[0] / 60, {B: 1}]; const p = pose(k); if (/^grab/.test(id)) { const [a, b] = MISS[k[0]]; p.armL = [a[0] + (c === 'elfin' && k[0] > 2 ? 18 : 0), a[1], a[2]]; p.foreL = b; } return [k[0] / 60, p]; }), /^grab/.test(id) || id === 'pummel' ? .35 : .7, id === 'hold' ? 7 : id === 'f' ? 20 : 0, .7);
// つかまれた体: 襟元を引かれて前かがみになり、足は床に着いたまま（原作は持ち上げない）
const LIMP = {hips: [4, 0, 3], chest: [24, 0, -4], head: [12, 6, 8], armL: [-60, 0, 10], foreL: [-60, 0, 0], armR: [6, 0, -24], foreR: [-34, 0, 0], legR: [-44, 0, -7], shinR: [46, 0, 0], legL: [-20, 0, 8], shinL: [52, 0, 0]};
export const GRAPPLE_POSE = c => ({...(BODY[c].grabS ? {grabS: {K: clip(c, 'grabS')}} : {}), grabK: {K: clip(c, 'grab')}, holdP: {K: clip(c, 'hold')}, pummelK: {K: clip(c, 'pummel')}, throwF: {K: clip(c, 'f')}, throwB: {K: clip(c, 'b')}, throwU: {K: clip(c, 'u')}, throwD: {K: clip(c, 'd')}, heldP: LIMP,
  // 投げられている体: 腕と脚が、動きに遅れてなびく
  thrownP: {hips: [-6, 0, 0], chest: [-16, 0, 6], head: [16, 0, 8], armL: [-70, 0, 34], foreL: [-34, 0, 0], armR: [-40, 0, -48], foreR: [-30, 0, 0], legR: [-30, 0, -10], shinR: [46, 0, 0], legL: [10, 0, 10], shinL: [30, 0, 0]}});
// 武器の向き
export function weaponDir(c, id, t, face, out) { const K = BODY[c][id].filter(k => k.length > 1); return out.set(at(K.map(k => [k[0], k[7][0]]), t, 1) * face, at(K.map(k => [k[0], k[7][1]]), t, 1), at(K.map(k => [k[0], k[7][2]]), t, 1)).normalize(); }
// つかみの出し方（その場・ダッシュ・振り向き・ガード）で発生が違うぶん、動きの時計を合わせる
export function grabClock(f) { const g = GRABS[f.char][f.dk || 'stand']; return f.t <= g.f0 ? f.t / g.f0 * 6 : 6 + (f.t - g.f0) / (g.total - g.f0) * 27; }

// 襟元の場所（首のつけ根の前）
export function collar(n, face, out) { n.up.getWorldPosition(out); n.head.getWorldPosition(C); return out.lerp(C, .30).addScaledVector(W.set(face, 0, 0), .07); }
const PARTS = ['footR', 'footL', 'shinR', 'shinL', 'hips', 'chest', 'head', 'handR', 'handL'];
// 全員の姿勢が決まったあとに、つかんだ手と相手の襟元をぴったり合わせる
export function join(av, vv, fa, fv, state, dt) {
  const n = av.k.nodes, m = vv.k.nodes, S = fa.face, g = vv.g; if (!n.handL || !m.up || !g.visible) return;
  const id = fa.st === 'throw' ? fa.dk.slice(1) : '', G = gripAt(fa.char, fa.st, id, fa.t, fa.pc, state.frame), base = fa.y / 1000;
  // 相手の体を、襟元が手の場所に来るように置く。つかんだ直後は、手元へぐいっと引き寄せる
  g.updateMatrixWorld(true); collar(m, fv.face, A); T.set(fa.x / 1000 + G[0] * S, base + G[1], G[2]).sub(A).add(g.position);
  const k = fa.st === 'hold' && fa.t < 5 ? Math.min(1, .28 + fa.t * .16) : 1; if (!vv.jp || k === 1) (vv.jp || (vv.jp = v())).copy(T); else vv.jp.lerp(T, dt > 0 ? k : 0); g.position.copy(vv.jp); g.updateMatrixWorld(true);
  // 腕の長さより遠くへは置かない（届かない分は、相手を手元へ寄せる）
  n.armL.getWorldPosition(A); n.foreL.getWorldPosition(B); n.handL.getWorldPosition(C); const L = (A.distanceTo(B) + B.distanceTo(C)) * .985; collar(m, fv.face, B); B.sub(A); const far = B.length() - L;
  if (far > 0 && k === 1) { g.position.addScaledVector(B.normalize(), -far); g.updateMatrixWorld(true); }
  if (fa.ground) { let lo = 9; for (const p of PARTS) if (m[p]) lo = Math.min(lo, m[p].getWorldPosition(B).y - (/head|chest|hips/.test(p) ? .10 : .05)); // 原作のつかみは持ち上げない: 足は床に着いたまま。投げに入ったら、はじめの 5 コマで離れる
    const w = id ? Math.max(0, 1 - fa.t / 5) : 1, up = lo < base ? base - lo : -(lo - base) * w; if (up) { g.position.y += up; vv.jp.y = g.position.y; g.updateMatrixWorld(true); } }
  m.hips.getWorldPosition(B); vv.tag.position.x = B.x; vv.release(fv);
  // 手を襟元へ
  collar(m, fv.face, A); av.gripP = (av.gripP || v()).copy(A); if (av.halo) { m.chest.getWorldPosition(av.halo.position); av.halo.rotation.z = vv.roll; } reach(n, 'L', A, Math.min(1, av.rw * 1.5));
  // つかまれた側は、その手首を必死につかむ
  if (fa.st === 'hold' || fa.t < THROWS[fa.char][id].at * .6) { n.foreL.getWorldPosition(A); n.handL.getWorldPosition(B); A.lerp(B, .62); A.y -= .03; reach(m, 'L', A, fa.st === 'hold' ? Math.min(1, fa.t / 8) : 1 - fa.t / (THROWS[fa.char][id].at * .6)); }
}
// 体のいちばん低い所を、床に着ける（寝た姿勢から転がって起きる間、宙に浮かないように）
export function settle(n, g, floor) { let lo = 9; for (const p of PARTS) if (n[p]) lo = Math.min(lo, n[p].getWorldPosition(B).y - (/head|chest|hips/.test(p) ? .10 : .05)); if (lo < 9 && lo !== floor) { g.position.y += floor - lo; g.updateMatrixWorld(true); } }
function reach(n, S, p, w) { if (w <= 0) return; const h = n['hand' + S]; h.getWorldPosition(B); W.copy(p).lerp(B, 1 - w); solveLeg(n['arm' + S], n['fore' + S], h, W); h.updateMatrixWorld(true); }
// つかまれた人の武器は、力の抜けた手からだらりと下がる
export function dangle(n, face, w) { if (w > 0 && n.weaponR && n.handR) point(n, W.set(-face * .42, -.86, .34).normalize(), w); }

// 魔法の輪: 相手の体を囲んで回る光の帯。つかんだ瞬間に大きく開いてから締まる
export function makeHalo() {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.visible = false; g.rings = [0, 1].map(i => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {t: {value: 0}, a: {value: 0}, s: {value: i ? -1 : 1}, hit: {value: 0}},
    vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,a,s,hit;float bd(float r,float c,float w){return 1.-smoothstep(w*.6,w,abs(r-c));}
      void main(){float r=length(p),q=atan(p.y,p.x)+t*2.2*s,o=bd(r,.94,.030)+bd(r,.74,.018)*.9;float n=fract(q/6.28318*14.),k=floor(q/6.28318*14.),ru=bd(r,.84,.075)*step(.18,n)*step(n,.18+.30+.34*fract(sin(k*7.3)*31.));o=max(o,ru*.85);
      float band=smoothstep(.70,.76,r)*(1.-smoothstep(.92,.97,r));vec3 c=mix(vec3(.10,.50,.34),vec3(.93,1.,.78),clamp(o,0.,1.));c=mix(c,vec3(1.),hit*.6);float al=clamp(max(o,band*.50),0.,1.)*a;if(al<.01)discard;gl_FragColor=vec4(c,al);}`})); m.renderOrder = 6; g.add(m); return m; }); return g;
}
export function haloUpdate(h, on, dt, hit) {
  h.w = cl((h.w || 0) + (on ? 7 : -7) * dt, 0, 1); h.visible = h.w > .01; if (!h.visible) return; h.t = (h.t || 0) + dt;
  const u = h.w * h.w * (3 - 2 * h.w), s = on ? .50 + .5 * (1 - u) : .56 + .9 * (1 - u); h.rings.forEach((m, i) => { m.scale.setScalar(s * (i ? .80 : 1)); m.position.y = i ? -.30 : .06; m.rotation.set(i ? -.22 : .30, 0, i ? .16 : -.20); m.material.uniforms.t.value = h.t; m.material.uniforms.a.value = u; m.material.uniforms.hit.value = hit; });
}
