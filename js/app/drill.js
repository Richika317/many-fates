// トレーニングの中身（画面は使わない）: 相手の動き、％、位置、コンボの数え方、動ける早さの差
import {LEFT, RIGHT, DOWN, JUMP, SHIELD} from '../sim/input.js';
import {newFighter, GUARD} from '../sim/fighter.js';
import {STAGES} from '../sim/stage.js';

export const ACTS = [['stand', '立つ'], ['jump', 'ジャンプ'], ['hop', '小ジャンプ'], ['guard', 'ガード'], ['flee', 'すぐ回避'], ['cpu', 'CPU'], ['human', '人']];
export const SPOTS = [['near', '近い'], ['far', '遠い'], ['edge', 'がけ']];
export const DIS = [['none', 'しない'], ['out', '外へ'], ['in', '内へ']];
export const SPEEDS = [[1, 'ふつう'], [.5, '半分'], [.25, '4分の1'], [0, 'コマ送り']];
export const MAX = 300;
const ME = 0, FOE = 1, STOCK = 3;
const NAMES = {jab1: '弱1', jab2: '弱2', jab3: '弱3', jab4: '弱4', ftilt: '横強', utilt: '上強', dtilt: '下強', dash: 'ダッシュ攻撃', fsmash: '横スマッシュ', usmash: '上スマッシュ', dsmash: '下スマッシュ', nair: '空中攻撃', fair: '空中前', bair: '空中後ろ', uair: '空中上', dair: '空中下', nspecial: '必殺技', sspecial: '横必殺技', uspecial: '上必殺技', dspecial: '下必殺技', getupatk: '起き上がり攻撃', downatk: '起き上がり攻撃', pummel: 'つかみ攻撃'};
const THROW = {f: '前投げ', b: '後ろ投げ', u: '上投げ', d: '下投げ'};
// 自分から動ける状態か。ガード中は、攻撃を受け止めて固まっている間だけ動けない
const FREE = /^(idle|walk|dash|crouch|turn|air)$/;
export const free = f => f.hitlag === 0 && (FREE.test(f.st) && f.hitstun === 0 || f.st === 'shield' && f.hitstun === 0);
// 攻撃されて動けない間か（この間に次が当たればコンボ）
export const stuck = f => f.hitstun > 0 && f.st !== 'shield' || /^(held|hitstun|tumble|frozen|stun|break)$/.test(f.st);

