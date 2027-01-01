// 立ち姿と、立っている間の仕草。本人の注文（2027-01-01）で、原作の写しをやめてオリジナルにした
//   アストラル: 半身で腰を落とし、剣を前へ斜めに構える。体重は後ろ足。ひざで小さくはずみ、剣先がゆっくり円をえがく
//   エルフィン: 片足に体重をあずけ、杖を肩に軽くかつぐ。空いた手は前で軽く浮かせ、体がゆらゆら揺れる
// 固まって見えないよう、腰の上下と揺れ（alive）を足より上だけに入れ、足は FootPlant が床に留める
import * as THREE from 'three';
import {point} from './aim.js';
const T = new THREE.Vector3();
const J = (hips, chest, head, armR, foreR, armL, foreL, legL, shinL, legR, shinR) => ({hips, chest, head, armR, foreR, armL, foreL, legL: [legL, 0, 7], shinL: [shinL, 0, 0], legR: [legR, 0, -8], shinR: [shinR, 0, 0]});
const A0 = J([8, -40, 0], [5, -8, 0], [-10, 42, 0], [16, 0, -22], [-46, 0, 0], [22, 0, 28], [-62, 0, 0], -48, 52, 8, 48);
const E0 = J([2, -34, -4], [-4, -6, 5], [0, 36, 3], [-44, 0, -12], [-84, 0, 0], [-18, 0, 30], [-66, 0, 0], -30, 30, 2, 16);
export const STAND = {astral: {...A0, handR: [20, 0, 0]}, elfin: {...E0}};
const mix = (b, o) => ({...b, ...o});
const FID = {
  astral: {
    fidA: [[.30, mix(A0, {chest: [-7, -8, 3], head: [6, 34, 6], armL: [-104, 0, -6], foreL: [-126, 0, 0]})], [.62, mix(A0, {hips: [-1, -30, 0], chest: [-10, -4, 4], head: [-8, 30, 9], armL: [-126, 0, 8], foreL: [-104, 0, 0]})], [.95, mix(A0, {hips: [-1, -30, 0], chest: [-9, -2, 3], head: [-10, 28, 5], armL: [-104, 0, 44], foreL: [-62, 0, 0]})], [1.30, mix(A0, {chest: [-5, -8, 1], head: [-2, 38, 1], armL: [-46, 0, 40], foreL: [-40, 0, 0]})], [1.70, A0], [1.95, {B: 1}]],
    fidB: [[.36, mix(A0, {chest: [2, -8, 0], head: [12, 34, 0], armL: [-44, 0, -10], foreL: [-116, 0, 0]})], [.70, mix(A0, {chest: [5, -6, 0], head: [24, 28, 2], armL: [-48, 0, -16], foreL: [-124, 0, 0]})], [1.35, mix(A0, {chest: [3, -6, 0], head: [23, 28, 2], armL: [-47, 0, -16], foreL: [-123, 0, 0]})], [1.75, mix(A0, {chest: [-4, -10, 0], head: [0, 38, 0], armL: [-22, 0, 20], foreL: [-62, 0, 0]})], [2.05, A0], [2.3, {B: 1}]],
  },
  elfin: {
    fidA: [[.40, mix(E0, {chest: [-7, -10, 0], head: [-12, 32, 0], armR: [14, 0, -56], foreR: [-84, 0, 0], armL: [-6, 0, 30], foreL: [-34, 0, 0]})], [.85, mix(E0, {hips: [-2, -30, 0], chest: [-10, -10, 0], head: [-20, 32, 0], armR: [6, 0, -66], foreR: [-86, 0, 0], armL: [-14, 0, 40], foreL: [-40, 0, 0]})], [1.55, mix(E0, {hips: [-2, -30, 0], chest: [-10, -10, 0], head: [-21, 32, 0], armR: [5, 0, -67], foreR: [-86, 0, 0], armL: [-15, 0, 41], foreL: [-41, 0, 0]})], [2.05, mix(E0, {chest: [2, -10, 0], head: [10, 34, 0], armL: [0, 0, 24], foreL: [-28, 0, 0]})], [2.45, E0], [2.7, {B: 1}]],
    fidB: [[.40, mix(E0, {hips: [1, -30, 3], chest: [0, -8, 3], head: [6, 22, 10], armR: [22, 0, -50], armL: [-34, 0, 26], foreL: [-52, 0, 0]})], [.80, mix(E0, {hips: [1, -30, 4], chest: [-2, -8, 4], head: [6, 14, 15], armR: [24, 0, -52], armL: [-52, 0, 34], foreL: [-34, 0, 0]})], [1.50, mix(E0, {hips: [1, -30, 4], chest: [-2, -8, 4], head: [6, 14, 14], armR: [24, 0, -52], armL: [-50, 0, 34], foreL: [-35, 0, 0]})], [2.0, mix(E0, {hips: [1, -30, 1], head: [2, 32, 3], armL: [-10, 0, 22], foreL: [-34, 0, 0]})], [2.4, E0], [2.65, {B: 1}]],
  },
};
export const FIDGET_POSE = c => ({fidA: {raw: 1, K: FID[c].fidA}, fidB: {raw: 1, K: FID[c].fidB}});
export const FID_LEN = {astral: {fidA: 1.95, fidB: 2.3}, elfin: {fidA: 2.7, fidB: 2.65}};
// 武器の向き [前へ, 上へ, 奥行き]
const AIM = {astral: {idle: [.90, .24, .36], walk: [.70, -.62, .34]}, elfin: {idle: [-.78, .54, .32], walk: [.16, .98, .06]}};
export function aimStand(n, c, what, face, w) { if (w <= 0) return; const q = AIM[c][what]; point(n, T.set(q[0] * face, q[1], q[2] * face).normalize(), w * w * (3 - 2 * w)); }
// 立ったまま動かずにいると、ときどき仕草をする。2 種類を交互に
export class Idler {
  constructor(slot) { this.wait = 4 + slot * 1.3; this.t = 0; this.which = slot % 2; this.now = ''; }
  update(still, dt, c) {
    if (!still) { this.t = 0; this.now = ''; this.wait = 4 + this.which * 1.1; return ''; } this.t += dt;
    if (this.now) { if (this.t >= FID_LEN[c][this.now]) { this.now = ''; this.t = 0; this.wait = 6 + this.which * 2.3; } return this.now; }
    if (this.t >= this.wait) { this.now = this.which ? 'fidB' : 'fidA'; this.which ^= 1; this.t = 0; } return this.now;
  }
}
// 歩きの上半身: アイクの歩き（少し前へかがみ、剣は低く前へ）/ 杖を立てたまま背すじを伸ばして歩く
export const WALK_POSE = c => ({walkS: c === 'astral'
  ? J([9, 0, 0], [9, 0, 0], [-15, 0, 0], [6, 0, -18], [-30, 0, 0], [-6, 0, 16], [-58, 0, 0], -6, 14, -6, 14)
  : J([5, -14, 0], [4, -10, 0], [-7, 18, 0], [24, 0, -44], [-78, 0, 0], [2, 0, 16], [-34, 0, 0], -6, 14, -6, 14)});
