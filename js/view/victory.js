// 勝利の場面: 勝った人が前で本人の勝ちポーズを取り、負けた人は後ろで拍手する
import * as THREE from 'three';
import {solveLeg} from './footlock.js';
const v = () => new THREE.Vector3(), C = v(), T = v(), P = v(), Q = v(), smooth = k => k * k * (3 - 2 * k), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const BACK = [[-1.35, -1.25], [1.35, -1.25], [0, -2.1]];   // 負けた人が立つ所 [x, z]。順位が下の人ほど奥
export const SHOW = 2.7;                                  // 勝ちポーズを見せてから成績を出すまでの秒

export class Victory {
  // views: 全員の見た目、order: 順位の順に並べた枠の番号、win: 勝った枠（引き分けは -1）
  constructor(views, order, win, {fx, sfx}) {
    this.t = 0; this.win = win; this.views = views; this.fx = fx; this.sfx = sfx; this.done = 0; this.cx = 0;
    this.back = order.filter(i => i !== win); this.back.forEach((i, n) => { this.set(views[i], ...(win < 0 ? [(n - (this.back.length - 1) / 2) * 1.3, 0] : BACK[n]), win < 0 ? 'idle' : 'clapP'); });
    if (win >= 0) this.set(views[win], 0, .5, 'win');
  }
  set(w, x, z, pose) {
    w.hide(); w.g.visible = true; w.g.position.set(x, 0, z); w.g.rotation.set(0, z < 0 ? -x * .22 : 0, 0); w.roll = 0; w.key = ''; w.body = null; w.off = null; for (const q of w.trail.p) q[6] = 0;
    w.rig.spin = 0; w.rig.twt = 0; w.rig.cs = 1; w.rig.pose('idle', 99); w.rig.pose(pose, 9); w.k.shared.flash.value = 0; w.k.mood && w.k.mood('calm');
    if (z < 0 && w.k.nodes.weaponR) w.k.nodes.weaponR.visible = false;   // 拍手する人は武器をしまう
  }
  update(dt) {
    this.t += dt; const O = {speed: 0, air: 0, free: false, ground: true, vel: {f: 0, s: 0, u: 0}, turn: 0};
    for (const w of this.views) { w.rig.update(dt, O); w.g.updateMatrixWorld(true); }
    if (this.win >= 0) for (const i of this.back) this.clap(this.views[i], i);
    if (this.win < 0) return;
    const w = this.views[this.win], tip = () => w.k.nodes.weaponR.localToWorld(v().set(0, 0, 1)), at = (s, n, f) => { if (this.done === n && this.t > s) { this.done++; f(); } };
    if (w.char === 'astral') { const tr = this.t > .42 && this.t < .66; w.trail.update(tr ? 1 : 0, w.k.nodes.weaponR.localToWorld(v().set(0, 0, .25)), tip(), dt);
      at(.45, 0, () => this.sfx('swing', {v: .8, rate: .9})); at(.56, 1, () => this.fx.v.glitter(tip(), 14, .25, 'light')); at(1.78, 2, () => { this.sfx('guard', {v: .45, rate: .75}); this.fx.v.glitter(P.set(0, .1, .5), 22, .7, 'light'); }); }
    else { w.trail.update(0, tip(), tip(), dt); at(.62, 0, () => { this.sfx('cast', {v: .6}); this.fx.v.glitter(tip(), 30, .45, 'staff'); }); at(1.62, 1, () => { this.sfx('guard', {v: .3, rate: 1.1}); this.fx.v.glitter(P.set(0, .1, .5), 20, .7, 'staff'); }); }
    if (w.k.mood) w.k.mood(this.t > 2.05 && this.t < 2.18 || this.t % 3.7 > 3.58 ? 'blink' : 'calm');
  }
  // 胸の前で手をたたく。人ごとに速さと間をずらす
  clap(w, i) {
    const N = w.k.nodes, e = Math.min(1, this.t / .5), s = (this.t * (3.4 + i * .23) + i * .37) % 1, gap = .035 + .15 * Math.abs(Math.sin(s * Math.PI)) ** .8, face = w.g.rotation.y; if (!N.chest || !N.handR) return;
    N.chest.getWorldPosition(C); const h = w.h;
    for (const [S, d] of [['R', -1], ['L', 1]]) { N['hand' + S].getWorldPosition(Q); T.set(C.x + d * gap * Math.cos(face) + Math.sin(face) * .27, C.y + h * .015, C.z + .27 * Math.cos(face) - d * gap * Math.sin(face)); solveLeg(N['arm' + S], N['fore' + S], N['hand' + S], T.lerp(Q, 1 - smooth(e))); }
  }
  // カメラ: 剣を振る間は少し引き、決めたところで寄る。成績が出たら勝者を画面の左へ
  camera(cam, dt) {
    const k = smooth(clamp((this.t - .5) / 1.3, 0, 1)), wide = cam.aspect > 1, side = smooth(clamp((this.t - SHOW + .1) / .6, 0, 1)), solo = this.win >= 0, d = solo ? lerp(6.2, 4.5, k) : 8;
    const shift = wide ? side * d * .27 * Math.min(1.78, cam.aspect) / 1.78 : 0, a = lerp(-.28, .06, k);
    cam.position.set(Math.sin(a) * d + shift, lerp(.75, 1.0, k), Math.cos(a) * d + .5); cam.lookAt(shift, lerp(.95, .88, k), .5);
  }
  end() { for (const w of this.views) { if (w.k.nodes.weaponR) w.k.nodes.weaponR.visible = true; w.g.rotation.set(0, 0, 0); w.rig.pose('idle', 99); w.key = ''; w.last = null; w.yaw = w.slot % 2 ? -1.2 : 1.2; } }
}
