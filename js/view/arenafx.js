// サドンデスの見た目: 両側から迫る光の幕と、空から落ちる光の玉。計算側（js/sim/arena.js）の状態を読むだけ
import * as THREE from 'three';
import {sheet} from './vfx.js';
import {SD, blastOf} from '../sim/arena.js';
import {STAGES} from '../sim/stage.js';
const V = THREE.Vector3, R = Math.random, OUT = 9, IN = 1.7;
export class ArenaFx {
  constructor(scene, v) { this.scene = scene; this.v = v; this.orbs = new Map(); this.side = null; this.T = 0; }
  make() { this.side = [-1, 1].map(s => { const m = sheet('curtain', 'doom', {ln: OUT / (OUT + IN), op: 0}); m.scale.set(-s * (OUT + IN) / 2, 40, 1); m.renderOrder = 9; this.scene.add(m); return m; }); }
  ball() {
    const o = new THREE.Group(), core = sheet('orb', 'blade'), halo = sheet('glow', 'blade'), mark = sheet('mark', 'doom'); core.scale.set(.62, .62, 1); halo.scale.set(1.5, 1.5, 1); halo.position.z = -.02; o.add(halo, core); this.scene.add(o, mark); return {o, core, halo, mark, e: 0};
  }
  drop(id) { const b = this.orbs.get(id); this.scene.remove(b.o, b.mark); for (const m of [b.core, b.halo, b.mark]) m.material.dispose(); this.orbs.delete(id); }
  sync(state, dt) {
    const on = !!state && state.sd === 1; if (!on) { if (this.side) for (const m of this.side) m.visible = false; for (const id of [...this.orbs.keys()]) this.drop(id); return; }
    if (!this.side) this.make(); this.T += dt; const b = blastOf(state), u = Math.min(1, state.frame / SD.shrink);
    this.side.forEach((m, i) => { const s = i ? 1 : -1, x = (i ? b.x1 : b.x0) / 1000; m.visible = true; m.position.set(x + s * (OUT - IN) / 2, 2, 1.2); m.material.uniforms.t.value = this.T; m.material.uniforms.op.value = (.35 + .65 * u) * Math.min(1, state.frame / 40); });
    const live = new Set(), st = STAGES[state.stageId];
    for (const q of state.orbs) {
      live.add(q.id); let o = this.orbs.get(q.id); if (!o) { o = this.ball(); this.orbs.set(q.id, o); }
      const x = q.x / 1000, y = q.y / 1000; o.o.position.set(x, y, .3); o.core.material.uniforms.t.value += dt; o.core.material.uniforms.k.value = .2;
      const F = st.platforms.concat([st.ground]).filter(f => f.y <= q.y && q.x >= f.x0 && q.x <= f.x1).sort((a, c) => c.y - a.y)[0]; o.mark.visible = !!F;
      if (F) { o.mark.position.set(x, F.y / 1000 + .02, .9); o.mark.scale.set(SD.orb.blast / 1000, .17, 1); o.mark.material.uniforms.k.value = Math.max(0, Math.min(1, 1 - (q.y - F.y) / 6000)); }
      if ((o.e += dt) > .03) { o.e = 0; this.v.spark(new V(x + (R() - .5) * .4, y + .3, .25), Math.PI / 2 + (R() - .5) * .7, 1 + R() * 2.5, 'blade'); this.v.puff(new V(x + (R() - .5) * .2, y + .45, .1), {v: [0, 1.2], size: .16, life: .3, pal: 'blade', grow: .5}); }
    }
    for (const id of [...this.orbs.keys()]) if (!live.has(id)) this.drop(id);
  }
}
