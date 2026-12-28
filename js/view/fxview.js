// 対戦の計算が出した出来事（当たった、撃墜された、着地した…）を、エフェクトと音に変える
import * as THREE from 'three';
import {FX} from '../../ra/fx.js';
import * as au from '../../ra/audio.js';
import {SLOT_COLOR} from './fighterview.js';

const KEEP = 240;   // 何フレーム前まで「再生済み」を覚えておくか

export class FxView {
  constructor(scene) { this.fx = new FX(scene); this.seen = new Map(); this.shake = 0; this.views = []; }
  resize(h, pr) { if (this.fx.pm?.uniforms?.h) this.fx.pm.uniforms.h.value = h * pr * .9; }
  // 巻き戻しで同じフレームがもう一度来ても、同じ出来事は二度鳴らさない
  consume(state) {
    for (let i = 0; i < state.events.length; i++) {
      const e = state.events[i], key = state.frame + ':' + i + ':' + e.k + ':' + e.slot;
      if (this.seen.has(key)) continue;
      this.seen.set(key, state.frame); this.play(e);
    }
    if (this.seen.size > 400) for (const [k, fr] of this.seen) if (fr < state.frame - KEEP) this.seen.delete(k);
  }
  play(e) {
    const p = new THREE.Vector3(e.x / 1000, e.y / 1000, .4), fx = this.fx;
    if (e.k === 'hit') {
      const big = e.v >= 120, mid = e.v >= 60;
      fx.burst(big ? 34 : mid ? 18 : 9, p, {c: big ? '#ffe9a8' : '#ffffff', v: big ? 11 : 6, up: 1, life: big ? .55 : .35, size: big ? .5 : .32, g: -4});
      fx.glow?.(p, {r: big ? 2.6 : mid ? 1.7 : 1.1, c: big ? '#ffd27a' : '#ffffff', life: .22});
      if (big) fx.ring?.(p, {r: 4, c: '#fff1c0', life: .35, y: p.y});
      this.views[e.slot]?.flash(); this.shake = Math.max(this.shake, big ? .5 : mid ? .25 : .1);
      au.sfx(big ? 'crit' : 'hit', {v: big ? 1 : mid ? .8 : .55});
    } else if (e.k === 'ko') {
      const c = SLOT_COLOR[e.slot];
      for (let i = 0; i < 4; i++) fx.burst(40, p, {c: i % 2 ? '#ffffff' : c, v: 22 + i * 6, up: 0, life: .9, size: .7, g: 0});
      fx.glow?.(p, {r: 9, c, life: .6}); this.shake = 1; au.sfx('impact', {v: 1});
    } else if (e.k === 'land') { p.z = 0; fx.burst(6, p, {c: '#e8e2f4', v: 2.5, up: .6, life: .3, size: .22, g: -3}); au.sfx('land', {v: .45}); }
    else if (e.k === 'guard') { fx.burst(e.v >= 100 ? 16 : 8, p, {c: '#dff1ff', v: 5, up: .5, life: .3, size: .3, g: -2}); this.shake = Math.max(this.shake, e.v >= 100 ? .25 : .08); au.sfx('guard', {v: e.v >= 100 ? .9 : .6}); }
    else if (e.k === 'break') { p.y += .9; for (let i = 0; i < 3; i++) fx.burst(36, p, {c: i ? '#ffffff' : SLOT_COLOR[e.slot], v: 9 + i * 5, up: 1, life: .7, size: .5, g: -3}); fx.glow?.(p, {r: 4, c: '#ffffff', life: .4}); this.shake = .8; au.sfx('gshat', {v: 1}); }
    else if (e.k === 'dodge') { p.y += .8; fx.burst(8, p, {c: '#bfe4ff', v: 3, up: .3, life: .3, size: .26, g: 0}); au.sfx('dodge', {v: .5}); }
    else if (e.k === 'jump') { p.z = 0; fx.burst(e.v ? 10 : 5, p, {c: e.v ? '#bfe4ff' : '#e8e2f4', v: 2.5, up: .2, life: .28, size: .22, g: -2}); au.sfx('jump', {v: .4}); }
  }
  update(dt, camera) {
    this.fx.update(dt);
    if (this.shake > .01) { camera.position.x += (Math.random() - .5) * this.shake * .5; camera.position.y += (Math.random() - .5) * this.shake * .5; this.shake *= Math.exp(-dt * 9); }
  }
  clear() { this.fx.clear(); this.seen.clear(); this.shake = 0; }
}
