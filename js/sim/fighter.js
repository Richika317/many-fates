// ファイター 1 体の状態と移動。ここは整数だけで計算する
import {clamp, sign, abs, div} from './fix.js';
import {unpack, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, C_LEFT, C_RIGHT, C_UP, C_DOWN, RUN, LEFT, RIGHT, UP, DOWN} from './input.js';
import {CHARS} from './chars.js';
import {MOVES, GRABS} from './moves.js';

const WALK_ACCEL = 12, DASH_ACCEL = 34;
export const DASH_INIT = 10;                      // ダッシュの出だしの長さ。この間は反対へすぐ切り返せる   // 地上の加速（単位/フレーム²）
const AIR_FRICTION = 2;                    // 空中で入力がないときの減速
const AIR_OVER_DECAY = 3;                  // 空中の最高速を超えているときの減速
const LAND_LAG = 4, SHORT_LAND_LAG = 2;    // 着地の硬直（大ジャンプ・急降下・空中ジャンプ後など / 小ジャンプ）
const DROP_FRAMES = 12;                    // 床を降りたあと、床を無視するフレーム数
const SMASH_WINDOW = 3;                    // 方向を入れてからこのフレーム以内の攻撃はスマッシュになる
const DASH_ATTACK_FRICTION = 5;
const RECOIL_STOP = 12;                    // ガードさせた反動の減り方（アイクの踏ん張り 0.114 × 1.1）
const KB_DECAY = 6;                        // 吹っ飛び中の横速度の減り方
const WALL_MIN = 130;                      // これより速くぶつかると跳ね返る
const TOP_FALL = 180;                      // 真上（70〜110°）へ飛ばされている間の落ちる速さは、どのキャラも同じ（原作 1.8）
const TUMBLE_LAND_LAG = 20;                // 吹っ飛び状態で地面に落ちたときの硬直

// 回避: total 全体フレーム、i0〜i1 フレーム目は攻撃が当たらない
export const DODGE = {
  spot: {total: 26, i0: 3, i1: 17, cancel: 21},   // その場回避。cancel フレーム目以降は攻撃で打ち切れる
  rollF: {total: 30, i0: 4, i1: 15, cut: 6, late: 4, less: 1},    // 前方回避（終わると振り向く）
  rollB: {total: 35, i0: 5, i1: 16, cut: 10, late: 4, less: 2},    // 後方回避（前より遅い）
  // 空中回避の長さはキャラごと（chars.js の air）。方向つきは、上へ行くほど隙が長い
  edge: 24,   // 空中回避のこのフレームから、崖をつかめる
};
// ガード: 体を包むバリア。max 耐久の上限、drain 出している間に毎フレーム減る量、regen 出していない間に毎フレーム戻る量、
// dmgMul 受けた技のダメージ × この値だけ耐久が減る、minHold 最低限出るフレーム、release 解くときの隙、
// grabLate ガードで受けて固まりが解けたあと、つかみを出せるまでのフレーム（原作）、
// pop 割れたときに打ち上がる速さ、stun 割れて着地したあと動けないフレーム、after 動けるようになったときの耐久
const TILT_STEP = 250;   // 盾は 4F で傾ききる
export const GUARD = {max: 5000, drain: 15, regen: 8, dmgMul: 119, minHold: 3, release: 11, just: 5, grabLate: 4, pop: 300, stun: 360, stunMin: 90, mash: 4, after: 3750};
// 崖つかまり: lock つかまってから動けないフレーム、noInv 無敵のない最初のフレーム数、max 着地せずにつかめる回数、
// 無敵は原作の式: 空中にいた時間 a（最大 300F）と ％ p（最大 120）で 60a/300 + 44 − 44p/120 + 19F。着地せずにつかみ直したら無敵なし。
// getup: 上がるときの無敵の倍率（％）。つかみ直すほど減り、4 回目からは無い。
// slow: 着地せずにつかみ直すと、3 回目からつかまる動きが遅くなる（原作 0.9375 / 0.875 / 0.8125 / 0.75 倍）ぶんの追加フレーム。
// rollInv 回避上がりで無敵なのは、はじめのこのフレームだけ（原作。転がり終わって起き上がる間は殴れる）
// regrab 離してからつかみ直せるまで、hang つかまっていられる上限、up その場上がり・roll 回避上がりの全体フレーム、jumpInv ジャンプ上がりの無敵
// jumpLag ジャンプ上がりのあと、攻撃・回避・ジャンプができないフレーム（原作は 15F 目から動ける。左右へ流れることはできる）
export const LEDGE = {lock: 19, noInv: 2, max: 6, getup: [100, 80, 50, 0], slow: [0, 0, 1, 3, 4, 6], regrab: 60, trump: 25, hang: 390, up: 34, roll: 46, rollInv: 26, jumpInv: 12, jumpLag: 14, hangX: 350, hangY: 1650, reachX: 750, back: 450, upX: 500, rollX: 2000, atkX: 600};
// 受け身とダウン: early 接触の何フレーム前までの入力が有効か、lockout 一度押してから次を受け付けないフレーム、
// spot その場受け身・roll 移動受け身の全体、inv どちらも無敵のフレーム、downWait ダウンしてから起き上がれるまで、downAuto 放置で自動的に起き上がるまで、
// riseS その場起き上がり・riseR 転がり起き上がりの全体、riseInv 起き上がりの無敵
// maxWall / maxFloor: これ以上の勢いでぶつかると受け身を取れない（壁・天井は原作の 6。床は原作でもっと低いが数値が分からないので 5 にした）
export const TECH = {early: 12, lockout: 28, spot: 26, roll: 40, inv: 20, downWait: 25, downAuto: 245, riseS: 30, riseR: 35, riseInv: 22, speed: 64, maxWall: 600, maxFloor: 500};
// 先行入力: frames 動けるようになる何フレーム前から受け付けるか（押したフレームを含む）、dashFrom ダッシュはこのフレーム前から、dashHold 最低これだけ倒し続ける
export const BUFFER = {frames: 10, dashFrom: 6, dashHold: 2};
const EDGE = ATTACK | SPECIAL | JUMP | SHIELD | GRAB | C_LEFT | C_RIGHT | C_UP | C_DOWN;   // 「押した瞬間」を見るボタン
const FREE = {idle: 1, walk: 1, dash: 1, crouch: 1, turn: 1, air: 1};                        // 自由に動ける状態
const BUSY = {land: 1, shieldoff: 1, attack: 1, dodge: 1, hitstun: 1, tumble: 1, throw: 1, tech: 1, getup: 1, grab: 1, stun: 1};   // 終わると動けるようになる状態
const ACTED = {jumpsquat: 1, attack: 1, grab: 1, dodge: 1, tech: 1, getup: 1};
// 覚えるボタンの優先（原作）: 地上は つかみ > 盾 > 必殺技 > 攻撃 > ジャンプ、空中は 必殺技 > 回避 > 攻撃 > ジャンプ。ジャンプ + 攻撃は両方残して小ジャンプ攻撃にする
const HIT = ATTACK | C_LEFT | C_RIGHT | C_UP | C_DOWN, ORDER_G = [GRAB, SHIELD, SPECIAL, HIT, JUMP], ORDER_A = [SPECIAL, SHIELD, HIT, JUMP, GRAB], KEEP = 3;
function pickButtons(bits, ground) { if (ground && (bits & JUMP) !== 0 && (bits & HIT) !== 0 && (bits & (GRAB | SHIELD | SPECIAL)) === 0) return bits; for (const k of ground ? ORDER_G : ORDER_A) if ((bits & k) !== 0) return bits & k; return 0; }
// 動けない間に押したボタンを覚える（ヒットストップ中も呼ぶ）。押し続けている間は忘れない（原作の長押し）。離したら、あと KEEP フレームで忘れる
export function bufferInput(f, inp, prevInp) {
  if (f.bt > 0) { f.bt--; const b = f.bi & EDGE; if (f.bt < KEEP && ((b & ~inp) === 0 || (b === GRAB && (inp & SHIELD) !== 0 && (inp & ATTACK) !== 0))) f.bt = KEEP; }
  let now = inp & ~prevInp & EDGE; if (now === 0) return false;
  const stand = f.ground && f.st !== 'jumpsquat';
  if (stand && (now & ATTACK) !== 0 && (inp & SHIELD) !== 0) now = now & ~(ATTACK | SHIELD) | GRAB;   // 盾を押しながらの攻撃は、つかみ
  const old = f.bt > 0 ? f.bi & EDGE : 0, top = pickButtons(now | old, stand); if ((top & now) === 0) return true;   // 前に押したボタンのほうが優先
  const x = inp & LEFT ? -1 : inp & RIGHT ? 1 : 0, y = inp & UP ? 1 : inp & DOWN ? -1 : 0, px = prevInp & LEFT ? -1 : prevInp & RIGHT ? 1 : 0, py = prevInp & UP ? 1 : prevInp & DOWN ? -1 : 0;
  f.bi = (inp & ~EDGE) | ((now & top) !== 0 && (top & JUMP) === 0 ? top & now : top); f.bt = BUFFER.frames; f.bx = x !== 0 && x !== px ? 0 : f.tapX; f.by = y !== 0 && y !== py ? 0 : f.tapY;
  return true;
}
const ROLL_SPEED = 110, ROLL_FROM = 4, ROLL_TO = 19;   // 前後回避で進む速さと、進むフレームの範囲
const AIR_DODGE_SPEED = 260, AIR_DODGE_MOVE = 18;       // 方向つき空中回避の初速と、進むフレーム数（その間は落ちない）
const AIR_DODGE_LAND_LAG = 10;                          // その場の空中回避中に着地したときの硬直
const AIR_DIR_LAND_MAX = 20, AIR_DIR_LAND_MIN = 11;     // 方向つき空中回避の着地硬直。出してすぐ着地するほど長い
// 続けて使うと 1 回ごとに全体が 6％（最大 30％）+1F 長くなり、無敵の始まりが最大 3F 遅れる（終わりは同じ）。回避を 1 秒使わなければ全部戻る（原作）
const AIR_STALE = [1000, 933, 867, 800, 733, 667];   // 方向つき空中回避は、連発すると進む距離が縮む（原作の倍率）
const STALE_MAX = 5, STALE_CUT = 6, STALE_LATE = 3, STALE_HOLD = 60;
const tired = (n, s, cut = STALE_CUT) => s ? div(n * (100 + cut * s), 100) + 1 : n;   // 前転 6％・後ろ 10％ ずつ（原作）
// 今、攻撃が当たらない状態か
export const warping = f => { if (f.st !== 'attack') return false; const mv = MOVES[f.char][f.move].move; return !!mv && !!mv.warp && f.t >= mv.f0 && f.t <= mv.f1; };
export const intangible = f => (f.st === 'dodge' && f.t >= f.di0 && f.t <= f.di1) || warping(f);   // ワープ中は姿が無い

