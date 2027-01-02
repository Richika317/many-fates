// 当たり判定、ダメージ、吹っ飛び、ヒットストップ
import {spared} from './teams.js';
import {BODY} from './body.js';
import {BLADES} from './blades.js';
import {div, clamp, cosd, sind} from './fix.js';
import {CHARS} from './chars.js';
import {MOVES, GRABS, THROWS} from './moves.js';
import {intangible, breakGuard, GUARD} from './fighter.js';

const SPEED = 300;        // 吹っ飛ばしの強さ → 速度（kb × SPEED / 100 単位/フレーム）
// 撃墜ラインを原作と同じ遠さにしたぶん、強い吹っ飛びは勢いを足す（撃墜できる％は前のまま）。コンボに使う弱い吹っ飛びは変わらない
export const FAR = {from: 90, to: 125, add: 115};   // kb が from から to へ上がる間に、速さが add / 1000 だけ増える
// late: 上投げは高い％までつながる技なので、足しはじめを遅くする
const launch = (kb, late) => { const k = clamp(kb - FAR.from - (late ? 45 : 0), 0, FAR.to - FAR.from); return div(div(kb * SPEED, 100) * (1000 + div(FAR.add * k, FAR.to - FAR.from)), 1000); };
const STUN_MIN = 4;       // ひるみの最低フレーム（原作）
const STUN = 4;           // ひるみ = kb × STUN / 10 − 1（原作）
const CROUCH_KB = 85;     // しゃがんでいる相手への吹っ飛ばしは 0.85 倍
const TUMBLE_KB = 80;
// 原作の実機映像を 1 コマずつ測ると、飛ぶ距離の半分以上を最初の 3 コマほどで進む。ひるみの 35％ ぶんの動きを、はじめの数コマにまとめる
const RUSH_ALL = 35;
// 強い吹っ飛びの硬直（原作の式）: もとの長さ F = kb × 0.4（80 で頭打ち）に、1〜6 倍の早送りがかかって縮む。F = 32〜80 のときの実際のフレーム数。
// 早送りは 1 + (F − 30) ÷ 50 × 5 倍から始まって弱まる。資料の値 90 → 33F、145 → 41F と一致。200 を超えた分は 1 につき 0.25F
const FAST = [31, 32, 32, 33, 33, 34, 34, 34, 35, 35, 36, 36, 36, 37, 37, 37, 38, 38, 38, 39, 39, 39, 40, 40, 40, 41, 41, 42, 42, 42, 43, 43, 43, 44, 44, 44, 45, 45, 45, 46, 46, 46, 47, 47, 47, 48, 48, 48, 49], FAST_FROM = 32, FAST_TO = 80, FAST_KB = 200;
const REPEAT_MEMORY = 9;  // 直近何回ぶんの「当てた技」を覚えておくか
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
// ワンパターン相殺の倍率（× 100000）。q: 直近に当てた技（新しいものが後ろ）。記録に無ければ 1.05 倍、あれば新しい位置ほど大きく下がる
const STALE = [9000, 8545, 7635, 6790, 5945, 5035, 4255, 3345, 2500];
export function staleMul(q, move) {
  let cut = 0;
  for (let i = 0; i < q.length && i < STALE.length; i++) { const m = q[q.length - 1 - i]; if (m === move) cut += STALE[i]; else if (m === move + '~') cut += div(STALE[i] * 85, 100); }   // ~ はガードされた記録。弱まり方は 0.85 倍（原作）
  return cut === 0 ? 105000 : 100000 - cut;
}
// 当てた技を記録する。guarded: ガード（ジャストガードも）された
export const guarded = v => v.st === 'shield' || (v.st === 'shieldoff' && v.t < GUARD.just);
export function note(a, move, guard = false) { a.q.push(guard ? move + '~' : move); if (a.q.length > REPEAT_MEMORY) a.q.shift(); }
// 当たった瞬間に止まる長さ（原作）: INT(ダメージ × 0.65 + 6) × 技の倍率 × 電撃 1.5 × ガード 0.67、最大 30F。
// 3 人以上なら 10F を超えた分から人数で縮み、しゃがんで受けると両者とも 0.67 倍
const STOP = {max: 30, crowd: [1000, 1000, 1000, 925, 862], low: 67};
export function stopFrames(dmg, h, {guard = false, crouch = false, people = 2} = {}) {
  const k = h.hl || 100; let n = div((dmg * 65 + 6000) * (guard && k < 100 ? 100 : k) * (h.elec ? 15 : 10), 1000000); if (guard) n = div(n * 67, 100); if (n > STOP.max) n = STOP.max;
  if (n > 10) n = div(n * (20000 - (n - 10) * (1000 - STOP.crowd[people > 4 ? 4 : people])), 20000);
  return crouch ? div(n * STOP.low, 100) : n;
}
// ガードさせた側の反動: 地上の技だけ。はじめの速さ = ダメージ × 0.04 + 0.025（原作 X の式。SP の式は資料に無い）
const RECOIL = {mul: 4, add: 2};
// 吹っ飛ばしの計算に使うダメージの倍率: 相殺で変わったぶんの 0.3 倍だけ変わる
export const kbDamageMul = rep => 100000 + div(3 * (rep - 100000), 10);
const FREEZE = 90;   // 凍っている長さ
// 0〜99 の数。試合の状態だけから決まる
function roll(state, v) { let x = (state.frame * 7919 + v.dmg * 104729 + (v.x + 20000) * 31 + state.pid * 1299709) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0; return ((x ^ (x >>> 16)) >>> 0) % 100; }
// ガード漏れ（原作）: 盾は削れるほど小さくなり、はみ出た頭や足には攻撃が当たる。(x, y, r) = 攻撃の円。盾の円に触れていなければ漏れる
export const shieldR = v => div(CHARS[v.char].height * (300 + div(320 * v.sh, GUARD.max)), 1000);
// 盾の中心。倒したほうへ、背の高さの TILT / 1000 だけ動く（原作の映像で、満タンの盾の半径の 4 分の 1）
export const TILT = 155;
export const shieldAt = v => { const h = CHARS[v.char].height; return [v.x + div(div(h * TILT, 1000) * v.gx, 1000), v.y + (h >> 1) + div(div(h * TILT, 1000) * v.gy, 1000)]; };
export function pokes(v, x, y, r) { if (v.st !== 'shield') return false; const [cx, cy] = shieldAt(v), dx = x - cx, dy = y - cy, R = shieldR(v) + r; return dx * dx + dy * dy > R * R; }
const LOCK = {kb: 55, max: 3};   // ダウン連: 倒れている相手に弱い攻撃を当てると、3 回まで、倒れたまま固まる
// ダメージを受ける。2 人だけの試合では 1.2 倍（原作の 1on1）
function hurt(state, v, dmg) { const d = v.dmg + (state.duel ? div(dmg * 12, 10) : dmg); v.dmg = d > MAX_DMG ? MAX_DMG : d; }
export function land(state, a, v, h, mul, dir, hx, hy, proj = false, kbMul = mul) {
  // ヒットストップ = INT(ダメージ × 0.65 + 6)。ガード硬直 = INT(ダメージ × 0.8 + 2)、最大 59F。どちらも補正は今はどの技も 1
  const dmg = div(h.dmg * mul, 1000), people = proj ? 2 : state.fighters.length, lag = stopFrames(dmg, h, {crouch: v.st === 'crouch', people});   // 飛び道具を受けたときは、人数で縮まない
  if (v.st === 'shieldoff' && v.t < GUARD.just) {
    // ジャストガード: ガードを解いた直後に受けた。無傷で、受けた側が先に動ける
    // 止まる長さは原作の値: 攻めた側 +14、守った側 +11。飛び道具なら守った側が 1F 短い。止まっている間は無敵（原作も無敵が付くが長さは資料に無い）
    if (!proj) a.hitlag = lag + 14; v.hitlag = proj ? lag - 1 : lag + 11; if (v.inv < 1) v.inv = 1; v.st = 'idle'; v.t = 0; v.lag = 0; v.vx = 0;
    state.events.push({k: 'parry', slot: v.slot, x: hx, y: hy, v: dmg});
    return;
  }
  if (v.st === 'shield' && !h.poke) {
    // ガードで受けた: ％は増えず、耐久が減って少し押される。尽きたら割れる
    // ガード硬直は攻撃の種類で変わる（原作）: 空中攻撃 0.33 倍、スマッシュ 0.725 倍、飛び道具 0.29 倍。空中攻撃や飛び道具はガードされると反撃されやすい
    const kind = proj ? 290 : /air$/.test(a.move) ? 330 : /smash$/.test(a.move) ? 725 : 1000, st = div(dmg * 8 * kind, 100000) + 2;
    v.sh -= div(dmg * GUARD.dmgMul, 10); v.hitstun = st > 59 ? 59 : st; v.vx = dir * (40 + div(dmg * 6, 10));
    const gl = stopFrames(dmg, h, {guard: true, people});
    if (!proj) { a.hitlag = gl; stopMove(a, 'stopAt'); if (a.ground) a.pb = -dir * div(dmg * RECOIL.mul + RECOIL.add * 10, 10); } v.hitlag = gl;
    state.events.push({k: 'guard', slot: v.slot, x: hx, y: hy, v: dmg});
    if (v.sh <= 0) { v.hitlag = 0; breakGuard(v, state.events); }
    return;
  }
  const plat0 = v.plat, real = v.dmg + dmg; hurt(state, v, dmg); v.lc = 0; v.lt = 0;   // 1on1 の 1.2 倍は吹っ飛びの計算に入れない
  // ひるまない時間中: ダメージだけ受けて、技は続く
  const am = v.st === 'attack' ? MOVES[v.char][v.move] : null;
  if (am && am.armor && v.t >= am.armor.f0 && v.t <= am.armor.f1) {
    if (!proj) a.hitlag = lag; v.hitlag = lag; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return;
  }
  v.ls = 0; v.tip = 0;
  // pin: その場に縫い止める（切り抜けの途中）。空中なら、落ちて外れないよう少しだけ浮かせる
  if (h.pin) { if (h.skip && a.t < h.skip) a.t = h.skip;   // 突進の途中で当たったら、そこで最初の斬りへ移る
    v.vx = h.pull ? clamp(div(a.x + (h.pull === true ? 0 : h.pull * a.face) - v.x, 5), -260, 260) : 0; v.vy = v.ground ? 0 : h.pin * 3; v.hitstun = h.pin; v.st = 'hitstun'; v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.ff = false; v.dk = ''; v.lag = 0; const pl = div(lag * 80, 100); a.hitlag = pl; v.hitlag = pl; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return; }
  // 氷塊: 決まった確率で凍る。乱数は試合の状態から作る（同じ状態なら必ず同じ結果）
  if (h.freeze && v.fi === 0 && (h.freeze >= 100 || roll(state, v) < h.freeze)) { v.vx = dir * 30; v.vy = v.ground ? 0 : 40; v.hitstun = 0; v.st = 'frozen'; v.t = 0; v.lag = h.fz ? div(h.fz * mul, 1000) : FREEZE; v.fi = v.lag + 60; v.move = ''; v.hitIds = []; v.charge = 0; v.ff = false; v.dk = ''; v.hitlag = lag; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}, {k: 'freeze', slot: v.slot, x: v.x, y: v.y, v: 0}); return; }
  if (h.carry) { v.vx = h.carry.x; v.vy = h.carry.y; v.ground = false; v.plat = -2; v.hitstun = h.carry.n; v.st = 'hitstun'; v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.dk = ''; v.lag = 0; v.hitlag = 0; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return; }
  // tip: 当たった相手を剣の先に刺したまま運ぶ（場所は match.js の tipHold が毎コマ合わせる）
  if (h.tip) { v.tip = a.slot + 1; v.vx = 0; v.vy = 0; v.ground = false; v.plat = -2; v.hitstun = 20; v.st = 'hitstun'; v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.dk = ''; v.lag = 0; if (!proj) a.hitlag = 2; v.hitlag = 2; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return; }
  if (h.drag) { v.vx = a.vx; v.vy = h.lift || a.vy; v.ground = false; v.plat = -2; v.hitstun = h.drag; v.st = 'hitstun'; v.t = 0; v.move = ''; v.hitIds = []; v.dk = ''; v.lag = 0; if (!proj) a.hitlag = 2; v.hitlag = 2; state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg}); return; }
  // hook: 弱の先のほうで当てたとき。弱い力で手前へ引き寄せて、次の段が届くようにする（原作の弱の 180° の先端と同じ）
  if (h.hook && (v.x - a.x) * dir > h.hook[0]) h = {...h, angle: 180, kb: h.hook[1]};
  let kb = knockback(real, CHARS[v.char].weight, h, kbMul); if (v.st === 'crouch') kb = div(kb * CROUCH_KB, 100);
  const heat = a.dmg <= HEAT_FROM ? 0 : a.dmg >= HEAT_TO ? HEAT_TO - HEAT_FROM : a.dmg - HEAT_FROM; kb = div(kb * (1000 + div(HEAT_MAX * 10 * heat, HEAT_TO - HEAT_FROM)), 1000);
  // 361: 原作の共通の角度。弱い攻撃は地面に立ったまま真横へ押され、強くなるほど浮く（空中の相手は 45°）
  const ang = h.angle !== 361 ? h.angle : !v.ground ? 45 : kb < 60 ? 0 : kb >= 88 ? 38 : div((kb - 60) * 38, 28);
  const lock = v.st === 'down' && v.ground && kb < LOCK.kb && v.lk < LOCK.max; v.tum = 0;
  const sp = launch(kb, h.late);
  v.vx = div(sp * cosd(ang) * dir, 1024);
  v.vy = div(sp * sind(ang), 1024);
  const bounce = v.ground && v.vy < 0; if (bounce) v.vy = div(-v.vy * 4, 5);   // 地上で下向きに打たれたら跳ね返る
  if (v.vy > 0) { v.ground = false; v.plat = -2; }
  v.hitstun = (div(kb * STUN, 10) - 1 < STUN_MIN ? STUN_MIN : div(kb * STUN, 10) - 1) + (h.more || 0); v.ae = h.elec && !h.link && (ang <= 70 || ang >= 110) ? 1 : 0;
  // ベクトル変更の対象: 強く飛ばされて空中にいて、角度が浅すぎないとき。ヒットストップが終わる瞬間に applyDI がかける
  const h0 = ((ang % 360) + 360) % 360, ha = bounce ? 360 - h0 : h0;   // 床で跳ねたら、跳ねたあとの向きで計算する
  v.ls = kb > TUMBLE_KB && !v.ground && ha >= DI.minAngle && ha <= 360 - DI.minAngle ? (bounce ? div(sp * 9, 10) : sp) : 0; v.la = dir > 0 ? ha : (540 - ha) % 360; v.sdT = 0;
  v.st = kb >= TUMBLE_KB ? 'tumble' : 'hitstun';
  // 強い吹っ飛びほど、はじめが速く、すぐに勢いが抜ける（道すじと飛ぶ距離は同じで、時間だけ縮む）
  v.rush = 0; v.rk = 0;
  if (v.st === 'tumble') {
    const F = clamp(div(kb * STUN, 10), FAST_FROM, FAST_TO), over = kb > FAST_KB ? div(kb - FAST_KB, 4) : 0;
    v.hitstun = F + over; v.rk = F - FAST[F - FAST_FROM]; v.rush = div(v.hitstun * RUSH_ALL, 100); if (v.rush < v.rk) v.rush = v.rk;
  }
  if (lock) { v.st = 'down'; v.lk++; v.hitstun = 0; v.vy = 0; v.ground = true; v.plat = plat0; v.vx = dir * 45; v.ls = 0; v.rush = 0; v.rk = 0; }
  v.t = 0; v.move = ''; v.hitIds = []; v.charge = 0; v.ff = false; v.lag = 0; v.dk = ''; v.airDodged = false; v.noUp = false; v.help = 0; v.sj = false;
  if (!proj) { a.hitlag = lag; stopMove(a, 'stopHit'); if (h.quick) a.qk = 1; } v.hitlag = lag; if (h.still) v.sdT = lag + 2;   // still: 止まっている間に、ずらして抜けられない
  state.events.push({k: 'hit', slot: v.slot, x: hx, y: hy, v: dmg});
}
// 突進技が当たった・ガードされた: その場で止まり、隙のフレームへ移る
function stopMove(a, key) { const m = a.st === 'attack' ? MOVES[a.char][a.move] : null; if (m && m[key] !== undefined) { a.t = m[key]; a.vx = 0; } }