export class Drill {
  constructor() { this.o = {act: 'stand', lv: 5, dmg: 0, me: 0, keep: true, spot: 'near', di: 'none', tech: false, stale: false, show: false, speed: 1}; this.clear(); }
  clear() { this.n = 0; this.sum = 0; this.live = false; this.best = [0, 0]; this.move = ''; this.hit = 0; this.adv = null; this.wait = null; this.idle = 0; this.still = 0; this.sh = 0; this.news = 0; this.tapped = -99; }
  // 位置と％を決めたとおりに戻す
  place(s) {
    const g = STAGES[s.stageId].ground, at = {near: [-900, 900], far: [-3600, 3600], edge: [g.x1 - 2600, g.x1 - 700]}[this.o.spot];
    s.projs = []; s.fighters = s.fighters.map((f, i) => this.fresh(f, at[i], i === 0 ? 1 : -1)); this.n = this.sum = 0; this.live = false; this.wait = null; return s;
  }
  fresh(f, x, face) { const n = newFighter(f.slot, f.char, {x, y: 0}, STOCK); n.face = face; n.dmg = (f.slot === FOE ? this.o.dmg : this.o.me) * 10; n.lastInp = f.lastInp; return n; }
  spotOf(s, slot) { const g = STAGES[s.stageId].ground; return {near: [-900, 900], far: [-3600, 3600], edge: [g.x1 - 2600, g.x1 - 700]}[this.o.spot][slot]; }
  setDmg(s, v) { this.o.dmg = Math.max(0, Math.min(MAX, v)); if (s) s.fighters[FOE].dmg = this.o.dmg * 10; }
  // 計算を進める前に: ストックは減らない、盾は休めば戻る、撃墜された相手はすぐ戻る
  before(s) {
    const d = s.fighters[FOE];
    for (const f of s.fighters) { f.stocks = STOCK; if (!this.o.stale) f.q = []; }
    if (d.st === 'dead' && d.t >= 50) { s.fighters[FOE] = this.fresh(d, this.spotOf(s, FOE), s.fighters[ME].x < this.spotOf(s, FOE) ? -1 : 1); s.fighters[FOE].inv = 30; }
    if (s.fighters[ME].st === 'revive' && s.fighters[ME].t === 0) s.fighters[ME].dmg = this.o.me * 10;
    this.sh = d.hitstun > 0 || d.hitlag > 0 ? 0 : this.sh + 1; if (this.o.act === 'guard' && d.st === 'shield' && this.sh > 50) d.sh = GUARD.max;
  }
  // 相手の入力（CPU と人のときは、ここでは作らない）
  input(s) {
    const f = s.fighters[FOE], a = this.o.act, me = s.fighters[ME]; this.still++;
    if (f.st === 'dead' || f.st === 'revive') return 0;
    if (a === 'cpu' || a === 'human') return 0;
    let i = 0;
    if (stuck(f)) {
      const away = f.x >= me.x ? RIGHT : LEFT, side = f.vx > 0 ? RIGHT : f.vx < 0 ? LEFT : away;
      if (this.o.di !== 'none') i |= (this.o.di === 'out') === (side === RIGHT) ? RIGHT : LEFT;
      if (this.o.tech && f.st === 'tumble' && f.vy < 0 && f.hitlag === 0 && this.soon(s, f) && s.frame - this.tapped > 30) { i |= SHIELD; this.tapped = s.frame; }
      if (a === 'flee' && f.st !== 'held' && f.hitstun <= 1 && !f.ground && s.frame % 2 === 0) i |= SHIELD;
      return i;
    }
    if (f.st === 'down') return f.t > 40 && s.frame % 2 === 0 ? JUMP : 0;
    if (f.st === 'ledge') return f.t > 30 && s.frame % 2 === 0 ? JUMP : 0;
    if (a === 'jump' && f.ground) return f.st === 'idle' ? JUMP : f.st === 'jumpsquat' ? JUMP : 0;
    if (a === 'hop' && f.ground) return f.st === 'idle' ? JUMP : 0;
    if (a === 'guard' && f.ground) return SHIELD;
    if (a === 'flee' && this.n > 0 && this.idle < 40) return s.frame % 2 ? 0 : f.ground ? SHIELD | DOWN : SHIELD;
    return 0;
  }
  // あと何コマかで床に着くか
  soon(s, f) { const st = STAGES[s.stageId], y = f.y + f.vy * 6; const tops = [st.ground, ...st.platforms].filter(p => f.x >= p.x0 && f.x <= p.x1 && f.y >= p.y); return tops.some(p => y <= p.y); }
  // 計算のあと: 当たった数とダメージ、どちらが先に動けるか
  after(p, s) {
    const was = p.fighters[FOE], d = s.fighters[FOE], me = s.fighters[ME];
    let got = Math.max(0, d.dmg - was.dmg);   // 画面の％が増えた分（1 対 1 の 1.2 倍も入った値）
    for (const e of s.events) {
      if (e.slot !== FOE || e.k !== 'hit' && e.k !== 'guard' && e.k !== 'parry') continue;
      const src = p.fighters[ME], id = me.st === 'attack' ? me.move : src.st === 'attack' ? src.move : '', th = me.st === 'throw' ? THROW[me.dk.slice(1)] : me.st === 'hold' ? NAMES.pummel : '';
      this.move = th || NAMES[id] || '飛び道具'; this.guard = e.k !== 'hit'; this.news++; this.wait = {t: s.frame, a: -1, d: -1}; this.adv = null;
      if (e.k !== 'hit') { this.hit = 0; continue; }
      const v = got; got = 0; this.hit = v; if (this.live && stuck(was)) { this.n++; this.sum += v; } else { this.n = 1; this.sum = v; } this.live = true; this.idle = 0;
      if (this.n > this.best[0] || this.n === this.best[0] && this.sum > this.best[1]) this.best = [this.n, this.sum];
    }
    if (!stuck(d)) this.live = false;
    const w = this.wait; if (w && s.frame > w.t) { if (w.a < 0 && free(me)) w.a = s.frame; if (w.d < 0 && (free(d) || d.st === 'ledge')) w.d = s.frame; if (d.st === 'dead' || d.st === 'down' || d.st === 'tech' || s.frame - w.t > 400) this.wait = null; else if (w.a >= 0 && w.d >= 0) { this.adv = w.d - w.a; this.wait = null; } }
    this.idle = stuck(d) || d.st === 'down' || d.st === 'dead' ? 0 : this.idle + 1;
    if (this.o.keep && this.idle === 45 && d.dmg !== this.o.dmg * 10) d.dmg = this.o.dmg * 10;
  }
}