// 壁受け身ジャンプ: 受け身から open フレーム以内にジャンプ。速さは横 vx、上は空中ジャンプの up％（原作に数値の資料が無く、こちらで決めた）
const WALL_KICK = {open: 10, vx: 110, up: 95};
const TEETER = 160;   // 端からこの距離までで止まると、よろける
export function newFighter(slot, charId, spawn, stocks) {
  return {slot, team: slot, char: charId, x: spawn.x, y: spawn.y, vx: 0, vy: 0, rush: 0, rk: 0, fi: 0, tip: 0, rise: 0, face: spawn.x > 0 ? -1 : 1, ground: true, plat: -1,
    st: 'idle', t: 0, jumps: 1, dmg: 0, stocks, inv: 0, hitlag: 0, hitstun: 0, move: '', hitIds: [], gauge: 0,
    dropT: 0, lag: 0, ff: false, charge: 0, chold: 0, tapX: 99, tapY: 99, tapD: 0,
    dk: '', wt: 0, di0: 0, di1: 0, ddx: 0, ddy: 0, airDodged: false, stale: 0, staleT: 0, dcan: 0, dmx: 0, sh: GUARD.max, q: [], shot: false, noUp: false, help: 0, partner: -1, pc: 0, sj: false, lc: 0, lgT: 0, tkT: 0, tkL: 0, bi: 0, bt: 0, bx: 99, by: 99, fr: 0, rs: 0, la: 0, ls: 0, sdT: 0, ae: 0, airT: 0, fa: 0, out: 0, star: 0, tum: 0, lk: 0, tt: 0, gi: 0, lt: 0, sjq: 0, gx: 0, gy: 0, adk: 1000, pb: 0, lj: 0, sg: 0, qk: 0, lastInp: 0};
}

// 今立っている面（地面か床）
const surface = (f, stage) => f.plat === -1 ? stage.ground : stage.platforms[f.plat];
// v を target へ step ずつ近づける
const approach = (v, target, step) => v < target ? (v + step > target ? target : v + step) : (v - step < target ? target : v - step);

function leaveGround(f) { f.ground = false; f.plat = -2; f.t = 0; }