// 相手の体（縦長のカプセル。しゃがむと低くなる）に、中心 (hx, hy)・半径 r の円が触れているか
// 攻撃が当たる体の形: 太さ hurt の線。立っている間はまっすぐな縦の線、技の間と倒れている間は、画面の体の 足 → 腰 → 頭（BODY。tools/body.mjs で測ったもの）
// 原作も、踏みこめば体ごと前へ、低くなれば低く、当たる所が動く
export function bodyOf(v) {
  const c = CHARS[v.char], lo = c.hurt, L = v.st === 'attack' ? BODY[v.char][v.move] : v.st === 'down' ? BODY[v.char].down : null;
  if (!L) return [v.x, v.y + lo, v.x, v.y + (v.st === 'crouch' ? div(c.height * 6, 10) : c.height) - lo];
  const q = L[v.st === 'down' ? 0 : clamp((v.t - 1) >> 1, 0, L.length - 1)], y = n => v.y + (v.ground && n < lo ? lo : n);
  return [v.x + v.face * q[0], y(q[1]), v.x + v.face * q[2], y(q[3]), v.x + v.face * q[4], y(q[5])];
}
export function touches(v, hx, hy, r0) {
  const p = bodyOf(v), r = r0 + CHARS[v.char].hurt;
  if (p.length === 4) { const dx = hx - p[0], dy = hy - clamp(hy, p[1], p[3]); return dx * dx + dy * dy <= r * r; }
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ey = p[i + 3] - p[i + 1], l = ex * ex + ey * ey, k = l === 0 ? 0 : clamp(div(((hx - p[i]) * ex + (hy - p[i + 1]) * ey) * 1000, l), 0, 1000);
    const dx = hx - p[i] - div(ex * k, 1000), dy = hy - p[i + 1] - div(ey * k, 1000); if (dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}
// 武器で殴る技: 画面で武器が通った所だけに当たる。BLADES は見た目の武器の [手もと, 先] を 1 コマずつ測ったもの（tools/blades.mjs）。
// 1 コマのあいだの動きは 4 つに割って調べ、触れた点を返す
const THICK = 130;
export function bladeHit(a, B, v, first = false) {
  const i = a.t - B.f0; if (i < 1 || i >= B.s.length) return null; const p = B.s[i - 1], q = B.s[i];
  for (let k = 1; k <= 4; k++) {
    const g = n => p[n] + div((q[n] - p[n]) * k, 4); if (first && g(2) < 0) continue;   // 出始めのコマで、まだ後ろへ振りかぶっている間は数えない
    const x0 = a.x + a.face * g(0), y0 = a.y + g(1), x1 = a.x + a.face * g(2), y1 = a.y + g(3);
    for (let j = 0; j <= 8; j++) { const x = x0 + div((x1 - x0) * j, 8), y = y0 + div((y1 - y0) * j, 8); if (touches(v, x, y, THICK)) return [x, y]; }
  }
  return null;
}
// 相殺（原作の Priority）: 地上のふつうの技どうし、または技と飛び道具がぶつかったとき。差が 9％ 以内ならどちらも弾かれ、超えていれば強いほうが勝つ
const GAP = 90, CLASH = /^(jab[1-4]|ftilt|utilt|dtilt|dash|fsmash|dsmash|usmash|getupatk|downatk)$/;
const rebound = d => { const r = div((d + 40) * 15, 80); return r > 58 ? 58 : r; };   // 弾かれて動けない長さ = (強いほうのダメージ + 4) × 15 / 8
const freeze = d => div(d * 65 + 6000, 1000);
// いま攻撃が出ている所（円の並び）と、その強さ
export function strikes(a) {
  if (a.st !== 'attack' || a.hitlag > 0) return null; const m = MOVES[a.char][a.move]; if (m.multi || !/^(jab|[fud]tilt|dash|[fud]smash|getupatk|downatk|[nfbud]air|uair|dair)/.test(a.move)) return null;
  const on = m.hits.filter(h => a.t >= h.f0 && a.t <= h.f1 && !(h.need && a.charge < h.need)); if (!on.length) return null;
  const B = BLADES[a.char] && BLADES[a.char][a.move], dmg = div(on[0].dmg * (m.charge ? 1000 + div((m.charge.bonus || CHARGE_BONUS) * a.charge, m.charge.max) : 1000), 1000), c = [];
  for (const h of on) if (!B || h.free) c.push([a.x + h.x * a.face, a.y + h.y, h.r]);
  if (B && on.some(h => !h.free)) { const q = B.s[a.t - B.f0]; if (q) for (let j = 2; j <= 8; j += 2) c.push([a.x + a.face * (q[0] + div((q[2] - q[0]) * j, 8)), a.y + q[1] + div((q[3] - q[1]) * j, 8), THICK]); }
  return c.length ? {dmg, c} : null;
}
const meet = (A, B) => { for (const p of A) for (const q of B) { const dx = p[0] - q[0], dy = p[1] - q[1], r = p[2] + q[2]; if (dx * dx + dy * dy <= r * r) return [(p[0] + q[0]) >> 1, (p[1] + q[1]) >> 1]; } return null; };
function bounce(a, dmg) { a.st = 'land'; a.dk = 'clash'; a.t = 0; a.lag = rebound(dmg); a.move = ''; a.hitIds = []; a.charge = 0; a.vx = -a.face * 70; a.hitlag = freeze(dmg); }
// 技どうし。戻り値: このコマは互いに当たらない組
export function clashes(state) {
  const fs = state.fighters, S = fs.map(a => a.ground && CLASH.test(a.move) ? strikes(a) : null), safe = new Set();
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j], A = S[i], B = S[j]; if (!A || !B || a.st !== 'attack' || b.st !== 'attack' || spared(state, a, b) || a.hitIds.includes(b.slot) || b.hitIds.includes(a.slot)) continue; const at = meet(A.c, B.c); if (!at) continue;
    const top = A.dmg > B.dmg ? A.dmg : B.dmg; safe.add(a.slot * 8 + b.slot); safe.add(b.slot * 8 + a.slot);
    if (A.dmg - B.dmg <= GAP) bounce(a, top); else a.hitlag = freeze(top); if (B.dmg - A.dmg <= GAP) bounce(b, top); else b.hitlag = freeze(top);
    state.events.push({k: 'clash', slot: a.slot, x: at[0], y: at[1], v: top});
  }
  return safe;
}
// 飛び道具 1 つと、みんなの技・ほかの飛び道具。消えるなら true
export function clashShot(state, p, d, others) {
  if (d.stay || d.multi) return false; const dmg = div(d.dmg * p.pw, 1000), me = [[p.x, p.y, div(d.r * p.pw, 1000)]], fs = state.fighters;
  for (const [q, e] of others) { if (q === p || q.owner === p.owner || spared(state, fs[q.owner], fs[p.owner]) || q.gone || e.stay || e.multi) continue; const at = meet(me, [[q.x, q.y, div(e.r * q.pw, 1000)]]); if (!at) continue; const o = div(e.dmg * q.pw, 1000); if (dmg - o < GAP) p.gone = true; if (o - dmg < GAP) q.gone = true; state.events.push({k: 'clash', slot: p.owner, x: at[0], y: at[1], v: dmg}); if (p.gone) return true; }
  for (const a of fs) {
    if (a.slot === p.owner || spared(state, a, fs[p.owner]) || p.hit.includes(a.slot)) continue; const A = strikes(a); if (!A) continue; const at = meet(A.c, me); if (!at) continue; const top = A.dmg > dmg ? A.dmg : dmg;
    state.events.push({k: 'clash', slot: a.slot, x: at[0], y: at[1], v: top});
    if (a.ground) { if (A.dmg - dmg <= GAP) bounce(a, top); else a.hitlag = freeze(top); } else a.hitlag = freeze(top);
    if (dmg - A.dmg <= GAP) return true;
  }
  return false;
}
export const hittable = v => v.st !== 'dead' && v.inv === 0 && !intangible(v);

