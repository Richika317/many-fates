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
        if (v === a || v.st === 'dead' || v.inv > 0 || intangible(v) || a.hitIds.includes(v.slot)) continue;
        if (found.some(e => e.a === a && e.v === v)) continue;
        // やられ判定は縦長のカプセル（足元から頭まで）
        const c = CHARS[v.char], top = v.st === 'crouch' ? div(c.height * 6, 10) : c.height;   // しゃがむと低くなる
        const dx = hx - v.x, dy = hy - clamp(hy, v.y + c.width, v.y + top - c.width), r = h.r + c.width;
        if (dx * dx + dy * dy <= r * r) found.push({a, v, h, m, hx, hy});
      }
    }
  }
  for (const {a, v, h, m, hx, hy} of found) {
    // 同じ技を続けて当てるほど弱くなる。1 回の振りにつき記録は 1 つ
    if (a.rep === undefined || a.repT !== a.move + ':' + state.frame) { const n = a.q.filter(x => x === a.move).length; a.rep = 1000 - REPEAT_STEP * n < REPEAT_MIN ? REPEAT_MIN : 1000 - REPEAT_STEP * n; a.repT = a.move + ':' + state.frame; if (a.hitIds.length === 0) { a.q.push(a.move); if (a.q.length > REPEAT_MEMORY) a.q.shift(); } }
    const mul = div((m.charge ? 1000 + div(CHARGE_BONUS * a.charge, m.charge.max) : 1000) * a.rep, 1000);
    const dmg = div(h.dmg * mul, 1000);
    if (v.st === 'shield') {
      // ガードで受けた: ％は増えず、耐久が減って少し押される。尽きたら割れる
      const lag = 4 + div(dmg, 30);
      v.sh -= dmg * GUARD.dmgMul; v.hitstun = 2 + div(dmg, 12); v.vx = (v.x >= a.x ? 1 : -1) * (40 + div(dmg * 6, 10));
      a.hitlag = lag; v.hitlag = lag; a.hitIds.push(v.slot);
      state.events.push({k: 'guard', slot: v.slot, x: hx, y: hy, v: dmg});
      if (v.sh <= 0) { v.hitlag = 0; breakGuard(v, state.events); }
      continue;
    }
    v.dmg = v.dmg + dmg > MAX_DMG ? MAX_DMG : v.dmg + dmg;
    let kb = knockback(v.dmg, CHARS[v.char].weight, h, mul); if (v.st === 'crouch') kb = div(kb * CROUCH_KB, 100);
    const heat = a.dmg <= HEAT_FROM ? 0 : a.dmg >= HEAT_TO ? HEAT_TO - HEAT_FROM : a.dmg - HEAT_FROM; kb = div(kb * (1000 + div(HEAT_MAX * 10 * heat, HEAT_TO - HEAT_FROM)), 1000);
    const sp = div(kb * SPEED, 100);
    v.vx = div(sp * cosd(h.angle) * a.face, 1024);
    v.vy = div(sp * sind(h.angle), 1024);
    if (v.ground && v.vy < 0) v.vy = div(-v.vy * 4, 5);   // 地上で下向きに打たれたら跳ね返る
    if (v.vy > 0) { v.ground = false; v.plat = -2; }
    v.hitstun = div(kb * STUN, 10) < STUN_MIN ? STUN_MIN : div(kb * STUN, 10);
    v.st = kb >= TUMBLE_KB ? 'tumble' : 'hitstun';
    v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.ff = false; v.lag = 0; v.dk = ''; v.airDodged = false;
    const lag = 4 + div(dmg, 30);
    a.hitlag = lag; v.hitlag = lag;
    a.hitIds.push(v.slot);
    state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg});
  }
  for (const f of fs) { delete f.rep; delete f.repT; }
}