// 立っている間の動き。T: 秒、on: 効き具合 0〜1。腰 → 胸 → 頭 → 腕 → 手 と、少しずつ遅れて伝わる
const D = Math.PI / 180, TAU = Math.PI * 2;
export function alive(n, c, T, on) {
  const G = D * on * 1.5;
  const go = (k, x, y, z) => { const o = n[k]; if (o) { o.rotateX(x * G); o.rotateY(y * G); o.rotateZ(z * G); } }, no = (d, k) => (Math.sin((T - d) * .83 + k) + Math.sin((T - d) * 1.37 + k * 2.3) * .7 + Math.sin((T - d) * 2.11 + k * 4.1) * .4) / 2.1;
  if (c === 'astral') {
    // 1.25 秒で 1 回はずみ、2 回で体重が前後に 1 往復する
    const b = d => Math.sin((T - d) * TAU / 1.25), w = d => Math.sin((T - d) * TAU / 2.5);
    n.hips.position.y -= (.032 + .030 * b(0)) * on; n.hips.position.z += .034 * w(0) * on;
    go('hips', 1.2 * b(.02), 2.4 * w(.05) + .8 * no(0, 2), 1.4 * w(.1)); go('chest', 2.4 * b(.14), -2.6 * w(.16), -1.6 * w(.18) + .8 * no(.1, 3)); go('head', -2.6 * b(.24), 1.6 * w(.3) + 1.6 * no(.3, 5), 1.0 * no(.28, 6));
    go('armR', 3.0 * b(.22), 0, 1.6 * w(.26)); go('foreR', -4.0 * b(.32), 0, 0); go('handR', 2.5 * b(.42), 3.0 * w(.4), 0); go('armL', 3.5 * b(.26) + 1.5 * no(.2, 7), 0, -2.0 * w(.24)); go('foreL', -4.5 * b(.38) + 2 * no(.42, 8), 0, 0);
  } else {
    // 3.1 秒でゆっくり左右へ揺れる。息を吸うと、胸と杖が少し上がる
    const w = d => Math.sin((T - d) * TAU / 3.1), b = d => Math.sin((T - d) * TAU / 1.55 + .6);
    n.hips.position.y -= (.020 + .018 * b(0)) * on; n.hips.position.x += .034 * w(0) * on;
    go('hips', .8 * b(0), 2.8 * w(.08), 2.6 * w(0)); go('chest', -2.0 * b(.14), -2.2 * w(.24), -3.4 * w(.16)); go('head', 1.6 * b(.3), 1.8 * no(.3, 5), 2.6 * w(.42) + 1.0 * no(.28, 6));
    go('armR', -1.8 * b(.2), 0, 1.8 * w(.3)); go('foreR', 2.2 * b(.32), 0, 0); go('armL', -4.0 * b(.24) + 2 * no(.2, 7), 0, 4.0 * w(.34)); go('foreL', 5.0 * b(.38) + 3 * no(.42, 8), 0, 3.0 * w(.5)); go('handL', 5.0 * b(.52), 0, 4.0 * w(.6));
  }
}