// つかみ関係を解く。つかんだ側は少し隙ができ、つかまれた側は軽く浮いて離れる
export function release(a, v) {
  a.partner = -1; v.partner = -1;
  // つかみ抜け: 両方に同じ長さの硬直。放されたほうは、しばらくつかまれない
  if (v.st === 'held') { v.st = 'hitstun'; v.t = 0; v.hitstun = a.st === 'hold' ? GRABS.releaseLag : 12; v.vx = a.face * 70; v.vy = 0; v.gi = GRABS.immune; if (!v.ground) { v.vy = 110; v.jumps = 1; } }
  if (a.st === 'hold') { a.st = 'land'; a.t = 0; a.lag = GRABS.releaseLag; a.vx = -a.face * 40; }
}
// つかみの進行: つかむ → つかみ攻撃 / 投げ / 時間切れで放す。inputs は今の入力、prev は 1 フレーム前の入力
export function resolveGrabs(state, inputs, prev) {
  const fs = state.fighters;
  // どちらかが役を外れていたら（攻撃された・撃墜されたなど）関係を解く
  for (const f of fs) {
    if (f.partner < 0) continue;
    const holding = s => s === 'hold' || s === 'throw';
    const p = fs[f.partner], ok = p.partner === f.slot && ((holding(f.st) && p.st === 'held') || (f.st === 'held' && holding(p.st)));
    // つかまれている側を先に見て、その人を必ず放す（つかんでいる側はもう別の状態になっていることがある）
    if (!ok) { const both = p.partner === f.slot; if (f.st === 'held') release(both ? p : f, f); else if (both && p.st === 'held') release(f, p); else if (holding(f.st)) release(f, p); else if (both) release(p, f); else release(f, f); }
  }
  const want = new Map();
  for (const a of fs) {
    const gk = GRABS[a.char][a.dk || 'stand'];
    if (a.st !== 'grab' || a.hitlag > 0 || a.t < gk.f0 || a.t > gk.f1) continue;
    let best = null, bd = 0;
    for (const v of fs) {
      if (v === a || spared(state, a, v) || !hittable(v) || v.partner >= 0 || v.gi > 0 || v.st === 'break' || v.st === 'ledge' || v.st === 'getup') continue;
      const dx = (v.x - a.x) * a.face, dy = v.y - a.y;
      if (dx < -150 || dx > GRABS.reach + CHARS[v.char].hurt || dy < -900 || dy > 1100) continue;
      if (!best || dx < bd) { best = v; bd = dx; }
    }
    if (best) want.set(a, best);
  }
  // つかみ相殺: 同時につかみ合ったら、どちらもつかめずに少しダメージを受けて弾かれる
  for (const [a, v] of want) {
    if (want.get(v) !== a) continue;
    a.dmg = a.dmg + GRABS.clashDmg > MAX_DMG ? MAX_DMG : a.dmg + GRABS.clashDmg; a.st = 'land'; a.t = 0; a.lag = GRABS.releaseLag; a.dk = ''; a.vx = -a.face * 120;
    state.events.push({k: 'guard', slot: a.slot, x: a.x + a.face * 400, y: a.y + 1000, v: GRABS.clashDmg});
  }
  for (const [a, v] of want) {
    if (a.st !== 'grab' || v.partner >= 0 || v.st === 'held' || v.st === 'hold') continue;
    a.st = 'hold'; a.t = 0; a.vx = 0; a.dk = ''; a.partner = v.slot; a.pc = 0; a.lag = GRABS.hold + div(v.dmg * 17, 100);
    v.st = 'held'; v.t = 0; v.partner = a.slot; v.move = ''; v.hitIds = []; v.charge = 0; v.hitstun = 0; v.dk = ''; v.lag = 0; v.ff = false; v.vx = 0; v.vy = 0; v.pull = 0;
    state.events.push({k: 'grab', slot: a.slot, x: v.x, y: v.y + 1000, v: 0});
  }
  for (const a of fs) {
    if (a.st !== 'hold' || a.partner < 0) continue;
    const v = fs[a.partner], inp = inputs[a.slot] | 0, old = prev[a.slot] | 0;
    v.x = a.x + a.face * GRABS.offset; v.y = a.y; v.ground = a.ground; v.plat = a.plat; v.face = -a.face; v.vx = 0; v.vy = 0;
    // つかみ抜け: つかまれた側が方向を入れ直すと 8F、ボタンを押すと 14F、つかんでいられる時間が縮む（1 フレームに 1 回。同時なら方向ぶん）
    const vi = inputs[v.slot] | 0, vo = prev[v.slot] | 0, vd = vi & 15, vb = vi & ~vo & (16 | 32 | 64 | 128 | 256);
    if (vd !== 0 && vd !== (vo & 15)) a.lag -= GRABS.mashStick; else if (vb !== 0) a.lag -= GRABS.mashButton;
    if (a.hitlag > 0) continue;
    const x = inp & 1 ? -1 : inp & 2 ? 1 : 0, y = inp & 4 ? 1 : inp & 8 ? -1 : 0, px = old & 1 ? -1 : old & 2 ? 1 : 0, py = old & 4 ? 1 : old & 8 ? -1 : 0;
    const fresh = (x !== 0 && x !== px) || (y !== 0 && y !== py);
    if ((x !== 0 || y !== 0) && a.t >= 2 && (fresh || a.t >= 14)) {
      const id = y > 0 ? 'u' : y < 0 ? 'd' : x === a.face ? 'f' : 'b';
      // 投げの動きに入る。相手が手を離れるのは THROWS[id].at フレーム目（後ろ投げはその瞬間に振り向く）
      a.st = 'throw'; a.t = 0; a.dk = 't' + id; a.lag = THROWS[a.char][id].total;
    } else if ((inp & 16) && !(old & 16) && a.pc === 0) {
      const pd = div(GRABS[a.char].pummel * staleMul(a.q, 'pummel'), 100000); note(a, 'pummel'); hurt(state, v, pd); a.pc = GRABS[a.char].pummelGap;
      state.events.push({k: 'hit', slot: v.slot, x: v.x, y: v.y + 1000, v: pd});
    } else if (a.t >= a.lag) release(a, v);
  }
  stepThrows(state);
}

