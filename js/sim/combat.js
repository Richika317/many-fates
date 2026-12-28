// 当たり判定、ダメージ、吹っ飛び、ヒットストップ
import {div, clamp, cosd, sind} from './fix.js';
import {CHARS} from './chars.js';
import {MOVES} from './moves.js';
import {intangible, breakGuard, GUARD} from './fighter.js';

const SPEED = 196;        // 吹っ飛ばしの強さ → 速度（kb × SPEED / 100 単位/フレーム）
const STUN_MIN = 6;       // ひるみの最低フレーム
const STUN = 4;           // ひるみ = kb × STUN / 10
const CROUCH_KB = 85;     // しゃがんでいる相手への吹っ飛ばしは 0.85 倍
const TUMBLE_KB = 80;
const REPEAT_MEMORY = 9;  // 直近何回ぶんの「当てた技」を覚えておくか
const REPEAT_STEP = 60;   // 同じ技が記録に 1 回あるごとに、ダメージ（と吹っ飛ばし）が 6％ 下がる
const REPEAT_MIN = 550;   // 下がっても 55％ まで
const HEAT_FROM = 350, HEAT_TO = 1500, HEAT_MAX = 10;   // 自分の％が 35％ を超えると吹っ飛ばしが伸び、150％ で最大 +10％    // これ以上で「吹っ飛び」状態になる
const MAX_DMG = 9990;     // ％の上限（999.0％）
const CHARGE_BONUS = 400; // 最大ためでダメージ 1.4 倍

// 吹っ飛ばしの強さ。dmgAfter: 受けた後の％（0.1％ 単位）、chargeMul: ための倍率 × 1000
// 計算は整数で行う（1000 倍して最後に戻す）。
//   KB = ((0.1 + ダメージ × 0.05) × 相手の％ ÷ W × 1.4 + 18) × kbg ÷ 100 + kb、 W = (100 + 重さ) ÷ 200
export function knockback(dmgAfter, weight, hit, chargeMul) {
  const d = div(hit.dmg * chargeMul, 1000);                       // 0.1％ 単位
  const a = div((100 + 5 * d) * dmgAfter, 10);                    // (0.1 + ダメージ×0.05) × ％ を 1000 倍
  const g = div(a * 200 * 14, (100 + weight) * 10) + 18000;       // ÷W × 1.4 + 18
  return div(div(g * hit.kbg, 100) + hit.kb * 1000, 1000);
}

// 1 回ぶんの「当たった」を反映する。a: 当てた側（飛び道具なら撃った人、ヒットストップは受けない）、dir: 飛ばす向き
export function land(state, a, v, h, mul, dir, hx, hy, proj = false) {
  const dmg = div(h.dmg * mul, 1000), lag = 4 + div(dmg, 30);
  if (v.st === 'shield') {
    // ガードで受けた: ％は増えず、耐久が減って少し押される。尽きたら割れる
    v.sh -= dmg * GUARD.dmgMul; v.hitstun = 2 + div(dmg, 12); v.vx = dir * (40 + div(dmg * 6, 10));
    if (!proj) a.hitlag = lag; v.hitlag = lag;
    state.events.push({k: 'guard', slot: v.slot, x: hx, y: hy, v: dmg});
    if (v.sh <= 0) { v.hitlag = 0; breakGuard(v, state.events); }
    return;
  }
  v.dmg = v.dmg + dmg > MAX_DMG ? MAX_DMG : v.dmg + dmg;
  // ひるまない時間中: ダメージだけ受けて、技は続く。構え（guard）なら受けたぶんを次の斬撃の強化にためる
  const am = v.st === 'attack' ? MOVES[v.char][v.move] : null;
  if (am && am.armor && v.t >= am.armor.f0 && v.t <= am.armor.f1) {
    if (am.guard) { const add = div(dmg * 13, 10); v.boost = v.boost + add > 400 ? 400 : v.boost + add; }
    if (!proj) a.hitlag = lag; v.hitlag = lag; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return;
  }
  if (h.drag) { v.vx = a.vx; v.vy = a.vy; v.ground = false; v.plat = -2; v.hitstun = 7; v.st = 'hitstun'; v.t = 0; v.move = ''; v.hitIds = []; v.dk = ''; v.lag = 0; if (!proj) a.hitlag = 2; v.hitlag = 2; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return; }
  let kb = knockback(v.dmg, CHARS[v.char].weight, h, mul); if (v.st === 'crouch') kb = div(kb * CROUCH_KB, 100);
  const heat = a.dmg <= HEAT_FROM ? 0 : a.dmg >= HEAT_TO ? HEAT_TO - HEAT_FROM : a.dmg - HEAT_FROM; kb = div(kb * (1000 + div(HEAT_MAX * 10 * heat, HEAT_TO - HEAT_FROM)), 1000);
  const sp = div(kb * SPEED, 100);
  v.vx = div(sp * cosd(h.angle) * dir, 1024);
  v.vy = div(sp * sind(h.angle), 1024);
  if (v.ground && v.vy < 0) v.vy = div(-v.vy * 4, 5);   // 地上で下向きに打たれたら跳ね返る
  if (v.vy > 0) { v.ground = false; v.plat = -2; }
  v.hitstun = div(kb * STUN, 10) < STUN_MIN ? STUN_MIN : div(kb * STUN, 10);
  v.st = kb >= TUMBLE_KB ? 'tumble' : 'hitstun';
  v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.ff = false; v.lag = 0; v.dk = ''; v.airDodged = false; v.noUp = false;
  if (!proj) a.hitlag = lag; v.hitlag = lag;
  state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg});
}

