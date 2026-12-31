// 巻き戻し方式の通信対戦: 相手の入力が届くまでは「同じ操作を続けている」と予測して先へ進め、
// 届いた入力が違っていたら、そのコマまで戻って計算し直す。通信のことは知らない（入力の列だけを扱う）
export class Rollback {
  // slots: 人数、mine: 自分の枠、delay: 自分の入力を何コマ後に使うか、max: 予測で先へ進める上限のコマ数
  constructor({state, step, slots, mine, delay = 2, max = 8}) {
    Object.assign(this, {step, slots, mine, delay, max}); this.cur = 0; this.state = state; this.bad = Infinity; this.done = 0;
    this.inputs = Array.from({length: slots}, () => new Array(delay).fill(0));   // 最初の delay コマは、だれも何も押していない
    this.used = Array.from({length: slots}, () => []); this.saved = [state]; this.live = []; this.final = []; this.plays = []; this.back = 0;
  }
  have(s) { return this.inputs[s].length; }
  confirmed() { let n = Infinity; for (const l of this.inputs) if (l.length < n) n = l.length; return n; }   // 全員の入力がそろったコマ数
  canStep() { return this.cur - this.confirmed() < this.max; }
  // 届いた入力。from から始まる列。すでに持っているぶんは捨て、間が抜けていたら受け取らない（また送られてくる）
  receive(s, from, list) {
    const L = this.inputs[s]; if (!L || !Number.isInteger(from) || from < 0 || !Array.isArray(list)) return;
    for (let i = 0; i < list.length; i++) { const f = from + i; if (f !== L.length) continue; const v = list[i] | 0; L.push(v); if (f < this.cur && this.used[s][f] !== v && f < this.bad) this.bad = f; }
  }
  at(f) { return this.inputs.map((L, s) => { const v = f < L.length ? L[f] : L.length ? L[L.length - 1] : 0; this.used[s][f] = v; return v; }); }
  sim(f) { this.saved[f] = this.state; this.state = this.step(this.state, this.at(f)); return this.state; }
  // 予測が外れたコマから計算し直す。前と違う出来事だけを plays に入れる
  fix() {
    if (this.bad >= this.cur) { this.bad = Infinity; return; }
    const from = this.bad, old = [], add = []; this.bad = Infinity; this.back = this.cur - from; this.state = this.saved[from];
    for (let f = from; f < this.cur; f++) { const was = this.live[f].slice(), st = this.sim(f), keep = [];
      for (const e of st.events) { const i = was.findIndex(o => o.k === e.k && o.slot === e.slot); if (i >= 0) { was.splice(i, 1); keep.push(e); } else add.push({f, e, st}); }
      this.live[f] = keep; for (const o of was) old.push({f, o}); }
    for (const a of add) { const i = old.findIndex(q => q.o.k === a.e.k && q.o.slot === a.e.slot && Math.abs(q.f - a.f) <= 4); if (i >= 0) old.splice(i, 1); else this.plays.push({state: a.st, e: a.e}); this.live[a.f].push(a.e); }   // 数コマずれただけの同じ出来事は、もう一度は見せない
  }
  // 全員ぶんそろって、もう変わらない状態を取り出す
  settle() { const n = Math.min(this.confirmed(), this.cur); while (this.done < n) { const f = this.done++; this.final.push(f + 1 < this.cur ? this.saved[f + 1] : this.state); this.saved[f] = this.live[f] = undefined; for (const u of this.used) u[f] = undefined; } }
  // 1 コマ進める。相手を待つときは false
  advance(inp) {
    this.fix(); this.settle();
    if (!this.canStep()) return false;
    const L = this.inputs[this.mine], at = this.cur + this.delay; while (L.length <= at) L.push(L.length === at ? inp | 0 : L.length ? L[L.length - 1] : 0);
    const f = this.cur++, st = this.sim(f); this.live[f] = st.events.slice(); for (const e of st.events) this.plays.push({state: st, e});
    this.settle(); return true;
  }
  // 止まっている間も、届いたぶんの計算をすませる
  idle() { this.fix(); this.settle(); }
  take() { const r = {plays: this.plays, final: this.final}; this.plays = []; this.final = []; return r; }
}
