// 対戦の計算が出した出来事（当たった、撃墜された、着地した…）を、エフェクトと音に変える
import * as THREE from 'three';
import {FX} from '../../ra/fx.js';
import * as au from '../../ra/audio.js';
import {SLOT_COLOR, chargeBeat} from './fighterview.js';
import {MOVES} from '../sim/moves.js';
import {Vfx, makeShot, dropShot} from './vfx.js';

const KEEP = 240;   // 何フレーム前まで「再生済み」を覚えておくか
export class FxView {
  constructor(scene) { this.scene = scene; this.projs = new Map(); this.fx = new FX(scene); this.v = new Vfx(scene); this.trailT = {}; this.seen = new Map(); this.shake = 0; this.views = []; }
  resize(h, pr) { if (this.fx.pm?.uniforms?.h) this.fx.pm.uniforms.h.value = h * pr * .9; }
  // 巻き戻しで同じフレームがもう一度来ても、同じ出来事は二度鳴らさない
  consume(state) {
    for (let i = 0; i < state.events.length; i++) {
      const e = state.events[i], key = state.frame + ':' + i + ':' + e.k + ':' + e.slot;
      if (this.seen.has(key)) continue;
      this.seen.set(key, state.frame); this.play(e, state);
    }
    if (this.seen.size > 400) for (const [k, fr] of this.seen) if (fr < state.frame - KEEP) this.seen.delete(k);
  }
  // だれが・何で当てたかを、状態から読む（色を決めるため）
  source(state, e) {
    const v = state.fighters[e.slot], lt = state.fighters.find(f => f.slot !== e.slot && f.st === 'attack' && f.char === 'elfin' && f.move === 'sspecial' && f.hitlag > 0); if (lt) return 'volt';
    const a = state.fighters.find(f => f.slot !== e.slot && (f.st === 'attack' || f.st === 'hold' || f.st === 'throw') && f.hitlag > 0);
    // 消えた弾（当たった弾）か、当て続けている竜巻
    const now = new Set(state.projs.map(p => p.id)), gone = [...this.projs].find(([id]) => !now.has(id)), kind = gone ? gone[1].kind : state.projs.some(p => p.kind === 'tornado' && Math.abs(p.x - v.x) < 1500) ? 'tornado' : '';
    if (!a && kind) return {fire: 'fire', icebolt: 'ice', ember: 'fire', tornado: 'staff'}[kind];
    return (a ? a.char : v.char === 'astral' ? 'elfin' : 'astral') === 'elfin' ? 'staff' : 'sword';
  }
  // a: 投げた人、v: 投げられた人
  toss(a, v, e, ang, p) {
    const pal = a.char === 'elfin' ? 'staff' : 'sword', gp = this.views[a.slot]?.gripP, id = a.st === 'throw' ? a.dk.slice(1) : 'k', at = gp ? new THREE.Vector3(gp.x, gp.y, .5) : p;
    if (id !== 'k' && this.views[e.slot]) this.views[e.slot].hitY = .9;   // 投げは、投げる人から離れるほうへのけぞって飛ぶ
    if (id === 'k') { at.y -= .42; this.v.impact(at, a.face > 0 ? .3 : 2.84, .05, pal); this.views[e.slot]?.flash(.6); this.shake = Math.max(this.shake, .06); au.sfx('hit', {v: .6}); return; }
    if (id === 'd') { const c = new THREE.Vector3(at.x, a.y / 1000, 0); this.v.slam(c, 1.7); this.v.dust(c, 12, {v: 6, size: .34}); this.v.quad('ring', pal, new THREE.Vector3(c.x, c.y + .12, .5), .6, 1.0, Math.PI / 2, .26); this.shake = Math.max(this.shake, .34); au.sfx('impact', {v: .55}); au.sfx('hit', {v: .6}); }
    else { const f = id === 'f'; if (f) this.v.impact(at, ang, .16, pal); else this.v.quad('lines', pal, at, 1.1, 1.1, ang, .2); for (let i = 0; i < 9; i++) this.v.spark(at, ang + (Math.random() - .5) * .9, 4 + Math.random() * 6, pal); this.v.dust(new THREE.Vector3(a.x / 1000, a.y / 1000, 0), 6, {v: 3.6}); this.shake = Math.max(this.shake, f ? .2 : .12); au.sfx('hit', {v: f ? .8 : .5}); au.sfx('dash', {v: .6}); }
    this.views[e.slot]?.flash(.5);
  }
  play(e, state) {
    const p = new THREE.Vector3(e.x / 1000, e.y / 1000, .4), fx = this.fx;
    if (e.k === 'hit') {
      { const f = state.fighters[e.slot], w = this.views[e.slot]; if (w) w.hitY = (e.y - f.y) / (w.h * 1000); }
      const f = state.fighters[e.slot], big = e.v >= 120, mid = e.v >= 60, pal = this.source(state, e), hs = Math.min(1, (f.hitstun || 0) / 55), pow = Math.min(1, .12 + e.v / 260 + hs * .45), c = THREE.MathUtils.clamp;
      // 判定の円の中心ではなく、相手の体に当たった所へ出す
      p.x = c(p.x, f.x / 1000 - .14, f.x / 1000 + .14); p.y = c(p.y, f.y / 1000 + .4, f.y / 1000 + 1.2);
      const ang = f.ls > 0 ? f.la * Math.PI / 180 : Math.atan2(f.vy || 1, f.vx || 1);
      // 投げ・つかみ攻撃: 動きを隠さないよう光は小さくし、投げ方に合った所へ出す
      const th = state.fighters.find(q => q.slot !== e.slot && (q.st === 'throw' && q.partner < 0 || q.st === 'hold' && q.partner === e.slot)); if (th) { this.toss(th, state.fighters[e.slot], e, ang, p); return; }
      this.v.impact(p, ang, pow, pal); if (f.ground && mid) this.v.dust(new THREE.Vector3(f.x / 1000, f.y / 1000, 0), 4, {v: 4});
      this.views[e.slot]?.flash(big ? 1 : .6); this.shake = Math.max(this.shake, big ? .5 : mid ? .22 : .06);
      au.sfx(big ? 'crit' : 'hit', {v: big ? 1 : mid ? .8 : .55});
    } else if (e.k === 'ko') {
      const c = SLOT_COLOR[e.slot];
      for (let i = 0; i < 4; i++) fx.burst(40, p, {c: i % 2 ? '#ffffff' : c, v: 22 + i * 6, up: 0, life: .9, size: .7, g: 0});
      fx.glow?.(p, {r: 9, c, life: .6}); this.shake = 1; au.sfx('impact', {v: 1});
      // 撃墜の光の柱: 飛んでいった場所から台の中心へ向けて、その人の色の光が走る
      const to = new THREE.Vector3(0, 2, 0), dir = to.clone().sub(p), len = Math.min(46, dir.length() * 1.6) || 20, ang = Math.atan2(dir.y, dir.x);
      for (const [w, col, o] of [[5.5, c, .55], [2.2, '#ffffff', .9]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: 2}));
        m.position.set(p.x + Math.cos(ang) * len / 2, p.y + Math.sin(ang) * len / 2, 1); m.rotation.z = ang; m.scale.set(len, w, 1); m.renderOrder = 20; this.scene.add(m);
        (this.beams || (this.beams = [])).push({m, w, o, t: 0, life: .55});
      }
    } else if (e.k === 'land') { p.z = 0; this.v.dust(p, 6, {v: 3.4, size: .24}); au.sfx('land', {v: .45}); }
    else if (e.k === 'guard') { const h = e.v >= 100; this.v.quad('ring', 'guard', p, h ? 1.1 : .7, h ? 1.1 : .7, 0, .26); this.v.quad('lines', 'guard', p, h ? 1.3 : .8, h ? 1.3 : .8, state.fighters[e.slot].face > 0 ? 0 : Math.PI, .2); this.shake = Math.max(this.shake, h ? .25 : .08); au.sfx('guard', {v: h ? .9 : .6}); }
    else if (e.k === 'break') { p.y += .9; for (let i = 0; i < 3; i++) fx.burst(36, p, {c: i ? '#ffffff' : SLOT_COLOR[e.slot], v: 9 + i * 5, up: 1, life: .7, size: .5, g: -3}); fx.glow?.(p, {r: 4, c: '#ffffff', life: .4}); this.shake = .8; au.sfx('gshat', {v: 1}); }
    else if (e.k === 'shoot') {
      const q = state.projs[state.projs.length - 1], k = q ? q.kind : 'fire', pal = {fire: 'fire', icebolt: 'ice', ember: 'fire', tornado: 'staff'}[k], d = state.fighters[e.slot].face > 0 ? 0 : Math.PI, z = q ? q.pw / 1000 : 1;
      if (k === 'tornado') { this.v.slam(new THREE.Vector3(p.x, p.y - .9, 0), 2.4, 'staff'); this.shake = Math.max(this.shake, .3); } this.v.quad('ring', pal, p, .26 * z, .56 * z, d, .2); this.v.quad('lines', pal, p, .7 * z, .7 * z, d, .16); au.sfx({fire: 'mr0', ember: 'mr0', icebolt: 'mr1', tornado: 'mr3'}[k], {v: k === 'ember' ? .55 : .85});
    }
    else if (e.k === 'impact') {
      const F = state.fighters[e.slot].face, c = new THREE.Vector3(p.x + F * .8, p.y, 0); this.v.slam(c, 3.2, 'light'); this.v.slam(c, 2.2); this.v.dust(c, 14, {v: 7, size: .42}); this.v.quad('star', 'sword', new THREE.Vector3(c.x, p.y + .25, .5), 1.1, .7, 0, .24, null, 8);
      for (let i = 0; i < 7; i++) { const q = c.x + F * (i * .28 - .5); this.v.streak(new THREE.Vector3(q, p.y, .3), new THREE.Vector3(q + F * .1, p.y + 2.2 - i * .2, .3), i % 2 ? 'light' : 'sword', .07, .3 + i * .02); } for (let i = 0; i < 18; i++) this.v.spark(c, Math.PI / 2 + (Math.random() - .5) * 2.2, 5 + Math.random() * 9, 'sword');
      this.shake = Math.max(this.shake, .5); au.sfx('impact', {v: .75});
    }
    else if (e.k === 'freeze') { p.y += .8; this.v.quad('ring', 'ice', p, 1, 1, 0, .34); for (let i = 0; i < 16; i++) this.v.spark(p, Math.random() * 6.3, 4 + Math.random() * 7, 'ice'); au.sfx('frost', {v: .9}); }
    else if (e.k === 'thaw') { this.v.quad('star', 'ice', p, .8, .8, .3, .2, null, 8); for (let i = 0; i < 22; i++) this.v.spark(p, Math.random() * 6.3, 4 + Math.random() * 9, 'ice'); this.fx.shards?.({x: p.x, y: p.y - .8, z: 0}, {n: 12, r: .5, h: 1.4, s: 1, v: 5, life: .7}); au.sfx('shatter', {v: .8}); }
    else if (e.k === 'burst') { this.v.quad('ring', 'staff', p, 1.4, 1.4, 0, .36); this.v.dust(new THREE.Vector3(p.x, p.y - .9, 0), 10, {v: 6, size: .4}); }
    else if (e.k === 'counter') { this.v.impact(p, Math.PI / 2, .8, 'light'); this.shake = Math.max(this.shake, .4); au.sfx('jguard', {v: .9}); }
    else if (e.k === 'parry') { this.v.quad('star', 'guard', p, 1.1, 1.1, .4, .24, null, 8); this.v.quad('ring', 'guard', p, 1.5, 1.5, 0, .34); this.shake = Math.max(this.shake, .2); au.sfx('guard', {v: .9, rate: 1.5}); }
    else if (e.k === 'ledge') { this.v.quad('star', 'light', p, .4, .4, 0, .16); au.sfx('land', {v: .5, rate: 1.3}); }
    else if (e.k === 'tech') { p.z = 0; this.v.dust(p, 6, {v: 5}); this.v.quad('ring', 'guard', p, .8, .8, 0, .28); au.sfx('dodge', {v: .7, rate: 1.2}); }
    else if (e.k === 'down') { p.z = 0; this.v.slam(p, 1.5); this.v.dust(p, 8, {v: 5, size: .34}); this.shake = Math.max(this.shake, .15); }
    else if (e.k === 'warp') { const n = e.v ? 'light' : 'staff'; this.v.quad('star', n, p, e.v ? 1 : .6, e.v ? 1.5 : 1.1, Math.PI / 2, .26, null, 8); this.v.quad('ring', n, p, e.v ? 1.5 : .8, e.v ? 1.5 : .8, 0, .32); au.sfx(e.v ? 'cast' : 'dodge', {v: .7}); }
    else if (e.k === 'grab') { const a = state.fighters[e.slot], pal = a.char === 'elfin' ? 'staff' : 'sword', q = new THREE.Vector3(a.x / 1000 + a.face * .72, a.y / 1000 + 1.22, .5); this.v.quad('ring', pal, q, .30, .62, 0, .22); this.v.quad('star', pal, q, .42, .42, .4, .14, null, 8); this.views[a.partner]?.flash(.8); this.shake = Math.max(this.shake, .07); au.sfx('bash', {v: .5, rate: 1.25}); au.sfx('dodge', {v: .5, rate: .8}); }
    else if (e.k === 'throw') { /* 光と音は、投げ方に合わせて toss で出す */ }
    else if (e.k === 'reflect') { const v = this.views[e.slot], d = state.fighters[e.slot].face > 0 ? 0 : Math.PI; if (v) v.sflash = 1; this.v.quad('star', 'guard', p, .9, .9, d, .22, null, 8); this.v.quad('ring', 'guard', p, .5, 1.2, d, .3); this.v.quad('lines', 'guard', p, 1.5, 1.5, d, .24, null, 7); this.shake = Math.max(this.shake, .3); au.sfx('jguard', {v: .9}); }
    else if (e.k === 'dodge') { p.z = 0; this.v.dust(p, 4, {v: 3}); au.sfx('dodge', {v: .5}); }
    else if (e.k === 'jump') { p.z = 0; if (e.v) this.v.quad('ring', 'guard', p.clone().setY(p.y + .05), .22, .62, Math.PI / 2, .28); else this.v.dust(p, 4, {v: 2.6, size: .22}); au.sfx('jump', {v: .4}); }
  }
  update(dt, camera) {
    this.fx.update(dt); this.v.update(dt);
    if (this.beams) this.beams = this.beams.filter(b => { b.t += dt; const k = 1 - b.t / b.life; if (k <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; } b.m.scale.y = b.w * k * k; b.m.material.opacity = b.o * k; return true; });
    if (this.shake > .01) { camera.position.x += (Math.random() - .5) * this.shake * .5; camera.position.y += (Math.random() - .5) * this.shake * .5; this.shake *= Math.exp(-dt * 9); }
  }
  // アストラルの必殺技: コマに合わせて出す。同じコマで 2 回出さない