function land(f, plat, y, ev, ix = 0) {
  const tumbling = f.st === 'tumble' || (f.st === 'air' && f.tum === 1);   // 立て直さずに落ちた
  // 叩き切りながら降りる技: 着地しても技は続き、着地の衝撃の判定が出る
  const dm = f.st === 'attack' ? MOVES[f.char][f.move].dive : null;
  if (dm && f.t >= dm.from && f.t <= dm.hold) { f.ground = true; f.plat = plat; f.y = y; f.vx = 0; f.vy = 0; f.jumps = 1; f.ff = false; f.noUp = false; f.help = 0; f.airDodged = false; f.dropT = 0; f.lc = 0; f.lt = 0; f.t = dm.land; if (ev) ev.push({k: 'impact', slot: f.slot, x: f.x, y: f.y, v: 0}); return; }
  const am = f.st === 'attack' ? MOVES[f.char][f.move] : null, lastHit = am && am.hits.length ? am.hits[am.hits.length - 1].f1 : 0;
  // オートキャンセル: 空中攻撃の出始め（3F 未満）か終わり際に着地したら、ふつうの小さい着地になる
  const auto = am && f.move.slice(-3) === 'air' && (f.t < 3 || f.t >= (lastHit + 1 > am.total - 7 ? lastHit + 1 : am.total - 7));
  const lag = auto ? SHORT_LAND_LAG : f.st === 'air' && f.help ? HELP_LAND_LAG : f.st === 'attack' ? (MOVES[f.char][f.move].landLag || LAND_LAG) : f.st === 'tumble' ? TUMBLE_LAND_LAG : f.st === 'dodge' ? (f.dk !== 'airDir' ? AIR_DODGE_LAND_LAG : f.t <= 6 ? AIR_DIR_LAND_MAX : AIR_DIR_LAND_MAX + 6 - f.t < AIR_DIR_LAND_MIN ? AIR_DIR_LAND_MIN : AIR_DIR_LAND_MAX + 6 - f.t) : f.sj && !f.ff ? SHORT_LAND_LAG : LAND_LAG;
  if (am && am.turn && f.t >= am.turn) f.face = -f.face;   // 体ごと振り向く技（マルスの空中後ろ）: 着地しても、向きは変わったまま
  const iced = f.st === 'frozen' ? f.lag - f.t : 0;
  const stunned = f.st === 'hitstun' && f.hitstun > 0 ? f.hitstun : 0;   // 弱い攻撃でひるんだまま着地した: ひるみは残りの時間だけ続く
  f.hitstun = 0; f.dk = ''; f.airDodged = false; f.noUp = false; f.help = 0; f.tum = 0;
  const broken = f.st === 'break';
  const vy0 = f.vy; f.ground = true; f.plat = plat; f.y = y; f.vy = 0; f.jumps = 1; f.ff = false; f.dropT = 0; f.sj = false; f.lc = 0; f.lt = 0;
  f.st = broken ? 'stun' : 'land'; f.t = 0; f.lag = broken ? (GUARD.stun - div(f.dmg, 10) < GUARD.stunMin ? GUARD.stunMin : GUARD.stun - div(f.dmg, 10)) : lag; f.move = ''; f.hitIds = [];
  if (iced > 0) { f.st = 'frozen'; f.lag = iced; }
  if (stunned) { f.st = 'hitstun'; f.hitstun = stunned; f.lag = 0; }
  if (tumbling) {
    // 吹っ飛ばされて地面に落ちた: 直前にガード（つかみ）を押していれば受け身、そうでなければダウン
    const hard = f.vx * f.vx + vy0 * vy0 >= TECH.maxFloor * TECH.maxFloor; f.lag = 0; f.vx = 0;
    if (f.tkT > 0 && !hard) { f.st = 'tech'; f.dk = ix !== 0 ? 'techR' : 'techS'; f.ddx = ix; f.lag = ix !== 0 ? TECH.roll : TECH.spot; f.inv = TECH.inv; f.tkT = 0; f.bt = 0; if (ev) ev.push({k: 'tech', slot: f.slot, x: f.x, y: f.y, v: 0}); }
    else { f.st = 'down'; if (ev) ev.push({k: 'down', slot: f.slot, x: f.x, y: f.y, v: 0}); }
  }
  if (ev) ev.push({k: 'land', slot: f.slot, x: f.x, y: f.y, v: 0});
}
// 凍っている間: ボタンやスティックを動かすたびに 3 フレーム早くとける
function thaw(f, fresh, ev) { if (fresh) f.t += 3; if (f.t >= f.lag) { f.st = f.ground ? 'idle' : 'air'; f.t = 0; f.lag = 0; if (ev) ev.push({k: 'thaw', slot: f.slot, x: f.x, y: f.y + 800, v: 0}); } }
function rise(f, kind, dx) { f.st = 'tech'; f.t = 0; f.dk = kind; f.ddx = dx; f.lag = TECH[kind]; f.inv = TECH.riseInv; }

// 入力と今の状態から、出す技を決める。出さないなら ''
export function pickMove(f, inp, prevInp) {
  const I = unpack(inp), P = unpack(prevInp);
  if (I.special && !P.special) { const id = I.y > 0 ? 'uspecial' : I.y < 0 ? 'dspecial' : I.x !== 0 ? 'sspecial' : 'nspecial'; return id === 'uspecial' && f.noUp ? '' : id; }
  const stick = (I.cx !== 0 && P.cx === 0) || (I.cy !== 0 && P.cy === 0);   // スマッシュ方向を新しく入れた
  const button = I.attack && !P.attack;
  if (!stick && !button) return '';
  if (f.ground) {
    if (stick) return I.ctilt ? (I.cx !== 0 ? 'ftilt' : I.cy > 0 ? 'utilt' : 'dtilt') : (I.cx !== 0 ? 'fsmash' : I.cy > 0 ? 'usmash' : 'dsmash');
    if (I.x !== 0 && f.tapX <= SMASH_WINDOW) return 'fsmash';
    if (I.y !== 0 && f.tapY <= SMASH_WINDOW) return I.y > 0 ? 'usmash' : 'dsmash';
    if (f.st === 'dash') return 'dash';
    return I.y > 0 ? 'utilt' : I.y < 0 ? 'dtilt' : I.x !== 0 ? 'ftilt' : 'jab1';
  }
  const x = stick ? I.cx : I.x, y = stick ? I.cy : I.y;
  return y > 0 ? 'uair' : y < 0 ? 'dair' : x === 0 ? 'nair' : x === f.face ? 'fair' : 'bair';
}

const TURN_B = 5, HELP_LAND_LAG = 20, STICK_JUMP = 2;   // STICK_JUMP: 上に倒してからこのフレーム以内のジャンプは、スティックのはじきで跳んだとみなす
function startAttack(f, id, I) {
  if (f.ground) { const d = I.cx !== 0 ? I.cx : I.x; if (d !== 0 && (id === 'fsmash' || id === 'ftilt')) f.face = d; }
  if ((id === 'sspecial' || MOVES[f.char][id].up) && I.x !== 0) f.face = I.x;   // 横必殺技と、斜めに入れた上必殺技は、倒した方を向く
  // 空ダの 2 式・4 式: 空中で後ろへはじいてすぐ必殺技を押すと、振り向いて出る（勢いはそのまま）
  else if (!f.ground && (id === 'nspecial' || id === 'dspecial') && f.tapX <= TURN_B && f.tapD === -f.face) f.face = -f.face;
  if (MOVES[f.char][id].up) { f.noUp = true; f.jumps = 0; f.ff = false; }
  f.st = 'attack'; f.move = id; f.t = 0; f.hitIds = []; f.charge = 0; f.shot = false; f.qk = 0;
}

// つかみを出す。走っているときはダッシュつかみ、走りながら反対を入れているか切り返し中なら振り向きつかみ
function startGrab(f, I) {
  const back = I && I.x !== 0 && I.x !== f.face;
  f.dk = f.st === 'shield' ? 'shield' : f.st === 'turn' || (f.st === 'dash' && back) ? 'pivot' : f.st === 'dash' && f.t > 2 ? 'dash' : 'stand';   // 走り出して 2F 以内は、滑りながらのその場つかみ
  if (f.dk === 'pivot') f.face = back ? I.x : -f.face;
  f.st = 'grab'; f.t = 0; f.move = ''; f.hitIds = []; f.charge = 0; f.lag = 0; }

// 攻撃中の進行。ため・つなぎ・終了を扱う
const CHARGE_HOLD = 120;
function attackControl(f, I, P, c) {
  const m = MOVES[f.char][f.move];
  if (m.cancel && f.t >= m.cancel.f && (I.attack && !P.attack || f.bt > 0 && (f.bi & ATTACK) !== 0 || I.attack && f.hitIds.length > 0 && f.t > m.cancel.f)) { f.bt = 0; startAttack(f, m.cancel.to, I); return; }   // 振っている間に押した分も覚えておく（人の連打は 1 秒に 6〜10 回なので、ちょうどのコマに押せるとは限らない）。当たっていれば、押しっぱなしでも最後の段まで出る。空振りの押しっぱなしは 1 段目をくり返す（どちらも原作）
  const held = m.charge && m.charge.sp ? I.special : I.attack || I.cx !== 0 || I.cy !== 0;
  if (m.charge && f.t === m.charge.from && held && f.charge < m.charge.max) { f.charge++; f.chold = 0; }   // ためている間は進めない
  else if (m.charge && !m.charge.sp && f.t === m.charge.from && held && f.charge > 0 && f.chold < CHARGE_HOLD) f.chold++;   // ためきっても、押している間はさらに 2 秒まで構えていられる
  else f.t++;
  if (f.t >= (f.qk && m.endHit ? m.endHit : m.total)) { if (m.turn) f.face = -f.face; if (m.helpless && !f.ground) f.help = 1; f.st = f.ground ? 'idle' : 'air'; f.t = 0; f.move = ''; f.hitIds = []; }
}

