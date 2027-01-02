// 立ち姿と、立っている間の仕草。本人の注文（2027-01-01）で、原作の写しをやめてオリジナルにした
//   アストラル: 半身で腰を落とし、剣を前へ斜めに構える。体重は後ろ足。ひざで小さくはずみ、剣先がゆっくり円をえがく
//   エルフィン: 片足に体重をあずけ、杖を肩に軽くかつぐ。空いた手は前で軽く浮かせ、体がゆらゆら揺れる
// 固まって見えないよう、腰の上下と揺れ（alive）を足より上だけに入れ、足は FootPlant が床に留める
import * as THREE from 'three';
import {point} from './aim.js';
import {flow} from './heavy.js';
const T = new THREE.Vector3();
const J = (hips, chest, head, armR, foreR, armL, foreL, legL, shinL, legR, shinR) => ({hips, chest, head, armR, foreR, armL, foreL, legL: [legL, 0, 7], shinL: [shinL, 0, 0], legR: [legR, 0, -8], shinR: [shinR, 0, 0]});
const A0 = J([5, -44, 4], [8, -2, -6], [-12, 40, 5], [10, 0, -26], [-40, 0, 0], [8, 0, 30], [-50, 0, 0], -46, 46, 10, 40);
const E0 = J([2, -30, -7], [-3, -6, 9], [0, 34, 4], [2, 0, -30], [-72, 0, 0], [10, 0, 15], [-38, 0, -8], -26, 28, 2, 14);
export const STAND = {astral: {...A0, handR: [20, 0, 0]}, elfin: {...E0}};
const mix = (b, o) => ({...b, ...o});
// 杖を握る位置と回り（立ちの基本の形と同じ値）。書かないと、仕草のたびに杖が手の中ですべって上がる
const GR = {G: -.44, R: -53};
const FID = {
  astral: {
    fidA: [[.02, A0], [.30, mix(A0, {chest: [-7, -8, 3], head: [6, 34, 6], armL: [-104, 0, -6], foreL: [-126, 0, 0]})], [.62, mix(A0, {hips: [-1, -30, 0], chest: [-10, -4, 4], head: [-8, 30, 9], armL: [-126, 0, 8], foreL: [-104, 0, 0]})], [.95, mix(A0, {hips: [-1, -30, 0], chest: [-9, -2, 3], head: [-10, 28, 5], armL: [-104, 0, 44], foreL: [-62, 0, 0]})], [1.30, mix(A0, {chest: [-5, -8, 1], head: [-2, 38, 1], armL: [-46, 0, 40], foreL: [-40, 0, 0]})], [1.70, A0], [1.95, {B: 1}]],
    fidB: [[.02, A0], [.36, mix(A0, {chest: [2, -8, 0], head: [12, 34, 0], armL: [-44, 0, -10], foreL: [-116, 0, 0]})], [.70, mix(A0, {chest: [5, -6, 0], head: [24, 28, 2], armL: [-48, 0, -16], foreL: [-124, 0, 0]})], [1.35, mix(A0, {chest: [3, -6, 0], head: [23, 28, 2], armL: [-47, 0, -16], foreL: [-123, 0, 0]})], [1.75, mix(A0, {chest: [-4, -10, 0], head: [0, 38, 0], armL: [-22, 0, 20], foreL: [-62, 0, 0]})], [2.05, A0], [2.3, {B: 1}]],
  },
  elfin: {
    // 帽子のつばを直す: 少し首をすくめてから手を上げ、つばを押さえて前へ傾け、払うように下ろす
    fidA: [[.02, mix(E0, GR)], [.20, mix(E0, {...GR, chest: [3, -8, 7], head: [5, 34, 2], armL: [18, 0, 18], foreL: [-52, 0, -8]})], [.52, mix(E0, {...GR, hips: [1, -28, -6], chest: [-5, -10, 6], head: [6, 30, 6], armL: [-112, 0, 30], foreL: [-104, 0, 0]})], [.82, mix(E0, {...GR, hips: [1, -28, -6], chest: [-3, -10, 5], head: [16, 26, 7], armL: [-116, 0, 24], foreL: [-112, 0, 0]})], [1.18, mix(E0, {...GR, hips: [1, -28, -6], chest: [-5, -9, 6], head: [4, 30, 5], armL: [-112, 0, 26], foreL: [-108, 0, 0]})], [1.55, mix(E0, {...GR, chest: [-4, -5, 8], head: [-4, 36, 3], armL: [-40, 0, 40], foreL: [-46, 0, 0]})], [1.95, mix(E0, {...GR, armL: [16, 0, 12], foreL: [-28, 0, -6]})], [2.45, mix(E0, GR)], [2.7, {B: 1, R: GR.R}]],
    // 体重を反対の足へ移して、首をかしげながら、あたりを見る
    fidB: [[.02, mix(E0, GR)], [.35, mix(E0, {...GR, hips: [3, -30, 1], chest: [1, -8, 1], head: [6, 24, 1], armL: [2, 0, 20]})], [.80, mix(E0, {...GR, hips: [2, -24, 7], chest: [-3, -10, -8], head: [-4, 2, -7], armL: [14, 0, 24], foreL: [-46, 0, -8], armR: [4, 0, -24]})], [1.30, mix(E0, {...GR, hips: [2, -24, 7], chest: [-4, -12, -8], head: [-7, -8, -10], armL: [12, 0, 26], foreL: [-52, 0, -8], armR: [4, 0, -24]})], [1.75, mix(E0, {...GR, hips: [3, -28, 1], chest: [0, -8, 1], head: [3, 20, -1], armL: [8, 0, 18]})], [2.35, mix(E0, GR)], [2.65, {B: 1, R: GR.R}]],
  },
};
export const FIDGET_POSE = c => ({fidA: {raw: 1, K: flow(FID[c].fidA, 1.5)}, fidB: {raw: 1, K: flow(FID[c].fidB, 1.5)}});
export const FID_LEN = {astral: {fidA: 1.95, fidB: 2.3}, elfin: {fidA: 2.7, fidB: 2.65}};
// 武器の向き [前へ, 上へ, 奥行き]
const AIM = {astral: {idle: [.88, -.16, .40], walk: [.70, -.62, .34]}, elfin: {idle: [-.52, .82, .24], walk: [.16, .98, .06]}};
// t: 立っている秒数。武器の先は手より遅れて、少し大きく円をえがく。歩きでは、足の 1 歩ごとに先が下がって上がる（ph: 足の回り具合）
export function aimStand(n, c, what, face, w, t = 0, ph = 0) {
  if (w <= 0) return; const q = AIM[c][what], a = c === 'astral'; let y = 0, z = 0;
  if (what === 'idle') { const b = bob(c, t - .50), v = sway(c, t - .55), m = noise(t - .3, 11); y = a ? .085 * b + .05 * m : .030 * b + .02 * m; z = a ? .10 * v + .05 * noise(t, 13) : .05 * v; }
  else { const p = ph * TAU * 2; y = (a ? .060 : .012) * Math.sin(p - 1.1); z = (a ? .050 : .035) * Math.sin(p / 2 - .8); }
  point(n, T.set((q[0] + (what === 'walk' && !a ? .05 * Math.sin(ph * TAU * 2 - .6) : 0)) * face, q[1] + y, (q[2] + z) * face).normalize(), w * w * (3 - 2 * w));
}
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
// 立っている間の動き。T: 秒、on: 効き具合 0〜1
// 前は体じゅうが同じ幅・同じ拍で上下し、武器の向きは止まっていたので、固く見えた（測ると腰も胸も頭も手も ±40mm）。人の立ち姿にするために:
//   ・拍は一定にしない（TIME で少し伸び縮みする）。沈むときは速く、浮くときはゆっくり（bob）
//   ・体重は片足に乗せて、しばらく保ってから移す（sway）
//   ・腰と肩は逆へひねり、頭は打ち消して相手を見つづける。腕 → ひじ → 手 → 武器の先と、遅れるほど大きく振れる
const D = Math.PI / 180, TAU = Math.PI * 2;
const TIME = t => t + .16 * Math.sin(t * .71) + .09 * Math.sin(t * 1.27 + 2);
const noise = (t, k) => (Math.sin(t * .83 + k) + Math.sin(t * 1.37 + k * 2.3) * .7 + Math.sin(t * 2.11 + k * 4.1) * .4) / 2.1;
const BEAT = {astral: [1.35, 5.3], elfin: [2.05, 6.4]};   // はずみ・体重の移しかえの長さ（秒）
export const bob = (c, t) => { const a = TIME(t) * TAU / BEAT[c][0]; return Math.sin(a + .45 * Math.sin(a + .6)) * (1 + .22 * noise(t * .6, 9)); };
export const sway = (c, t) => { const x = Math.sin(TIME(t) * TAU / BEAT[c][1]); return Math.tanh(2.1 * x) / .9705; };
export function alive(n, c, T, on) {
  const G = D * on, b = d => bob(c, T - d), w = d => sway(c, T - d), no = (d, k) => noise(T - d, k);
  const go = (k, x, y, z) => { const o = n[k]; if (o) { o.rotateX(x * G); o.rotateY(y * G); o.rotateZ(z * G); } }, w0 = w(0), move = 1 - w0 * w0;   // move: 体重を移している途中ほど 1
  if (c === 'astral') {
    n.hips.position.y -= (.040 + .011 * b(0) + .018 * move) * on; n.hips.position.z += .050 * w0 * on;
    go('hips', 1.6 * b(.03) + 1.5 * w(.05), 5.5 * w(.06) + 1.2 * no(0, 2), 3.2 * w(.08)); go('chest', 3.2 * b(.17) - 2.0 * w(.2), -8.0 * w(.24) + 1.5 * no(.1, 1), -4.8 * w(.20) + 1.2 * no(.1, 3)); go('head', -4.4 * b(.13) + 2.0 * no(.3, 5), 3.0 * w(.14) + 2.6 * no(.3, 6), 1.8 * w(.34) + 1.6 * no(.28, 7));
    go('armR', 5.0 * b(.27) + 2.0 * w(.3), 0, 3.5 * w(.32)); go('foreR', -7.0 * b(.40) + 1.5 * no(.3, 4), 0, 0); go('armL', 6.5 * b(.29) - 5.0 * w(.34) + 2.5 * no(.2, 7), 0, -4.0 * w(.30)); go('foreL', -9.5 * b(.43) + 3.5 * no(.42, 8), 0, 0); go('handL', 9.0 * b(.56) + 4 * no(.5, 3), 0, 5.0 * w(.5));
  } else {
    n.hips.position.y -= (.022 + .011 * b(0) + .016 * move) * on; n.hips.position.x += .034 * w0 * on;
    go('hips', .9 * b(0), 4.0 * w(.08), 4.2 * w(0)); go('chest', -2.6 * b(.16), -5.0 * w(.26) + 1.4 * no(.1, 1), -6.0 * w(.18)); go('head', 2.4 * b(.30) + 1.6 * no(.3, 5), 3.4 * no(.3, 6), 3.6 * w(.44) + 1.8 * no(.28, 7));
    go('armR', -2.4 * b(.22), 0, 2.4 * w(.32)); go('foreR', 2.6 * b(.34), 0, 0); go('armL', -6.5 * b(.28) + 4.0 * no(.2, 7), 0, 5.5 * w(.38)); go('foreL', 9.0 * b(.42) + 5.0 * no(.42, 8), 0, 4.0 * w(.52)); go('handL', 12.0 * b(.56) + 5 * no(.5, 3), 0, 7.0 * w(.64));
  }
}
// 決めのあと: ぴたりと止めず、勢いの残りで 1〜2 回小さく揺れてから、ゆっくりした呼吸と体重の移しかえへ続く（勝ちポーズ）
//   e: 決めてからの秒数（負 = まだ）。返り値は、同じだけ動かす手の目標のずれ（身長を 1 とした割合）
const ring = e => e <= 0 ? 0 : Math.exp(-6.5 * e) * Math.sin(16 * e);
export function rest(n, T, e) {
  const on = THREE.MathUtils.smoothstep(e, -.05, .9), G = D, b = d => Math.sin((T - d) * TAU / 3.3) + .25 * Math.sin((T - d) * TAU / 1.65 + 1), w = d => Math.tanh(1.7 * Math.sin((T - d) * TAU / 4.4 + .4)), no = (d, k) => noise(T - d, k), r = d => ring(e - d);
  const go = (k, x, y, z) => { const o = n[k]; if (o) { o.rotateX(x * G); o.rotateY(y * G); o.rotateZ(z * G); } };
  n.hips.position.y -= .034 * r(0) + .010 * (1 - w(0) * w(0)) * on; n.hips.position.x += .027 * w(0) * on;
  go('hips', 2.2 * r(0), 2.6 * w(.1) * on, 2.2 * w(0) * on); go('chest', 4.6 * r(.03) - 2.8 * b(.10) * on, -3.2 * w(.3) * on, -3.0 * w(.18) * on); go('head', -5.0 * r(.08) + (2.4 * b(.35) + 1.8 * no(.2, 5)) * on, 3.4 * no(.3, 6) * on, (2.4 * w(.5) + 1.2 * no(.3, 7)) * on);
  go('armR', 4.0 * r(.07) - 1.3 * b(.2) * on, 0, 1.6 * w(.35) * on); go('foreR', -5.0 * r(.11) + 1.2 * b(.35) * on, 0, 0); go('armL', 5.0 * r(.08) - 1.8 * b(.25) * on, 0, -1.8 * w(.4) * on); go('foreL', -7.0 * r(.12) + 2.6 * b(.45) * on, 0, 0); go('handL', 6.0 * r(.16) + 3.0 * no(.5, 3) * on, 0, 0);
  return [(.013 * w(.28)) * on, -.028 * r(.06) + .009 * b(.32) * on, .006 * b(.2) * on];
}