// ベクトル変更: turn 角度の変わる最大（度）、minAngle これより浅い吹っ飛びには効かない、lsiBelow 変更後の角度がこれ未満なら速さも変わる（上で up/1000 倍、下で down/1000 倍）
export const DI = {turn: 10, minAngle: 10, lsiBelow: 65, up: 1095, down: 920};
// ヒットストップずらし: shift 1 回で動く距離、gap 次のずらしまでの間隔、auto 最後のフレームに自動で動く距離
// 原作（SP）の値: 1 回 2 単位。倒しているだけでずれるのは電撃の攻撃だけ（1.33 単位 × 2）
// guard: ガード中は 1 回がふつうの 3 分の 2 で、横だけ。続けて入れる間隔の決まりは無い
export const SDI = {shift: 200, gap: 4, auto: 266, guard: 133};
const stick = inp => [inp & 1 ? -1 : inp & 2 ? 1 : 0, inp & 4 ? 1 : inp & 8 ? -1 : 0];
// 吹っ飛ぶ向きと速さを、倒している方向で変える（ヒットストップが終わる瞬間に 1 回）
export function applyDI(f, inp) {
  if (f.ls <= 0) return;
  const [x, y] = stick(inp), k = x !== 0 && y !== 0 ? 724 : 1024;
  // 吹っ飛ぶ向きに垂直な成分（× 1024）。左回りが正
  const p = div((-x * sind(f.la) + y * cosd(f.la)) * k, 1024);
  const la = f.la + div(p * DI.turn + (p >= 0 ? 512 : -512), 1024), a = ((la % 360) + 360) % 360, elev = a <= 90 ? a : a <= 180 ? 180 - a : 0;
  let sp = f.ls; if (elev < DI.lsiBelow && y !== 0) sp = div(sp * (y > 0 ? DI.up : DI.down), 1000);
  f.vx = div(sp * cosd(la), 1024); f.vy = div(sp * sind(la), 1024); f.ls = 0;
}
// ずらし: ひるんでいる側を (dx, dy) 方向へ dist だけ動かす。地上にいるときは横だけ、地面にはめり込まない
function nudge(f, x, y, dist, ground) {
  const d = x !== 0 && y !== 0 ? div(dist * 724, 1024) : dist;
  f.x += x * d;
  if (!f.ground) { const ny = f.y + y * d; f.y = ny < ground.y && f.y >= ground.y && f.x >= ground.x0 && f.x <= ground.x1 ? ground.y : ny; }
}
// ヒットストップ中の 1 フレーム（match から呼ぶ）: ずらしと、終わる瞬間のベクトル変更
export function hitlagFrame(f, inp, prev, ground, ev = null) {
  if (f.sdT > 0) f.sdT--;
  if (f.st === 'attack' && !f.ground && (inp & 8) !== 0 && (prev & 8) === 0) f.tapY = 0;   // 空中攻撃を当てて止まっている間の下は、動き出したら急降下になる（原作）
  const [x, y] = stick(inp), [px, py] = stick(prev);
  if (f.st === 'shield' && f.hitlag > 0 && x !== 0 && x !== px) f.x += x * SDI.guard;
  if (f.st !== 'hitstun' && f.st !== 'tumble') return;
  if (f.hitlag > 0) { if ((x !== 0 || y !== 0) && (x !== px || y !== py) && f.sdT === 0) { nudge(f, x, y, SDI.shift, ground); f.sdT = SDI.gap; if (ev) ev.push({k: 'sdi', slot: f.slot, x: f.x, y: f.y + 850, v: (x + 1) * 3 + y + 1}); } return; }
  if (f.ae && (x !== 0 || y !== 0)) nudge(f, x, y, SDI.auto, ground); f.ae = 0;
  const vx = f.vx, vy = f.vy; applyDI(f, inp); if (ev && (f.vx !== vx || f.vy !== vy)) ev.push({k: 'di', slot: f.slot, x: f.x, y: f.y + 850, v: 0});
}

