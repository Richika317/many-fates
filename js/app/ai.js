// CPU（コンピューターが操作する相手）。今の試合の状態を見て、そのフレームの入力を決める
// 強さは 1〜9。数字が大きいほど、反応が速く、よく守り、よく攻め、場外からうまく戻る
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, C_LEFT, C_RIGHT, C_UP, C_DOWN, RUN} from '../sim/input.js';
import {STAGES} from '../sim/stage.js';
import {blastOf} from '../sim/arena.js';
import {lender} from '../sim/teams.js';
import {CHARS} from '../sim/chars.js';
import {TECH, ledgeLock} from '../sim/fighter.js';
import {step, stepMut, clone, REVIVE} from '../sim/match.js';
import {land} from '../sim/combat.js';
import {MOVES} from '../sim/moves.js';
const CTILT = 16384;

const lerp = (a, b, lv) => a + (b - a) * (lv - 1) / 8;
// 強さごとの性格。react: 次に考えるまでのフレーム、attack: 近づいたとき攻める割合、guard: 攻撃を見て守る割合、
// smart: 状況に合った技を選ぶ割合、recover: 場外で正しく戻る割合、tech: 受け身・ずらしを使う割合、idle: 何もしないで立っている割合
export const cpuTraits = lv => ({react: Math.round(lerp(34, 3, lv)), attack: lerp(.22, .95, lv), guard: lerp(0, .85, lv), smart: lerp(.1, .95, lv), recover: lerp(.35, 1, lv), tech: lerp(0, .9, lv), idle: lerp(.5, 0, lv)});