// 必殺技の「決まった速さで進む」区間。進んでいる間は true（落ちない）
function specialMove(f, ix = 0, iy = 0, ev = null, g = null) {
  if (f.st !== 'attack') return false;
  const m = MOVES[f.char][f.move], mv = m.move;
  const fl = m.flash; if (fl) {
    if (f.t < 6 || f.t > fl.end) { if (f.t > fl.end) f.vx = approach(f.vx, 0, 60); return false; }
    f.vx = f.t < fl.f0 ? approach(f.vx, 0, 60) : f.t <= fl.f1 && f.hitIds.length === 0 ? f.face * fl.vx : f.face * fl.step; f.vy = 0; return true;
  }
  const dv = m.dive; if (dv && g && !f.ground && f.t >= dv.from && f.t <= dv.hold + 1 && f.x > g.x0 && f.x < g.x1 && f.y > g.y) { if (f.t > dv.hold) f.t = dv.hold; f.vx = f.face * dv.vx; f.vy = dv.vy; f.ff = true; return true; }
  if (mv && mv.hang && f.t > mv.f1 && f.t <= mv.hang) { f.vx = approach(f.vx, 0, 12); f.vy = 12; return true; }   // 頂点で少し止まって、振り下ろす
  if (m.up && mv && f.t <= mv.f0 && ix !== 0) f.face = ix;   // 昇り始めるまでは、倒した方へ向き直れる
  if (!mv || f.t < mv.f0 || f.t > mv.f1) return false;
  if (mv.warp) {
    // ワープ: 消える瞬間に倒している方向（8 方向。倒していなければ真上）へ、決まった速さで一気に移る
    if (f.t === mv.f0) { f.ddx = ix; f.ddy = iy; if (ix === 0 && iy === 0) f.ddy = 1; }
    const v = f.ddx !== 0 && f.ddy !== 0 ? div(mv.warp * 724, 1024) : mv.warp, last = f.t === mv.f1;
    if (f.ddx !== 0) f.face = f.ddx;
    f.vx = f.ddx * v; f.vy = f.ddy * v; if (f.vy > 0 && f.ground) { f.ground = false; f.plat = -2; }
    if (ev && (last || f.t === mv.f0)) ev.push({k: 'warp', slot: f.slot, x: f.x + (last ? f.vx : 0), y: f.y + 900 + (last ? f.vy : 0), v: last ? 1 : 0});
    if (last) { f.vx = div(f.vx, 5); f.vy = f.vy > 0 ? div(f.vy, 5) : 0; }
    return true;
  }
  // 上へ昇る技は、向きに関係なく倒した方へ同じ速さで進める（後ろ向きで出しても台へ戻れる）
  f.vx = m.up && ix !== 0 ? ix * (mv.side || (mv.vx > 80 ? mv.vx : 80)) : f.face * mv.vx; f.vy = mv.vy; if (mv.vy > 0 && f.ground) { f.ground = false; f.plat = -2; }
  return true;
}

// 空中での横移動と急降下（空中攻撃中も使う）。下は、落ち始める 3F 前から押し続けていれば効く（原作）。床を降りたときと必殺技の入力では効かない
const FF_EARLY = 4;
function airDrift(f, I, P, c) {
  if (I.x !== 0) {
    if (abs(f.vx) <= c.airSpeed || sign(f.vx) !== I.x) f.vx = clamp(f.vx + I.x * c.airAccel, -c.airSpeed, c.airSpeed);
    else f.vx = approach(f.vx, I.x * c.airSpeed, AIR_OVER_DECAY);
  } else f.vx = approach(f.vx, 0, AIR_FRICTION);
  if (I.y < 0 && f.vy < 0 && (P.y >= 0 || (!f.ff && f.tapY <= FF_EARLY && f.dropT === 0 && f.move.slice(-7) !== 'special'))) { f.ff = true; f.vy = -c.fastFall; }
}


// ガードが割れる: 打ち上げられ、着地すると しばらく動けない
export function breakGuard(f, ev) {
  f.sh = 0; f.st = 'break'; f.t = 0; f.vx = 0; f.vy = GUARD.pop; f.ground = false; f.plat = -2; f.hitstun = 0; f.dk = ''; f.move = ''; f.lag = 0;
  if (ev) ev.push({k: 'break', slot: f.slot, x: f.x, y: f.y, v: 0});
}

// 入力から、出す回避を決める。出さないなら ''
function pickDodge(f, I, P) {
  if (!I.shield) return '';
  const fresh = !P.shield;
  if (!f.ground) return fresh && !f.airDodged ? (I.x !== 0 || I.y !== 0 ? 'airDir' : 'air') : '';
  if (I.special || I.soft || (I.grab && P.grab)) return '';   // 必殺技かつかみを押しながら、またはゆっくり倒したときは、回避せずに盾を傾ける（原作）
  if (I.x !== 0 && (fresh || I.x !== P.x || P.soft)) return I.x === f.face ? 'rollF' : 'rollB';
  if (I.y < 0 && (fresh || P.y >= 0 || P.soft)) return 'spot';
  return '';
}

function startDodge(f, kind, I, ev) {
  const A = CHARS[f.char].air, airborne = kind === 'air' || kind === 'airDir', d = airborne ? {i0: A.i0, i1: kind === 'air' ? A.i1 : A.d1} : DODGE[kind], s = f.stale;
  f.st = 'dodge'; f.dk = kind; f.t = 0; f.move = ''; f.hitIds = []; f.charge = 0; f.ff = false;
  // 空中回避は続けて使っても隙は増えない
  f.lag = airborne ? (kind === 'air' ? A.n : I.y > 0 ? (I.x ? A.du : A.u) : I.y < 0 ? (I.x ? A.dd : A.d) : A.s) : tired(d.total, s, d.cut);
  f.di0 = d.i0 + div((d.late || STALE_LATE) * s, STALE_MAX); f.di1 = d.i1 - div((d.less || 0) * s, STALE_MAX); f.dcan = kind === 'spot' ? tired(d.cancel, s) : 0;
  f.adk = kind === 'airDir' ? AIR_STALE[s] : 1000;
  f.stale = s < STALE_MAX ? s + 1 : STALE_MAX; f.staleT = f.lag + STALE_HOLD;
  f.ddx = I.x; f.ddy = I.y; f.dmx = 0;
  if (airborne) f.airDodged = true;
  if (kind === 'airDir') f.dmx = f.vx;   // それまでの横の勢いを、そのまま上乗せして持ち越す
  else if (kind === 'rollF' || kind === 'rollB') f.vx = 0;
  // その場回避（地上・空中）は、それまでの勢いをそのまま保つ
  if (ev) ev.push({k: 'dodge', slot: f.slot, x: f.x, y: f.y, v: 0});
}

// 地上での操作（待機・歩き・ダッシュ）
function groundControl(f, I, P, c, ev) {
  if (I.jump && !P.jump) { f.st = 'jumpsquat'; f.t = 0; return; }
  if (I.y < 0 && f.tapY >= 2 && f.tapY <= 8 && f.plat >= 0) { leaveGround(f); f.dropT = DROP_FRAMES; f.st = 'air'; return; }
  // 下だけを入れている間はしゃがむ
  if (I.y < 0 && I.x === 0) { f.vx = approach(f.vx, 0, c.friction); if (f.st !== 'crouch') { f.st = 'crouch'; f.t = 0; } return; }
  if (I.x !== 0) {
    // ダッシュ中に反対へ入れたら、滑って止まってから向きを変える
    // ダッシュの出だし（DASH_INIT フレーム以内）なら、滑らずにすぐ反対へダッシュし直せる。走り出した後は滑る
    if (f.st === 'dash' && I.x !== f.face && I.run) {
      if (f.t < DASH_INIT) { f.face = I.x; f.t = 0; f.vx = I.x * div(c.burst * 9, 10); return; }
      f.st = 'turn'; f.t = 0; return;
    }
    f.face = I.x;
    const st = I.run ? 'dash' : 'walk';
    if (f.st !== st) { f.st = st; f.t = 0; if (st === 'dash' && abs(f.vx) < div(c.burst * 9, 10)) f.vx = I.x * div(c.burst * 9, 10); }   // ダッシュは出だしから速い
    f.vx = approach(f.vx, I.x * (I.run ? (f.t < DASH_INIT ? c.burst : c.dash) : div(c.walk * I.lv, 3)), I.run ? (f.t < DASH_INIT ? DASH_ACCEL : 6) : WALK_ACCEL);
  } else {
    f.vx = approach(f.vx, 0, c.friction);
    if (f.st !== 'idle') { f.st = 'idle'; f.t = 0; f.tt = 2; }
  }
}

