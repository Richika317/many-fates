// CPU（コンピューターが操作する相手）。今の試合の状態を見て、そのフレームの入力を決める
// 強さは 1〜9。数字が大きいほど、反応が速く、よく守り、よく攻め、場外からうまく戻る
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, C_LEFT, C_RIGHT, C_UP, C_DOWN, RUN} from '../sim/input.js';
import {STAGES} from '../sim/stage.js';
import {CHARS} from '../sim/chars.js';
import {LEDGE, TECH} from '../sim/fighter.js';

const lerp = (a, b, lv) => a + (b - a) * (lv - 1) / 8;
// 強さごとの性格。react: 次に考えるまでのフレーム、attack: 近づいたとき攻める割合、guard: 攻撃を見て守る割合、
// smart: 状況に合った技を選ぶ割合、recover: 場外で正しく戻る割合、tech: 受け身・ずらしを使う割合、idle: 何もしないで立っている割合
export const cpuTraits = lv => ({react: Math.round(lerp(34, 3, lv)), attack: lerp(.22, .95, lv), guard: lerp(0, .85, lv), smart: lerp(.1, .95, lv), recover: lerp(.35, 1, lv), tech: lerp(0, .9, lv), idle: lerp(.5, 0, lv)});

export class Cpu {
  constructor(level = 3, seed = 1) { this.lv = Math.max(1, Math.min(9, level | 0)); this.T = cpuTraits(this.lv); this.s = (seed * 2654435761) >>> 0 || 1; this.wait = 0; this.queue = []; this.move = 0; this.guardT = 0; this.mash = 0; }
  rnd() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return this.s / 4294967296; }
  chance(p) { return this.rnd() < p; }
  // 何フレームか続ける入力を予約する（ボタンは 1 回押して離す）
  press(inp, hold = 2, after = 0) { this.queue.push({inp, n: hold}); if (after) this.queue.push({inp: 0, n: after}); }
  // そのフレームの入力（整数）を返す
  think(state, slot) {
    const me = state.fighters[slot], st = STAGES[state.stageId], g = st.ground, T = this.T;
    if (!me || me.st === 'dead' || state.over) { this.queue.length = 0; return 0; }
    // ねらう相手: 生きている中でいちばん近い人
    let foe = null, best = 1e12;
    for (const f of state.fighters) { if (f === me || f.st === 'dead' || f.stocks <= 0) continue; const d = Math.abs(f.x - me.x) + Math.abs(f.y - me.y) * .5; if (d < best) { best = d; foe = f; } }
    if (!foe) return 0;
    const dx = foe.x - me.x, dy = foe.y - me.y, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1, toward = dir > 0 ? RIGHT : LEFT, away = dir > 0 ? LEFT : RIGHT;
    const mid = (g.x0 + g.x1) / 2, home = me.x < mid ? RIGHT : LEFT, off = me.x < g.x0 || me.x > g.x1;

    // つかまれている: 強いほどよく暴れて早く抜ける
    if (me.st === 'held') { this.queue.length = 0; this.mash++; return this.chance(T.tech) && this.mash % 2 ? (this.mash % 4 === 1 ? ATTACK : JUMP) : 0; }
    // 吹っ飛ばされている: 台の内側へ倒して飛ばされにくくし、地面にぶつかる直前に受け身
    if (me.st === 'hitstun' || me.st === 'tumble') {
      this.queue.length = 0; let inp = 0;
      if (this.lv >= 5) inp |= home | (off ? UP : 0);
      if (me.st === 'tumble' && me.vy < 0 && !off && me.y - g.y < -me.vy * (TECH.early - 2) && me.y > g.y && me.tkL === 0 && this.chance(T.tech * .5)) inp |= SHIELD;
      return inp;
    }
    // 崖につかまっている: 動けるようになったら、相手の位置を見て上がり方を選ぶ
    if (me.st === 'ledge') {
      this.queue.length = 0;
      if (me.t < LEDGE.lock + T.react) return 0;
      const near = Math.abs(foe.x - me.x) < 2200 && foe.ground;
      const r = this.rnd();
      return near ? (r < .35 ? ATTACK : r < .6 ? SHIELD : r < .8 ? JUMP : (me.face > 0 ? RIGHT : LEFT)) : (r < .7 ? (me.face > 0 ? RIGHT : LEFT) : JUMP);
    }
    // 場外: 台へ戻る。落ちてきたら空中ジャンプ、それも無ければ上必殺技
    if (!me.ground && (off || me.y < g.y - 300)) {
      this.queue.length = 0;
      if (!this.chance(T.recover) && this.lv < 4 && state.frame % 3) return home;
      let inp = home;
      const below = me.y < g.y - 500, falling = me.vy < 0;
      if (falling && me.st === 'air') {
        if (me.jumps > 0 && (below || me.y < g.y + 800) && !(me.lastInp & JUMP)) inp |= JUMP;
        else if (me.jumps === 0 && !me.noUp && this.lv >= 2 && (below || me.vy < -150) && !(me.lastInp & SPECIAL)) inp = (inp & ~(LEFT | RIGHT)) | UP | SPECIAL | home;
      }
      return inp;
    }
    // 予約した入力があれば、それを続ける
    if (this.queue.length) { const q = this.queue[0]; if (--q.n <= 0) this.queue.shift(); return q.inp; }
    // つかんでいる: 少し攻撃してから、場外に近い向きか、％が高ければ上へ投げる
    if (me.st === 'hold') {
      if (me.t < 6) return 0;
      if (me.t < 40 && this.chance(.5) && this.lv >= 3) { this.press(ATTACK, 1, 14); return 0; }
      const edge = me.x - mid > 0 ? 1 : -1, r = this.rnd();
      const d = this.chance(T.smart) ? (foe.dmg > 1100 ? UP : edge > 0 ? RIGHT : LEFT) : [LEFT, RIGHT, UP, DOWN][r * 4 | 0];
      this.press(d, 2, 4); return 0;
    }
    if (me.st !== 'idle' && me.st !== 'walk' && me.st !== 'dash' && me.st !== 'crouch' && me.st !== 'air' && me.st !== 'shield' && me.st !== 'turn') return this.move & (LEFT | RIGHT | RUN);

    // 守り: 相手の攻撃や飛び道具が近いとき
    const threat = (foe.st === 'attack' && dist < 2600 && Math.abs(dy) < 1800 && (foe.x - me.x) * foe.face < 0) || state.projs.some(p => p.owner !== slot && Math.abs(p.x - me.x) < 1800 && Math.abs(p.y - me.y - 900) < 1400 && (me.x - p.x) * p.dir > 0);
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
    if (this.chance(T.idle)) { this.move = 0; return 0; }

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
      if (dist < 900 && dy < 2600 && this.chance(T.attack)) { this.press(hi && this.chance(T.smart) ? C_UP : UP | ATTACK, 1, 4); this.move = 0; return 0; }
      if (dist < 2600 && this.chance(T.attack * .7)) { this.press(JUMP | toward, dy > 2400 ? 8 : 2, 0); this.move = toward; return toward; }
    }
    // 相手が下の床にいる: 床を降りる
    if (dy < -1200 && me.plat >= 0 && this.chance(.6)) { this.press(DOWN, 4, 0); return 0; }
    // 間合いの中: 攻める
    if (dist < reach && Math.abs(dy) < 1100) {
      this.move = 0;
      if (!this.chance(T.attack)) { if (this.chance(T.guard * .3)) this.press(SHIELD | away, 2, 2); return 0; }
      const face = dir !== me.face ? toward : 0, r = this.rnd();
      if (foe.st === 'shield' && this.chance(T.smart)) { this.press(GRAB | face, 1, 4); return face; }
      if (hi && this.chance(T.smart * .7)) { this.press(dir > 0 ? C_RIGHT : C_LEFT, 1 + (this.rnd() * 14 | 0), 6); return 0; }   // ％がたまっていれば横スマッシュ
      if (r < .16) this.press(GRAB | face, 1, 4);
      else if (r < .42) this.press(ATTACK | toward, 1, 6);         // 横強
      else if (r < .56) this.press(ATTACK | DOWN, 1, 6);           // 下強
      else if (r < .68 && this.lv >= 3) this.press(SPECIAL | DOWN, 1, 8);
      else { this.press(ATTACK | face, 1, 5); if (this.lv >= 3) { this.press(ATTACK, 1, 7); this.press(ATTACK, 1, 8); } }   // 弱攻撃（強ければ 3 段まで）
      return face;
    }
    // 中くらいの距離: ときどき飛び道具や横必殺技、小ジャンプからの空中攻撃
    if (dist < 6500 && dist > 2200 && Math.abs(dy) < 900 && this.chance(T.smart * .35)) { this.press((this.chance(.6) ? SPECIAL : SPECIAL | toward) | (dir !== me.face ? toward : 0), 1, 10); this.move = 0; return 0; }
    if (dist < 2600 && dist > reach && this.chance(T.attack * .3) && this.lv >= 4) { this.press(JUMP | toward | (dir > 0 ? C_RIGHT : C_LEFT), 1, 0); this.move = toward; return toward; }
    if (dist < 2400 && dist > reach && me.st === 'dash' && this.chance(T.attack * .5)) { this.press(ATTACK | toward | RUN, 1, 6); return toward | RUN; }
    // 近づく: 遠ければ走る
    this.move = nearEdge ? 0 : toward | (dist > 2600 && this.lv >= 2 ? RUN : 0);
    return this.move;
  }
}