// 投げの進行: 離す瞬間まで相手を手元に保ち、その瞬間に飛ばす（resolveGrabs の最後に呼ぶ）
function stepThrows(state) {
  const fs = state.fighters;
  for (const a of fs) {
    if (a.st !== 'throw' || a.partner < 0) continue;
    const v = fs[a.partner], id = a.dk.slice(1), T = THROWS[a.char][id];
    v.x = a.x + a.face * GRABS.offset; v.y = a.y; v.ground = a.ground; v.plat = a.plat; v.face = -a.face; v.vx = 0; v.vy = 0;
    if (a.hitlag > 0 || a.t < T.at) continue;
    if (id === 'b') { a.face = -a.face; v.x = a.x + a.face * GRABS.offset; }
    a.partner = -1; v.partner = -1; v.st = 'hitstun'; v.gi = GRABS.immune;
    state.events.push({k: 'throw', slot: a.slot, x: v.x, y: v.y + 1000, v: 0});
    const rep = staleMul(a.q, 'throw' + id); note(a, 'throw' + id); land(state, a, v, T, div(rep, 100), a.face, v.x, v.y + 1000, false, div(kbDamageMul(rep), 100));
  }
}

// そのフレームに当たった組をすべて集めてから、まとめて反映する（相打ちを公平にするため）
export function resolveHits(state) {
  const fs = state.fighters, found = [], safe = clashes(state);
  for (const a of fs) {
    if (a.st !== 'attack') continue;
    const m = MOVES[a.char][a.move], B = BLADES[a.char] && BLADES[a.char][a.move];
    if (B) {
      const on = m.hits.filter(h => !h.free && a.t >= h.f0 && a.t <= h.f1);
      if (on.length) for (const v of fs) {
        if (v === a || spared(state, a, v) || !hittable(v) || safe.has(a.slot * 8 + v.slot) || found.some(e => e.a === a && e.v === v)) continue;
        const c = bladeHit(a, B, v, on.every(h => a.t === h.f0 && h.x >= 0) && !m.hits.some(h => h.f1 === a.t - 1)); if (!c) continue;
        // いくつかの判定が同時に出ている技（前と後ろなど）は、触れた点にいちばん近いものを使う
        let h = null, bd = 0; for (const q of on) { const dx = a.x + q.x * a.face - c[0], dy = a.y + q.y - c[1], d = dx * dx + dy * dy; if (!h || d < bd) { h = q; bd = d; } }
        const key = m.multi ? v.slot + 10 * ((h.as === undefined ? m.hits.indexOf(h) : h.as) + 1) : v.slot;
        if (!a.hitIds.includes(key)) found.push({a, v, h, m, hx: c[0], hy: c[1], key});
      }
    }
    for (const h of m.hits) {
      if (B && !h.free) continue;
      if (a.t < h.f0 || a.t > h.f1 || (h.need && a.charge < h.need)) continue;
      const hx = a.x + h.x * a.face, hy = a.y + h.y;
      for (const v of fs) {
        const key = m.multi ? v.slot + 10 * ((h.as === undefined ? m.hits.indexOf(h) : h.as) + 1) : v.slot;   // 多段の技は判定ごとに 1 回ずつ当たる
        if (v === a || spared(state, a, v) || !hittable(v) || safe.has(a.slot * 8 + v.slot) || a.hitIds.includes(key)) continue;
        if (found.some(e => e.a === a && e.v === v)) continue;
        if (touches(v, hx, hy, h.r)) found.push({a, v, h, m, hx, hy, key});
      }
    }
  }
  const leaks = e => pokes(e.v, e.hx, e.hy, BLADES[e.a.char] && BLADES[e.a.char][e.a.move] && !e.h.free ? 40 : e.h.r);
  for (const e of found) {
    const {a, v, h, m, hx, hy, key} = e;
    // 同じ技を続けて当てるほど弱くなる。1 回の振りにつき記録は 1 つ
    if (a.rep === undefined || a.repT !== a.move + ':' + state.frame) { a.rep = staleMul(a.q, a.move); a.repT = a.move + ':' + state.frame; if (a.hitIds.length === 0) note(a, a.move, found.every(e => e.a !== a || (guarded(e.v) && !leaks(e)))); }
    // 小ジャンプから出した空中攻撃は 0.85 倍（原作）
    const cm0 = m.charge ? 1000 + div((m.charge.bonus || CHARGE_BONUS) * a.charge, m.charge.max) : a.sj && /air$/.test(a.move) ? 850 : 1000;
    const mul = div(cm0 * a.rep, 100000), kbMul = div(cm0 * kbDamageMul(a.rep), 100000);
    a.hitIds.push(key);
    // 反撃の構え中に攻撃された: 構えた側は無傷で、攻撃した側が受ける
    const cm = v.st === 'attack' ? MOVES[v.char][v.move].counter : null;
    if (cm && v.t >= cm.f0 && v.t <= cm.f1) {
      const back = div(h.dmg * mul * 13, 10000), dir = a.x >= v.x ? 1 : -1; v.face = dir; v.inv = 20;
      state.events.push({k: 'counter', slot: v.slot, x: v.x, y: v.y + 1000, v: 0});
      land(state, v, a, {dmg: back < 80 ? 80 : back, angle: 45, kb: 45, kbg: 85}, 1000, dir, a.x, a.y + 1000);
      continue;
    }
    land(state, a, v, leaks(e) ? {...h, poke: true} : h, mul, a.face, hx, hy, false, kbMul);
  }
  for (const f of fs) { delete f.rep; delete f.repT; }
}