// 空中での操作（横移動・空中ジャンプ・急降下）
// 壁を蹴って、台の外へ斜め上に跳ぶ。空中ジャンプは使わない。蹴った瞬間に受け身の無敵は終わる（原作の SP）
function wallKick(f, c, ev) { f.vx = f.wt < 0 ? -WALL_KICK.vx : WALL_KICK.vx; f.vy = div(c.airJumpV * WALL_KICK.up, 100); f.wt = 0; f.inv = 0; f.ff = false; f.sj = false; if (ev) ev.push({k: 'kick', slot: f.slot, x: f.x, y: f.y, v: f.vx}); }
function airControl(f, I, P, c, ev) {
  if (f.wt !== 0) { if (I.jump && !P.jump) { wallKick(f, c, ev); airDrift(f, I, P, c); return; } f.wt -= sign(f.wt); }
  if (I.jump && !P.jump && f.jumps > 0) {
    f.jumps--; f.vy = c.airJumpV; f.ff = false; f.sj = false;
    if (I.x !== 0) f.vx = I.x * c.airSpeed;
    if (ev) ev.push({k: 'jump', slot: f.slot, x: f.x, y: f.y, v: 1});
  }
  airDrift(f, I, P, c);
}

// 崖につかまっている間の操作
export const ledgeLock = f => LEDGE.lock + (LEDGE.slow[f.lc - 1] || 0);
function ledgeControl(f, I, P, c, stage) {
  const g = stage.ground, ex = f.face === 1 ? g.x0 : g.x1;
  f.vx = 0; f.vy = 0;
  if (f.t === LEDGE.noInv) f.inv = f.lc > 1 ? 0 : div(60 * (f.airT > 300 ? 300 : f.airT), 300) + 44 - div(44 * (f.dmg > 1200 ? 1200 : f.dmg), 1200) + 19 - LEDGE.noInv;
  if (f.t < ledgeLock(f)) return;
  if (f.bt > 0) { I = unpack(f.bi); P = unpack(f.bi & ~EDGE); }   // 動けない間に押したボタンも使う
  const st0 = f.st;
  const freshX = I.x !== 0 && I.x !== P.x, freshY = I.y !== 0 && I.y !== P.y;
  const inv = n => div(n * (LEDGE.getup[f.lc - 1] || 0) + 50, 100);
  const off = () => { f.st = 'air'; f.t = 0; f.lgT = LEDGE.regrab; f.jumps = 1; f.noUp = false; f.help = 0; f.airDodged = false; f.ff = false; f.sj = false; };
  if (I.attack && !P.attack) {
    // 崖上がり攻撃: 台の上に上がって攻撃する。判定が消えるまで無敵
    f.inv = inv(MOVES[f.char].getupatk.hits[0].f1); f.x = ex + f.face * LEDGE.atkX; f.y = g.y; f.ground = true; f.plat = -1; f.lc = 0; f.jumps = 1;
    f.st = 'attack'; f.move = 'getupatk'; f.t = 0; f.hitIds = []; f.charge = 0; f.shot = false;
  } else if (I.jump && !P.jump) { off(); f.vy = c.jumpV; f.rise = 4; f.vx = f.face * 70; f.inv = inv(LEDGE.jumpInv); f.lj = LEDGE.jumpLag; }
  else if (I.shield && !P.shield) { f.st = 'getup'; f.dk = 'roll'; f.t = 0; f.lag = LEDGE.roll; f.inv = inv(LEDGE.rollInv); }
  else if ((freshX && I.x === f.face) || (freshY && I.y > 0)) { f.st = 'getup'; f.dk = 'up'; f.t = 0; f.lag = LEDGE.up; f.inv = inv(LEDGE.up); }
  else if ((freshX && I.x === -f.face) || (freshY && I.y < 0) || f.t >= LEDGE.hang) { off(); f.inv = 0; if (I.x === -f.face) f.vx = -f.face * 60; }
  f.bt = 0;   // 使った入力も、関係のない入力も残さない（残すと、崖ジャンプのすぐあとに空中ジャンプまで出てしまう）
}
// 崖上がりの動き: 前半で台の高さまで上がり、後半で台の上へ進む
function getupStep(f, stage) {
  const g = stage.ground, ex = f.face === 1 ? g.x0 : g.x1, total = f.lag;
  const hx = ex - f.face * LEDGE.hangX, hy = g.y - LEDGE.hangY, tx = ex + f.face * (f.dk === 'roll' ? LEDGE.rollX : LEDGE.upX);
  f.vx = 0; f.vy = 0;
  if (f.t >= total) { f.x = tx; f.y = g.y; f.ground = true; f.plat = -1; f.st = 'idle'; f.t = 0; f.dk = ''; f.lag = 0; f.jumps = 1; f.lc = 0; f.inv = 0; return; }
  f.y = hy + div((g.y - hy) * (2 * f.t > total ? total : 2 * f.t), total);
  f.x = hx + div((tx - hx) * (2 * f.t > total ? 2 * f.t - total : 0), total);
  if (f.dk !== 'roll' && f.inv < 2 && f.lc <= 1) f.inv = 2;   // 上がりきるまで無敵が切れない（つかみ直しを重ねたときは切れる）
}

