// 重い時の軽量化の段。見た目に響かない物から順にやめて、画面の細かさを下げる（ぼやける）のは最後
// 測ったところ、描く手間の 2/3 はステージ（石のでこぼこ・影のぼかし・雲の重なり）で、残りがキャラだった（2 人の時）
import * as THREE from 'three';
import {slim, ready} from './slim.js';
// bump: 石のでこぼこ / soft: 影のふちのぼかし / extra: 光のすじ・花びら・遠くの雲の半分・空気のゆがみ / full: キャラの面を全部描く / q: 画面の細かさ
const L = (bump, soft, extra, full, q) => ({bump, soft, extra, full, q});
export const LEVELS = [L(true, true, true, true, 1), L(false, false, true, true, 1), L(false, false, false, true, 1), L(false, false, false, false, 1), L(false, false, false, false, .8), L(false, false, false, false, .64), L(false, false, false, false, .52)];
export const firstLevel = phone => phone ? 3 : 0;
// 速さを見はる。1 コマの時間をならして、遅いままの時だけ 1 段下げる
export class Pace {
  constructor(level) { this.level = level; this.ema = 16.7; this.slow = 0; this.real = 16.7; }
  tick(dt) {
    const ms = Math.min(200, dt * 1000); this.real += (ms - this.real) * .02; this.ema += (Math.min(ms, 60) - this.ema) * .04; this.slow = this.ema > 21 ? this.slow + 1 : 0;
    if (this.slow < 60 || this.level >= LEVELS.length - 1) return false; this.level++; this.slow = 0; this.ema = 16.7; return true;
  }
  fps() { return Math.round(1000 / this.real); }
}
export const load = () => ready();
// 段を画面に当てる。views: いま出ているキャラ
export function apply(n, {view, stages, views, size}) {
  const l = LEVELS[n], r = view.renderer, type = l.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap, m = l.soft ? 2048 : 1024, s = view.sun.shadow;
  if (r.shadowMap.type !== type) { r.shadowMap.type = type; view.scene.traverse(o => { for (const q of o.material ? [].concat(o.material) : []) q.needsUpdate = true; }); }
  if (s.mapSize.x !== m) { s.mapSize.set(m, m); s.map?.dispose(); s.map = null; }
  for (const k in stages) stages[k].lite({bump: l.bump, extra: l.extra}); view.warp.off = !l.extra;
  for (const v of views) slim(v.g, !l.full); if (view.q !== l.q) { view.q = l.q; size(); }
}
