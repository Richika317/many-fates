// CPU の考えごとを裏（Web Worker）へ任せる。考えるのに時間がかかっても、画面のコマは止まらない
// 裏で動かせない環境や、動作確認用にコマを手で進めるときは、今までどおりその場で考える
import {Cpu} from './ai.js';
const pool = []; let ids = 0;   // 作った Worker は次の試合でも使う
const get = i => { if (pool[i] !== undefined) return pool[i]; try { const w = new Worker(new URL('./cpuworker.js' + location.search, import.meta.url), {type: 'module'}), q = {w, ok: false, on: null}; w.onmessage = e => { if (e.data.ready) q.ok = true; else if (q.on) q.on(e.data); }; w.onerror = e => { console.warn('cpu worker', e.message); q.ok = false; q.dead = true; }; return pool[i] = q; } catch (e) { return pool[i] = null; } };
export const wake = n => { for (let i = 0; i < n; i++) get(i); };
export class CpuLine {
  constructor(lv, seed, slot, live) { this.lv = lv; this.slot = slot; this.here = new Cpu(lv, seed); this.m = new Map(); this.last = 0; this.miss = 0; this.q = live ? get(slot) : null;
    if (this.q && !this.q.dead) { this.id = ++ids; this.q.on = r => { if (r.id === this.id) this.m.set(r.at, r.inp); }; this.q.w.postMessage({lv, seed, slot, id: this.id}); } else this.q = null; }
  think(state) {
    if (!this.q || this.q.dead) return this.here.think(state, this.slot);
    this.q.w.postMessage({id: this.id, state}); const f = state.frame, r = this.m.get(f);
    if (r !== undefined) { this.last = r; this.miss = 0; }   // 間に合わなければ、直前の入力を続ける。長く届かないときは手を離す
    else if (++this.miss > 12) this.last = 0;
    for (const k of this.m.keys()) if (k <= f) this.m.delete(k); return this.last;
  }
}
