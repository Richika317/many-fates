// 対戦の計算が出した出来事（当たった、撃墜された、着地した…）を、エフェクトと音に変える
import {iceBlock} from '../../ra/ice.js';
import {makeHalo} from './grapple.js';
import * as THREE from 'three';
import {flashPos} from './flash.js';
import {FX} from '../../ra/fx.js';
import * as au from '../../ra/audio.js';
import {SLOT_COLOR, chargeBeat, STAR_FLY} from './fighterview.js';
import {MOVES} from '../sim/moves.js';
import {STAGES} from '../sim/stage.js';
import {lethal} from './lethal.js';
import {isSplat, SPLAT, frontAt} from './splat.js';
import {band} from './smoke.js';
import {Vfx, makeShot, dropShot, ENCHANT, SPELL} from './vfx.js';
import {ArenaFx} from './arenafx.js';
import {parryFx} from './parry.js';
import {CHARS} from '../sim/chars.js';

const KEEP = 240;   // 何フレーム前まで「再生済み」を覚えておくか
// その場所の真下にある床の高さ。無ければ null
export const floorUnder = (id, x, y) => { const S = STAGES[id]; let b = null; for (const p of [S.ground, ...S.platforms]) if (x >= p.x0 && x <= p.x1 && p.y <= y + 200 && (b === null || p.y > b)) b = p.y; return b; };
export class FxView {
  constructor(scene) { this.scene = scene; this.projs = new Map(); this.fx = new FX(scene); this.v = new Vfx(scene); this.arena = new ArenaFx(scene, this.v); this.trailT = {}; this.seen = new Map(); this.shake = 0; this.views = []; }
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
    const v = state.fighters[e.slot], lt = state.fighters.find(f => f.slot !== e.slot && f.st === 'attack' && f.char === 'elfin' && SPELL[f.move] && f.hitlag > 0); if (lt) return SPELL[lt.move];
    const a = state.fighters.find(f => f.slot !== e.slot && (f.st === 'attack' || f.st === 'hold' || f.st === 'throw') && f.hitlag > 0);
    // 消えた弾（当たった弾）か、当て続けている竜巻
    const now = new Set(state.projs.map(p => p.id)), gone = [...this.projs].find(([id]) => !now.has(id)), kind = gone ? gone[1].kind : state.projs.some(p => p.kind === 'tornado' && Math.abs(p.x - v.x) < 1500) ? 'tornado' : '';
    if (!a && kind) return {fire: 'fire', icebolt: 'ice', ember: 'fire', tornado: 'staff'}[kind];
    if (a && a.char === 'elfin' && a.st === 'attack' && ENCHANT[a.move]) return ENCHANT[a.move];
    return (a ? a.char : v.char === 'astral' ? 'elfin' : 'astral') === 'elfin' ? 'staff' : 'sword';
  }
  // 斬った線の向き: 当てた人の武器の先が、いま動いている向き。立ちすぎると画面を横切らないので、60°までに寝かせる。武器の攻撃でなければ null
  cutOf(state, slot) {
    const a = state.fighters.find(f => f.slot !== slot && f.st === 'attack' && f.hitlag > 0), P = a && this.views[a.slot] && this.views[a.slot].trail.p; if (!P || P.length < 8 || P[0][6] <= .01 && P[4][6] <= .01) return null;
    const x = P[0][3] - P[7][3], y = P[0][4] - P[7][4]; if (Math.hypot(x, y) < .03) return null; let g = Math.atan2(y, x); const m = 1.05; if (Math.abs(Math.cos(g)) < Math.cos(m)) g = Math.atan2(Math.sign(y) * Math.sin(m), (Math.sign(x) || a.face) * Math.cos(m)); return g;
  }
  // 画面にぶつかった: 手前いっぱいに集中線と輪
  smack(cam, h) {
    const d = frontAt(cam, h) * 1.02, H = Math.tan(cam.fov * Math.PI / 360) * d, c = new THREE.Vector3(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position);
    for (const [n, s, l] of [['lines', 2.3, .34], ['ring', 1.5, .36], ['glow', 1.6, .3]]) { const q = this.v.quad(n, 'light', c, H * s, H * s, 0, l, null, 5); q.o.quaternion.copy(cam.quaternion); } this.shake = 1; au.sfx('impact', {v: 1}); au.sfx('gshat', {v: .5, rate: .8});
  }
  // a: 投げた人、v: 投げられた人
  toss(a, v, e, ang, p) {
    const pal = a.char === 'elfin' ? 'staff' : 'sword', gp = this.views[a.slot]?.gripP, id = a.st === 'throw' ? a.dk.slice(1) : 'k', at = gp ? new THREE.Vector3(gp.x, gp.y, .5) : p;
    if (id !== 'k' && this.views[e.slot]) this.views[e.slot].hitY = .9;   // 投げは、投げる人から離れるほうへのけぞって飛ぶ
    if (id === 'k') { at.y -= .42; this.v.impact(at, a.face > 0 ? .3 : 2.84, .05, pal); this.views[e.slot]?.flash(.6); this.shake = Math.max(this.shake, .06); au.sfx('hit', {v: .6}); return; }
    if (id === 'd') { const c = new THREE.Vector3(at.x, a.y / 1000, 0); this.v.crown(c, 1.9, .55, a.char === 'elfin' ? 'staff' : 'guard', .36); this.v.dust(c, 14, {v: 7, size: .36}); this.v.quad('ring', pal, new THREE.Vector3(c.x, c.y + .12, .5), .3, 1.3, Math.PI / 2, .26); this.shake = Math.max(this.shake, .34); au.sfx('impact', {v: .55}); au.sfx('hit', {v: .6}); }
    else { const f = id === 'f'; if (f) this.v.impact(at, ang, .16, pal); else this.v.quad('lines', pal, at, 1.1, 1.1, ang, .2); for (let i = 0; i < 9; i++) this.v.spark(at, ang + (Math.random() - .5) * .9, 4 + Math.random() * 6, pal); const foot = new THREE.Vector3(a.x / 1000, a.y / 1000, 0); this.v.dust(foot, 6, {v: 3.6}); if (id === 'u') this.v.crown(foot, 1.15, .50, 'light', .32); this.shake = Math.max(this.shake, f ? .2 : id === 'u' ? .22 : .12); au.sfx('hit', {v: f ? .8 : .5}); au.sfx('dash', {v: .6}); }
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
      // 撃墜になる一撃（原作）: 赤い稲妻が走り、そのあとの煙も赤く光る
      if (f.st === 'tumble' && e.v >= 50 && lethal(state, e.slot)) { (this.doom || (this.doom = {}))[e.slot] = 1; const Z = .7, at = p.clone().setZ(Z); for (let i = 0; i < 6; i++) { const g = ang + Math.PI * (i % 2) + (Math.random() - .5) * 1.1, L = 2 + Math.random() * 2.2; this.v.bolt(at, new THREE.Vector3(p.x + Math.cos(g) * L, p.y + Math.sin(g) * L, Z), .62, .28 + Math.random() * .14, 'doom'); } this.v.quad('lines', 'doom', at, 3.4, 3.4, ang, .34, null, 7); this.v.quad('glow', 'doom', at, 3, 3, 0, .34, null, 5); this.shake = Math.max(this.shake, .7); }
      const deadly = f.st === 'tumble' && e.v >= 50 && lethal(state, e.slot); if (this.warp && (big || deadly)) this.warp.go(p, Math.min(1, .35 + e.v / 500 + (deadly ? .35 : 0)));   // 重い一撃: 当たった所から景色がゆがむ
      if (mid) { const fl = floorUnder(state.stageId, f.x, e.y); if (fl !== null) this.v.bounce(p, Math.max(.35, Math.min(2.8, ang)), big ? 22 : 9, big ? 9 : 6.5, pal, fl / 1000); }
      this.v.impact(p, ang, pow, pal, this.cutOf(state, e.slot)); if (f.ground && mid) this.v.dust(new THREE.Vector3(f.x / 1000, f.y / 1000, 0), 4, {v: 4});
      this.views[e.slot]?.flash(big ? .35 : .25);   // 白く光らせすぎると、当たった形が見えない
       this.shake = Math.max(this.shake, big ? .5 : mid ? .22 : .06);
      au.sfx(big ? 'crit' : 'hit', {v: big ? 1 : mid ? .8 : .55});
    } else if (e.k === 'ko' && e.v) { au.sfx('dodge2', {v: .7, rate: .55}); (this.stars || (this.stars = [])).push({t: (isSplat(state.fighters[e.slot]) ? SPLAT.hit : STAR_FLY) / 60, v: this.views[e.slot], c: SLOT_COLOR[e.slot], splat: isSplat(state.fighters[e.slot]) ? 1 : 0}); this.shake = Math.max(this.shake, .25);
    } else if (e.k === 'ko') {
      const c = SLOT_COLOR[e.slot];
      for (let i = 0; i < 4; i++) fx.burst(40, p, {c: i % 2 ? '#ffffff' : c, v: 22 + i * 6, up: 0, life: .9, size: .7, g: 0});
      fx.glow?.(p, {r: 9, c, life: .6}); this.shake = 1; au.sfx('impact', {v: 1});
      // 撃墜の光の柱: 飛んでいった場所から台の中心へ向けて、その人の色の光が走る
      const to = new THREE.Vector3(0, 2, 0), dir = to.clone().sub(p), len = Math.min(46, dir.length() * 1.6) || 20, ang = Math.atan2(dir.y, dir.x);
      const at = new THREE.Vector3(p.x + Math.cos(ang) * len / 2, p.y + Math.sin(ang) * len / 2, 1); this.v.quad('pillar', 'sky', at, len / 2, 2.5, ang, .62, null, 20); this.v.quad('glow', 'guard', p.clone().setZ(1.1), 4, 4, 0, .4, null, 21);
      for (let i = 0; i < 26; i++) { const u = Math.random() * len * .8, w = (Math.random() - .5) * 3.4; this.v.D.emit(p.x + Math.cos(ang) * u - Math.sin(ang) * w, p.y + Math.sin(ang) * u + Math.cos(ang) * w, 1.2, ang, 6 + Math.random() * 16, .03 + Math.random() * .05, .5 + Math.random() * .5, ['volt', 'guard', 'fire', 'staff', 'grav'][i % 5], i % 3 ? 0 : 1, 2, 2); }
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
    else if (e.k === 'orb') { p.y += .25; this.v.quad('star', 'blade', p, 1.5, 1.5, Math.random() * 3, .26, null, 8); this.v.quad('ring', 'blade', p, .5, 1.5, 0, .32); this.v.quad('glow', 'blade', p, 2, 2, 0, .34); this.v.dust(new THREE.Vector3(p.x, p.y - .25, 0), 12, {v: 7, size: .4}); for (let i = 0; i < 18; i++) this.v.spark(p, Math.random() * 6.3, 4 + Math.random() * 8, 'blade'); this.shake = Math.max(this.shake, .4); au.sfx('impact', {v: .7, rate: 1.25}); }
    else if (e.k === 'share') { const c = SLOT_COLOR[e.slot], m = state.fighters[e.v]; if (m && m.st !== 'dead') fx.burst(22, new THREE.Vector3(m.x / 1000, m.y / 1000 + 1, .4), {c, v: 6, up: 2, life: .6, size: .34, g: -4}); au.sfx('cast', {v: .8, rate: 1.25}); }
    else if (e.k === 'freeze') { p.y += .8; this.v.quad('ring', 'ice', p, 1, 1, 0, .34); for (let i = 0; i < 16; i++) this.v.spark(p, Math.random() * 6.3, 4 + Math.random() * 7, 'ice'); au.sfx('frost', {v: .9}); }
    else if (e.k === 'thaw') { this.v.quad('star', 'ice', p, .8, .8, .3, .2, null, 8); for (let i = 0; i < 22; i++) this.v.spark(p, Math.random() * 6.3, 4 + Math.random() * 9, 'ice'); this.fx.shards?.({x: p.x, y: p.y - .8, z: 0}, {n: 12, r: .5, h: 1.4, s: 1, v: 5, life: .7}); au.sfx('shatter', {v: .8}); }
    else if (e.k === 'wall') { const k = Math.min(1, e.v / 700); this.v.quad('ring', 'light', p, .7 + .6 * k, .7 + .6 * k, 0, .26); this.v.dust(p.clone(), 8 + 8 * k, {v: 4 + 4 * k, size: .34}); this.shake = Math.max(this.shake, .12 + .3 * k); au.sfx('land', {v: .8, rate: .8}); }
    else if (e.k === 'burst') { this.v.quad('ring', 'staff', p, 2.2, 2.2, 0, .42); this.v.quad('lines', 'staff', p, 2.4, 2.4, 0, .24); this.v.dust(new THREE.Vector3(p.x, p.y - .9, 0), 18, {v: 9, size: .5}); this.shake = Math.max(this.shake, .4); }
    else if (e.k === 'counter') { this.v.impact(p, Math.PI / 2, .8, 'light'); this.shake = Math.max(this.shake, .4); au.sfx('jguard', {v: .9}); }
    else if (e.k === 'sdi') { const X = Math.floor(e.v / 3) - 1, Y = e.v % 3 - 1, o = new THREE.Vector3(p.x - X * .6, p.y - Y * .6, .5); this.v.streak(o, p.clone().setZ(.5), 'guard', .16, .2); this.v.quad('ring', 'guard', p, .25, .7, 0, .16); au.sfx('dodge', {v: .3, rate: 1.7}); }   // ずらし: 動いたぶんだけ水色の筋が走る
    else if (e.k === 'di') { const f = state.fighters[e.slot], a = Math.atan2(f.vy, f.vx), o = new THREE.Vector3(p.x, p.y, .5); this.v.streak(o, o.clone().add(new THREE.Vector3(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0)), 'guard', .10, .3); this.v.quad('ring', 'guard', p, .5, 1.1, 0, .22); }   // ベク変: 変えた後の飛ぶ向きへ水色の筋
    else if (e.k === 'stomp') { this.v.quad('ring', 'light', p, .3, 1.1, Math.PI / 2, .22); this.v.quad('star', 'light', p, .7, .7, 0, .16, null, 8); this.v.dust(p, 5, {v: 3}); this.shake = Math.max(this.shake, .1); au.sfx('jump', {v: .6, rate: 1.25}); au.sfx('hit1', {v: .5, rate: 1.2}); }   // 踏み台ジャンプ
    else if (e.k === 'clash') { const b = Math.min(1.5, .7 + e.v / 200); this.v.quad('star', 'light', p, b, b, Math.random() * 3, .2, null, 8); this.v.quad('ring', 'sword', p, .3 * b, 1.3 * b, 0, .24); for (let i = 0; i < 14; i++) this.v.spark(p, Math.random() * 6.3, 5 + Math.random() * 8, 'light'); this.shake = Math.max(this.shake, .12 + e.v / 900); au.sfx('bash', {v: .7, rate: 1.35}); au.sfx('guard', {v: .5, rate: 1.7}); }   // 相殺
    else if (e.k === 'parry') { const d = state.fighters[e.slot], w = this.views[e.slot]; parryFx(this.v, {x: d.x / 1000, y: d.y / 1000}, CHARS[d.char].height / 1000, p, d.face, au.sfx); if (w) { w.parryT = 0; const n = w.k && w.k.nodes.head; if (n) { const q = new THREE.Vector3(); this.v.quad('star', 'volt', q, .2, .2, .4, 16 / 60, (k, dt, m) => { n.getWorldPosition(q); m.position.set(q.x + d.face * .13, q.y + .12, .6); m.visible = k > .2; }, 9); } } this.shake = Math.max(this.shake, .22); }
    else if (e.k === 'ledge') { this.v.quad('star', 'light', p, .4, .4, 0, .16); au.sfx('land', {v: .5, rate: 1.3}); }
    else if (e.k === 'kick') { p.z = 0; p.y += .5; this.v.quad('ring', 'guard', p, .3, 1, Math.PI, .24); this.v.dust(p, 7, {v: 4.5}); au.sfx('jump', {v: .6}); }
    else if (e.k === 'tech') { p.z = 0; this.v.dust(p, 6, {v: 5}); this.v.quad('ring', 'guard', p, .8, .8, 0, .28); au.sfx('dodge', {v: .7, rate: 1.2}); }
    else if (e.k === 'down') { p.z = 0; this.v.crown(p, 1.7, .52, 'guard', .38); this.v.dust(p, 8, {v: 5, size: .34}); this.shake = Math.max(this.shake, .15); }
    else if (e.k === 'warp') { const n = e.v ? 'light' : 'staff'; this.v.quad('star', n, p, e.v ? 1 : .6, e.v ? 1.5 : 1.1, Math.PI / 2, .26, null, 8); this.v.quad('ring', n, p, e.v ? 1.5 : .8, e.v ? 1.5 : .8, 0, .32); au.sfx(e.v ? 'cast' : 'dodge', {v: .7}); }
    else if (e.k === 'grab') { const a = state.fighters[e.slot], pal = a.char === 'elfin' ? 'staff' : 'sword', q = new THREE.Vector3(a.x / 1000 + a.face * .72, a.y / 1000 + 1.22, .5); this.v.quad('star', pal, q, .42, .42, .4, .14, null, 8); this.v.seize(new THREE.Vector3(a.x / 1000 + a.face * .45, a.y / 1000 + .95, 0), new THREE.Vector3(a.x / 1000 + a.face * .75, a.y / 1000 + 1.0, 0)); this.shake = Math.max(this.shake, .07); au.sfx('bash', {v: .5, rate: 1.25}); au.sfx('dodge', {v: .5, rate: .8}); }
    else if (e.k === 'throw') { /* 光と音は、投げ方に合わせて toss で出す */ }
    else if (e.k === 'reflect') { const v = this.views[e.slot], d = state.fighters[e.slot].face > 0 ? 0 : Math.PI; if (v) v.sflash = 1; this.v.quad('star', 'guard', p, .9, .9, d, .22, null, 8); this.v.quad('ring', 'guard', p, .5, 1.2, d, .3); this.v.quad('lines', 'guard', p, 1.5, 1.5, d, .24, null, 7); this.shake = Math.max(this.shake, .3); au.sfx('jguard', {v: .9}); }
    else if (e.k === 'dodge') { p.z = 0; this.v.dust(p, 4, {v: 3}); au.sfx('dodge', {v: .5}); }
    else if (e.k === 'jump') { p.z = 0; if (e.v) this.v.quad('ring', 'guard', p.clone().setY(p.y + .05), .22, .62, Math.PI / 2, .28); else this.v.dust(p, 4, {v: 2.6, size: .22}); au.sfx('jump', {v: .4}); }
  }
  update(dt, camera) {
    this.fx.update(dt); this.v.update(dt);
    if (this.stars) this.stars = this.stars.filter(s => { if ((s.t -= dt) > 0) { if (s.v && s.v.sky) s.p = s.v.sky.p.clone(); return true; } const cam = s.v && s.v.cam; if (s.splat === 1 && cam) { this.smack(cam, s.v.h); s.splat = 2; s.t = (SPLAT.pillar - SPLAT.hit) / 60; return true; } if (s.splat) { if (cam) { const d = cam.position.z, H = Math.tan(cam.fov * Math.PI / 360) * d; this.v.quad('pillar', 'sky', new THREE.Vector3(cam.position.x, cam.position.y - H * .1, .8), H * 1.2, 2.6, Math.PI / 2, .7, null, 20); this.shake = Math.max(this.shake, .8); au.sfx('impact', {v: .9}); } return false; } if (!s.p) return false; for (const [w, a] of [[7, 0], [4.4, .785]]) this.v.quad('star', 'light', s.p, w, w, a, .5, null, 9); this.fx.glow?.(s.p, {r: 4, c: s.c, life: .5}); au.sfx('gshat', {v: .9, rate: 1.7}); return false; });   // 星が光る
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
    // 渦を巻いて、武器の先へ集まる光
    if (now % 5 === 0) v.gather(() => { const q = n.localToWorld(new V(0, 0, .7)); q.z += .3; return q; }, 6 + Math.round(5 * u), 1.0 + .5 * u, pal, {spin: f.face, size: 1.5 + .6 * u});
    // 刃にそって走る光
    if (now % 3 === 0) v.streak(hilt, tip, now % 6 ? 'light' : pal, .05 + .07 * u, .1);
    const b = chargeBeat(f, m).n; if (b !== h.beat) { h.beat = b; au.sfx('gshat', {v: .16 + .16 * u, rate: 1.3 + .9 * u}); v.quad('star', 'light', tip, .35 + .35 * u, .35 + .35 * u, Math.random(), .12, null, 8); if (b % 2 === 0) { v.quad('ring', pal, new V(x, y + .1, .3), 1.0 + .5 * u, .22, 0, .3); v.dust(new V(x, y, 0), 2 + Math.round(u * 3), {v: 2 + 2 * u, size: .18 + .12 * u}); } }
    if (f.charge >= m.charge.max && !h.full) { h.full = true; v.quad('star', 'light', tip, 1.9, 1.9, .3, .32, null, 9); v.quad('star', 'light', body, 1.6, 1.6, .8, .24, null, 8); v.quad('ring', pal, body, .6, 2.1, 0, .36); v.glitter(body, 26, .8, 'light'); au.sfx('jguard', {v: .8, rate: 1.45}); this.shake = Math.max(this.shake, .1); }
  }
  // 溜めている途中で攻撃を受けたときなどは、音を止める
  dropHolds(state) { for (const k in this.holds || {}) { const f = state && state.fighters[k]; if (!f || f.st !== 'attack' || !f.charge) { this.holds[k].stop(); delete this.holds[k]; } } }
    special(f, now) {
    const T = this.trailT, key = 'sp' + f.slot, LP = this.spT || (this.spT = {}), p = LP[f.slot]; if (f.t > 0 && f.t <= 400) { const same = p && p.m === f.move && f.t >= p.t; if (p && p.m === f.move && f.t > 1 && f.t < p.t && p.t - f.t <= 9) return;   // 通信対戦の巻き戻しで少し戻っただけなら、もう一度は出さない
      LP[f.slot] = {m: f.move, t: f.t}; const from = same ? p.t + 1 : 1; if (f.t > from && f.t - from <= 9) for (let t = from; t < f.t; t++) this.special({...f, t}, now); LP[f.slot] = {m: f.move, t: f.t}; }   // 飛ばしたコマの音と光を、まとめて出す
    const at = f.move + f.t + (f.move === 'uspecial' && f.t === 40 && !f.ground ? now : ''); if (T[key] === at) return; T[key] = at;   // ヒットストップで止まっていても、同じコマでは 1 回だけ
    const V = THREE.Vector3, x = f.x / 1000, y = f.y / 1000, F = f.face, v = this.v, foot = new V(x, y, 0);
    if (f.move === 'sspecial') {
      const H = MOVES.astral.sspecial.hits, i = f.t === 17 ? 0 : H.findIndex((h, k) => k && f.t === h.f0), q = flashPos(f), qx = q.x / 1000, qy = q.y / 1000, d = q.face, C = new V(x + F * .9, y + .95, .5), last = H.length - 1;
      if (f.t === 3) { const c = new V(x - F * .2, y + .9, .5); v.quad('star', 'light', c, .8, .8, .3, .24, null, 8); v.quad('ring', 'sword', c, 1.0, .3, 0, .18); au.sfx('charge', {v: .45, rate: 2.2}); }
      if (f.t === 11) { T['x' + f.slot] = x; v.quad('lines', 'sword', new V(x + F * .3, y + .9, .3), 1.5, .9, F > 0 ? 0 : Math.PI, .2, null, 7); v.quad('ring', 'light', new V(x, y + .9, .3), .4, 1.3, F > 0 ? 0 : Math.PI, .24); if (f.ground) v.dust(foot, 9, {dir: -F, v: 7, size: .36}); au.sfx('dash', {v: .8}); }
      if (f.t > 11 && f.t <= 18) v.streak(new V(x - F * 1.2, y + .7 + Math.random() * .6, .3), new V(x + F * .3, y + .7 + Math.random() * .6, .3), f.t % 2 ? 'light' : 'sword', .06, .22);
      // 消えて、別の所に現れる: 通り道に光の筋、現れた所に光の輪
      const pv = T['q' + f.slot]; if (q.hide && !(pv && pv.h)) { const o = flashPos({...f, t: f.t - 1}); v.quad('star', 'light', new V(o.x / 1000, o.y / 1000 + .9, .4), .8, .8, Math.random(), .14, null, 8); v.streak(new V(o.x / 1000, o.y / 1000 + .9, .35), new V(qx, qy + .9, .35), 'light', .10, .20); v.streak(new V(o.x / 1000, o.y / 1000 + 1.05, .35), new V(qx, qy + .75, .35), 'sword', .05, .24); }
      T['q' + f.slot] = {h: q.hide};
      if (i >= 0 && i < last) { const a = [.05, -1.0][i] * (d > 0 ? 1 : -1) + (d > 0 ? 0 : Math.PI), c = Math.cos(a), n = Math.sin(a), L = 1.45, A = C.clone().add(new V(-c * L, -n * L, 0)), B = C.clone().add(new V(c * L, n * L, 0)); v.cutline(A, B, 'sword', .11, .34); v.streak(A.clone().lerp(B, .1), B, 'light', .05, .18); for (let k = 0; k < 8; k++) v.spark(A.clone().lerp(B, Math.random()), a + (Math.random() - .5) * .8, 4 + Math.random() * 8, 'sword'); au.sfx('triple', {v: .75, rate: 1 + i * .07}); this.shake = Math.max(this.shake, .08); }
      if (f.t === 31) { const c = new V(x + F * .1, y + .5, .5); v.quad('star', 'light', c, .9, .9, .5, .2, null, 9); v.quad('ring', 'sword', c, 1.2, .3, 0, .16); }
      if (i === last) { const c = new V(x + F * .6, y + 1.1, .5), a = F > 0 ? .55 : Math.PI - .55; v.slash(c, 2.5, a, F, 'sword', .36); v.slash(c.clone().setZ(.45), 1.9, a, F, 'light', .26); v.cutline(new V(x - F * .6, y + .1, .55), new V(x + F * 2.0, y + 2.6, .55), 'light', .10, .4); if (f.ground) { v.slam(new V(x + F * .8, y, 0), 2.0, 'light'); v.dust(new V(x + F * .8, y, 0), 10, {v: 7, size: .4}); } au.sfx('bswing', {v: 1, rate: .85}); this.shake = Math.max(this.shake, .3); }
    } else if (f.move === 'uspecial') {
      const m = MOVES.astral.uspecial.move, n = f.t - m.f0;
      if (n === 0) { v.slam(new V(x, y, 0), 2.2, 'light'); if (f.ground || f.y < 300) v.dust(foot, 10, {v: 6, size: .36}); this.shake = Math.max(this.shake, .2); au.sfx('bswing', {v: .9});
T['g' + f.slot] = v.quad('column', 'blade', new V(x, y + 1.7, -.45), 1.25, 2.9, 0, (m.f1 - m.f0 + 14) / 60, null, 4); T['g' + f.slot].o.layers.set(0); /* にじませると人まで白くなる */ v.quad('swirl', 'blade', new V(x, y + .25, .2), 1.7, .42, 0, .34, null, 6); }
      if (n === 2) v.slash(new V(x + F * .1, y + 1.0, .5), 2.2, F > 0 ? .25 : Math.PI - .25, F, 'sword', .34);   // 1 回の大きな切り上げ
      if (n >= 0 && f.t <= m.f1) {
for (let i = 0; i < 4; i++) { const q = x + (Math.random() - .5) * 1.9, up = Math.PI / 2 + (Math.random() - .5) * .12; v.D.emit(q, y - .3 + Math.random() * 1.2, .35, up, 5 + Math.random() * 9, i % 4 ? .010 + Math.random() * .010 : .05 + Math.random() * .05, .22 + Math.random() * .3, i % 2 ? 'blade' : 'light', i % 4 ? 0 : 1, 0, 1.5); }
        if (n % 3 === 0 && n > 2) { const c = new V(x + F * .55, y + 1.3, .55); v.streak(c.clone().add(new V(-F * .55, -.7, 0)), c.clone().add(new V(F * .45, .75, 0)), 'sword', .10, .16); au.sfx('hit', {v: .22, rate: 1.8}); }
      }
      const g = T['g' + f.slot]; if (g && f.t <= m.f1 + 6) g.o.position.set(x, y + 1.5, -.45);
      if (f.t === 33) { const c = new V(x, y + 2.1, .5); v.quad('star', 'light', c, .8, .8, .3, .2, null, 8); v.quad('ring', 'light', c, .7, .7, 0, .24); au.sfx('charge', {v: .4, rate: 2}); }
      if (f.t === 37) { v.slash(new V(x + F * .1, y + 1.1, .5), 2.6, F > 0 ? .25 : Math.PI - .25, -F, 'sword', .30); v.slash(new V(x + F * .1, y + 1.1, .45), 2.0, F > 0 ? .1 : Math.PI - .1, -F, 'light', .24); this.shake = Math.max(this.shake, .25); au.sfx('bswing', {v: 1, rate: .7}); }
      if (f.t >= 38 && f.t <= 41 && !f.ground) for (let i = 0; i < 6; i++) v.D.emit(x + (Math.random() - .5) * 1.4, y + .6 + Math.random() * 2, .35, Math.PI / 2, 4 + Math.random() * 7, .010 + Math.random() * .012, .2 + Math.random() * .25, i % 2 ? 'blade' : 'light', 0, 0, 1.5);
    } else if (f.move === 'fsmash') {
      if (f.t === 27 && f.ground) v.dust(new V(x + F * .7, y, 0), 6, {v: 4, size: .28});   // 踏みこみ
      if (f.t === 29) au.sfx('bswing', {v: 1, rate: .85});
      if (f.t === 32 && f.ground) { v.dust(new V(x + F * 1.7, y, 0), 12, {v: 7, size: .38}); v.slam(new V(x + F * 1.7, y, 0), 1.7, 'light'); this.shake = Math.max(this.shake, .22); }
    } else if (f.move === 'dsmash') {
      if (f.t === 26) au.sfx('bswing', {v: 1, rate: .72});
      if (f.t === 29 && f.ground) { const c = new V(x + F * 1.35, y, 0); v.slam(c, 2.8, 'light'); v.slam(c, 1.9); v.dust(c, 16, {v: 7.5, size: .44}); v.quad('star', 'sword', c.clone().setY(y + .2).setZ(.5), 1.1, .7, 0, .22, null, 8); for (let i = 0; i < 14; i++) v.spark(c, Math.PI / 2 + (Math.random() - .5) * 2.4, 5 + Math.random() * 9, 'sword'); this.shake = Math.max(this.shake, .42); au.sfx('impact', {v: .8, rate: .95}); }
    } else if (f.move === 'usmash') {
      if (f.t === 23) { v.dust(foot, 12, {v: 6.5, size: .36}); v.quad('ring', 'light', new V(x, y + .1, .3), 1.6, .30, 0, .26); this.shake = Math.max(this.shake, .14); }   // 床を蹴る
      if (f.t === 26) { const c = new V(x + F * .05, y + 1.75, .5); v.slash(c, 2.1, Math.PI / 2, F, 'sword', .32); v.slash(c.clone().setZ(.45), 1.6, Math.PI / 2, F, 'light', .22); au.sfx('bswing', {v: .9, rate: 1.05}); }
      if (f.t === 42) { v.dust(foot, 8, {v: 4.5, size: .30}); au.sfx('land', {v: .5}); }
    } else if (f.move === 'dspecial') {
      if (f.t === 25 && f.hitIds.length) { const c = new V(x + F * 1.2, y + .95, .45); v.quad('star', 'guard', c, 1.5, 1.5, .3, .22, null, 8); v.quad('ring', 'guard', c, .5, 2.0, 0, .32); v.quad('ring', 'light', c, .3, 1.3, 0, .24); for (let i = 0; i < 26; i++) v.spark(c, (F > 0 ? 0 : Math.PI) + (Math.random() - .5) * 2.4, 4 + Math.random() * 11, 'guard'); this.shake = Math.max(this.shake, .3); }   // 盾で打った瞬間（10の試練 のシールドバッシュと同じく、光・輪・飛び散る粒）
      if (f.t === 2) { au.sfx('shield', {v: .8}); const c = new V(x + F * .55, y + .92, .35); v.quad('star', 'guard', c, 1.1, 1.1, .4, .2, null, 8); v.quad('ring', 'guard', c, .3, 1.2, 0, .26); } if (f.t === 9) { v.quad('ring', 'guard', new V(x + F * .5, y + .9, .3), .35, .9, F > 0 ? 0 : Math.PI, .22); au.sfx('dash', {v: .9, rate: .9}); }
      if (f.t >= 9 && f.t <= 24) { if (f.ground && f.t % 2) v.dust(foot, 2, {dir: -F, v: 4, size: .26}); if (f.t % 4 === 1) v.quad('lines', 'guard', new V(x + F * 1.0, y + .95, .2), .9, .95, F > 0 ? Math.PI : 0, .16, null, 5); }
    }
  }
  // エルフィンのスマッシュは魔法。横 = 雷、上 = 体のまわりの竜巻、下 = 地面から突き上がる氷
  spell(f, now) {
    const T = this.trailT, key = 'es' + f.slot, m = MOVES.elfin[f.move], at = f.move + f.t + ':' + f.charge; if (T[key] === at) return; T[key] = at;
    const V = THREE.Vector3, v = this.v, F = f.face, x = f.x / 1000, y = f.y / 1000, u = f.charge / m.charge.max, w = this.views[f.slot]?.k.nodes.weaponR; if (!w) return; const tip = w.localToWorld(new V(0, 0, 1.0)); tip.z += .25;
    const hs = m.hits.filter(h => !h.need || f.charge >= h.need), a = m.hits[0].f0, R = Math.random, hold = f.t === m.charge.from;
    if (f.move === 'fsmash') {
      if (hold && now % 4 === 0) v.bolt(tip, tip.clone().add(new V((R() - .5) * 1.6, (R() - .4) * 1.2, 0)), .10 + .14 * u, .09);
      if (f.t === a - 5) { v.quad('orb', 'volt', tip, .5 + .4 * u, .5 + .4 * u, 0, .12, null, 7); au.sfx('charge', {v: .4, rate: 2.4}); }
      const end = Math.max(...hs.map(h => h.x + h.r)) / 1000;
      if (f.t === a || f.t === a + 3) { const p = new V(x + F * 1.05, y + .95, .45), q = new V(x + F * end, y + 1.0, .45), z = 1 + .5 * u; if (f.t === a) v.arc(p, q, z, .30); v.bolt(p, q, .30 * z, .16);
        if (f.t === a) { v.quad('zap', 'zap', p, .66 * z, .66 * z, 0, .16, null, 9).o.layers.set(0); v.quad('ring', 'zap', p, .3, 1.1 * z, F > 0 ? 0 : Math.PI, .26); v.quad('zap', 'zap', q, .62 * z, .62 * z, 1, .24, null, 9).o.layers.set(0); for (let i = 0; i < 16 + 18 * u; i++) v.spark(p.clone().lerp(q, R()), R() * 6.3, 3 + R() * 7, 'volt'); this.shake = Math.max(this.shake, .22 + .3 * u); au.sfx('mr2', {v: 1}); au.sfx('mh2', {v: .7 + .3 * u, rate: 1 - .15 * u}); } }
    } else if (f.move === 'usmash') {
      const r = Math.max(...hs.map(h => h.r)) / 1000;   // 判定と同じ大きさ
      if (hold && now % 2 === 0) { const g = R() * 6.3, q = .5 + .6 * u; v.streak(new V(x + Math.cos(g) * q, y + .15 + R() * 1.5, .4), new V(x + Math.cos(g + .9) * q, y + .3 + R() * 1.5, .4), 'staff', .03 + .03 * u, .18); if (now % 6 === 0) v.puff(new V(x + Math.cos(g) * q, y + .1, .3), {v: [-Math.sin(g) * 3, .6], size: .14 + .1 * u, life: .3}); }
      if (f.t === a - 2) { const o = T['tw' + f.slot]; if (o) dropShot(this.scene, o.m); const S = makeShot('tornado'); this.scene.add(S.o); T['tw' + f.slot] = {m: S, slot: f.slot, t: 0, r, top: Math.max(...hs.map(h => h.y + h.r)) / 1000}; v.slam(new V(x, y, 0), 1.6 * r, 'staff'); v.dust(new V(x, y, 0), 14, {v: 7, size: .4}); this.shake = Math.max(this.shake, .2 + .2 * u); au.sfx('mr3', {v: 1, rate: 1.1 - .2 * u}); }
      if (f.t === hs[hs.length - 1].f0) { v.quad('ring', 'staff', new V(x, y + 1.9 * r, .3), 1.6 * r, .5 * r, 0, .3); for (let i = 0; i < 22; i++) v.spark(new V(x + (R() - .5) * r, y + 1 + R() * r, .4), 1.57 + (R() - .5) * 1.2, 5 + R() * 9, 'staff'); this.shake = Math.max(this.shake, .3 + .2 * u); au.sfx('bswing', {v: .8, rate: 1.2}); }
    } else {
      if (hold && now % 3 === 0) { const g = R() * 6.3, q = tip.clone().add(new V(Math.cos(g) * .7, Math.sin(g) * .7, 0)); v.puff(q, {v: [-Math.cos(g) * 3, -Math.sin(g) * 3], size: .09 + .08 * u, life: .22, pal: 'ice', grow: .4}); }
      if (f.t === a - 1) { v.slam(new V(x + F * .4, y, 0), 1.8, 'light'); v.quad('ring', 'ice', new V(x + F * .4, y + .1, .4), .5, 1.8, 0, .3); this.shake = Math.max(this.shake, .3); au.sfx('impact', {v: .6, rate: 1.3}); }
      // 判定の 1 本ごとに、同じ所から氷の柱を生やす。遠い柱ほど遅く、少し高い
      for (const h of hs) if (h.y < 800 && f.t === h.f0) { const n = Math.abs(h.x) / 1000, X = x + F * h.x / 1000; this.fx.iceSpikes({x: X, z: .1}, {n: 5, r: .42, h: 1.7 + n * .08, life: .48}, y); v.quad('star', 'ice', new V(X, y + .5, .5), .7, .9, 0, .16, null, 8); for (let i = 0; i < 8; i++) v.spark(new V(X, y + .2, .5), 1.57 + (R() - .5) * 1.6, 4 + R() * 8, 'ice'); if (h.x > 0) au.sfx('ice', {v: .85, rate: 1 + n * .05}); }
    }
  }
  // 上スマッシュの竜巻: 判定が消えるまで体のまわりで回り続け、上へほどけて消える
  gales(state, dt) {
    const T = this.trailT; for (const k in T) if (k.startsWith('tw') && T[k]) { const o = T[k], f = state && state.fighters[o.slot], on = f && f.st === 'attack' && f.move === 'usmash' && f.t <= 44; if (f && f.hitlag <= 0) o.t += dt; if (!on) o.out = (o.out || 0) + dt * 6;
      const a = Math.min(1, o.t * 9) * (1 - Math.min(1, o.out || 0)); if (a <= 0 && o.t > .1 || !f) { dropShot(this.scene, o.m); T[k] = null; continue; }
      o.m.o.position.set(f.x / 1000, f.y / 1000 + .95, .1); o.m.step({y: f.y + 950, t: 20, life: 72, pw: 1000}, dt, this.v); const s = .55 + .45 * Math.min(1, o.t * 7); o.m.o.scale.set(o.r * s * 1.05, (o.top * .95) * s, o.r * s * 1.05); o.m.o.traverse(q => { if (q.isMesh && q.material.uniforms.a) q.material.uniforms.a.value = a; }); }
  }
  // エルフィンの弱 4 段: 突き出した杖の先端の飾りの真ん中で 火 → 氷 → 雷 → 風 がはじける（大きさは判定の円と同じ）
  burst4(f, pal, tip, a) {
    { const h = MOVES.elfin[f.move].hits[0]; tip = new THREE.Vector3((f.x + f.face * h.x) / 1000, (f.y + h.y) / 1000, tip.z); }   // 速い振りなので、1 コマ前の杖ではなく当たる所ではじけさせる
    const V = THREE.Vector3, v = this.v, h = MOVES.elfin[f.move].hits[0], F = h.x < 0 ? -f.face : f.face, c = tip.clone(), r = h.r / 1000, dir = F > 0 ? 0 : Math.PI, R = Math.random, k = f.t - a; if (k < 0 || k > 5) return;
    if (k === 0) { v.quad('ring', pal, tip, .18, .5, dir, .18); v.quad('star', pal, c, r * 1.7, r * 1.5, dir, .18, null, 8); this.shake = Math.max(this.shake, f.move === 'jab4' ? .12 : f.move === 'bair' ? .16 : .05); au.sfx(...{fire: ['mr0', {v: .5, rate: 1.3}], ice: ['ice', {v: .55, rate: 1.4}], volt: ['mr2', {v: .5, rate: 1.4}], staff: ['mr3', {v: .7, rate: 1.25}]}[pal]); }
    if (pal === 'fire') { if (k === 0) v.quad('orb', 'fire', c, r * 1.5, r * 1.5, 0, .20, null, 7); if (k < 4) for (let i = 0; i < 4; i++) { const g = R() * 6.3; v.puff(c.clone().add(new V(Math.cos(g) * r * .45, Math.sin(g) * r * .45, 0)), {v: [Math.cos(g) * 2 + F * 2, Math.sin(g) * 1.5 + 1.4], size: .20 + R() * .16, life: .24 + R() * .14, pal: 'fire', grow: .6}); v.spark(c, g, 2 + R() * 5, 'fire'); } }
    else if (pal === 'ice') { if (k === 0) for (let i = 0; i < 7; i++) { const g = dir + (i - 3) * .42 * F; v.streak(tip, c.clone().add(new V(Math.cos(g) * r * 1.15, Math.sin(g) * r * 1.15, 0)), 'ice', .05 + .05 * R(), .24); } if (k < 4) { v.puff(c.clone().add(new V((R() - .5) * r, (R() - .5) * r, 0)), {v: [F * 1.5, -.4], size: .24 + .1 * R(), life: .30, pal: 'ice', grow: 1.2}); v.glitter(c, 3, r * .8, 'ice', {v: 1.4, up: -.3}); } }
    else if (pal === 'volt') { if (k % 2 === 0) for (let i = 0; i < 4; i++) { const g = R() * 6.3; v.bolt(c, c.clone().add(new V(Math.cos(g) * r * 1.1, Math.sin(g) * r * 1.1, 0)), .13, .11); } if (k === 0) { v.bolt(tip, c.clone().add(new V(F * r, 0, 0)), .30, .16); v.quad('orb', 'volt', c, r * 1.1, r * 1.1, 0, .14, null, 7); } v.spark(c, R() * 6.3, 4 + R() * 6, 'volt'); }
    else { if (k === 0) { v.quad('ring', 'staff', c, r * .5, r * 1.5, dir, .28); for (const q of [-.5, .5]) v.slash(c.clone().add(new V(-F * r * .2, 0, 0)), r * 1.7, dir + q, F * Math.sign(q), 'staff', .26); } if (k < 5) { v.quad('lines', 'staff', c.clone().add(new V(F * r * .3, 0, 0)), r * 1.4, r * 1.3, dir, .16, null, 5); for (let i = 0; i < 3; i++) v.streak(new V(tip.x, c.y + (R() - .5) * r * 1.3, .5), new V(c.x + F * r * (1 + R() * .5), c.y + (R() - .5) * r * 1.6, .5), 'staff', .05, .18); v.glitter(c, 2, r, 'staff', {v: 3}); } }
  }
  // エルフィンの空中技: 杖の先に属性をまとわせる（空上 = 雷、空前 = 火、空下 = 氷）。構えで集まり、当たる間は大きく燃え、振り終わると消える
  enchant(f, now) {
    const T = this.trailT, key = 'en' + f.slot, at = f.move + f.t + ':' + f.hitlag; if (T[key] === at) return; T[key] = at;
    const V = THREE.Vector3, v = this.v, w = this.views[f.slot]?.k.nodes.weaponR; if (!w) return; const m = MOVES.elfin[f.move], pal = ENCHANT[f.move], a = m.hits[0].f0, b = Math.max(...m.hits.map(h => h.f1)), R = Math.random, hot = f.t >= a - 1 && f.t <= b + 1;
    const tip = w.localToWorld(new V(0, 0, .72)), root = w.localToWorld(new V(0, 0, .4)), d = tip.clone().sub(root).setZ(0).normalize(), out = Math.atan2(d.y, d.x), back = f.t > 1 && T['ep' + f.slot], vel = back ? tip.clone().sub(back).setZ(0) : new V(); T['ep' + f.slot] = tip.clone(); tip.z += .16;
    const on = f.t < a ? .35 + .65 * f.t / a : f.t <= b + 1 ? 1 : Math.max(0, 1 - (f.t - b - 1) / 7); if (on <= 0) return;
    // 先端の玉: 杖に付いて動く
    let o = T['eo' + f.slot]; if (!o || o.t >= o.life || o.pal !== pal) { o = v.quad('orb', pal, tip, .1, .1, 0, .10, null, 7); o.pal = pal; T['eo' + f.slot] = o; } o.t = .02; o.o.position.copy(tip); o.o.scale.setScalar((hot ? .62 : .40) * on + .04 * Math.sin(now * 1.7));
    if (/^jab/.test(f.move) || pal === 'staff') { this.burst4(f, pal, tip, a); return; }   // 弱 4 段と、空中後ろの風
    if (f.t === a) { v.quad('star', pal, tip, 1.05, 1.05, out, .18, null, 8); v.quad('ring', pal, tip, .35, 1.15, out, .24); for (let i = 0; i < 16; i++) v.spark(tip, out + (R() - .5) * 2.2, 4 + R() * 9, pal); this.shake = Math.max(this.shake, .08); au.sfx(...{volt: ['mr2', {v: .55, rate: 1.25}], fire: ['mr0', {v: .65, rate: 1.1}], ice: ['ice', {v: .7, rate: 1.15}]}[pal]); }
    if (pal === 'volt') {
      // 雷: 先端から細い稲妻がはじけ、当たる瞬間は真上へ抜ける
      if (f.t >= a && f.t <= a + 6 && (f.t - a) % 2 === 0) v.bolt(tip.clone().addScaledVector(d, -.15), tip.clone().addScaledVector(d, 1.15), .34, .20);
      if (hot || f.t % 2 === 0) for (let i = 0; i < (hot ? 2 : 1); i++) { const g = out + (R() - .5) * 3.6, l = (hot ? .5 : .28) + R() * .45; v.bolt(tip, tip.clone().add(new V(Math.cos(g) * l, Math.sin(g) * l, 0)), .10 + .08 * on, .09); }
      v.spark(tip, R() * 6.3, 2 + R() * 5, 'volt');
    } else if (pal === 'fire') {
      // 火: 炎が振った跡へ尾を引き、火の粉が上へ舞う
      for (let i = 0; i < (hot ? 3 : 1); i++) { const q = tip.clone().addScaledVector(vel, -R()); q.x += (R() - .5) * .16; q.y += (R() - .5) * .16; v.puff(q, {v: [-vel.x * 2 + (R() - .5), 1.2 + R() * 1.4], size: (.15 + R() * .15) * (.6 + .6 * on), life: .22 + R() * .16, pal: 'fire', grow: .5}); }
      for (let i = 0; i < 2; i++) v.spark(tip, 1.57 + (R() - .5) * 1.6, 1.5 + R() * 3.5, 'fire');
    } else {
      // 氷: 冷気が流れ、先端から氷の刺が突き出す
      if (hot && (f.t - a) % 3 === 0) for (const g of [0, -.42, .42]) v.streak(tip.clone().addScaledVector(d, -.1), tip.clone().add(new V(Math.cos(out + g), Math.sin(out + g), 0).multiplyScalar(g ? .5 : .85)), 'ice', g ? .05 : .09, .18);
      if (f.t % 2 === 0) v.puff(tip.clone().add(new V((R() - .5) * .3, (R() - .5) * .3, 0)), {v: [(R() - .5) * 1.5 - vel.x, -.5 - R() * .7], size: .14 + .10 * R(), life: .30, pal: 'ice', grow: 1.3}); v.glitter(tip, hot ? 2 : 1, .32, 'ice', {v: .8, up: -.5});
    }
  }
  // エルフィンの必殺技: ためている間は杖の先に力が集まり、雷は撃つコマに走る
  magic(f, now) {
    const T = this.trailT, key = 'mg' + f.slot, m = MOVES.elfin[f.move]; if (!m.charge || !m.charge.sp) return; const at = f.move + f.t + ':' + f.charge; if (T[key] === at) return; T[key] = at;
    const V = THREE.Vector3, v = this.v, F = f.face, w = this.views[f.slot]?.k.nodes.weaponR; if (!w) return;
    const tip = w.localToWorld(new V(0, 0, .98)); tip.z += .25; const u = f.charge / m.charge.max, pal = {nspecial: 'fire', sspecial: 'volt', dspecial: u >= .98 ? 'staff' : 'ice'}[f.move];
    if (f.t <= m.charge.from + 1 && f.t >= 3) {
      const a = Math.random() * 6.3, r = .5 + u * .5, q = tip.clone().add(new V(Math.cos(a) * r, Math.sin(a) * r, 0)); v.spark(q, a + Math.PI, 3 + u * 5, pal);
      if (now % 6 === 0 && f.charge > 0) v.gather(() => { const q = w.localToWorld(new V(0, 0, .98)); q.z += .25; return q; }, 5 + Math.round(6 * u), .9 + .6 * u, pal, {spin: F, size: 1.4 + .6 * u});
      if (f.move === 'nspecial') { let o = T['o' + f.slot]; if (!o || o.t >= o.life) { o = v.quad('orb', 'fire', tip, .1, .1, 0, .12, null, 7); T['o' + f.slot] = o; } o.t = .02; o.o.position.copy(tip); o.o.scale.setScalar(.20 + .34 * u + .02 * Math.sin(now)); }
      if (f.move === 'sspecial' && now % 4 === 0) { const b = tip.clone().add(new V((Math.random() - .5) * 1.4, (Math.random() - .3) * 1.0, 0)); v.bolt(tip, b, .10 + .10 * u, .09); }
      if (f.move === 'dspecial' && now % 3 === 0) v.puff(q, {v: [(tip.x - q.x) * 6, (tip.y - q.y) * 6], size: .08 + .06 * u, life: .2, pal, grow: .4});
      if (f.charge > 0 && f.charge % 20 === 0) { v.quad('ring', pal, tip, .3 + .4 * u, .3 + .4 * u, 0, .2); au.sfx('cast', {v: .35, rate: 1 + u * .6}); }
      if (f.charge === m.charge.max) { v.quad('star', pal, tip, .8, .8, .4, .22, null, 8); v.quad('ring', pal, tip, 1, 1, 0, .26); }
    }
    if (f.move === 'sspecial') {
      const hs = m.hits.filter(h => !h.need || f.charge >= h.need), end = hs[hs.length - 1], a = new V(f.x / 1000 + F * .75, f.y / 1000 + 1.0, .45), b = new V(f.x / 1000 + F * (end.x + end.r) / 1000, a.y, .45);
      if (f.t === end.f0) { const z = 1 + .7 * u; v.arc(a, b, z, .36); v.bolt(a, b, .30 * z, .18); v.quad('star', 'volt', a, .7 * z, .6 * z, F > 0 ? 0 : Math.PI, .18, null, 8); v.quad('ring', 'volt', a, .3 * z, .8 * z, F > 0 ? 0 : Math.PI, .24); v.quad('star', 'volt', b, .5 * z, .5 * z, .5, .2, null, 8); for (let i = 0; i < 14 + 14 * u; i++) v.spark(a.clone().lerp(b, Math.random()), Math.random() * 6.3, 3 + Math.random() * 6, 'volt'); this.shake = Math.max(this.shake, .15 + .3 * u); au.sfx('mr2', {v: .9}); au.sfx('mh2', {v: .5 + .4 * u}); }
    }
  }
  // 飛び道具を状態に合わせて出し入れする
  syncProjs(state, t) {
    const live = new Set(), dt = this.pt === undefined ? 0 : Math.min(.05, Math.max(0, t - this.pt)); this.pt = t; this.arena.sync(state, dt);
    for (const p of state ? state.projs : []) {
      live.add(p.id); let m = this.projs.get(p.id); if (!m) { m = makeShot(p.kind); this.scene.add(m.o); this.projs.set(p.id, m); } m.kind = p.kind;
      m.o.position.set(p.x / 1000, p.y / 1000, .1); m.step(p, dt, this.v);
    }
    this.dropHolds(state); if (state) for (const f of state.fighters) if (f.st === 'attack' && f.charge > 0 && f.hitlag <= 0) this.smash(f, state.frame);
    // 100％ を超えると、体から湯気が立つ（原作のほかほか）。高いほど多い
    if (state) for (const f of state.fighters) if (f.dmg >= 1000 && f.st !== 'dead' && f.st !== 'revive' && state.frame !== this.steamF && (state.frame + f.slot * 5) % (f.dmg >= 1500 ? 6 : 10) === 0) this.v.steam(new THREE.Vector3(f.x / 1000 + (Math.random() - .5) * .5, f.y / 1000 + 1.0 + Math.random() * .7, -.5), .07 + Math.random() * .06, .6, (Math.random() - .5) * .3, 1.1); if (state) this.steamF = state.frame;
    if (state) for (const f of state.fighters) if (f.st === 'attack') (f.char === 'astral' ? this.special(f, state.frame) : /smash/.test(f.move) ? this.spell(f, state.frame) : ENCHANT[f.move] ? this.enchant(f, state.frame) : this.magic(f, state.frame)); this.gales(state, dt);
    // 振っている間、武器の先からきらめきと火の粉（エルフィンは若葉）がこぼれる
    if (state) for (const f of state.fighters) {
      if (f.st !== 'attack' || f.hitlag > 0) continue; const m = MOVES[f.char][f.move], key = 'tp' + f.slot, T = this.trailT; if (T[key] === state.frame || !m.hits.some(h => f.t >= h.f0 - 1 && f.t <= h.f1 + 1)) continue; T[key] = state.frame; const w = this.views[f.slot]?.k.nodes.weaponR; if (!w) continue;
      // 起き上がり攻撃: 床すれすれを一周する斬撃。前、後ろの順に光る
      if (f.move === 'downatk') for (const [i, h] of m.hits.entries()) if (f.t === h.f0 + i) { const b = i ? -f.face : f.face, c = new THREE.Vector3(f.x / 1000, f.y / 1000 + .32, .3); this.v.slash(c, f.char === 'elfin' ? 1.45 : 1.3, b > 0 ? 0 : Math.PI, f.face, f.char === 'elfin' ? 'staff' : 'sword', .22, -1.32); this.v.dust(new THREE.Vector3(f.x / 1000 + b * .7, f.y / 1000, .1), 11, {dir: b, v: 6.5, size: .34}); }
      const pl = f.char === 'elfin' && ENCHANT[f.move] || 'staff', D = this.v.D, e = f.char === 'elfin', q = new THREE.Vector3(), R = Math.random; for (let i = 0; i < 3; i++) { w.localToWorld(q.set(0, 0, .45 + R() * .65)); const a = R() * 6.28; if (e && i === 0) D.emit(q.x, q.y, q.z + .1, a, 1 + R() * 2, .03 + R() * .03, .35 + R() * .4, pl, pl === 'staff' ? 3 : 1, 2, 2); else D.emit(q.x, q.y, q.z + .1, a, .3 + R() * 1.6, i === 2 ? .05 + R() * .07 : .013 + R() * .018, .2 + R() * .35, e ? pl : 'sword', i === 2 ? 1 : 2, -.6, 2.5); }
    }
    // 大きく吹っ飛んでいる人は煙の尾を引き、走り出しは土をける
    if (state) for (const f of state.fighters) {
      if (this.views[f.slot]?.padGone) { this.views[f.slot].padGone = false; const p = this.views[f.slot].pad.position; this.v.glitter(new THREE.Vector3(p.x, p.y, .3), 22, .9, 'light'); }   // 復活の足場から降りた
      if (f.hitlag > 0 || f.st === 'dead') continue; const sp = Math.hypot(f.vx, f.vy), T = this.trailT, now = state.frame;
// 強く飛ばされた人は、通った道すじに、途切れない太い煙を残す。煙は体の後ろから、決まった間隔で置く
      const S = this.smoke || (this.smoke = {}), k = f.slot; if (f.st !== 'tumble' || f.hitstun <= 0 || f.hitlag > 0) S[k] = null; else if (!S[k]) S[k] = {x: f.x / 1000, y: f.y / 1000 + .85, on: sp > 215, n: 0, hot: (this.doom || {})[k] ? 1 : 0}; if (f.st !== 'tumble' && f.hitlag <= 0 && this.doom) this.doom[k] = 0;
      if (S[k] && S[k].on && sp > 95) { const o = S[k], x = f.x / 1000, y = f.y / 1000 + .85, r = Math.random, nx = -f.vy / (sp || 1), ny = f.vx / (sp || 1), x0 = o.x, y0 = o.y;
        band(o, x, y, (X, Y, R, n) => { const w = (r() - .5) * (o.hot ? .10 : .26); this.v.S.put(X + nx * w, Y + ny * w, -.35, R * (o.hot ? .75 : 1), (o.hot ? .34 : .42) + .22 * r(), f.vx * .0010 + nx * w * 1.2, f.vy * .0010 + ny * w * 1.2 + .25, o.hot);
          if (o.hot && n % 5 === 0) { const q = (r() - .5) * .9, L = .8 + r() * 1.3, c = f.vx / (sp || 1), z = f.vy / (sp || 1); this.v.streak(new THREE.Vector3(X + nx * q - c * L, Y + ny * q - z * L, .2), new THREE.Vector3(X + nx * q, Y + ny * q, .2), 'doom', .05 + r() * .06, .22 + r() * .2); } }); }
      if (f.ground && f.hitlag <= 0 && Math.abs(f.vx) > 70 && (f.st === 'turn' || f.st === 'idle') && now % 2 === 0 && T['s' + k] !== now) { T['s' + k] = now; const w = Math.sign(f.vx); this.v.puff(new THREE.Vector3(f.x / 1000 + w * (.25 + Math.random() * .2), f.y / 1000 + .10, .25), {v: [w * 1.6, .7], size: .16 + .06 * Math.random(), life: .34}); }   // 止まる・切り返すとき、足もとで土が立つ
      if (f.st === 'dash' && f.ground && f.t === 3 && T['d' + f.slot] !== now) { T['d' + f.slot] = now; this.v.dust(new THREE.Vector3(f.x / 1000 - f.face * .3, f.y / 1000, 0), 11, {dir: -f.face, v: 5.5, size: .36}); }   // 蹴り出しの土煙
    }
    for (const [id, m] of this.projs) if (!live.has(id)) { dropShot(this.scene, m); this.projs.delete(id); }
  }
  // 試合前の準備: 飛び道具・バリア・光の粒などを一度だけ描いておき、初めて出た瞬間に画面が引っかからないようにする
  // 描き方は「ふつうの絵」と「光のにじみ」の 2 通りずつ要るので、両方を描く
  warm(view) {
    const {renderer, camera} = view, ice = iceBlock(), grip = makeHalo(); grip.visible = true; for (const o of [ice, grip]) { o.position.set(0, -60, 0); this.scene.add(o); }
    const tmp = ['fire', 'ember', 'icebolt', 'tornado'].map(k => { const m = makeShot(k); m.o.position.set(0, -60, 0); this.scene.add(m.o); return m; });
    const p = new THREE.Vector3(0, -60, 0); this.v.all(p); this.fx.iceSpikes(p, {n: 5, r: .1, h: .1, life: .05}, -60); this.fx.shards(p, {n: 2, life: .05}); this.v.impact(p, 0, 1, 'sword'); this.v.dust(p, 2); this.v.slam(p, 1); this.v.S.put(0, -60, 0, .1, .05); this.v.S.update(.001);  this.v.bolt(p, p.clone().setX(1), .3, .1); this.fx.burst(4, p, {life: .05}); this.fx.glow?.(p, {r: 1, life: .05}); this.fx.ring?.(p, {r: 1, life: .05, y: -60});
    for (const v of this.views) { v.bubble.visible = true; v.bubble.position.set(0, -60, 0); if (v.shield) { v.shield.visible = true; v.shield.position.set(0, -60, 0); } }
    const cull = []; this.scene.traverse(o => { if (o.isMesh && o.frustumCulled && o.getWorldPosition(p).y < -40) { cull.push(o); o.frustumCulled = false; } });
    try { renderer.compile(this.scene, camera); view.render(true); view.warp?.draw(true); } catch (e) { console.warn(e); }
    for (const o of cull) o.frustumCulled = true; this.scene.remove(ice); this.scene.remove(grip);
    for (const m of tmp) dropShot(this.scene, m); this.v.clear();
    for (const v of this.views) { v.bubble.visible = false; if (v.shield) v.shield.visible = false; }
    this.fx.clear();
  }
  clear() { this.syncProjs(null, this.pt || 0); this.fx.clear(); this.v.clear(); this.seen.clear(); this.shake = 0; }
}
