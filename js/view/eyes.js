// 目の動き。まぶただけを動かさず、眉・ほお・瞳・まつげも一緒に動かす（もとの考え: docs/MOTION_NOTES.md「まばたきと目の動き」）
// 値は顔の絵の幅・高さを 1 とした割合。shut: 0 開 → 1 閉、gx/gy: 瞳のずれ（+ は右・下）、brow: 眉の下がり、cheek: ほおの上がり、lash: まつげのゆれ
const CLOSE = .06, SHUT = .035, OPEN = .17, SLOW = .30;   // 閉じるのは速く、開けるのはゆっくり。長く閉じたあとはもっとゆっくり
const c01 = x => Math.max(0, Math.min(1, x)), out = x => 1 - (1 - x) ** 2.2;
export class Eyes {
  constructor(rnd = Math.random) { this.rnd = rnd; this.t = 0; this.c = 0; this.ph = 'open'; this.pt = 9; this.held = 0; this.up = 0; this.next = this.wait(); this.g = [0, 0]; this.to = [0, 0]; this.look = 0; this.gt = 9; this.gn = 1; }
  // まばたきの間: 平均 3 秒ほど。短い時も長い時もある
  wait() { return Math.min(9, .7 - 2.6 * Math.log(1 - this.rnd() * .999)); }
  // look: 相手の上下（+ は下）、lookX: 相手の左右（+ は絵の右）。どちらも -1〜1
  step(dt, {hold = false, look = 0, lookX = 0} = {}) {
    this.t += dt; this.pt += dt; this.gt += dt;
    if (this.ph === 'open') { this.next -= dt; if (hold || this.next <= 0) { this.ph = 'close'; this.pt = 0; this.c0 = this.c; this.held = 0; } }
    if (this.ph === 'close') { const k = c01(this.pt / CLOSE); this.c = this.c0 + (1 - this.c0) * k * k * (3 - 2 * k); if (k >= 1) { this.ph = 'shut'; this.pt = 0; } }
    else if (this.ph === 'shut') { this.c = 1; if (this.pt >= SHUT && !hold) { this.held = this.pt; this.ph = 'rise'; this.pt = 0; } }
    else if (this.ph === 'rise') { const T = this.held > .15 ? SLOW : OPEN, k = c01(this.pt / T); this.c = 1 - out(k); if (hold) { this.ph = 'close'; this.pt = 0; this.c0 = this.c; } else if (k >= 1) { this.ph = 'open'; this.pt = 0; this.c = 0; this.next = this.rnd() < .14 ? .12 : this.wait(); } }
    // 長く閉じている間に瞳は上へ寄り、開けるときに下りてくる
    const long = this.ph === 'shut' ? c01((this.pt - .1) / .25) : 0; this.up += (long * .02 - this.up) * (1 - Math.exp(-dt * (long > 0 ? 14 : 7)));
    // 視線: しばらく止まって、さっと動く。止まった直後だけ小さくゆれる
    this.gn -= dt; const L = Math.max(-1, Math.min(1, look)), X = Math.max(-1, Math.min(1, lookX)); this.lx = this.lx || 0; if (this.gn <= 0 || Math.abs(L - this.look) > .25 || Math.abs(X - this.lx) > .25) { this.look = L; this.lx = X; this.gn = .9 + this.rnd() * 2.4; this.from = [...this.g]; this.to = [(this.rnd() - .5) * .012 * (X ? .4 : 1) + X * .012, L * .011]; this.gt = 0; this.far = Math.hypot(this.to[0] - this.from[0], this.to[1] - this.from[1]); }
    else if (this.gt >= .05) { this.to[0] += (X - this.lx) * .012; this.lx = X; }   // 頭が追いつく間は、目がなめらかに戻る
    if (this.from) { const k = c01(this.gt / .05); for (let i = 0; i < 2; i++) this.g[i] = this.from[i] + (this.to[i] - this.from[i]) * k; }
    const s = this.gt - .05, sh = s > 0 && this.far ? Math.min(1, this.far / .008) * .0016 * Math.exp(-s * 11) * Math.sin(s * 62) : 0, gy = this.g[1] + sh, low = c01(gy / .011) * .16, tight = c01((this.ph === 'shut' ? this.pt : this.ph === 'rise' ? this.held : 0) / .3);
    const open = this.ph === 'rise' ? this.pt : this.ph === 'open' ? this.pt + (this.held > .15 ? SLOW : OPEN) : 9;
    return {shut: this.c + (1 - this.c) * low, gx: this.g[0] + sh * .6, gy: gy - this.up, brow: this.c * (.0045 + .006 * tight), cheek: this.c * (.004 + .006 * tight), lash: open < 1 ? Math.exp(-open * 7) * Math.sin(open * 34) : 0};
  }
}
