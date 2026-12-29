// 対戦の計算が出した出来事（当たった、撃墜された、着地した…）を、エフェクトと音に変える
import * as THREE from 'three';
import {FX} from '../../ra/fx.js';
import * as au from '../../ra/audio.js';
import {SLOT_COLOR} from './fighterview.js';

const KEEP = 240;
const glow = (c, o = .85) => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
// 飛び道具の見た目（種類ごとの形）
const SHAPES = {
  beam: () => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.TorusGeometry(.75, .09, 6, 20, Math.PI * .9), glow('#ffe9a8')); a.rotation.z = -Math.PI * .45; const b = new THREE.Mesh(new THREE.TorusGeometry(.6, .2, 6, 20, Math.PI * .8), glow('#ffb84a', .4)); b.rotation.z = -Math.PI * .4; g.add(a, b); return g; },
  grav: () => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.TorusGeometry(.6, .1, 6, 24, Math.PI), glow('#c79bff')); a.rotation.z = -Math.PI / 2; g.add(a, new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), glow('#7a3cff', .45))); return g; },
  anchor: () => { const g = new THREE.Group(); const s = new THREE.Group(), mat = c => new THREE.MeshBasicMaterial({color: c}), b = new THREE.Mesh(new THREE.BoxGeometry(.95, .1, .04), mat('#fff6d8')), t = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 4), mat('#fff6d8')), x = new THREE.Mesh(new THREE.BoxGeometry(.08, .34, .08), mat('#d9a23c')), h = new THREE.Mesh(new THREE.BoxGeometry(.24, .07, .07), mat('#8a2f3a'));
    t.rotation.z = -Math.PI / 2; t.position.x = .57; x.position.x = -.48; h.position.x = -.62; s.add(b, t, x, h, new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), glow('#ffd98a', .3))); s.rotation.z = Math.atan2(60, 230); g.add(s); return g; },
  fire: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), glow('#fff2c0')), new THREE.Mesh(new THREE.SphereGeometry(.46, 14, 10), glow('#ff7a2a', .5))); return g; },
  ice: () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.16, .5 + (i % 2) * .35, 5), glow('#bfeaff', .8)); m.position.set(-.45 + i * .3, (i % 2) * .12, 0); m.rotation.z = -.3 + i * .15; g.add(m); } return g; },
  wall: () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, 2.2), glow('#fff3c0', .55)); m.rotation.y = Math.PI / 2 - .5; const r = new THREE.Mesh(new THREE.RingGeometry(.6, .7, 32), glow('#ffe27a', .8)); r.rotation.x = -Math.PI / 2; r.position.y = -.85; g.add(m, r); return g; },
};   // 何フレーム前まで「再生済み」を覚えておくか