export class Cpu {
  constructor(level = 3, seed = 1) { this.lv = Math.max(1, Math.min(9, level | 0)); this.T = cpuTraits(this.lv); this.s = (seed * 2654435761) >>> 0 || 1; this.wait = 0; this.queue = []; this.move = 0; this.guardT = 0; this.mash = 0; this.habit = {shield: 3, jump: 2, poke: 3, roll: 1}; this.seen = ''; this.calm = 0; this.techW = {spot: 1, away: 1, toward: 1, miss: 1, attack: 1}; }
  rnd() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return this.s / 4294967296; }
  chance(p) { return this.rnd() < p; }
  // このスマッシュを今当てたら撃墜できそうか（実際の計算で飛ばしてみる）
  bursts(state, slot, foe, id) {
    const s = clone(state), a = s.fighters[slot], v = s.fighters[foe.slot], h = MOVES[a.char][id].hits[0]; if (foe.dmg < 550) return false;
    v.st = 'idle'; v.inv = 0; land(s, a, v, h, 1000, v.x >= a.x ? 1 : -1, v.x, v.y + 1000);
    const none = new Array(s.fighters.length).fill(0); for (let i = 0; i < 130; i++) { stepMut(s, none); if (s.fighters[foe.slot].stocks < foe.stocks) return true; } return false;
  }
  // 人読み: 近くで動ける状態だった相手が、次に何をしたかを数える（古い記録は少しずつ忘れる）
  watch(foe, me) {
    const free = foe.st === 'idle' || foe.st === 'walk' || foe.st === 'dash' || foe.st === 'turn' || foe.st === 'crouch', near = Math.abs(foe.x - me.x) < 3200 && Math.abs(foe.y - me.y) < 1800;
    if (free && foe.vx === 0) this.calm = Math.min(600, this.calm + 1); else this.calm = 0;   // ほとんど動かない相手なら、返し技を気にせず攻める
    if (this.seen === 'free' && !free && near) { const k = foe.st === 'shield' ? 'shield' : foe.st === 'jumpsquat' || foe.st === 'air' ? 'jump' : foe.st === 'attack' || foe.st === 'grab' ? 'poke' : foe.st === 'dodge' ? 'roll' : ''; if (k) { for (const h in this.habit) this.habit[h] = Math.max(.6, this.habit[h] * .9); this.habit[k] += 1; } }
    this.seen = free ? 'free' : foe.st;
  }
  // 先読みの中で相手がとる行動。動ける状態になってから、反応の遅れ（8F）をはさんで動く
  reply(mode, f, me, t, prev, G) {
    if (f.st === 'held') return t % 2 ? ATTACK : 0;
    const home = f.x < (G.x0 + G.x1) / 2 ? RIGHT : LEFT, out = f.x < G.x0 || f.x > G.x1 || f.y < G.y - 200;
    if (!f.ground && out) { if (f.st === 'attack' && MOVES[f.char][f.move].up) return UP | home; let i = home; if (f.st === 'air' && f.vy < 0) { if (f.jumps > 0) { if (!(prev & JUMP)) i |= JUMP; } else if (!f.noUp && f.vy < -60 && !(prev & SPECIAL)) i |= UP | SPECIAL; } return i; }   // 場外なら台へ戻ろうとする
    if (!mode) return -1;
    const free = f.st === 'idle' || f.st === 'walk' || f.st === 'dash' || f.st === 'turn' || f.st === 'crouch' || f.st === 'air' || f.st === 'shield'; if (!free) return mode === 'shield' && f.ground ? SHIELD : 0; if (t < 8) return -1;
    const dir = me.x >= f.x ? 1 : -1, away = dir > 0 ? LEFT : RIGHT, near = Math.abs(me.x - f.x) < 1900 && Math.abs(me.y - f.y) < 1700;
    if (mode === 'shield') return f.ground ? SHIELD : 0;
    if (mode === 'jump') return f.ground ? (prev & JUMP ? away | JUMP : JUMP | away) : away;
    if (mode === 'roll') return f.ground ? (t % 12 < 4 ? SHIELD : SHIELD | away) : 0;
    if (!near) return 0; if (f.ground) return prev & (ATTACK | C_LEFT | C_RIGHT) ? 0 : ATTACK; return prev & (C_LEFT | C_RIGHT) ? 0 : dir > 0 ? C_RIGHT : C_LEFT;
  }
  // 受け身・起き上がりの行き先を選ぶ。相手との距離と崖の近さで重みを変え、狩られた行き先は選びにくくする
  pickTech(me, foe, g, tech) {
    const d = Math.abs(foe.x - me.x), W = this.techW, back = foe.x >= me.x ? me.x - g.x0 : g.x1 - me.x, near = d < 1800, mid = d < 3800;
    const w = near ? {spot: 28, away: 24, toward: 28, miss: 20} : mid ? {spot: 36, away: 18, toward: 20, miss: 26} : {spot: 58, away: 32, toward: 4, miss: 6};
    if (!tech) { w.miss = 0; w.attack = near ? 26 : 0; }
    if (back < 1900) w.away *= .3;                                                                       // 後ろが崖: 転がると追いつめられる
    if (foe.st === 'attack' && near && MOVES[foe.char][foe.move].total - foe.t < 14) w.spot *= .7;
    let sum = 0; for (const k in w) sum += w[k] *= W[k]; let r = this.rnd() * sum; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'spot';
  }
  // 選んだ行き先を覚え、45F の間に攻撃を受けたら「読まれている」とみなして減らす。無事なら少しずつ元へ戻す
  note(k, me) { this.tried = {k, dmg: me.dmg, n: 75}; }
  learn(me) {
    const q = this.tried; if (!q) return;
    if (me.dmg > q.dmg || me.st === 'held') { this.techW[q.k] = Math.max(.25, this.techW[q.k] * .55); this.tried = null; }
    else if (--q.n <= 0) { this.techW[q.k] = Math.min(1.2, this.techW[q.k] + .2); this.tried = null; }
  }
  wakeup(me, foe, g, toward, away) {
    this.queue.length = 0; this.kept = undefined; this.keep = 0; this.tailN = 0;
    if (!this.wake) { const r = this.rnd(); this.wake = {at: TECH.downWait + 1 + (r < .4 ? 0 : r < .75 ? 6 + (this.rnd() * 14 | 0) : 22 + (this.rnd() * 26 | 0)), last: 0}; }
    if (me.t <= TECH.downWait) return 0;
    const d = Math.abs(foe.x - me.x), m = foe.st === 'attack' ? MOVES[foe.char][foe.move] : null, end = m ? Math.max(0, ...m.hits.map(h => h.f1)) : 0;
    const whiff = this.lv >= 7 && m && d < 2600 && foe.t > end && m.total - foe.t > 10;                   // 相手が空振りした: 今が起き時
    if (!whiff && me.t < this.wake.at) return 0;
    if (me.t === this.wake.last + 1) return 0; this.wake.last = me.t;
    const k = whiff ? (d < 1500 && m.total - foe.t > 22 ? 'attack' : 'spot') : this.pickTech(me, foe, g, false); this.note(k, me);
    return k === 'attack' ? ATTACK : k === 'away' ? away : k === 'toward' ? toward : UP;
  }
  // 何フレームか続ける入力を予約する（ボタンは 1 回押して離す）
  press(inp, hold = 2, after = 0) { this.queue.push({inp, n: hold}); if (after) this.queue.push({inp: 0, n: after}); }
  // そのフレームの入力（整数）を返す
  think(state, slot) {
    const inp = this.safe(state, slot, this.decide(state, slot)), me = state.fighters[slot], d = inp & (LEFT | RIGHT | UP | DOWN);
    // 方向を入れた直後の攻撃は「はじきスマッシュ」に化けるので、出さない（スマッシュは撃墜できそうな時に右スティックでだけ振る）
    if (me && me.ground && (inp & ATTACK) && d && (d !== (me.lastInp & (LEFT | RIGHT | UP | DOWN)) || me.tapX <= 4 || me.tapY <= 4) && me.st !== 'hold' && me.st !== 'shield') return inp & ~ATTACK;
    // 弱が空振りしたら、続きの段を出さない（本家の強い CPU と同じ）
    if (me && this.lv >= 4 && me.st === 'attack' && /^jab/.test(me.move) && !me.hitIds.length && (inp & ATTACK)) { const m = MOVES[me.char][me.move]; if (m.cancel && me.t >= 1) return inp & ~ATTACK; }
    // 着地と重なって空中攻撃がスマッシュに化けるのを防ぐ（低い％では、右スティックは強攻撃として出す）
    if (me && me.ground && me.st !== 'jumpsquat' && (inp & (C_LEFT | C_RIGHT | C_UP | C_DOWN)) && !(inp & CTILT) && state.fighters.every(f => f.team === me.team || f.st === 'dead' || f.dmg < 550)) return inp | CTILT;
    return inp;
  }
  // サドンデス: 迫った撃墜ラインのそばでは、外へ向かう回避・受け身・走り攻撃を出さない（自分から線をこえてしまう）
  safe(state, slot, inp) {
    const me = state.fighters[slot]; if (!state.sd || !me || me.st === 'dead') return inp; const out = me.x > 0 ? RIGHT : LEFT, left = blastOf({...state, frame: state.frame + 30}).x1 - Math.abs(me.x);
    if (left < 1900 && (inp & out) && (inp & SHIELD)) return inp & ~out; if (left < 2600 && me.st === 'dash' && me.vx * me.x > 0 && (inp & (ATTACK | SPECIAL))) return out === RIGHT ? LEFT : RIGHT; return inp;
  }
  decide(state, slot) {
    const me = state.fighters[slot], st = STAGES[state.stageId], g = st.ground, T = this.T;
    if (!me || me.st === 'dead' || state.over) { this.queue.length = 0; return me && !state.over && me.t > 90 && me.t % 20 === 0 && lender(state, me) ? ATTACK | SPECIAL : 0; }   // 味方に余りがあれば、いつも借りて戻る（原作の CPU と同じ）
    // ねらう相手: 生きている中でいちばん近い人
    let foe = null, best = 1e12;
    for (const f of state.fighters) { if (f.team === me.team || f.st === 'dead' || f.stocks <= 0) continue; const d = Math.abs(f.x - me.x) + Math.abs(f.y - me.y) * .5 + (f.st === 'revive' ? 1e6 : 0); if (d < best) { best = d; foe = f; } }
    // 相手が全員、復活を待っている間: 足場に出てくるものとして動く（何もしないと、場外にいるときに落ちてしまう）
    if (!foe) { const w = state.fighters.find(f => f.team !== me.team && f.stocks > 0); if (!w) { if (me.ground) return 0; } foe = {...(w || me), x: st.respawn.x, y: st.respawn.y, vx: 0, vy: 0, st: 'revive', move: '', ground: false, hitstun: 0, hitlag: 0}; }
    const dx = foe.x - me.x, dy = foe.y - me.y, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1, toward = dir > 0 ? RIGHT : LEFT, away = dir > 0 ? LEFT : RIGHT;
    const mid = (g.x0 + g.x1) / 2, under = me.y < g.y && me.x > g.x0 && me.x < g.x1;   // under: 台の真下にいる。このときは外へ出てから上がる
    const home = (me.x < mid) !== under ? RIGHT : LEFT, off = me.x < g.x0 || me.x > g.x1;

    // サドンデス: 迫ってくる撃墜ラインから中央へ逃げる。降ってくる光の玉の下からも離れる（弱い CPU は気づくのが遅い）
    if (state.sd && !off && (/^(idle|walk|dash|crouch|turn|shield)$/.test(me.st) || me.st === 'air' && !me.help || me.st === 'attack' && !me.ground)) {
      const lim = Math.min(blastOf({...state, frame: state.frame + 50}).x1 - 1000, g.x1 - mid - 300), x = me.x - mid, run = x * me.vx > 0 && !me.ground ? Math.abs(me.vx) * 12 : 0;
      if (me.st === 'attack') { if (Math.abs(x) + run > lim) return x > 0 ? LEFT : RIGHT; }
      else if (Math.abs(x) + run > lim) { this.queue.length = 0; this.kept = undefined; this.tailN = 0; return (x > 0 ? LEFT : RIGHT) | (me.ground ? RUN : me.jumps && me.vy < 0 && Math.abs(x) > lim + 700 ? JUMP : 0); }
      const o = me.ground && me.st !== 'attack' && state.orbs.find(o => Math.abs(o.x - me.x) < 1500 && o.y > me.y && o.y - me.y < (this.lv >= 7 ? 4200 : this.lv >= 4 ? 3000 : 1600)); if (o) { this.queue.length = 0; this.kept = undefined; if (o.y - me.y < 1300) return SHIELD; const d = me.x >= o.x ? 1 : -1, go = Math.abs(me.x + d * 1500 - mid) < lim ? d : -d; return (go > 0 ? RIGHT : LEFT) | RUN; }
    }
    // 復活の足場: ひと息おいてから、相手のいるほうへ降りる
    if (me.st === 'revive') { this.queue.length = 0; this.kept = undefined; this.tailN = 0; if (me.t < 2 || this.getOff === undefined) this.getOff = REVIVE.drop + 8 + (this.rnd() * 40 | 0); return me.t >= this.getOff ? toward : 0; }
    // 相手がまだ足場の上（無敵）: 手を出さず、台のまん中で待つ
    if (foe.st === 'revive' && me.ground && !this.queue.length && (me.st === 'idle' || me.st === 'walk' || me.st === 'dash' || me.st === 'crouch' || me.st === 'turn')) { this.kept = undefined; this.tailN = 0; return Math.abs(me.x - mid) > 900 ? home : 0; }
    // つかまれている: 強いほどよく暴れて早く抜ける
    if (me.st === 'held') { this.queue.length = 0; this.mash++; if (this.lv >= 9) return this.mash % 2 ? (this.mash % 4 === 1 ? ATTACK : JUMP) : 0; return this.chance(T.tech) && this.mash % 2 ? (this.mash % 4 === 1 ? ATTACK : JUMP) : 0; }
    // 吹っ飛ばされている: 台の内側へ倒して飛ばされにくくし、地面にぶつかる直前に受け身
    if (me.st === 'hitstun' || me.st === 'tumble') {
      this.queue.length = 0; let inp = 0;
      if (this.lv >= 9 && me.hitlag > 0 && me.ls > 0) { if (me.hitlag <= 2 || this.di === undefined) this.di = this.bestDI(state, slot); inp |= this.di; }
      else if (this.lv >= 5) inp |= home | (off ? UP : 0);
      if (me.hitlag === 0) this.di = undefined;
      // 受け身: その場・後ろ・前・わざと取らずにダウン、を散らして読まれにくくする。決めたら着地まで変えない
      if (me.st === 'tumble' && me.vy < 0 && !off && me.y - g.y < -me.vy * (TECH.early - 2) && me.y > g.y) {
        const go = () => (this.tkPick === 'away' ? away : this.tkPick === 'toward' ? toward : 0);
        if (this.tkPick === undefined && me.tkL === 0) { this.tkPick = this.chance(this.lv >= 9 ? 1 : T.tech) ? this.pickTech(me, foe, g, true) : 'miss'; if (this.tkPick !== 'miss') { this.note(this.tkPick, me); return SHIELD | go(); } }
        else if (this.tkPick && this.tkPick !== 'miss') return go();
      }
      return inp;
    }
    if (me.help && !me.ground) { this.queue.length = 0; this.tailN = 0; this.kept = undefined; return off || dist > 2600 ? home : away; }   // 尻もち落下: 台の外なら戻り、上なら相手から離れて降りる
    this.tkPick = undefined; this.learn(me);
    // ダウン中: すぐ起きる・間を置く・相手の空振りを見てから動く、を使い分ける
    if (me.st === 'down') return this.wakeup(me, foe, g, toward, away); this.wake = undefined;
    // 崖につかまっている: 動けるようになったら、相手の位置を見て上がり方を選ぶ
    if (me.st === 'ledge') {
      this.queue.length = 0;
      if (this.lv >= 9 && me.t >= ledgeLock(me)) { const r = this.pro(state, slot, me, foe, g); return r === null ? 0 : r; }
      if (me.t < ledgeLock(me) + T.react) return 0;
      const near = Math.abs(foe.x - me.x) < 2200 && foe.ground;
      const r = this.rnd();
      return near ? (r < .35 ? ATTACK : r < .6 ? SHIELD : r < .8 ? JUMP : (me.face > 0 ? RIGHT : LEFT)) : (r < .7 ? (me.face > 0 ? RIGHT : LEFT) : JUMP);
    }
    // 場外: 台へ戻る。落ちてきたら空中ジャンプ、それも無ければ上必殺技
    if (!me.ground && (off || me.y < g.y - 300)) {
      this.queue.length = 0;
      if (me.st === 'attack' && MOVES[me.char][me.move].up) return under ? UP : me.y < g.y - 1200 ? UP | home : home;   // 上必殺技の間: 台の方へ（ワープなら斜め上へ）
      if (!this.chance(T.recover) && this.lv < 4 && state.frame % 3) return home;
      let inp = home;
      const below = me.y < g.y - 500, falling = me.vy < 0;
      if (falling && me.st === 'air') {
        if (me.jumps > 0 && (below || me.y < g.y + 800) && !(me.lastInp & JUMP)) inp |= JUMP;
        else if (me.jumps === 0 && !me.noUp && this.lv >= 2 && (below || me.vy < -150) && !(me.lastInp & SPECIAL)) inp = (inp & ~(LEFT | RIGHT)) | UP | SPECIAL | home;
      }
      return inp;
    }
    // 弱が当たったら、最後の段まで出し切る（原作の弱は途中で止めるほうが損）。ガードされたら止める
    if (this.lv >= 4 && me.st === 'attack' && /^jab/.test(me.move) && me.ground) {
      const c = MOVES[me.char][me.move].cancel; if (me.t < 2 || this.jabGo === undefined) this.jabGo = this.lv >= 7 || this.chance(T.smart);
      if (c && this.jabGo && me.hitIds.length && foe.st === 'hitstun') { this.queue.length = 0; this.kept = undefined; this.tailN = 0; return me.t >= c.f - 1 && !(me.lastInp & ATTACK) ? ATTACK : 0; }
    }
    // 予約した入力があれば、それを続ける
    if (this.lv >= 7) this.watch(foe, me);
    // しばらく何も当たっていないのに台の上と下で止まっていたら、床を降りて仕掛ける
    const tot = me.dmg + foe.dmg; if (tot !== this.tot) { this.tot = tot; this.dull = 0; } else this.dull = (this.dull || 0) + 1;
    if (this.lv >= 9 && this.dull > 260 && !this.queue.length && me.plat >= 0 && foe.y < me.y - 600 && (me.st === 'idle' || me.st === 'walk' || me.st === 'crouch')) { this.dull = 160; this.tailN = 0; this.kept = undefined; this.keep = 0; this.press(DOWN, 5, 0); this.press(toward, 6, 0); }
    if (this.hold && this.queue.length) { if (dist < 1900 && Math.abs(dy) < 1800 && foe.st !== 'hitstun' && foe.st !== 'tumble') this.queue.length = 0; } if (!this.queue.length) this.hold = false;
    // Lv7・8 も、ときどき先読みで決める
    if (this.lv >= 7 && this.lv < 9 && !this.queue.length && this.wait <= 0 && this.chance(this.lv === 8 ? .45 : .22)) { const r = this.pro(state, slot, me, foe, g); if (r !== null) { this.wait = 6; this.move = r & (LEFT | RIGHT | RUN | SHIELD); return r; } }
    if (this.lv >= 9 && !this.queue.length) {
      const r = this.pro(state, slot, me, foe, g); if (r !== null) return r;
      // 技の途中など: 選んだ行動の「押し続ける入力」を、先読みで試したのと同じ長さだけ続ける
      if (this.tailN > 0) { this.tailN--; return this.tail; } return 0;
    }
    if (this.lv >= 9 && this.tailN > 0) this.tailN--;
    if (this.queue.length) { const q = this.queue[0]; if (--q.n <= 0) this.queue.shift(); return q.inp; }
    // つかんでいる: 少し攻撃してから、場外に近い向きか、％が高ければ上へ投げる
    if (me.st === 'hold') {
      if (me.t < 6) return 0;
      if (me.t < 40 && this.chance(.5) && this.lv >= 3) { this.press(ATTACK, 1, 14); return 0; }
      const edge = me.x - mid > 0 ? 1 : -1, r = this.rnd();
      const d = this.chance(T.smart) ? (foe.dmg > 1700 ? UP : edge > 0 ? RIGHT : LEFT) : [LEFT, RIGHT, UP, DOWN][r * 4 | 0];
      this.press(d, 2, 4); return 0;
    }
    if (me.st !== 'idle' && me.st !== 'walk' && me.st !== 'dash' && me.st !== 'crouch' && me.st !== 'air' && me.st !== 'shield' && me.st !== 'turn') return this.move & (LEFT | RIGHT | RUN);

    // 守り: 相手の攻撃や飛び道具が近いとき
    const threat = (foe.st === 'attack' && dist < 2600 && Math.abs(dy) < 1800 && (foe.x - me.x) * foe.face < 0) || state.projs.some(p => state.fighters[p.owner].team !== me.team && Math.abs(p.x - me.x) < 1800 && Math.abs(p.y - me.y - 900) < 1400 && (me.x - p.x) * p.dir > 0);
    if (me.st === 'shield') {
      if (threat || me.hitstun > 0) return SHIELD;
      // ガードの後: 近ければつかむか、ジャンプで離れる
      if (dist < 1300 && this.chance(T.smart)) { this.press(SHIELD | ATTACK, 1, 2); return SHIELD; }
      if (this.guardT-- > 0) return SHIELD;
      return 0;
    }
    if (threat && me.ground && this.chance(T.guard)) {
      const r = this.rnd(); this.guardT = 6 + (this.rnd() * 10 | 0);
      if (r < .62) return SHIELD;
      if (r < .82) { this.press(SHIELD | away, 2, 2); return 0; }
      this.press(SHIELD | DOWN, 2, 2); return 0;
    }
    if (threat && !me.ground && me.st === 'air' && !me.airDodged && this.chance(T.guard * .5)) { this.press(SHIELD, 1, 2); return 0; }

    // 考える間隔。強いほど短い
    if (this.wait > 0) { this.wait--; return this.move; }
    this.wait = T.react + (this.rnd() * T.react * .5 | 0);
    // 弱い CPU は手を出さないことが多いが、続けて見送るのは決まった回数まで（すぐ隣で何秒も棒立ちにならないように）
    const bored = (this.bore || 0) >= (this.lv === 1 ? 4 : this.lv === 2 ? 3 : 2);
    if (this.chance(T.idle) && !bored) { this.bore = (this.bore || 0) + 1; this.move = 0; return 0; }

    const c = CHARS[me.char], reach = me.char === 'astral' ? 1700 : 1400, hi = foe.dmg >= 900;
    // 空中にいるとき: 相手との位置で空中攻撃を選ぶ
    if (!me.ground) {
      this.move = dist > 500 ? toward : 0;
      if (dist < reach + 300 && Math.abs(dy) < 1700 && this.chance(T.attack)) {
        const a = dy > 800 ? C_UP : dy < -900 ? C_DOWN : (dir === me.face ? (dir > 0 ? C_RIGHT : C_LEFT) : (dir > 0 ? C_RIGHT : C_LEFT));
        this.press(this.chance(T.smart) ? a : ATTACK, 1, 3); return this.move;
      }
      if (me.vy < -60 && dy < -1500 && this.chance(T.smart * .4)) return this.move | DOWN;   // 相手が下にいれば急降下
      return this.move;
    }
    // 台の端では、外へ歩き出さない
    const nearEdge = (me.x < g.x0 + 700 && dir < 0) || (me.x > g.x1 - 700 && dir > 0);
    const foeOff = foe.x < g.x0 - 300 || foe.x > g.x1 + 300 || foe.y < g.y - 400;
    if (foeOff) {
      // 相手が場外: 端で待つ。強ければ飛び道具や端での攻撃で追い打ち
      this.move = nearEdge ? 0 : toward | (dist > 3000 ? RUN : 0);
      if (nearEdge && this.chance(T.smart * .5)) { this.press(SPECIAL, 1, 6); return 0; }
      return this.move;
    }
    // 相手が上にいる: 真下なら上への攻撃、離れていればジャンプで追う
    if (dy > 1300) {
      if (dist < 900 && dy < 2600 && this.chance(T.attack)) { this.press(hi && this.chance(T.smart * .5) && this.bursts(state, slot, foe, 'usmash') ? C_UP : C_UP | CTILT, 1, 4); this.move = 0; return 0; }
      if (dist < 2600 && this.chance(T.attack * .7)) { this.press(JUMP | toward, dy > 2400 ? 8 : 2, 0); this.move = toward; return toward; }
    }
    // 相手が下の床にいる: 床を降りる
    if (dy < -1200 && me.plat >= 0 && this.chance(.6)) { this.press(DOWN, 4, 0); return 0; }
    // 間合いの中: 攻める
    if (dist < reach && Math.abs(dy) < 1100) {
      this.move = 0;
      if (!this.chance(T.attack) && !bored) { this.bore = (this.bore || 0) + 1; if (this.chance(T.guard * .3)) this.press(SHIELD | away, 2, 2); return 0; }
      this.bore = 0; const face = dir !== me.face ? toward : 0, r = this.rnd();
      if (foe.st === 'shield' && this.chance(T.smart)) { this.press(GRAB | face, 1, 4); return face; }
      if (hi && this.chance(T.smart * .7) && this.bursts(state, slot, foe, 'fsmash')) { this.press(dir > 0 ? C_RIGHT : C_LEFT, 1 + (this.rnd() * 14 | 0), 6); return 0; }   // ％がたまっていれば横スマッシュ
      if (r < .16) this.press(GRAB | face, 1, 4);
      else if (r < .42) this.press((dir > 0 ? C_RIGHT : C_LEFT) | CTILT, 1, 6);         // 横強
      else if (r < .56) this.press(C_DOWN | CTILT, 1, 6);           // 下強
      else if (r < .68 && this.lv >= 3) this.press(SPECIAL | DOWN, 1, 8);
      else { this.press(face ? (dir > 0 ? C_RIGHT : C_LEFT) | CTILT : ATTACK, 1, 5); if (this.lv >= 3) { this.press(ATTACK, 1, 7); this.press(ATTACK, 1, 8); } }   // 弱攻撃（強ければ 3 段まで）
      return face;
    }
    // 中くらいの距離: ときどき飛び道具や横必殺技、小ジャンプからの空中攻撃
    if (me.char === 'elfin' && dist > 3600 && Math.abs(dy) < 1200 && this.lv >= 4 && this.chance(T.smart * .4)) { const r = this.rnd(), n = 12 + (this.rnd() * 44 | 0); this.hold = true; if (r < .2 && dist > 5000) this.press(SPECIAL | DOWN, 84, 6); else this.press(SPECIAL | (r < .6 ? 0 : toward) | (dir !== me.face ? toward : 0), n, 8); this.move = 0; return 0; }
    if (dist < 6500 && dist > 2200 && Math.abs(dy) < 900 && this.chance(T.smart * .35)) { this.press((this.chance(.6) ? SPECIAL : SPECIAL | toward) | (dir !== me.face ? toward : 0), 1, 10); this.move = 0; return 0; }
    if (dist < 2600 && dist > reach && this.chance(T.attack * .3) && this.lv >= 4) { this.press(JUMP | toward | (dir > 0 ? C_RIGHT : C_LEFT), 1, 0); this.move = toward; return toward; }
    if (dist < 2400 && dist > reach && me.st === 'dash' && me.tapX > 4 && this.chance(T.attack * .5)) { this.press(ATTACK | toward | RUN, 1, 6); return toward | RUN; }
    // 近づく: 遠ければ走る
    this.move = nearEdge ? 0 : toward | (dist > 2600 && this.lv >= 2 ? RUN : 0);
    return this.move;
  }

  // ===== Lv9: 先読み =====
  // 今できる行動を 1 つずつ、実際の対戦の計算で少し先まで進めてみて、いちばん得をする行動を選ぶ。
  // 相手は「今の入力を続ける」と仮定する。当たれば続けて当たる技（コンボ）や、相手の攻撃を受け流してからの反撃は、ここから自然に選ばれる
  simulate(state, slot, seq, H, extra, mode = '') {
    let s = clone(state); const n = state.fighters.length, inp = new Array(n), last = state.fighters.map(f => f.lastInp), G = STAGES[state.stageId].ground, mid = (G.x0 + G.x1) / 2; let pj = 0;
    let k = 0, left = seq.length ? seq[0][1] : 0, cur = seq.length ? seq[0][0] : 0;
    for (let t = 0; t < H + extra; t++) {
      if (t === H) { const f = s.fighters; let fly = false; for (const x of f) if ((x.st === 'tumble' || x.st === 'hitstun') && !x.ground) fly = true; if (!fly) break; }   // 誰も吹っ飛んでいなければ、ここまで
      // 先読みの時間を過ぎたあとは、自分は台へ戻ろうとするものとして進める（相手が撃墜されるかを見るための延長）
      let mine = cur; if (t >= H) { const m = s.fighters[slot]; mine = 0; if (!m.ground && (m.x < G.x0 || m.x > G.x1 || m.y < G.y)) { const un = m.y < G.y && m.x > G.x0 && m.x < G.x1; mine = (m.x < mid) !== un ? RIGHT : LEFT; if (m.st === 'attack' && MOVES[m.char][m.move].up) mine = un ? UP : mine | UP; if (m.vy < 0 && m.st === 'air') { if (m.jumps > 0 && !pj) mine |= JUMP; else if (m.jumps === 0 && !m.noUp) mine |= UP | SPECIAL; } } pj = mine & JUMP; }
      for (let i = 0; i < n; i++) {
        if (i === slot) { inp[i] = mine; continue; } const v = s.fighters[i].st === 'dead' ? 0 : this.reply(mode, s.fighters[i], s.fighters[slot], t, last[i], G);
        inp[i] = last[i] = v >= 0 ? v : t < 12 ? state.fighters[i].lastInp : state.fighters[i].lastInp & (SHIELD | LEFT | RIGHT);
      }
      stepMut(s, inp); if (--this.budget < -160) break;
      if (s.over) break;
      if (this.mark && t >= 3 && t < H && !this.freeAt) { const m = s.fighters[slot], st = m.st; if ((st === 'idle' || st === 'walk' || st === 'dash' || st === 'air' || st === 'hold') && k >= seq.length - 1) { this.freeAt = clone(s); this.freeT = t; } }
      if (--left <= 0 && k < seq.length - 1) { k++; cur = seq[k][0]; left = seq[k][1]; } else if (left <= 0) { cur = seq[seq.length - 1][2] ? cur : 0; left = 1e9; }
    }
    return s;
  }
  // 与えたぶんと受けたぶんだけの点（続けて当てられるかを比べるときに使う）
  gain(a, b, slot) {
    let sc = 0; const me0 = a.fighters[slot], me = b.fighters[slot];
    for (const f of b.fighters) { if (f.team === me.team) continue; const f0 = a.fighters[f.slot]; if (f0.stocks <= 0) continue; sc += f.stocks < f0.stocks ? 6000 : (f.dmg - f0.dmg) * (1 + f0.dmg / 1500); }
    return sc - (me.stocks < me0.stocks ? 9000 : (me.dmg - me0.dmg) * 1.4);
  }
  score(a, b, slot, g) {
    const me0 = a.fighters[slot], me = b.fighters[slot]; let sc = 0, near = 1e9;
    for (const f of b.fighters) {
      if (f.team === me.team) continue; const f0 = a.fighters[f.slot]; if (f0.stocks <= 0) continue;
      if (f.stocks < f0.stocks) sc += 6000; else sc += (f.dmg - f0.dmg) * (1 + f0.dmg / 1500);          // ％がたまっている相手への一撃は重く見る
      if (f.st === 'hitstun' || f.st === 'tumble') sc += Math.min(40, f.hitstun) * 3;                   // まだひるんでいる = 続けて当てられる
      if (f.st === 'tumble') { const c = (g.x0 + g.x1) / 2, out = Math.abs(f.x - c) - Math.abs(f0.x - c); sc += Math.max(-120, Math.min(420, out / 9)); if (f.y > f0.y + 2500 && out < 1500) sc -= 160; }   // 台の外へ向けて横に飛ばすのを好み、真上に飛ばすだけなら点を下げる
      if (f.st === 'held' && f.partner === slot) sc += 160;
      if (f.st === 'down' || f.st === 'stun' || f.st === 'frozen') sc += 120;
      const d = Math.abs(f.x - me.x) + Math.abs(f.y - me.y); if (f.st !== 'dead' && d < near) near = d;
    }
    if (me.stocks < me0.stocks) sc -= 9000; else sc -= (me.dmg - me0.dmg) * (1.4 + me0.dmg / 1200);
    sc -= (me0.sh - me.sh > 0 ? me0.sh - me.sh : 0) / 12;
    if (me.st !== 'dead' && (me.x < g.x0 || me.x > g.x1 || me.y < g.y - 200) && !me.ground && me.st !== 'ledge') sc -= 500 + (me.jumps ? 0 : 400);   // 場外にいるのは損
    if (me.st === 'stun' || me.st === 'frozen' || me.st === 'down') sc -= 400;
    if (near < 1e9) sc -= Math.max(0, near - 1400) / 30;                                                 // 何も起きないなら、近いほうがよい
    sc -= Math.abs(me.x - (g.x0 + g.x1) / 2) / 400;
    return sc + this.rnd() * 4;
  }
  options(me, foe, dir) {
    const tw = dir > 0 ? RIGHT : LEFT, aw = dir > 0 ? LEFT : RIGHT, ct = dir > 0 ? C_RIGHT : C_LEFT, ca = dir > 0 ? C_LEFT : C_RIGHT, o = [];
    const add = (name, seq, keep = 99) => o.push({name, seq, keep});
    if (me.st === 'hold') {
      add('前投げ', [[me.face > 0 ? RIGHT : LEFT, 2], [0, 1]]); add('後ろ投げ', [[me.face > 0 ? LEFT : RIGHT, 2], [0, 1]]); add('上投げ', [[UP, 2], [0, 1]]); add('下投げ', [[DOWN, 2], [0, 1]]);
      if (me.t < 30) add('つかみ攻撃', [[ATTACK, 1], [0, 14]]);
      return o;
    }
    if (me.st === 'ledge') { const f = me.face > 0 ? RIGHT : LEFT, b = me.face > 0 ? LEFT : RIGHT; add('崖待つ', [[0, 1, 1]], 8); add('崖上がり', [[f, 1], [0, 1]]); add('崖攻撃', [[ATTACK, 1], [0, 1]]); add('崖回避', [[SHIELD, 1], [0, 1]]); add('崖ジャンプ', [[JUMP, 1], [f, 1, 1]]); add('崖ジャンプ前', [[JUMP, 1], [f, 14], [(me.face > 0 ? C_RIGHT : C_LEFT) | f, 1], [f, 1, 1]]); add('崖離しJ', [[b, 1], [f, 2], [JUMP | f, 8], [f, 1, 1]]); return o; }
    if (me.ground) {
      add('待つ', [[0, 1, 1]], 2); add('歩く', [[tw, 1, 1]], 3); add('走る', [[tw | RUN, 1, 1]], 3); add('下がる', [[aw | RUN, 1, 1]], 4);
      add('ガード', [[SHIELD, 1, 1]], 2);
      if (me.plat >= 0 && foe.y < me.y - 600) { add('床降り', [[DOWN, 5], [tw, 1, 1]], 14); add('床降り空N', [[DOWN, 5], [tw, 3], [ATTACK | tw, 1], [tw, 1, 1]]); add('床降り空前', [[DOWN, 5], [tw, 3], [ct | tw, 1], [tw, 1, 1]]); add('床降り空上', [[DOWN, 5], [tw, 12], [C_UP | tw, 1], [tw, 1, 1]]); }   // 台の下の相手へ
      for (const k of [3, 5, 8, 12]) add('ジャストガード' + k, [[SHIELD, k], [0, 1]]);
      add('その場回避', [[SHIELD | DOWN, 2], [0, 1]]); add('後ろ回避', [[SHIELD | aw, 2], [0, 1]]); add('前回避', [[SHIELD | tw, 2], [0, 1]]);
      add('弱', [[ATTACK, 1], [0, 10], [ATTACK, 1], [0, 10], [ATTACK, 1], [0, 11], [ATTACK, 1], [0, 1]]);
      add('横強', [[ct | CTILT, 1], [0, 1]]); add('上強', [[C_UP | CTILT, 1], [0, 1]]); add('下強', [[C_DOWN | CTILT, 1], [0, 1]]);
      add('横スマ', [[ct, 1], [0, 1]]); add('強横スマ', [[ct, 16], [0, 1]]); add('走り横スマ', [[tw | RUN, 7], [0, 5], [ct, 1], [0, 1]]); const upOK = foe.y > me.y + 900 ? this.rnd() < .25 : foe.dmg > 2000; if (upOK) add('上スマ', [[C_UP, 1], [0, 1]]); add('下スマ', [[C_DOWN, 1], [0, 1]]); add('後ろ横スマ', [[ca, 1], [0, 1]]);
      add('つかみ', [[GRAB | (dir !== me.face ? tw : 0), 1], [0, 1]]);
      if (me.st === 'dash' && me.tapX > 4) add('ダッシュ攻撃', [[ATTACK | tw | RUN, 1], [0, 1]]);
      // 走りこんでからの技（離れた相手や、飛ばした相手を追いかけて当てる）
      for (const k of [5, 10]) { if (upOK) add('走り上スマ' + k, [[tw | RUN, k], [C_UP | tw | RUN, 1], [0, 1]]); add('走り攻撃' + k, [[tw | RUN, k + 6], [ATTACK | tw | RUN, 1], [0, 1]]); add('走り小J前' + k, [[tw | RUN, k], [JUMP | ct | tw, 1], [tw, 1, 1]]); add('走り小J上' + k, [[tw | RUN, k], [JUMP | C_UP | tw, 1], [tw, 1, 1]]); add('走り大J上' + k, [[tw | RUN, k], [JUMP | tw, 9], [C_UP | tw, 1], [tw, 1, 1]]); }
      add('走りつかみ', [[tw | RUN, 6], [GRAB | tw | RUN, 1], [0, 1]]);
      add('小J前', [[JUMP | ct, 1], [tw, 1, 1]]); add('小J後', [[JUMP | ca, 1], [tw, 1, 1]]); add('小J上', [[JUMP | C_UP, 1], [tw, 1, 1]]); add('小JN', [[JUMP | ATTACK, 1], [tw, 1, 1]]);
      for (const k of [5, 10, 16]) { add('大J上' + k, [[JUMP | tw, 4 + k], [C_UP | tw, 1], [tw, 1, 1]]); add('大J前' + k, [[JUMP | tw, 4 + k], [ct | tw, 1], [tw, 1, 1]]); }
      add('大J下', [[JUMP | tw, 14], [C_DOWN | tw, 1], [tw, 1, 1]]);
      // 高い所の相手を追う: 離れる向きに跳んで横の床へ、2 段ジャンプで上の床へ
      add('大J', [[JUMP | tw, 12], [tw, 1, 1]], 20); add('大J離', [[JUMP | aw, 12], [aw, 1, 1]], 20); add('2段J', [[JUMP | tw, 12], [tw, 9], [JUMP | tw, 10], [tw, 1, 1]], 30); add('2段J上', [[JUMP | tw, 12], [tw, 9], [JUMP | tw, 6], [C_UP | tw, 1], [tw, 1, 1]]);
      add('真上2段J', [[JUMP, 12], [0, 9], [JUMP, 10], [0, 1, 1]], 30); add('2段J止', [[JUMP | tw, 12], [tw, 4], [JUMP, 10], [0, 1, 1]], 30); add('真上J', [[JUMP, 12], [0, 1, 1]], 20);
      add('NB', [[SPECIAL | (dir !== me.face ? tw : 0), 1], [0, 1]]);
      // エルフィンの溜め必殺: 相手が遠い・動けないときだけ考える
      if (me.char === 'elfin') { const far = Math.abs(foe.x - me.x), slow = !foe.ground || foe.st === 'down' || foe.st === 'stun' || foe.st === 'frozen' || foe.st === 'tumble'; if (far > (slow ? 2400 : 5000)) { add('溜めNB20', [[SPECIAL | (dir !== me.face ? tw : 0), 28], [0, 1]]); add('溜め横B20', [[SPECIAL | tw, 30], [0, 1]]); } if (far > (slow ? 2600 : 6500)) { add('溜めNB45', [[SPECIAL | (dir !== me.face ? tw : 0), 53], [0, 1]]); add('溜め横B45', [[SPECIAL | tw, 55], [0, 1]]); } if (far > (slow ? 3000 : 7500)) add('竜巻', [[SPECIAL | DOWN, 84], [0, 1]]); } add('横B', [[SPECIAL | tw, 1], [0, 1]]); add('上B', [[SPECIAL | UP, 1], [0, 1]]); add('下B', [[SPECIAL | DOWN, 1], [0, 1]]);
    } else {
      add('流れる', [[tw, 1, 1]], 3); add('離れる', [[aw, 1, 1]], 3); add('そのまま', [[0, 1, 1]], 2);
      add('空N', [[ATTACK | tw, 1], [tw, 1, 1]]); add('空前', [[(me.face === dir ? ct : ca) | tw, 1], [tw, 1, 1]]); add('空後', [[(me.face === dir ? ca : ct) | tw, 1], [tw, 1, 1]]);
      add('空上', [[C_UP | tw, 1], [tw, 1, 1]]); add('空下', [[C_DOWN | tw, 1], [tw, 1, 1]]);
      if (me.vy < 0 && !me.ff) add('急降下', [[DOWN | tw, 1], [tw, 1, 1]], 2);
      if (me.jumps > 0) { add('空J', [[JUMP | tw, 1], [tw, 1, 1]], 4); for (const k of [3, 8]) { add('空J上' + k, [[JUMP | tw, 1], [tw, k], [C_UP | tw, 1], [tw, 1, 1]]); add('空J前' + k, [[JUMP | tw, 1], [tw, k], [(me.face === dir ? ct : ca) | tw, 1], [tw, 1, 1]]); } }
      if (!me.airDodged) add('空中回避', [[SHIELD, 1], [0, 1]]);
      if (!me.noUp) add('上B', [[SPECIAL | UP | tw, 1], [tw, 1, 1]]);
    }
    return o;
  }
  // 相手が今すぐには動けないか（読み合いではなく、確実に当てる場面）
  busy(f) { return f.st === 'hitstun' || f.st === 'tumble' || f.st === 'held' || f.st === 'stun' || f.st === 'frozen' || f.st === 'land' || f.hitlag > 0 || (f.st === 'attack' && MOVES[f.char][f.move].total - f.t > 12); }
  // 行動を選ぶ。動ける状態でなければ null（ほかの決まりに任せる）
  pro(state, slot, me, foe, g) {
    const free = me.st === 'idle' || me.st === 'walk' || me.st === 'dash' || me.st === 'crouch' || me.st === 'turn' || me.st === 'air' || me.st === 'hold' || me.st === 'shield' || me.st === 'ledge';
    if (!free) return null;
    if (this.keep > 0 && this.kept !== undefined && me.st !== 'hold') { this.keep--; return this.kept; }
    // 何人もの Lv9 が同じフレームに考えないよう、1 フレームおきにずらす
    if ((state.frame + slot) % 2 === 1 && me.st !== 'hold' && me.st !== 'shield') return this.kept !== undefined ? this.kept : 0;
    const dx = foe.x - me.x, dist = Math.abs(dx) + Math.abs(foe.y - me.y), dir = dx >= 0 ? 1 : -1;
    let opts = this.options(me, foe, dir);
    // 遠いときは、近づき方と飛び道具だけを比べる（考える量を減らす）
    if (Math.abs(dx) > 3600 && me.st !== 'hold') opts = opts.filter(o => /^(待つ|歩く|走る|下がる|NB|横B|下B|溜め|竜巻|床降り|流れる|そのまま|離れる|空J$|ガード$|走り|大J$|大J離|2段)/.test(o.name));
    const H = me.st === 'hold' ? 50 : me.st === 'ledge' ? 54 : 42, cand = [], tried = [];
    let best = null, bs = -1e9;
    // 1 回に考える量の上限（計算を進める回数）。重くなりすぎないよう、超えたらそこまでで決める
    const mix = this.lv >= 9 && !this.busy(foe) && me.st !== 'hold' && dist < 5200; this.budget = this.lv < 9 ? 900 : mix ? 1900 : 2600;
    // 攻撃の候補は毎回ちがう所から調べ始める（上限で打ち切られても、かたよらないように）
    const fixed = opts.filter(o => o.keep !== 99), rest = opts.filter(o => o.keep === 99), r0 = rest.length ? (this.rnd() * rest.length | 0) : 0; opts = fixed.concat(rest.slice(r0), rest.slice(0, r0));
    for (const o of opts) {
      if (this.budget <= 0) break;
      this.mark = true; this.freeAt = null;
      const lead = /溜め|竜巻/.test(o.name) ? o.seq[0][1] : 0, end = this.simulate(state, slot, o.seq, lead ? Math.min(130, lead + 40) : /^NB|^下B/.test(o.name) && Math.abs(dx) > 2800 ? 62 : H, 80), sc0 = this.score(state, end, slot, g); let sc = sc0; this.mark = false;
      // 当たって、相手がまだひるんでいる間に自分が動けるなら、続きも調べる候補にする
      if (this.freeAt) { const s1 = this.freeAt; let stun = false; for (const f of s1.fighters) if (f.team !== me.team && (f.st === 'hitstun' || f.st === 'tumble' || f.st === 'held') && f.dmg >= state.fighters[f.slot].dmg && (f.hitstun > 4 || f.st === 'held')) stun = true; if (stun && this.gain(state, s1, slot) > 0) cand.push({o, s1}); }
      // スマッシュは、先読みで撃墜になるとき（とガードが割れて動けない相手）だけ振る
      if (/スマ/.test(o.name)) { let ko = false; for (const f of end.fighters) if (f.team !== me.team && f.stocks < state.fighters[f.slot].stocks && state.fighters[f.slot].dmg >= 550) ko = true; if (!ko) { if (cand.length && cand[cand.length - 1].o === o) cand.pop(); continue; } }
      if (lead) sc -= lead * 1.6;   // 長い溜めは、そのぶん自由がなくなる
      o.sc = sc; tried.push(o);
    }
    // 上位の候補は、相手がガードした・跳んだ・攻撃を出した・回避したときの結果も調べ、その人がよくやる行動ほど重く見て平均する
    if (mix) {
      const H4 = this.habit, all = H4.shield + H4.jump + H4.poke + H4.roll, modes = Object.keys(H4).sort((a, b) => H4[b] - H4[a]).slice(0, 3); tried.sort((a, b) => b.sc - a.sc); this.budget = Math.max(0, this.budget) + 750;
      const top = tried.slice(0, 5); let worst = 0;
      for (const o of top) { let sum = 0, w = 0; for (const m of modes) { if (this.budget <= 0) break; const q = H4[m] / all; sum += q * this.score(state, this.simulate(state, slot, o.seq, /溜め|竜巻/.test(o.name) ? 60 : 38, 0, m), slot, g); w += q; } const mw = .55 * Math.max(.08, Math.min(1, 2 - this.calm / 120)); if (w > 0) o.sc = o.sc * (1 - mw) + sum / w * mw; worst = Math.min(worst, o.sc); }
      for (const o of tried.slice(5)) o.sc = Math.min(o.sc * .45, worst) - 1;
    }
    for (const o of tried) if (o.sc > bs) { bs = o.sc; best = o; }
    // コンボ: 上位の候補について、動けるようになった瞬間から「次の一手」も先読みし、続けて当たるぶんを足す
    cand.sort((a, b) => b.o.sc - a.o.sc); this.budget = Math.max(0, this.budget) + (this.lv < 9 ? 300 : mix ? 800 : 1300);
    for (const c of cand.slice(0, 3)) {
      const m1 = c.s1.fighters[slot]; let f1 = null, bd = 1e12; for (const f of c.s1.fighters) if (f.team !== me.team && f.st !== 'dead') { const d = Math.abs(f.x - m1.x) + Math.abs(f.y - m1.y); if (d < bd) { bd = d; f1 = f; } }
      if (!f1) continue;
      let g2 = 0; for (const o2 of this.options(m1, f1, f1.x >= m1.x ? 1 : -1)) { if (/スマ/.test(o2.name)) continue; if (/^(待つ|歩く|下がる|ガード|ジャスト|その場|後ろ回避|前回避|流れる|離れる|そのまま|急降下|空中回避|NB|横B|下B)/.test(o2.name)) continue; if (this.budget <= 0) break; const v = this.gain(c.s1, this.simulate(c.s1, slot, o2.seq, 34, 70), slot); if (v > g2) g2 = v; }
      const total = c.o.sc + g2 * .9; if (total > bs) { bs = total; best = c.o; this.combo = (this.combo || 0) + 1; }
    }
    if (!best) return null;
    this.last = best.name;
    const seq = best.seq;
    if (seq.length === 1 && seq[0][2]) { this.kept = seq[0][0]; this.keep = best.keep - 1; return this.kept; }   // 押し続ける種類の行動は、少しの間だけ続けて考え直す
    this.kept = undefined; this.keep = 0; this.tail = 0; this.tailN = 0; this.hold = /溜め|竜巻/.test(best.name);
    for (let i = 0; i < seq.length; i++) { const [inp, n, hold] = seq[i]; if (i === seq.length - 1) { if (hold) { this.tail = inp; this.tailN = H; } else if (inp) this.queue.push({inp, n}); } else this.queue.push({inp, n}); }
    const q = this.queue[0]; if (!q) return 0; if (--q.n <= 0) this.queue.shift(); return q.inp;
  }
  // 吹っ飛ばされる直前に、倒す方向を 9 通り試して、いちばん助かる方向を選ぶ
  bestDI(state, slot) {
    const g = STAGES[state.stageId].ground, dirs = [0, LEFT, RIGHT, UP, DOWN, LEFT | UP, RIGHT | UP, LEFT | DOWN, RIGHT | DOWN]; let best = 0, bs = -1e9;
    for (const d of dirs) {
      const s = clone(state), n = s.fighters.length, inp = new Array(n).fill(0);
      for (let t = 0; t < 110 && !s.over; t++) { inp[slot] = t < state.fighters[slot].hitlag + 1 ? d : 0; stepMut(s, inp); if (s.fighters[slot].stocks < state.fighters[slot].stocks) break; }
      const f = s.fighters[slot], dead = f.stocks < state.fighters[slot].stocks, sc = (dead ? -1e6 : 0) - Math.abs(f.x - (g.x0 + g.x1) / 2) - Math.abs(f.y - g.y) * .5;
      if (sc > bs) { bs = sc; best = d; }
    }
    return best;
  }
}
