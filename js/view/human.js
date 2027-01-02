// 人間らしい動きにする仕上げ（10の試練 の 12/30 版 rig.js「kansei」「tome」「omoi」の考え方を、このゲームの作りに合わせて入れたもの）
import * as THREE from 'three';
import {solveLeg} from './footlock.js';
const v = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), I = Q(), q = Q(), A = v(), T = v(), H = v(), pq = Q();
const sm = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

// 1. 慣性でつなぐ: 動きが切り替わった瞬間に、直前の姿勢との差を覚えて、短い時間でなめらかに消す
export class Blend {
  constructor(n) { this.o = Object.keys(n).filter(k => /^(hips|chest|up$|neck|head|arm|fore|hand|leg|shin|foot)/.test(k) && n[k] && n[k].quaternion).map(k => ({k, b: n[k], p: Q(), d: Q()})); this.h = n.hips; this.hp = v(); this.hd = v(); this.t = 9; this.T = .13; this.on = false; }
  start(sec) { if (!this.on || sec <= 0) { this.t = 9; this.wait = false; return; } this.t = 0; this.T = sec; this.wait = true; }
  apply(dt) {
    if (this.wait) { this.wait = false; for (const o of this.o) { o.d.copy(o.p).multiply(q.copy(o.b.quaternion).invert()); if (o.d.w < 0) o.d.set(-o.d.x, -o.d.y, -o.d.z, -o.d.w); } this.hd.copy(this.hp).sub(this.h.position); }
    this.t += dt; if (this.t >= this.T) return; const u = 1 - this.t / this.T, w = u * u * (1 + 2 * (1 - u) * .5);
    for (const o of this.o) o.b.quaternion.premultiply(q.copy(I).slerp(o.d, Math.min(1, w))); this.h.position.addScaledVector(this.hd, Math.min(1, w));
  }
  // max: 1 コマに回ってよい角度（ラジアン）。人の関節は一瞬でとばないので、こえた分は次のコマへ回す。剣を振る腕は別
  keep(max = 0, sword = false) {
    if (this.on && max > 0) for (const o of this.o) { if (sword && /^(arm|fore|hand)R$/.test(o.k)) continue; const a = o.p.angleTo(o.b.quaternion), m = /^(hips|chest|up|neck)/.test(o.k) ? max * .8 : max; if (a > m) o.b.quaternion.copy(q.copy(o.p).slerp(o.b.quaternion, m / a)); }
    for (const o of this.o) o.p.copy(o.b.quaternion); this.hp.copy(this.h.position); this.on = true; }
}
// 切り替わりにかける時間。やられた瞬間と投げられている間は、すぐに変わらないとおかしい
export function blendTime(f, key) { if (/^(hurt|held|thrown|frozen)/.test(key)) return 0; if (f.st === 'attack') return f.move === 'jab1' ? .05 : .08; if (key === 'parry') return .05; if (/^(shield|dodge|body)/.test(key)) return .07; if (key === 'squat') return .05; return .14; }

// 2. 踏んばり: 攻撃の間、床で止まりかけた足をその場所に留める。遠くなりすぎた足は、持ち上げて踏みかえる
export class Step {
  constructor(n) { this.n = n; this.s = {R: {o: v(), l: v(), p: v(), h: 0}, L: {o: v(), l: v(), p: v(), h: 0}}; this.live = false; }
  update(floor, on, dt) {
    if (!on && this.s.R.o.lengthSq() + this.s.L.o.lengthSq() < 1e-5) { this.live = false; this.s.R.on = this.s.L.on = false; return; } if (dt <= 0) dt = 1e-4; const f60 = 1 / (dt * 60);
    for (const S of 'RL') {
      const f = this.s[S], n = this.n, leg = n['leg' + S], shin = n['shin' + S], foot = n['foot' + S]; foot.getWorldPosition(A); const y = A.y - floor, d = this.live ? Math.hypot(A.x - f.p.x, A.z - f.p.z) * Math.min(4, f60) : 9; f.p.copy(A);
      if (on) { if (!f.on && y < .17 && d < .035) { f.on = true; f.l.copy(A).add(f.o); } else if (f.on && (y > .22 || Math.hypot(f.l.x - A.x, f.l.z - A.z) > .26)) f.on = false; } else f.on = false;
      if (f.on) f.o.set(f.l.x - A.x, 0, f.l.z - A.z); else f.o.multiplyScalar(Math.exp(-dt * 15));
      const up = on && !f.on && d < 5 && d > .03 && y < .24 ? Math.min(.11, (d - .03) * 1.3) : 0; f.h += (up - f.h) * (1 - Math.exp(-dt * (up > f.h ? 60 : 22)));
      const m = f.o.length(); if (m < .002 && f.h < .003) continue; T.copy(A).add(f.o); T.y += f.on ? f.h : Math.max(f.h, Math.min(.07, m * .35));
      foot.getWorldQuaternion(pq); const keep = pq.clone(); solveLeg(leg, shin, foot, T); foot.parent.getWorldQuaternion(pq); foot.quaternion.copy(pq.invert().multiply(keep)); foot.updateMatrixWorld(true);
    }
    this.live = true;
  }
}