// スマッシュの溜め: 足元で土ぼこりが巻き、光の筋が武器へ集まる。溜まりきった瞬間に大きく光る
  // スマッシュの溜め。始まり: 剣先がきらりと光る → 溜め中: 体の点滅（fighterview の charge）と同じ拍で、刃が光り、金属の音が高くなっていく
  // → 最大: 大きな光と高い音 → 放した瞬間: 光がはじける
  smash(f, now) {
    const m = MOVES[f.char][f.move], T = this.trailT, key = 'sm' + f.slot, H = this.holds || (this.holds = {}); if (!m.charge || m.charge.sp || T[key] === now) return; T[key] = now;
    const V = THREE.Vector3, v = this.v, w = this.views[f.slot], n = w && w.k.nodes.weaponR; if (!n) return;
    const tip = n.localToWorld(new V(0, 0, 1.0)), hilt = n.localToWorld(new V(0, 0, .12)), x = f.x / 1000, y = f.y / 1000, u = f.charge / m.charge.max, pal = f.char === 'astral' ? 'light' : 'staff', body = new V(x, y + .75, .4); tip.z += .3; hilt.z += .3;
    if (f.t !== m.charge.from) {
      if (H[f.slot]) { H[f.slot].stop(); delete H[f.slot]; const k = .7 + .6 * u; v.quad('star', pal, body, 1.5 * k, 1.5 * k, Math.random(), .2, null, 8); v.quad('ring', pal, body, .7, 1.9 * k, 0, .28); v.dust(new V(x, y, 0), 6 + Math.round(8 * u), {v: 4 + 4 * u, size: .3}); au.sfx('heavy', {v: .5 + .4 * u, rate: 1.05 - .2 * u}); if (u > .5) this.shake = Math.max(this.shake, .06 + .08 * u); }
      return;
    }
    if (f.charge < 3) return; let h = H[f.slot];
    if (!h) { h = H[f.slot] = {stop: au.hold('charge', {v: .75, rate: 1.6}), beat: 0, full: false}; au.sfx('gshat', {v: .75, rate: 1.15}); v.quad('star', 'light', tip, 1.15, 1.15, .4, .26, null, 9); v.quad('ring', pal, tip, .25, .95, 0, .24); v.glitter(tip, 12, .3, 'light'); }
    // 刃にそって走る光と、体へ吸いこまれる光
    if (now % 3 === 0) v.streak(hilt, tip, now % 6 ? 'light' : pal, .05 + .07 * u, .1);
    if (now % 2 === 0) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * .6; v.streak(new V(body.x + Math.cos(a) * r, body.y + Math.sin(a) * r, .4), new V(body.x + Math.cos(a) * .4, body.y + Math.sin(a) * .4, .4), Math.random() < .6 ? 'light' : pal, .03 + .035 * u, .15); }
    const b = chargeBeat(f, m).n; if (b !== h.beat) { h.beat = b; au.sfx('gshat', {v: .16 + .16 * u, rate: 1.3 + .9 * u}); v.quad('star', 'light', tip, .35 + .35 * u, .35 + .35 * u, Math.random(), .12, null, 8); if (b % 2 === 0) { v.quad('ring', pal, new V(x, y + .06, .3), .4, 1.0 + .5 * u, 0, .3); v.dust(new V(x, y, 0), 2 + Math.round(u * 3), {v: 2 + 2 * u, size: .18 + .12 * u}); } }
    if (f.charge >= m.charge.max && !h.full) { h.full = true; v.quad('star', 'light', tip, 1.9, 1.9, .3, .32, null, 9); v.quad('star', 'light', body, 1.6, 1.6, .8, .24, null, 8); v.quad('ring', pal, body, .6, 2.1, 0, .36); v.glitter(body, 26, .8, 'light'); au.sfx('jguard', {v: .8, rate: 1.45}); this.shake = Math.max(this.shake, .1); }
  }
  // 溜めている途中で攻撃を受けたときなどは、音を止める
  dropHolds(state) { for (const k in this.holds || {}) { const f = state && state.fighters[k]; if (!f || f.st !== 'attack' || !f.charge) { this.holds[k].stop(); delete this.holds[k]; } } }
    special(f, now) {
    const T = this.trailT, key = 'sp' + f.slot; const at = f.move + f.t + (f.move === 'uspecial' && f.t === 40 && !f.ground ? now : ''); if (T[key] === at) return; T[key] = at;   // ヒットストップで止まっていても、同じコマでは 1 回だけ
    const V = THREE.Vector3, x = f.x / 1000, y = f.y / 1000, F = f.face, v = this.v, foot = new V(x, y, 0);
    if (f.move === 'sspecial') {
      const S = MOVES.astral.sspecial.cut.slash, i = S.findIndex(([a]) => f.t === a), j = S.findIndex(([, b]) => f.t === b);
      if (f.t === 6 && f.ground) v.dust(foot, 5, {dir: -F, v: 2});
      if (i >= 0) { T['x' + f.slot] = x; T['y' + f.slot] = y; v.quad('lines', 'sword', new V(x + F * .3, y + .9, .3), 1.1, .7, F > 0 ? 0 : Math.PI, .16, null, 7); if (f.ground) v.dust(foot, 5, {dir: -F, v: 5, size: .3}); au.sfx('dash', {v: .6}); au.sfx('triple', {v: .8, rate: 1 + i * .06}); }
      // 斬った線が空中に光って残る。3 本そろうと一斉にはじける
      const L = T['c' + f.slot] || (T['c' + f.slot] = []); if (f.t <= 13) L.length = 0;
      if (j >= 0) { const x0 = T['x' + f.slot], h = [.92, .95, 1.0][j], up = [.10, -.75, .95][j], a = new V(x0 - F * .5, y + h - up * .5, .5), b = new V(x + F * 1.3, y + h + up * .5, .5); v.cutline(a, b, 'sword', .085, j === 2 ? .5 : .9 - j * .2); v.streak(a.clone().add(new V(F * .5, .10, 0)), b.clone().add(new V(-F * .4, .05, 0)), 'light', .02, .34); v.streak(a.clone().add(new V(F * .7, -.13, 0)), b.clone().add(new V(-F * .2, -.08, 0)), 'sword', .016, .28); L.push([a, b]); }
      if (f.t === S[2][1] + 3 && L.length === 3) { for (const [a, b] of L) { v.streak(a, b, 'light', .07, .26); const c = a.clone().lerp(b, .5); v.glitter(c, 16, .8, 'sword', {v: 4, life: 1.3}); for (let q = 0; q < 14; q++) v.spark(a.clone().lerp(b, Math.random()), Math.random() * 6.3, 3 + Math.random() * 9, 'sword'); } v.quad('glow', 'sword', L[2][0].clone().lerp(L[2][1], .5), 2.4, 2, 0, .4, null, 4); this.shake = Math.max(this.shake, .16); }
      if (f.t === S[2][0] + 2) v.slash(new V(x + F * .3, y + 1.0, .5), 1.9, F > 0 ? .35 : Math.PI - .35, F, 'sword', .34);
    } else if (f.move === 'uspecial') {
      const m = MOVES.astral.uspecial.move, n = f.t - m.f0;
      if (n === 0) { v.slam(new V(x, y, 0), 2.2, 'light'); if (f.ground || f.y < 300) v.dust(foot, 10, {v: 6, size: .36}); this.shake = Math.max(this.shake, .2); au.sfx('bswing', {v: .9});
        T['g' + f.slot] = v.quad('gale', 'light', new V(x, y + 1.3, -.1), .9, 1.7, 0, (m.f1 - m.f0 + 12) / 60, null, 4); }
      if (n === 2) v.slash(new V(x + F * .1, y + 1.0, .5), 2.2, F > 0 ? .25 : Math.PI - .25, F, 'sword', .34);   // 1 回の大きな切り上げ
      if (n >= 0 && f.t <= m.f1) {
        for (let i = 0; i < 3; i++) { const q = x + (Math.random() - .5) * 1.5; v.streak(new V(q, y - .5 + Math.random() * .6, .3), new V(q, y + .6 + Math.random() * 1.2, .3), i ? 'light' : 'sword', .02 + Math.random() * .03, .18); }
        if (n % 3 === 0 && n > 2) { const c = new V(x + F * .55, y + 1.3, .55); v.streak(c.clone().add(new V(-F * .55, -.7, 0)), c.clone().add(new V(F * .45, .75, 0)), 'sword', .10, .16); au.sfx('hit', {v: .22, rate: 1.8}); }
      }
      const g = T['g' + f.slot]; if (g && f.t <= m.f1 + 6) g.o.position.set(x, y + .9, -.1);
      if (f.t === 33) { const c = new V(x, y + 2.1, .5); v.quad('star', 'light', c, .8, .8, .3, .2, null, 8); v.quad('ring', 'light', c, .7, .7, 0, .24); au.sfx('charge', {v: .4, rate: 2}); }
      if (f.t === 37) { v.slash(new V(x + F * .1, y + 1.1, .5), 2.6, F > 0 ? .25 : Math.PI - .25, -F, 'sword', .30); v.slash(new V(x + F * .1, y + 1.1, .45), 2.0, F > 0 ? .1 : Math.PI - .1, -F, 'light', .24); this.shake = Math.max(this.shake, .25); au.sfx('bswing', {v: 1, rate: .7}); }
      if (f.t >= 38 && f.t <= 41 && !f.ground) for (let i = 0; i < 3; i++) { const q = x + (Math.random() - .5) * 1.2; v.streak(new V(q, y + 1, .3), new V(q, y + 2.8 + Math.random(), .3), 'light', .03, .2); }
    } else if (f.move === 'dspecial') {
      if (f.t === 2) au.sfx('shield', {v: .8}); if (f.t === 9) { v.quad('ring', 'guard', new V(x + F * .5, y + .9, .3), .35, .9, F > 0 ? 0 : Math.PI, .22); au.sfx('dash', {v: .9, rate: .9}); }
      if (f.t >= 9 && f.t <= 24) { if (f.ground && f.t % 2) v.dust(foot, 2, {dir: -F, v: 4, size: .26}); if (f.t % 4 === 1) v.quad('lines', 'guard', new V(x + F * 1.0, y + .95, .2), .9, .95, F > 0 ? Math.PI : 0, .16, null, 5); }
    }
  }
  // エルフィンの必殺技: ためている間は杖の先に力が集まり、雷は撃つコマに走る
  magic(f, now) {
    const T = this.trailT, key = 'mg' + f.slot, m = MOVES.elfin[f.move]; if (!m.charge || !m.charge.sp) return; const at = f.move + f.t + ':' + f.charge; if (T[key] === at) return; T[key] = at;
    const V = THREE.Vector3, v = this.v, F = f.face, w = this.views[f.slot]?.k.nodes.weaponR; if (!w) return;
    const tip = w.localToWorld(new V(0, 0, .98)); tip.z += .25; const u = f.charge / m.charge.max, pal = {nspecial: 'fire', sspecial: 'volt', dspecial: u >= .98 ? 'staff' : 'ice'}[f.move];
    if (f.t <= m.charge.from + 1 && f.t >= 3) {
      const a = Math.random() * 6.3, r = .5 + u * .5, q = tip.clone().add(new V(Math.cos(a) * r, Math.sin(a) * r, 0)); v.spark(q, a + Math.PI, 3 + u * 5, pal);
      if (f.move === 'nspecial') { let o = T['o' + f.slot]; if (!o || o.t >= o.life) { o = v.quad('orb', 'fire', tip, .1, .1, 0, .12, null, 7); T['o' + f.slot] = o; } o.t = .02; o.o.position.copy(tip); o.o.scale.setScalar(.20 + .34 * u + .02 * Math.sin(now)); }
      if (f.move === 'sspecial' && now % 4 === 0) { const b = tip.clone().add(new V((Math.random() - .5) * 1.4, (Math.random() - .3) * 1.0, 0)); v.bolt(tip, b, .10 + .10 * u, .09); }
      if (f.move === 'dspecial' && now % 3 === 0) v.puff(q, {v: [(tip.x - q.x) * 6, (tip.y - q.y) * 6], size: .08 + .06 * u, life: .2, pal, grow: .4});
      if (f.charge > 0 && f.charge % 20 === 0) { v.quad('ring', pal, tip, .3 + .4 * u, .3 + .4 * u, 0, .2); au.sfx('cast', {v: .35, rate: 1 + u * .6}); }
      if (f.charge === m.charge.max) { v.quad('star', pal, tip, .8, .8, .4, .22, null, 8); v.quad('ring', pal, tip, 1, 1, 0, .26); }
    }
    if (f.move === 'sspecial') {
      const hs = m.hits.filter(h => !h.need || f.charge >= h.need), end = hs[hs.length - 1], a = new V(f.x / 1000 + F * .75, f.y / 1000 + 1.0, .45), b = new V(f.x / 1000 + F * (end.x + end.r) / 1000, a.y, .45);
      if (f.t === end.f0) { const z = 1 + .7 * u; v.bolt(a, b, .42 * z, .30); v.bolt(a, b, .30 * z, .22); v.quad('star', 'volt', a, .7 * z, .6 * z, F > 0 ? 0 : Math.PI, .18, null, 8); v.quad('ring', 'volt', a, .3 * z, .8 * z, F > 0 ? 0 : Math.PI, .24); v.quad('star', 'volt', b, .5 * z, .5 * z, .5, .2, null, 8); for (let i = 0; i < 14 + 14 * u; i++) v.spark(a.clone().lerp(b, Math.random()), Math.random() * 6.3, 3 + Math.random() * 6, 'volt'); this.shake = Math.max(this.shake, .15 + .3 * u); au.sfx('mr2', {v: .9}); au.sfx('mh2', {v: .5 + .4 * u}); }
    }
  }
  // 飛び道具を状態に合わせて出し入れする
  syncProjs(state, t) {
    const live = new Set(), dt = this.pt === undefined ? 0 : Math.min(.05, Math.max(0, t - this.pt)); this.pt = t;
    for (const p of state ? state.projs : []) {
      live.add(p.id); let m = this.projs.get(p.id); if (!m) { m = makeShot(p.kind); this.scene.add(m.o); this.projs.set(p.id, m); } m.kind = p.kind;
      m.o.position.set(p.x / 1000, p.y / 1000, .1); m.step(p, dt, this.v);
    }
    this.dropHolds(state); if (state) for (const f of state.fighters) if (f.st === 'attack' && f.charge > 0 && f.hitlag <= 0) this.smash(f, state.frame);
    if (state) for (const f of state.fighters) if (f.st === 'attack') (f.char === 'astral' ? this.special(f, state.frame) : this.magic(f, state.frame));
    // 振っている間、武器の先からきらめきと火の粉（エルフィンは若葉）がこぼれる
    if (state) for (const f of state.fighters) {
      if (f.st !== 'attack' || f.hitlag > 0) continue; const m = MOVES[f.char][f.move], key = 'tp' + f.slot, T = this.trailT; if (T[key] === state.frame || !m.hits.some(h => f.t >= h.f0 - 1 && f.t <= h.f1 + 1)) continue; T[key] = state.frame; const w = this.views[f.slot]?.k.nodes.weaponR; if (!w) continue;
      const D = this.v.D, e = f.char === 'elfin', q = new THREE.Vector3(), R = Math.random; for (let i = 0; i < 3; i++) { w.localToWorld(q.set(0, 0, .45 + R() * .65)); const a = R() * 6.28; if (e && i === 0) D.emit(q.x, q.y, q.z + .1, a, 1 + R() * 2, .03 + R() * .03, .35 + R() * .4, 'staff', 3, 2, 2); else D.emit(q.x, q.y, q.z + .1, a, .3 + R() * 1.6, i === 2 ? .05 + R() * .07 : .013 + R() * .018, .2 + R() * .35, e ? 'staff' : 'sword', i === 2 ? 1 : 2, -.6, 2.5); }
    }
    // 大きく吹っ飛んでいる人は煙の尾を引き、走り出しは土をける
    if (state) for (const f of state.fighters) {
      if (f.hitlag > 0 || f.st === 'dead') continue; const sp = Math.hypot(f.vx, f.vy), T = this.trailT, now = state.frame;
// 強く飛ばされた人は、通った道すじに、途切れない太い煙を残す。煙は体の後ろから、決まった間隔で置く
      const S = this.smoke || (this.smoke = {}), k = f.slot; if (f.st !== 'tumble' || f.hitstun <= 0 || f.hitlag > 0) S[k] = null; else if (!S[k]) S[k] = {x: f.x / 1000, y: f.y / 1000 + .85, on: sp > 215, n: 0};
      if (S[k] && S[k].on && sp > 95) { const o = S[k], x = f.x / 1000, y = f.y / 1000 + .85; let d = Math.hypot(x - o.x, y - o.y); const gap = .25; for (let q = 0; d > gap && q < 6; q++) { o.x += (x - o.x) / d * gap; o.y += (y - o.y) / d * gap; d -= gap; o.n++; const r = Math.random; this.v.ball(new THREE.Vector3(o.x + (r() - .5) * .14, o.y + (r() - .5) * .14, -.35 - (o.n % 5) * .07), .27 + .08 * r() + .08 * (o.n % 3 === 0), .60 + .22 * r(), f.vx * .0012, f.vy * .0012 + .3); } }
      if (f.ground && f.hitlag <= 0 && Math.abs(f.vx) > 70 && (f.st === 'turn' || f.st === 'idle') && now % 2 === 0 && T['s' + k] !== now) { T['s' + k] = now; const w = Math.sign(f.vx); this.v.puff(new THREE.Vector3(f.x / 1000 + w * (.25 + Math.random() * .2), f.y / 1000 + .10, .25), {v: [w * 1.6, .7], size: .16 + .06 * Math.random(), life: .34}); }   // 止まる・切り返すとき、足もとで土が立つ
      if (f.st === 'dash' && f.ground && f.t === 1 && T['d' + f.slot] !== now) { T['d' + f.slot] = now; this.v.dust(new THREE.Vector3(f.x / 1000, f.y / 1000, 0), 4, {dir: -f.face, v: 3.5}); }
    }
    for (const [id, m] of this.projs) if (!live.has(id)) { dropShot(this.scene, m); this.projs.delete(id); }
  }
  // 試合前の準備: 飛び道具・バリア・光の粒などを一度だけ描いておき、初めて出た瞬間に画面が引っかからないようにする
  warm(renderer, camera) {
    const tmp = ['fire', 'ember', 'icebolt', 'tornado'].map(k => { const m = makeShot(k); m.o.position.set(0, -60, 0); this.scene.add(m.o); return m; });
    const p = new THREE.Vector3(0, -60, 0); this.v.impact(p, 0, 1, 'sword'); this.v.dust(p, 2); this.v.slam(p, 1);  this.v.bolt(p, p.clone().setX(1), .3, .1); this.fx.burst(4, p, {life: .05}); this.fx.glow?.(p, {r: 1, life: .05}); this.fx.ring?.(p, {r: 1, life: .05, y: -60});
    for (const v of this.views) { v.bubble.visible = true; v.bubble.position.set(0, -60, 0); if (v.shield) { v.shield.visible = true; v.shield.position.set(0, -60, 0); } }
    try { renderer.compile(this.scene, camera); renderer.render(this.scene, camera); } catch (e) { console.warn(e); }
    for (const m of tmp) dropShot(this.scene, m); this.v.clear();
    for (const v of this.views) { v.bubble.visible = false; if (v.shield) v.shield.visible = false; }
    this.fx.clear();
  }
  clear() { this.syncProjs(null, this.pt || 0); this.fx.clear(); this.v.clear(); this.seen.clear(); this.shake = 0; }
}
