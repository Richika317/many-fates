// 実況の声と、観客の声。いつ、どれを鳴らすかだけを決める（鳴らすのは main.js）。見た目や計算には関わらない
// 境目は CPU 同士 12 試合（約 49 分、当たり 1411 回）で測った: 飛ぶ速さ 500 未満はほとんど撃墜にならず（3/1333）、500 以上は半分近く（37/78）が撃墜になる
export const WOW = 500;
// 画面の大きな文字 → 声
export const CALLS = {3: 'v3', 2: 'v2', 1: 'v1', 'GO!': 'vgo', 5: 'v5', 4: 'v4', 'TIME UP': 'vtime', 'GAME SET': 'vgame', 'SUDDEN DEATH': 'vsudden'};
export const VOICES = [...new Set(Object.values(CALLS)), 'cwow', 'cwow2', 'cko', 'cko2', 'cgasp', 'csave', 'cend'];
const REST = 150, LOW = -5000, SIDE = .8, HURT = 300;   // 次のどよめきまでのコマ数 / これより下は落ちそう / 撃墜ラインまでの 8 割から外は危ない / 30％ 未満なら、まだ心配しない
export class Crowd {
  constructor(blast, ground) { this.b = blast; this.g = ground; this.t = 0; this.last = -999; this.out = {}; this.net = false; }
  ko() { this.last = this.t; return [{n: 'cko', v: 1}]; }
  step(s) {
    const L = []; this.t++; const b = this.b, quiet = () => this.t - this.last >= REST;
    for (const e of s.events) {
      const f = s.fighters[e.slot]; if (e.k === 'ko') { this.out[e.slot] = false; if (!this.net) L.push(...this.ko()); }
      else if (e.k === 'hit' && f && (f.st === 'tumble' || f.st === 'hitstun') && Math.hypot(f.vx, f.vy) >= WOW && quiet()) { this.last = this.t; L.push({n: 'cwow', v: Math.min(1, .7 + (Math.hypot(f.vx, f.vy) - WOW) / 900)}); }
    }
    for (const f of s.fighters) {
      const k = f.slot; if (f.st === 'dead' || f.st === 'revive') { this.out[k] = false; continue; }
      if (this.out[k]) { if (f.ground || f.st === 'ledge') { this.out[k] = false; L.push({n: 'csave', v: .7}); } continue; }
      if (f.ground || f.st === 'ledge' || f.dmg < HURT) continue;
      if (f.y < LOW || f.y < 0 && (f.x < b.x0 * SIDE || f.x > b.x1 * SIDE)) { this.out[k] = true; if (quiet() || this.t === 1) { this.last = this.t; L.push({n: 'cgasp', v: .8}); } }
    }
    return L;
  }
}