// 3. 重い剣: 走る間、剣を持つ手を体のはずみから切りはなす。手の場所と剣の向きを、ゆっくり追わせる
export class Heavy {
  constructor(n, g) { this.n = n; this.g = g; this.P = v(); this.Q = Q(); this.on = false; this.w = 0; }
  update(on, dt) {
    this.w = THREE.MathUtils.clamp(this.w + (on ? 5 : -9) * dt, 0, 1); if (this.w <= 0) { this.on = false; return; } const n = this.n, inv = this.g.matrixWorld.clone().invert(), gq = this.g.getWorldQuaternion(Q()), gi = gq.clone().invert();
    n.handR.getWorldPosition(A); const p = A.clone().applyMatrix4(inv), hq = gi.multiply(n.handR.getWorldQuaternion(Q())); if (!this.on) { this.on = true; this.P.copy(p); this.Q.copy(hq); this.t = 0; }
    this.t += dt; const e = 1 - Math.exp(-dt / Math.min(.42, .06 + this.t * .6)); this.P.lerp(p, e); this.Q.slerp(hq, e); const w = this.w * .9;
    T.copy(p).lerp(this.P, w).applyMatrix4(this.g.matrixWorld); solveLeg(n.armR, n.foreR, n.handR, T); const want = gq.multiply(hq.slerp(this.Q, w)); n.foreR.getWorldQuaternion(pq); n.handR.quaternion.copy(pq.invert().multiply(want)); n.handR.updateMatrixWorld(true);
  }
}

// 4. やわらかさ: 走り出し・急停止・着地・押されたときに、上半身と空いた腕が遅れてついてきて、行き過ぎてから戻る
//    体の速さと、遅れて追う速さの差を、ばねで胸 → 頭 → 腕へ伝える
const PART = [['chest', 1, 17, .42], ['head', -.75, 13, .36], ['armL', -1.9, 11, .30], ['foreL', -1.5, 9, .28], ['armR', -.8, 13, .42]], R0 = Math.PI / 180;
export class Soft {
  constructor(n) { this.n = n; this.v = [0, 0]; this.s = PART.map(() => [0, 0]); }
  // vx: 前へ、vy: 上への速さ（m/秒）。sword: 剣の腕は技のとおりに動かす
  update(vx, vy, dt, on, sword) {
    if (dt <= 0) return; const k = 1 - Math.exp(-dt * 8), c = (x, m) => Math.max(-m, Math.min(m, x)); this.v[0] += (vx - this.v[0]) * k; this.v[1] += (vy - this.v[1]) * k;
    const fx = c(vx - this.v[0], 9), fy = c(vy - this.v[1], 9), goal = on ? [-fx * 1.25 + Math.max(0, fy) * 1.1 - Math.max(0, -fy) * .5, fy] : [0, 0], N = 3, h = Math.min(dt, .05) / N;
    PART.forEach(([name, m, w, z], i) => { const s = this.s[i], g = name.startsWith('chest') || name === 'head' ? goal[0] * m : goal[0] * m * .55 + goal[1] * (name === 'armL' ? 1.6 : name === 'foreL' ? -1.4 : .6); for (let q = 0; q < N; q++) { s[1] += (w * w * (g - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; }
      const o = this.n[name]; if (o && !(sword && name === 'armR') && Math.abs(s[0]) > .05) o.rotateX(c(s[0], 20) * (sword ? .5 : 1) * R0); });
  }
}

