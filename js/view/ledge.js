// 崖つかまりと崖上がり: 手を本当に台の角へかけ、そこを支えに体を引き上げ、ひざをかけて上がる
// 位置は台の角からの距離 [前へ, 上へ]。u は上がる動きの進み（0〜1）
import * as THREE from 'three';
import {STAGES} from '../sim/stage.js';
import {solveLeg} from './footlock.js';
import {point} from './aim.js';
import {smooth} from './heavy.js';
const v = () => new THREE.Vector3(), T = v(), P = v(), D = v(), sm = THREE.MathUtils.smoothstep, ATK = 13, VAULT = 12, SPRING = 19;   // SPRING: 攻撃上がりで、宙返りから着地するコマ
// 台の手前の角につかまる（まん中だと、腕が台の石に隠れて見えない）。上がりながら、まん中へ戻る
const FRONT = 1.52, depth = L => FRONT * (L.u === 0 ? Math.min(1, (L.t + 1) / 5) : 1 - sm(L.u, .58, 1));

// 体の通り道（足もとの位置）: 一度沈んで反動をつけ → 腕で引き上げ → 胸を台に乗せ → ひざをかけ → 立ちながら前へ
const PATH = [[0, -.24, -1.78], [.12, -.29, -1.86], [.38, -.25, -1.02], [.54, -.14, -.52], [.72, .12, -.06], [.86, .36, 0], [1, .50, 0]];
const path = (u, e) => smooth(PATH.map(k => k[0]), PATH.map(k => k[e]), u);
const deg = (h, c, n, r, l, aR = [6, 0, -16], fR = [-24, 0, 0]) => ({hips: h, chest: c, head: n, legR: [r[0], 0, -6], shinR: [r[1], 0, 0], legL: [l[0], 0, 6], shinL: [l[1], 0, 0], armR: aR, foreR: fR, handR: [20, 0, 0], armL: [-150, 0, 8], foreL: [-30, 0, 0]});
export const LEDGE_POSE = {
  // ぶら下がり: 片手に体重がかかって肩が上がり、体は斜めに流れる。脚は力を抜いて前後にずれる
  hang: deg([-3, 6, 5], [-4, 10, -8], [-26, -8, 4], [-20, 42], [8, 20]),
  climbK: {K: [[.12, deg([8, 4, 4], [6, 8, -6], [-26, -8, 2], [-44, 76], [-22, 60])], [.38, deg([8, -8, 2], [8, -10, 4], [-28, 10, 0], [-84, 104], [4, 36], [-70, 0, -10], [-90, 0, 0])], [.54, deg([34, -10, 0], [28, -8, 4], [-46, 14, 0], [-116, 122], [2, 24], [-50, 0, -16], [-80, 0, 0])],
    [.72, deg([40, 6, 0], [28, 6, -3], [-46, -8, 0], [-104, 122], [-52, 112], [-10, 0, -24], [-50, 0, 0])], [.86, deg([22, 2, 0], [18, 4, 0], [-28, -4, 0], [-54, 78], [-62, 74], [4, 0, -20], [-40, 0, 0])], [1, {B: 1}]]},
};
// いまの崖の動きを調べる。null なら崖とは関係ない
export function ledgeAt(f, state, from) {
  if (!state) return null; const G = STAGES[state.stageId].ground, S = f.face === 1 ? 1 : -1, ex = (S === 1 ? G.x0 : G.x1) / 1000, gy = G.y / 1000;
  if (f.st === 'ledge') return {u: 0, t: f.t, ex, gy, S};
  // アストラルは、その場上がりも攻撃上がりも、手をついて前へ宙返りする。from0 コマ目までは引き上げ、そのあとは体ごとの動き（body.js の ledgeS）
  const hop = (t, a, b, k, c) => t <= a ? {u: t / a * .60, t, ex, gy, S} : {roll: true, f: {...f, st: 'getup', dk: 'spring', move: '', t: 12 + (t - a) * k, lag: 32, ground: true, y: G.y, x: (ex + S * (.14 + (c - .14) * Math.min(1, (t - a) / (b - a)))) * 1000, inv: f.inv}};
  if (f.char === 'astral') { if (f.st === 'getup' && f.dk === 'up') return hop(f.t, 12, 28.5, 20 / 22, .50); if (from && f.st === 'attack' && f.move === 'getupatk' && f.t <= SPRING) return hop(f.t, 8, SPRING, (27 - 12) / (SPRING - 8), .60); }
  // 回避上がり（ledgerolls/Marth・Robin の GIF）: 立ち上がらない。腕で引き上げた勢いのまま、床すれすれで前転 → しゃがんだ低い姿勢で少し止まり、ゆっくり立つ（body.js の ledgeV）
  if (f.st === 'getup' && f.dk === 'roll') return f.t <= VAULT ? {u: f.t / VAULT * .60, t: f.t, ex, gy, S} : {roll: true, f: {...f, dk: 'vault', lag: f.lag, ground: true, y: G.y, x: (ex + S * (.14 + 1.86 * sm(f.t, VAULT - 4, 37))) * 1000}};
  if (f.st === 'getup') return {u: f.t / f.lag, t: f.t, ex, gy, S};
  if (from && f.st === 'attack' && f.move === 'getupatk' && f.t <= ATK) return {u: f.t / ATK * .76, t: f.t, ex, gy, S, atk: true};
  return null;
}
// 足もとの位置を決める。つかまった直後は、勢いで振られて、だんだん収まる
export function ledgeRoot(L, out) {
  let x = path(L.u, 1), y = path(L.u, 2), r = 0; if (L.u === 0) { const e = Math.exp(-L.t * .055), s = Math.sin(L.t * .21); x += -.16 * s * e - .012 * Math.sin(L.t * .05); y += -.09 * Math.sin(Math.min(1, L.t / 9) * Math.PI) * e; r = .20 * s * e + .015 * Math.sin(L.t * .05); }
  out.set(L.ex + L.S * x, L.gy + y, depth(L)); return r * L.S;
}
// 手と足を、台の決まった場所へ着ける
const SWAY = .8;
export function ledgeGrip(n, L, two = false, hang = false) {
  const z0 = depth(L), at = (x, y, z) => T.set(L.ex + L.S * x, L.gy + y, z0 + z * L.S), put = (a, b, h, t, w) => { if (w <= 0) return; h.getWorldPosition(P); solveLeg(a, b, h, t.lerp(P, 1 - w)); };
  put(n.armL, n.foreL, n.handL, at(.055, .035, -.13), 1 - sm(L.u, .60, .74));
  // エルフィン（原作のルフレ）: 両手でつかまり、ときどき両足を後ろへぶらっと振る。杖は右手に持ったまま、台の上へ寝かせる
  if (two && hang) { const q = Math.max(0, Math.min(1, ((L.t + 44) % 64 - 8) / 46)), k = Math.sin(q * Math.PI) ** 2 * Math.min(1, L.t / 30); for (const S of 'RL') { n['leg' + S].rotateX(SWAY * k * (S === 'R' ? 1 : .8)); n['shin' + S].rotateX(SWAY * .8 * k); n['leg' + S].updateMatrixWorld(true); } }
  const w = (two ? (hang ? sm(L.t / 6, 0, 1) : 1) : sm(L.u, .10, .26)) * (1 - sm(L.u, .64, .78)); if (w > 0) { put(n.armR, n.foreR, n.handR, at(.13, .06, .17), w); point(n, D.set(L.S, .10, .34 * L.S).normalize(), w); } else if (L.u < .1) point(n, D.set(-.22 * L.S, -1, .16).normalize(), 1);
  const foot = (S, x, z, k) => { if (k <= 0) return; const F = n['foot' + S], q = F.getWorldQuaternion(new THREE.Quaternion()); put(n['leg' + S], n['shin' + S], F, at(x, .09, z), k); F.quaternion.copy(F.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); F.updateMatrixWorld(true); };
  foot('R', .22, .10, sm(L.u, .42, .56) * (1 - sm(L.u, .88, 1)));
}