export class FxView {
  constructor(scene) { this.scene = scene; this.projs = new Map(); this.fx = new FX(scene); this.seen = new Map(); this.shake = 0; this.views = []; }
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
      // 撃墜の光の柱: 飛んでいった場所から台の中心へ向けて、その人の色の光が走る
      const to = new THREE.Vector3(0, 2, 0), dir = to.clone().sub(p), len = Math.min(46, dir.length() * 1.6) || 20, ang = Math.atan2(dir.y, dir.x);
      for (const [w, col, o] of [[5.5, c, .55], [2.2, '#ffffff', .9]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: 2}));
        m.position.set(p.x + Math.cos(ang) * len / 2, p.y + Math.sin(ang) * len / 2, 1); m.rotation.z = ang; m.scale.set(len, w, 1); m.renderOrder = 20; this.scene.add(m);
        (this.beams || (this.beams = [])).push({m, w, o, t: 0, life: .55});
      }
    } else if (e.k === 'land') { p.z = 0; fx.burst(6, p, {c: '#e8e2f4', v: 2.5, up: .6, life: .3, size: .22, g: -3}); au.sfx('land', {v: .45}); }
    else if (e.k === 'guard') { fx.burst(e.v >= 100 ? 16 : 8, p, {c: '#dff1ff', v: 5, up: .5, life: .3, size: .3, g: -2}); this.shake = Math.max(this.shake, e.v >= 100 ? .25 : .08); au.sfx('guard', {v: e.v >= 100 ? .9 : .6}); }
    else if (e.k === 'break') { p.y += .9; for (let i = 0; i < 3; i++) fx.burst(36, p, {c: i ? '#ffffff' : SLOT_COLOR[e.slot], v: 9 + i * 5, up: 1, life: .7, size: .5, g: -3}); fx.glow?.(p, {r: 4, c: '#ffffff', life: .4}); this.shake = .8; au.sfx('gshat', {v: 1}); }
    else if (e.k === 'shoot') { fx.glow?.(p, {r: 1, c: '#fff2c0', life: .18}); au.sfx('cast', {v: .6}); }
    else if (e.k === 'counter') { fx.burst(22, p, {c: '#ffe27a', v: 8, up: 1, life: .4, size: .4, g: -2}); fx.glow?.(p, {r: 2.4, c: '#ffffff', life: .25}); this.shake = Math.max(this.shake, .4); au.sfx('jguard', {v: .9}); }
    else if (e.k === 'parry') { fx.burst(20, p, {c: '#ffffff', v: 8, up: .6, life: .35, size: .36, g: -1}); fx.glow?.(p, {r: 2.2, c: '#bfe4ff', life: .22}); this.shake = Math.max(this.shake, .2); au.sfx('guard', {v: .9, rate: 1.5}); }
    else if (e.k === 'ledge') { fx.burst(6, p, {c: '#ffffff', v: 2.5, up: .4, life: .25, size: .24, g: -2}); au.sfx('land', {v: .5, rate: 1.3}); }
    else if (e.k === 'tech') { fx.burst(12, p, {c: '#bfe4ff', v: 5, up: .5, life: .3, size: .3, g: -2}); au.sfx('dodge', {v: .7, rate: 1.2}); }
    else if (e.k === 'down') { p.z = 0; fx.burst(12, p, {c: '#e8e2f4', v: 4, up: .5, life: .4, size: .3, g: -3}); this.shake = Math.max(this.shake, .15); }
    else if (e.k === 'warp') { fx.burst(e.v ? 26 : 18, p, {c: e.v ? '#ffffff' : '#9fd0ff', v: e.v ? 8 : 4, up: .4, life: .4, size: .34, g: 0}); fx.glow?.(p, {r: e.v ? 2.4 : 1.6, c: '#9fd0ff', life: .28}); au.sfx(e.v ? 'cast' : 'dodge', {v: .7}); }
    else if (e.k === 'grab') { fx.burst(8, p, {c: '#ffffff', v: 3, up: .3, life: .25, size: .26, g: 0}); au.sfx('dodge', {v: .6, rate: .8}); }
    else if (e.k === 'throw') { fx.burst(12, p, {c: '#ffe27a', v: 6, up: .6, life: .3, size: .3, g: -2}); au.sfx('dash', {v: .7}); }
    else if (e.k === 'tether') { fx.burst(14, p, {c: '#ffe27a', v: 5, up: 1, life: .35, size: .3, g: -2}); au.sfx('dash', {v: .7}); }
    else if (e.k === 'dodge') { p.y += .8; fx.burst(8, p, {c: '#bfe4ff', v: 3, up: .3, life: .3, size: .26, g: 0}); au.sfx('dodge', {v: .5}); }
    else if (e.k === 'jump') { p.z = 0; fx.burst(e.v ? 10 : 5, p, {c: e.v ? '#bfe4ff' : '#e8e2f4', v: 2.5, up: .2, life: .28, size: .22, g: -2}); au.sfx('jump', {v: .4}); }
  }
  update(dt, camera) {
    this.fx.update(dt);
    if (this.beams) this.beams = this.beams.filter(b => { b.t += dt; const k = 1 - b.t / b.life; if (k <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; } b.m.scale.y = b.w * k * k; b.m.material.opacity = b.o * k; return true; });
    if (this.shake > .01) { camera.position.x += (Math.random() - .5) * this.shake * .5; camera.position.y += (Math.random() - .5) * this.shake * .5; this.shake *= Math.exp(-dt * 9); }
  }
  // 投げた人の手から剣までの鎖
  chain(id, a, b) {
    const C = this.chains || (this.chains = new Map()); let m = C.get(id);
    if (!m) { m = new THREE.InstancedMesh(new THREE.TorusGeometry(.055, .018, 5, 10), new THREE.MeshBasicMaterial({color: '#ffd98a'}), 60); m.frustumCulled = false; this.scene.add(m); C.set(id, m); }
    const d = b.clone().sub(a), n = Math.min(60, Math.max(1, Math.ceil(d.length() / .1))), o = new THREE.Object3D(), ang = Math.atan2(d.y, d.x), sag = Math.min(.25, d.length() * .05);
    for (let i = 0; i < n; i++) { const u = i / n; o.position.copy(a).addScaledVector(d, u); o.position.y -= Math.sin(u * Math.PI) * sag; o.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, ang, 'ZYX'); o.scale.set(1.5, 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.count = n; m.instanceMatrix.needsUpdate = true;
  }
  // 飛び道具を状態に合わせて出し入れする
  syncProjs(state, t) {
    const live = new Set();
    for (const p of state ? state.projs : []) { live.add(p.id); let m = this.projs.get(p.id); if (!m) { m = SHAPES[p.kind](); this.scene.add(m); this.projs.set(p.id, m); } m.position.set(p.x / 1000, p.y / 1000, .1); m.scale.set(p.dir, 1, 1); if (p.kind === 'fire') m.rotation.z = t * 9; const h = p.kind === 'anchor' && this.views[p.owner]?.k.nodes.handR; if (h) this.chain(p.id, h.getWorldPosition(new THREE.Vector3()), new THREE.Vector3((p.x - p.dir * 650) / 1000, p.y / 1000 - .17, .1)); }
    if (this.chains) for (const [id, m] of this.chains) if (!live.has(id)) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); this.chains.delete(id); }
    for (const [id, m] of this.projs) if (!live.has(id)) { this.scene.remove(m); this.projs.delete(id); }
  }
  // 試合前の準備: 飛び道具・バリア・光の粒などを一度だけ描いておき、初めて出た瞬間に画面が引っかからないようにする
  warm(renderer, camera) {
    const tmp = Object.keys(SHAPES).map(k => { const m = SHAPES[k](); m.position.set(0, -60, 0); this.scene.add(m); return m; });
    const p = new THREE.Vector3(0, -60, 0); this.fx.burst(4, p, {life: .05}); this.fx.glow?.(p, {r: 1, life: .05}); this.fx.ring?.(p, {r: 1, life: .05, y: -60});
    for (const v of this.views) { v.bubble.visible = true; v.bubble.position.set(0, -60, 0); }
    try { renderer.compile(this.scene, camera); renderer.render(this.scene, camera); } catch (e) { console.warn(e); }
    for (const m of tmp) this.scene.remove(m);
    for (const v of this.views) v.bubble.visible = false;
    this.fx.clear();
  }
  clear() { this.syncProjs(null, 0); this.fx.clear(); this.seen.clear(); this.shake = 0; }
}