// 相手の体（縦長のカプセル。しゃがむと低くなる）に、中心 (hx, hy)・半径 r の円が触れているか
export function touches(v, hx, hy, r0) {
  const c = CHARS[v.char], top = v.st === 'crouch' ? div(c.height * 6, 10) : c.height;
  const dx = hx - v.x, dy = hy - clamp(hy, v.y + c.width, v.y + top - c.width), r = r0 + c.width;
  return dx * dx + dy * dy <= r * r;
}
export const hittable = v => v.st !== 'dead' && v.inv === 0 && !intangible(v);

// そのフレームに当たった組をすべて集めてから、まとめて反映する（相打ちを公平にするため）
export function resolveHits(state) {
  const fs = state.fighters, found = [];
  for (const a of fs) {
    if (a.st !== 'attack') continue;
    const m = MOVES[a.char][a.move];
    for (const h of m.hits) {
      if (a.t < h.f0 || a.t > h.f1) continue;
      const hx = a.x + h.x * a.face, hy = a.y + h.y;
      for (const v of fs) {
        const key = m.multi ? v.slot + 10 * (m.hits.indexOf(h) + 1) : v.slot;   // 多段の技は判定ごとに 1 回ずつ当たる
        if (v === a || !hittable(v) || a.hitIds.includes(key)) continue;
        if (found.some(e => e.a === a && e.v === v)) continue;
        if (touches(v, hx, hy, h.r)) found.push({a, v, h, m, hx, hy, key});
      }
    }
  }
  for (const {a, v, h, m, hx, hy, key} of found) {
    // 同じ技を続けて当てるほど弱くなる。1 回の振りにつき記録は 1 つ
    if (a.rep === undefined || a.repT !== a.move + ':' + state.frame) { const n = a.q.filter(x => x === a.move).length; a.rep = 1000 - REPEAT_STEP * n < REPEAT_MIN ? REPEAT_MIN : 1000 - REPEAT_STEP * n; a.repT = a.move + ':' + state.frame; a.bonus = a.boost; a.boost = 0; if (a.hitIds.length === 0) { a.q.push(a.move); if (a.q.length > REPEAT_MEMORY) a.q.shift(); } }
    // アース・ガードでためたぶん（受けたダメージの 1.3 倍）を、この 1 回の斬撃に上乗せする
    const mul = div(div((m.charge ? 1000 + div(CHARGE_BONUS * a.charge, m.charge.max) : 1000) * a.rep, 1000) * (h.dmg + (a.bonus || 0)), h.dmg);
    a.hitIds.push(key);
    // 反撃の構え中に攻撃された: 構えた側は無傷で、攻撃した側が受ける
    const cm = v.st === 'attack' ? MOVES[v.char][v.move].counter : null;
    if (cm && v.t >= cm.f0 && v.t <= cm.f1) {
      const back = div(h.dmg * mul * 13, 10000), dir = a.x >= v.x ? 1 : -1; v.face = dir; v.inv = 20;
      state.events.push({k: 'counter', slot: v.slot, x: v.x, y: v.y + 1000, v: 0});
      land(state, v, a, {dmg: back < 80 ? 80 : back, angle: 45, kb: 45, kbg: 85}, 1000, dir, a.x, a.y + 1000);
      continue;
    }
    land(state, a, v, h, mul, a.face, hx, hy);
  }
  for (const f of fs) { delete f.rep; delete f.repT; delete f.bonus; }
}