// 1 フレーム進める。ev を渡すと、着地などの出来事を積む
export function stepMovement(f, inp, prevInp, stage, ev) {
  const st0 = f.st, fresh = bufferInput(f, inp, prevInp), free = FREE[f.st] === 1 && f.lj === 0;
  let use = false;
  if (free) {
    if (fresh) f.bt = 0;   // 動けるときに押したボタンは、そのまま今の入力として使う
    else if (f.bt > 0) { inp = f.bi; prevInp = f.bi & ~EDGE; f.bt = 0; use = true; }   // 覚えていた入力を、今押したものとして使う
    else if (f.fr === 1) {
      // 押しっぱなし: 動ける最初のフレームに、ジャンプ・弱攻撃（方向なし）・空中回避が出る
      // 空中では、動けない間に押したものだけが出る（覚えた入力のほうで扱う）。跳んだときから押したままのジャンプで、空中ジャンプは出さない
      let m = f.ground ? inp & JUMP : 0;
      if (f.ground && (inp & (LEFT | RIGHT | UP | DOWN | C_LEFT | C_RIGHT | C_UP | C_DOWN)) === 0) m |= inp & ATTACK;
      prevInp &= ~m;
      // ダッシュ: 動ける少し前から倒し始めて、倒し続けているときだけ
      if (f.ground && (inp & (LEFT | RIGHT)) !== 0 && f.tapX + 1 >= BUFFER.dashHold - 1 && f.tapX + 1 <= BUFFER.dashFrom && (inp & (LEFT | RIGHT)) === (prevInp & (LEFT | RIGHT))) inp |= RUN;
    }
  }
  move(f, inp, prevInp, stage, ev, use);
  if (!free && f.st !== st0 && f.sjq === 0 && ACTED[f.st]) f.bt = 0;   // ガードや切り返しから直接出した動きに使った入力は、覚えに残さない（残すと、空中ジャンプまで勝手に出る）
  f.fr = BUSY[st0] === 1 && FREE[f.st] === 1 ? 1 : 0;   // 次のフレームが「動ける最初のフレーム」か
}
function move(f, inp, prevInp, stage, ev, use) {
  const c = CHARS[f.char], I = unpack(inp), P = unpack(prevInp);
  if (f.st !== 'attack') f.t++;   // 攻撃中の時間は attackControl が進める（ためで止まるため）
  if (f.inv > 0) f.inv--;
  if (f.dropT > 0) f.dropT--; if (f.st !== 'air') { f.tum = 0; f.lj = 0; } if (f.st !== 'down') f.lk = 0;
  f.airT = f.ground ? 0 : f.airT < 300 ? f.airT + 1 : 300;   // 空中にいた時間（崖の無敵に使う）
  if (f.stale > 0 && --f.staleT <= 0) f.stale = 0;
  let noGravity = false;
  if (f.pc > 0) f.pc--;
  if (f.lgT > 0) f.lgT--;
  if (f.gi > 0) f.gi--;
  if (f.wt !== 0 && f.st !== 'air') f.wt = 0;
  if (f.tkT > 0) f.tkT--;
  if (f.tkL > 0) f.tkL--;
  if (((I.shield && !P.shield) || (I.grab && !P.grab)) && f.tkL === 0) { f.tkT = TECH.early + 1; f.tkL = TECH.lockout; }
  if (f.st === 'ledge') { ledgeControl(f, I, P, c, stage); return; }
  if (f.st === 'getup') { getupStep(f, stage); return; }
  if (f.st === 'held') { f.vx = 0; f.vy = 0; return; }   // つかまれている間は動けない（位置はつかんだ側に合わせる）
  if (f.st !== 'shield') { f.gx = 0; f.gy = 0; f.sg = 0; }
  if (f.st !== 'shield' && f.st !== 'break' && f.st !== 'stun' && f.sh < GUARD.max) f.sh = f.sh + GUARD.regen > GUARD.max ? GUARD.max : f.sh + GUARD.regen;
  if (I.x !== 0 && I.x !== P.x) f.tapD = I.x;
  f.tapX = I.x !== 0 && I.x !== P.x ? 0 : f.tapX < 99 ? f.tapX + 1 : 99;
  f.tapY = I.y !== 0 && I.y !== P.y ? 0 : f.tapY < 99 ? f.tapY + 1 : 99;
  if (use) { f.tapX = f.bx; f.tapY = f.by; }   // 覚えていた入力は、押したときのはじき具合で扱う

  if (f.ground) {
    if (f.st === 'jumpsquat') {
      f.vx = approach(f.vx, 0, c.friction >> 1);
      // 踏み切りの間はまだ地上なので、上必殺技は地上から出る。上はじきで跳んだときの攻撃は上スマッシュになる（原作。ジャンプボタンのときは空中攻撃のまま）
      const sid = f.t < c.jumpSquat ? pickMove(f, inp, prevInp) : '', flick = f.tapY - f.t;
      if (sid === 'uspecial' || (sid !== '' && I.attack && !P.attack && I.y > 0 && flick >= 0 && flick <= STICK_JUMP)) { f.sjq = 0; startAttack(f, sid === 'uspecial' ? sid : 'usmash', I); }
      // 踏み切りの間に攻撃を足すと、ジャンプを押し続けていても小ジャンプ攻撃になる（原作）
      else if (f.t < c.jumpSquat && f.sjq === 0 && (inp & ~prevInp & HIT) !== 0) { f.sjq = 1; f.bi = inp & ~EDGE | inp & ~prevInp & HIT; f.bt = BUFFER.frames; f.bx = 99; f.by = 99; }
      else if (f.t >= c.jumpSquat) {
        const full = I.jump && f.sjq === 0; f.sjq = 0;
        leaveGround(f); f.st = 'air'; f.vy = full ? c.jumpV : c.shortV; f.rise = full ? 4 : 0; f.jumps = 1; f.sj = !full;
        f.vx = clamp(f.vx, -c.airSpeed, c.airSpeed);
        if (ev) ev.push({k: 'jump', slot: f.slot, x: f.x, y: f.y, v: 0});
      }
    } else if (f.st === 'land' || f.st === 'shieldoff' || f.st === 'throw') {
      f.vx = approach(f.vx, 0, c.friction);
      // ガードを解く隙は、ジャンプ・上必殺技・上スマッシュだけで打ち切れる（原作）
      const cut = f.st === 'shieldoff' ? pickMove(f, inp, prevInp) : '';
      if (cut === 'uspecial' || cut === 'usmash') { f.lag = 0; startAttack(f, cut, I); }
      else if (f.st === 'shieldoff' && I.jump && !P.jump) { f.lag = 0; f.st = 'jumpsquat'; f.t = 0; }
      else if (f.t >= f.lag) { f.dk = ''; f.st = 'idle'; f.t = 0; f.lag = 0; }
    } else if (f.st === 'down') {
      f.vx = approach(f.vx, 0, c.friction);
      if (f.t >= TECH.downAuto) rise(f, 'riseS', 0);
      else if (f.t > TECH.downWait) {
        if (I.attack && !P.attack) { f.st = 'attack'; f.move = 'downatk'; f.t = 0; f.hitIds = []; f.charge = 0; f.shot = false; f.inv = MOVES[f.char].downatk.hits[1].f1; }
        else if (I.x !== 0) rise(f, 'riseR', I.x);
        else if (I.y > 0 || I.jump || I.shield) rise(f, 'riseS', 0);
      }
    } else if (f.st === 'tech') {
      const roll = f.dk === 'techR' || f.dk === 'riseR';
      f.vx = roll && f.t >= 3 && f.t < f.lag - 12 ? f.ddx * TECH.speed : approach(f.vx, 0, 40);
      if (f.t >= f.lag) { f.st = 'idle'; f.t = 0; f.dk = ''; f.lag = 0; }
    } else if (f.st === 'grab') {
      f.vx = approach(f.vx, 0, f.dk === 'stand' ? c.friction * 2 : c.friction);
      if (f.t >= GRABS[f.char][f.dk || 'stand'].total) { f.st = 'idle'; f.t = 0; f.dk = ''; }
    } else if (f.st === 'hold') {
      f.vx = approach(f.vx, 0, c.friction * 3);
    } else if (f.st === 'frozen') { f.vx = approach(f.vx, 0, 4); thaw(f, (inp & ~prevInp & EDGE) !== 0, ev);
    } else if (f.st === 'stun') {
      f.vx = approach(f.vx, 0, c.friction);
      // ボタンを押す・方向を入れ直すたびに少し早く動けるようになる（1 フレームに 1 回ぶん）
      if ((inp & ~prevInp & EDGE) !== 0 || (I.x !== 0 && I.x !== P.x) || (I.y !== 0 && I.y !== P.y)) f.lag -= GUARD.mash;
      if (f.t >= f.lag) { f.st = 'idle'; f.t = 0; f.lag = 0; f.sh = GUARD.after; }
    } else if (f.st === 'shield') {
      f.vx = approach(f.vx, 0, c.friction);
      { const k = I.x !== 0 && I.y !== 0 ? 707 : 1000; f.gx = approach(f.gx, I.x * k, TILT_STEP); f.gy = approach(f.gy, I.y * k, TILT_STEP); }   // 盾を傾ける
      if (f.hitstun > 0) { f.hitstun--; f.sg = GUARD.grabLate; }   // 攻撃を受けた直後は、解くことも動くこともできない
      else {
        // 固まっている間に押したボタンも、解けた最初のコマに使う（方向は今の入力で見る）
        const kept = f.bt > 0 && (inp & ~prevInp & EDGE) === 0, bi = kept ? f.bi : inp, bp = kept ? f.bi & ~EDGE : prevInp, B = unpack(bi), Q = unpack(bp), wait = f.sg > 0; if (wait) f.sg--;
        const dg = pickDodge(f, I, P), oos = pickMove(f, bi, bp);
        // ガードから直接出せる技: 上必殺技と、スマッシュ方向での上スマッシュ
        if (oos === 'uspecial' || (oos === 'usmash' && B.cy > 0 && !B.ctilt)) startAttack(f, oos, B);
        else if (!wait && ((B.attack && !Q.attack) || (B.grab && !Q.grab))) startGrab(f, B);
        else if (dg) startDodge(f, dg, I, ev);
        else if (B.jump && !Q.jump) { f.st = 'jumpsquat'; f.t = 0; }
        else if (!I.shield && f.t >= GUARD.minHold) { f.st = 'shieldoff'; f.t = 0; f.lag = GUARD.release; f.bt = 0; }
        else if (!wait) f.bt = 0;   // 盾のままでは使えないボタンは忘れる
      }
      if (f.st === 'shield') { f.sh -= GUARD.drain; if (f.sh <= 0) breakGuard(f, ev); }
    } else if (f.st === 'turn') {
      f.vx = approach(f.vx, 0, c.friction + 6);
      const tid = pickMove(f, inp, prevInp);   // 切り返している間は、立っているときと同じ技が出せる
      if (I.grab && !P.grab) startGrab(f, I);
      else if (tid) startAttack(f, tid, I);
      else if (I.jump && !P.jump) { f.st = 'jumpsquat'; f.t = 0; }
      else if (f.vx === 0 || f.t >= 12) { f.st = 'idle'; f.t = 0; if (I.x !== 0) { f.face = I.x; if (I.run) { f.st = 'dash'; f.vx = I.x * div(c.burst * 9, 10); } } }
    } else if (f.st === 'idle' || f.st === 'walk' || f.st === 'dash' || f.st === 'crouch') {
      const early = f.st === 'dash' && f.t < DASH_INIT;   // 走り出しの間はガードも回避も出せない
      let id = pickMove(f, inp, prevInp);
      if (early && id.slice(-7) !== 'special' && id !== 'dash' && id !== 'usmash' && id !== 'fsmash') id = '';   // 走り出しの間は、強攻撃と下スマッシュだけ出せない
      const dg = id || early ? '' : pickDodge(f, I, P);
      const stickNow = (I.cx !== 0 && P.cx === 0) || (I.cy !== 0 && P.cy === 0);
      // ジャンプと攻撃を同時に押した: 小ジャンプして、空中に出た最初のフレームに空中攻撃を出す
      if (I.jump && !P.jump && (stickNow || (I.attack && !P.attack && I.y <= 0))) { f.st = 'jumpsquat'; f.t = 0; f.sjq = 1; f.bi = inp & ~EDGE | inp & ~prevInp & HIT; f.bt = BUFFER.frames; f.bx = 99; f.by = 99; }
      else if (I.grab && !P.grab) startGrab(f, I); else if (id) startAttack(f, id, I); else if (dg) startDodge(f, dg, I, ev); else if (I.shield && !early) { f.st = 'shield'; f.t = 0; } else groundControl(f, I, P, c, ev);
    } else if (f.st === 'dodge') {
      // 前後回避は決まった間だけ進む。前方回避は終わると振り向く
      const roll = f.dk === 'rollF' || f.dk === 'rollB';
      if (roll) f.vx = f.t >= ROLL_FROM && f.t < ROLL_TO ? f.ddx * ROLL_SPEED : approach(f.vx, 0, 40);
      else { f.vx = approach(f.vx, 0, c.friction); if (f.t >= f.dcan) { const id = pickMove(f, inp, prevInp); if (id) { f.dk = ''; f.lag = 0; startAttack(f, id, I); } } }
      if (f.st === 'dodge' && f.t >= f.lag) { if (f.dk === 'rollF') f.face = -f.face; f.st = 'idle'; f.t = 0; f.dk = ''; f.lag = 0; }
    } else if (f.st === 'attack') {
      f.vx = approach(f.vx, 0, f.move === 'dash' ? DASH_ATTACK_FRICTION : c.friction * 3);   // 地上の攻撃中は踏ん張って早めに止まる（滑って相手を通り過ぎないように）
      attackControl(f, I, P, c);
      noGravity = specialMove(f, I.x, I.y, ev, stage.ground) || noGravity;
    } else if (f.st === 'hitstun' || f.st === 'tumble') {
      f.vx = approach(f.vx, 0, c.friction);
      if (--f.hitstun <= 0) { f.hitstun = 0; f.st = 'idle'; f.t = 0; }
    } else f.vx = approach(f.vx, 0, c.friction);
  } else {
    if (f.st === 'frozen') { f.vx = approach(f.vx, 0, 2); thaw(f, (inp & ~prevInp & EDGE) !== 0, ev); }
    else if (f.st === 'hitstun' || f.st === 'tumble') {
      f.vx = approach(f.vx, 0, KB_DECAY);
      // 強く飛ばされたあとは、何かするまで転がったまま落ちる（原作）。スティックを入れ直す・攻撃・ジャンプ・回避で立て直す
      if (--f.hitstun <= 0) { f.hitstun = 0; f.tum = f.st === 'tumble' ? 1 : 0; f.st = 'air'; f.t = 0; }
      else if (f.hitstun <= 4) { const id = pickMove(f, inp, prevInp); if (id) { f.hitstun = 0; startAttack(f, id, I); } }   // 硬直が切れる少し前から空中攻撃は出せる
    } else if (f.st === 'air' && f.help) { airDrift(f, I, P, c);   // 尻もち落下: 左右に流れることと急降下だけ
    } else if (f.st === 'air' && f.lj > 0) { f.lj--; airDrift(f, I, P, c);   // 崖ジャンプの出だし: 左右に流れることだけ
    } else if (f.st === 'air') {
      const id = pickMove(f, inp, prevInp), dg = id ? '' : pickDodge(f, I, P);
      if (f.tum && (id || dg || (I.jump && !P.jump) || (I.x !== 0 && I.x !== P.x))) f.tum = 0;
      if (id) startAttack(f, id, I); else if (dg) startDodge(f, dg, I, ev); else airControl(f, I, P, c, ev);
    } else if (f.st === 'dodge') {
      if (f.dk === 'airDir' && f.t <= AIR_DODGE_MOVE) {
        // 入れた方向へ進み、だんだん遅くなる。斜めは縦横を縮めて速さをそろえる。この間は落ちない
        // 速さは少しずつ落ちるが、最後まで 4 割は残る（進み終わったあとも勢いで流れる）
        const sp = div(div(AIR_DODGE_SPEED * f.adk * (4 * AIR_DODGE_MOVE + 6 * (AIR_DODGE_MOVE - f.t + 1)), 10 * AIR_DODGE_MOVE), 1000), k = f.ddx !== 0 && f.ddy !== 0 ? 724 : 1024;
        f.vx = div(f.ddx * sp * k, 1024) + f.dmx; f.vy = div(f.ddy * sp * k, 1024); noGravity = true;
      } else f.vx = approach(f.vx, 0, AIR_FRICTION);
      if (f.t >= f.lag) { f.st = 'air'; f.t = 0; f.dk = ''; f.lag = 0; }
    } else if (f.st === 'attack') {
      // 空中の必殺技は、出して 4F 以内に反対へ倒すと向きと横の勢いが反転する
      if (f.move.slice(-7) === 'special' && f.t <= 4 && I.x === -f.face && I.x !== P.x) { f.face = -f.face; f.vx = -f.vx; }
      airDrift(f, I, P, c); attackControl(f, I, P, c); noGravity = specialMove(f, I.x, I.y, ev, stage.ground) || noGravity; }
  }

  const px = f.x, py = f.y;
  if (f.pb !== 0) { if (f.ground) { f.x += f.pb; f.pb = approach(f.pb, 0, RECOIL_STOP); if (f.st !== 'attack') f.pb = 0; const s = surface(f, stage); f.x = clamp(f.x, s.x0, s.x1); } else f.pb = 0; }   // ガードさせた反動
  if (f.ground) {
    f.x += f.vx;
    const s = surface(f, stage);
    if (f.x < s.x0 || f.x > s.x1) {
      // 歩き・ダッシュ中は端から落ちる。それ以外（着地硬直や攻撃）は端で止まる
      // 本家と同じ: スティックを浅く倒した歩きや、走って止まるときの滑りでは落ちず、端で踏みとどまってよろける
      const out = f.x > s.x1 ? 1 : -1;
      if (f.st === 'idle' || (f.st === 'walk' && I.lv < 3)) { f.x = clamp(f.x, s.x0, s.x1); f.vx = 0; if (f.st === 'walk') { f.st = 'idle'; f.t = 0; } f.tt = f.face === out ? 1 : 0; }
      else if (f.st === 'idle' || f.st === 'walk' || f.st === 'dash' || f.st === 'turn' || f.st === 'land') { f.lag = 0; leaveGround(f); f.st = 'air'; f.jumps = 1; f.lgT = LEDGE.regrab; }
      else if (f.st === 'hitstun' || f.st === 'tumble') { f.ground = false; f.plat = -2; }   // ひるんだまま端から落ちる
      else { f.x = clamp(f.x, s.x0, s.x1); f.vx = 0; }
    }
    // 歩いたあと端のすぐ手前で止まったときも、外を向いていればよろける
    if (f.st !== 'idle') f.tt = 0; else if (f.tt === 2 && f.vx === 0) f.tt = (f.face === 1 ? s.x1 - f.x : f.x - s.x0) <= TEETER ? 1 : 0;
  } else {
    const fly = f.st === 'hitstun' || f.st === 'tumble', G = fly ? c.kbGravity : c.gravity;   // 吹っ飛んでいる間は、飛ぶ距離の計算用の重力
    if (!noGravity) f.vy -= G;
    if (f.rise > 0) { if (fly || noGravity || f.vy <= 0) f.rise = 0; else { f.rise--; f.y += c.rise; } }   // 大ジャンプの跳びはじめ
    const maxFall = fly && f.la >= 70 && f.la <= 110 ? TOP_FALL : f.ff ? c.fastFall : c.fallMax;
    // 下へ叩き落とされている間は、ふつうの落下の最高速より速く落ちる（少しずつ弱まる）
    if (f.vy < -maxFall) f.vy = f.st === 'hitstun' || f.st === 'tumble' ? approach(f.vy, -maxFall, KB_DECAY + G) : -maxFall;
    f.x += f.vx; f.y += f.vy;
    const g = stage.ground;
    // 台の下は逆三角形の坂。頭が坂に当たったら、坂にそって外へずらす。昇る勢いは消えないので、そのまま上へ滑って崖へ出られる
    const head = f.y + c.height > g.y ? g.y : f.y + c.height, down = g.y - head, mid = (g.x0 + g.x1) >> 1;
    const left = f.x < mid, wall = down >= g.depth ? mid : left ? g.x0 + div((mid - g.x0) * down, g.depth) : g.x1 - div((g.x1 - mid) * down, g.depth);
    if (f.y < g.y && py < g.y && down < g.depth && (left ? f.x >= wall : f.x <= wall)) {
      const hard = f.vx * f.vx + f.vy * f.vy >= TECH.maxWall * TECH.maxWall;
      f.x = left ? wall - 1 : wall + 1;
      // 吹っ飛んでぶつかったら、0.8 倍の勢いで跳ね返る（ゆっくり触れただけなら止まる）。下から深い所へ当たったら、天井として下へ返す
      const fly = f.st === 'hitstun' || f.st === 'tumble', into = left ? f.vx > 0 : f.vx < 0, roof = f.vy > 0 && down > 600, bang = fly && !(f.st === 'tumble' && f.tkT > 0 && !hard) && (into && abs(f.vx) >= WALL_MIN || roof && f.vy >= WALL_MIN);
      if (into) f.vx = bang ? -div(f.vx * 4, 5) : 0;
      if (fly && f.vy > 0) f.vy = bang ? roof ? -div(f.vy * 4, 5) : div(f.vy * 4, 5) : 0;
      if (bang && ev) ev.push({k: 'wall', slot: f.slot, x: f.x, y: f.y + 900, v: abs(f.vx) + abs(f.vy)});
      // 壁・天井への受け身: その場で止まって、すぐ動けるようになる
      if (f.st === 'tumble' && f.tkT > 0 && !hard) { f.vx = 0; f.vy = 0; f.st = 'air'; f.t = 0; f.hitstun = 0; f.inv = TECH.inv; f.tkT = 0; f.bt = 0; f.wt = left ? -WALL_KICK.open : WALL_KICK.open; if (ev) ev.push({k: 'tech', slot: f.slot, x: f.x, y: f.y + 900, v: 0}); if (I.jump) wallKick(f, c, ev); }
    }
    // 崖つかまり: 落ちながら、台の端のすぐ外・少し下に来たらつかまる（下を入れている間はつかまらない）
    // 上必殺技は、昇っている途中でもつかめる所に来たら技を打ち切ってつかまる
    const upm = f.st === 'attack' && MOVES[f.char][f.move].up ? MOVES[f.char][f.move] : null;
    if (I.y >= 0 && f.lgT === 0 && f.lc < LEDGE.max && (((f.st === 'air' || (f.st === 'dodge' && f.t >= DODGE.edge)) && f.vy <= 0) || (upm && f.t >= upm.move.f0))
        && f.y <= g.y - 200 && f.y >= g.y - 1900) {
      const to = f.x < g.x0 ? 1 : -1, reach = f.face === to ? LEDGE.reachX : LEDGE.back;   // 背中側は 4 割短い（原作）
      const side = f.x < g.x0 && f.x >= g.x0 - reach ? 1 : f.x > g.x1 && f.x <= g.x1 + reach ? -1 : 0;
      if (side !== 0) {
        f.st = 'ledge'; f.t = 0; f.face = side; f.x = (side === 1 ? g.x0 : g.x1) - side * LEDGE.hangX; f.y = g.y - LEDGE.hangY; f.vx = 0; f.vy = 0;
        f.move = ''; f.hitIds = []; f.charge = 0; f.ff = false; f.dk = ''; f.lag = 0; f.lc++; f.jumps = 1; f.noUp = false; f.help = 0; f.airDodged = false; f.sj = false;
        if (ev) ev.push({k: 'ledge', slot: f.slot, x: f.x, y: f.y + 1600, v: 0});
        return;
      }
    }
    // 島の中にめり込んだら押し戻す（側面と底）
    if (f.vy <= 0) {
      if (py >= g.y && f.y <= g.y && f.x >= g.x0 && f.x <= g.x1) land(f, -1, g.y, ev, I.x);
      else if (f.dropT === 0 && I.y >= 0) {
        for (let i = 0; i < stage.platforms.length; i++) {
          const p = stage.platforms[i];
          if (py >= p.y && f.y <= p.y && f.x >= p.x0 && f.x <= p.x1) { land(f, i, p.y, ev, I.x); break; }
        }
      }
    }
  }
}
