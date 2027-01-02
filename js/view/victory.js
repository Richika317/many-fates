// 勝利の場面: 勝った人が前で本人の勝ちポーズを取り、負けた人は後ろで拍手する
import * as THREE from 'three';
import {solveLeg} from './footlock.js';
import {point} from './aim.js';
import {WIN, winAt} from './winpose.js';
import {Eyes} from './eyes.js';
import {rest} from './stand.js';
import {Step} from './human.js';
import {Finale, BURST} from './finale.js';
const v = () => new THREE.Vector3(), C = v(), T = v(), P = v(), Q = v(), D = v(), CHEST = .70, smooth = k => k * k * (3 - 2 * k), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const BACK = [[-1.35, -1.25], [1.35, -1.25], [0, -2.1]];   // 負けた人が立つ所 [x, z]。順位が下の人ほど奥

let turn = Math.random() * 2 | 0;                         // アストラルの勝ちポーズは 2 種類を交互に使う
export class Victory {
  // views: 全員の見た目、order: 順位の順に並べた枠の番号、win: 勝った枠（引き分けは -1）
  constructor(views, order, win, {mates = [], fx, sfx, color = '#ff5a5a'}) {
    this.t = 0; this.win = win; this.views = views; this.fx = fx; this.sfx = sfx; this.mates = mates;
    this.back = order.filter(i => i !== win && !mates.includes(i)); this.back.forEach((i, n) => { this.set(views[i], ...(win < 0 ? [(n - (this.back.length - 1) / 2) * 1.3, 0] : BACK[n]), win < 0 ? 'idle' : 'clapP'); });
    // 勝ったチームは、全員がそれぞれの勝ちポーズを取る（原作）。代表が前のまん中か左、ほかの人は横
    this.stars = win < 0 ? [] : [win, ...mates].map((i, n) => { const w = views[i], alt = w.char === 'astral' && (globalThis.__win ?? turn++) % 2 === 0, x = mates.length === 1 ? (n ? .64 : -.64) : mates.length ? [0, -1.3, 1.3][n] : 0; this.set(w, x, n && mates.length > 1 ? .2 : .5, alt ? 'winB' : 'win'); return {w, alt, x, was: -1}; });
    if (win >= 0) { const S = this.stars[0]; this.hit = S.alt ? 1.92 : WIN[views[win].char].done + .10; this.final = new Finale(fx.scene || views[win].g.parent, color); }
    this.show = win >= 0 ? this.hit + BURST - .08 : 0;   // 成績を出すまでの秒: 集中線が消えるところ
  }
  set(w, x, z, pose) {
    w.hide(); w.g.visible = true; w.g.position.set(x, 0, z); w.g.rotation.set(0, z < 0 ? -x * .22 : 0, 0); w.roll = 0; w.key = ''; w.body = null; w.off = null; for (const q of w.trail.p) q[6] = 0;
    w.rig.spin = 0; w.rig.twt = 0; w.rig.cs = 1; w.rig.pose('idle', 99); w.rig.pose(pose, 9); w.k.shared.flash.value = 0; w.k.mood && w.k.mood('calm');
    if (z < 0 && w.k.nodes.weaponR) w.k.nodes.weaponR.visible = false;   // 拍手する人は武器をしまう
  }
  update(dt) {
    const w0 = this.t; this.t += dt; if (this.final && this.t >= this.hit && w0 < this.hit) { this.sfx('impact', {v: .55, rate: .95}); this.onhit && this.onhit(); }
    const O = {speed: 0, air: 0, free: false, ground: true, vel: {f: 0, s: 0, u: 0}, turn: 0};
    for (const w of this.views) { if (!this.stars.some(S => S.w === w)) this.eye(w, dt, false); w.rig.update(dt, O); w.g.updateMatrixWorld(true); }
    if (this.win >= 0) for (const i of this.back) this.clap(this.views[i], i);
    for (const S of this.stars) this.act(S, dt);
  }
  // 勝った人 1 人ぶんの勝ちポーズ
  act(S, dt) {
    const w = S.w, N = w.k.nodes, W = WIN[w.char], A = winAt(w.char, this.t), g = w.g, h = w.h, tip = () => N.weaponR.localToWorld(v().set(0, 0, 1));
    if (S.alt) return this.slash(S, dt, tip);
    // 体の向きと跳ねる高さ、そこから手と武器を決めた所へ
    g.rotation.y = A.yaw; g.position.y = A.hop; const sw = rest(N, this.t, this.t - W.done - .04); g.updateMatrixWorld(true); this.feet(S, N, dt, A.hop < .01); for (const q of [A.R, A.L]) for (let e = 0; e < 3; e++) q[e] += sw[e]; const cy = Math.cos(A.yaw), sy = Math.sin(A.yaw), at = (p, o) => o.set(g.position.x + (p[0] * cy + p[2] * sy) * h, g.position.y + p[1] * h - this.dip(S, N, h), g.position.z + (p[2] * cy - p[0] * sy) * h);
    solveLeg(N.armR, N.foreR, N.handR, at(A.R, T)); point(N, D.set(A.B[0] * (W.turn ? 1 : cy) + (W.turn ? 0 : A.B[2] * sy), A.B[1], W.turn ? A.B[2] : A.B[2] * cy - A.B[0] * sy).normalize(), 1); solveLeg(N.armL, N.foreL, N.handL, at(A.L, T));
    const on = W.cut.some(([a, b]) => this.t >= a && this.t <= b); w.trail.update(on ? 1 : 0, N.weaponR.localToWorld(v().set(0, 0, .25)), tip(), dt);
    for (const [s, n, vol, rate] of W.cue) if (this.t >= s && S.was < s) this.sfx(n, {v: vol, rate});
    for (const [s, k] of W.spark) if (this.t >= s && S.was < s) { const pal = w.char === 'astral' ? 'light' : 'staff', p = k === 'floor' ? P.set(tip().x, .06, .6) : k === 'body' ? P.set(S.x, .9 * h * .7, .6) : tip(); if (k === 'blade') for (let q = 2; q < 6; q++) this.fx.v.glitter(N.weaponR.localToWorld(v().set(0, 0, q * .2)), 4, .06, pal); this.fx.v.glitter(p, k === 'body' || k === 'floor' ? 26 : 12, k === 'tip' ? .22 : .6, pal); if (k !== 'body') { p.z += .2; this.fx.v.quad('star', pal, p, .45, .45, .4, .26, null, 8); } if (k === 'floor') this.fx.v.quad('ring', pal, P.set(tip().x, .08, .7), .2, .9, 0, .4); }
    S.was = this.t; this.eye(w, dt, this.t > W.blink[0] && this.t < W.blink[1]);
  }
  // 目: 決めたところで長めに閉じ、ゆっくり開ける。あとは自然なまばたき
  eye(w, dt, hold) { if (w.k.mood) w.k.mood('calm'); if (w.k.eyes) w.k.eyes((w.eye || (w.eye = new Eyes())).step(dt, {hold})); }
  // 切り払い → クルッ → 下に刺す。動きは 10の試練 のものをそのまま流し、音と光だけ合わせる
  slash(S, dt, tip) {
    const w = S.w, N = w.k.nodes, t = this.t, was = S.was, at = s => t >= s && was < s; w.g.position.y = 0; rest(N, t, t - 1.86); w.g.updateMatrixWorld(true); this.feet(S, N, dt, true); w.trail.update(t > .40 && t < .62 ? 1 : 0, N.weaponR.localToWorld(v().set(0, 0, .25)), tip(), dt);
    if (at(.42)) this.sfx('swing', {v: .85, rate: .9}); if (at(.52)) { this.fx.v.glitter(tip(), 16, .3, 'light'); }
    if (at(1.79)) { this.sfx('guard', {v: .5, rate: .75}); const p = tip(); P.set(p.x, .08, p.z); this.fx.v.quad('ring', 'light', P, .2, 1.1, 0, .45); this.fx.v.glitter(P, 22, .5, 'light'); P.y = .3; this.fx.v.quad('star', 'light', P, .5, .5, .4, .28, null, 8); }
    S.was = t; this.eye(w, dt, t > 1.35 && t < 1.62);
  }
  // 足: 床に着いた足はその場に留め、離れすぎたら持ち上げて踏みかえる（すべらせない）
  feet(S, N, dt, on) { (S.step || (S.step = new Step(N))).update(0, on, dt); }
  // しゃがんだぶん、手の目標も下げる
  dip(S, N, h) { N.chest.getWorldPosition(Q); const y = Q.y - S.w.g.position.y; if (S.y0 === undefined) S.y0 = h * CHEST; return Math.max(0, S.y0 - y) * .8; }
  // 胸の前で手をたたく。人ごとに速さと間をずらす
  clap(w, i) {
    const N = w.k.nodes, e = Math.min(1, this.t / .5), s = (this.t * (3.4 + i * .23) + i * .37) % 1, gap = .035 + .15 * Math.abs(Math.sin(s * Math.PI)) ** .8, face = w.g.rotation.y; if (!N.chest || !N.handR) return;
    N.chest.getWorldPosition(C); const h = w.h;
    for (const [S, d] of [['R', -1], ['L', 1]]) { N['hand' + S].getWorldPosition(Q); T.set(C.x + d * gap * Math.cos(face) + Math.sin(face) * .27, C.y + h * .015, C.z + .27 * Math.cos(face) - d * gap * Math.sin(face)); solveLeg(N['arm' + S], N['fore' + S], N['hand' + S], T.lerp(Q, 1 - smooth(e))); }
  }
  // カメラ: 動いている間は全身を写し、決まる瞬間に 4 コマほどで胸から上へ寄る。成績は右に出るので、勝者は画面の左
  camera(cam, dt) {
    const solo = this.win >= 0, wide = cam.aspect > 1; if (!solo) { cam.position.set(-Math.sin(.28) * 8, .75, Math.cos(.28) * 8 + .5); cam.lookAt(0, .95, .5); return; }
    const w = this.views[this.win], h = w.h, k = smooth(clamp((this.t - .3) / 1.5, 0, 1)), z = smooth(clamp((this.t - this.hit + .09) / .14, 0, 1)), e = Math.max(0, this.t - this.hit), tan = Math.tan(cam.fov * Math.PI / 360);
    const many = this.stars.length, fit = many < 2 ? 0 : (many === 2 ? 3.1 : 4.3) / (2 * tan * cam.aspect * (wide ? .58 : 1)), near0 = h * (wide ? .84 : 1.15) / (2 * tan) * (1 - .035 * Math.min(1, e / BURST)), near = Math.max(near0, fit), pull = near / near0, d = lerp(lerp(5.6, 4.6, k), near, z), a = lerp(lerp(-.30, .04, k), w.char === 'elfin' ? .10 : .16, z), half = tan * d * cam.aspect;
    const shift = wide ? lerp(0, half * (many > 1 ? .52 : .44), z) : 0, y = lerp(.90, h * (wide ? lerp(.765, .50, clamp(pull - 1, 0, 1)) : .50), z); cam.position.set(Math.sin(a) * d + shift, lerp(lerp(.70, .95, k), h * .62, z), Math.cos(a) * d + .5); cam.lookAt(shift, y, .5);
    if (this.final) { w.k.nodes.chest.getWorldPosition(C); cam.updateMatrixWorld(true); this.final.update(this.t - this.hit, cam, C, dt); }
  }
  end() { if (this.final) this.final.end(); for (const w of this.views) { if (w.k.nodes.weaponR) w.k.nodes.weaponR.visible = true; w.g.rotation.set(0, 0, 0); w.rig.pose('idle', 99); w.key = ''; w.last = null; w.yaw = w.slot % 2 ? -1.2 : 1.2; } }
}
