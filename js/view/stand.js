// 立ち姿と、立っている間の仕草。本家の「全キャラの待機モーション」を見て写したもの
//   アストラル = マルス: 背すじを伸ばし、足は肩幅。剣は切っ先を下げて体の横に。仕草は 前髪をかき上げる / 胸に手を当てて目を伏せる
//   エルフィン = パルテナ: 杖を体の横にまっすぐ立て、反対の手は自然に下げる。仕草は 空を見上げて杖を掲げる / 首をかしげて手を差し出す
import * as THREE from 'three';
import {point} from './aim.js';
const T = new THREE.Vector3();
const J = (hips, chest, head, armR, foreR, armL, foreL, legL, shinL, legR, shinR) => ({hips, chest, head, armR, foreR, armL, foreL, legL: [legL, 0, 7], shinL: [shinL, 0, 0], legR: [legR, 0, -8], shinR: [shinR, 0, 0]});
const A0 = J([1, -34, 0], [-3, -12, 0], [2, 42, 0], [10, 0, -20], [-22, 0, 0], [2, 0, 22], [-30, 0, 0], -15, 13, 11, 13);
const E0 = J([0, -30, 0], [-3, -10, 0], [2, 36, 0], [18, 0, -46], [-74, 0, 0], [4, 0, 20], [-24, 0, 0], -13, 12, 9, 12);
export const STAND = {astral: {bob: .9, ...A0, handR: [20, 0, 0]}, elfin: {bob: .8, ...E0}};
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
const AIM = {astral: {idle: [-.70, -.62, .34], walk: [.70, -.62, .34]}, elfin: {idle: [.03, 1, .02], walk: [.16, .98, .06]}};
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
