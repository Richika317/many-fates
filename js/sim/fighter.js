// ファイター 1 体の状態と移動。ここは整数だけで計算する
import {clamp, sign, abs} from './fix.js';
import {unpack} from './input.js';
import {CHARS} from './chars.js';

const WALK_ACCEL = 25, DASH_ACCEL = 40;   // 地上の加速（単位/フレーム²）
const AIR_FRICTION = 2;                    // 空中で入力がないときの減速
const AIR_OVER_DECAY = 3;                  // 空中の最高速を超えているときの減速
const LAND_LAG = 3;                        // ふつうの着地の硬直
const DROP_FRAMES = 12;                    // 床を降りたあと、床を無視するフレーム数

export function newFighter(slot, charId, spawn, stocks) {
  return {slot, char: charId, x: spawn.x, y: spawn.y, vx: 0, vy: 0, face: spawn.x > 0 ? -1 : 1, ground: true, plat: -1,
    st: 'idle', t: 0, jumps: 1, dmg: 0, stocks, inv: 0, hitlag: 0, hitstun: 0, move: '', hitIds: [], gauge: 0,
    dropT: 0, lag: 0, ff: false, lastInp: 0};
}

// 今立っている面（地面か床）
const surface = (f, stage) => f.plat === -1 ? stage.ground : stage.platforms[f.plat];
// v を target へ step ずつ近づける
const approach = (v, target, step) => v < target ? (v + step > target ? target : v + step) : (v - step < target ? target : v - step);

function leaveGround(f) { f.ground = false; f.plat = -2; f.t = 0; }

function land(f, plat, y, lag, ev) {
  f.ground = true; f.plat = plat; f.y = y; f.vy = 0; f.jumps = 1; f.ff = false; f.dropT = 0;
  f.st = 'land'; f.t = 0; f.lag = lag; f.move = ''; f.hitIds = [];
  if (ev) ev.push({k: 'land', slot: f.slot, x: f.x, y: f.y, v: 0});
}

// 地上での操作（待機・歩き・ダッシュ）
function groundControl(f, I, P, c, ev) {
  if (I.jump && !P.jump) { f.st = 'jumpsquat'; f.t = 0; return; }
  if (I.y < 0 && P.y >= 0 && f.plat >= 0) { leaveGround(f); f.dropT = DROP_FRAMES; f.st = 'air'; return; }
  if (I.x !== 0) {
    f.face = I.x;
    const st = I.run ? 'dash' : 'walk';
    if (f.st !== st) { f.st = st; f.t = 0; }
    f.vx = approach(f.vx, I.x * (I.run ? c.dash : c.walk), I.run ? DASH_ACCEL : WALK_ACCEL);
  } else {
    f.vx = approach(f.vx, 0, c.friction);
    if (f.st !== 'idle') { f.st = 'idle'; f.t = 0; }
  }
}

// 空中での操作（横移動・空中ジャンプ・急降下）
function airControl(f, I, P, c, ev) {
  if (I.jump && !P.jump && f.jumps > 0) {
    f.jumps--; f.vy = c.airJumpV; f.ff = false;
    if (I.x !== 0) f.vx = I.x * c.airSpeed;
    if (ev) ev.push({k: 'jump', slot: f.slot, x: f.x, y: f.y, v: 1});
  }
  if (I.x !== 0) {
    if (abs(f.vx) <= c.airSpeed || sign(f.vx) !== I.x) f.vx = clamp(f.vx + I.x * c.airAccel, -c.airSpeed, c.airSpeed);
    else f.vx = approach(f.vx, I.x * c.airSpeed, AIR_OVER_DECAY);
  } else f.vx = approach(f.vx, 0, AIR_FRICTION);
  if (I.y < 0 && P.y >= 0 && f.vy < 0) { f.ff = true; f.vy = -c.fastFall; }
}

// 1 フレーム進める。ev を渡すと、着地などの出来事を積む
export function stepMovement(f, inp, prevInp, stage, ev) {
  const c = CHARS[f.char], I = unpack(inp), P = unpack(prevInp);
  f.t++;
  if (f.inv > 0) f.inv--;
  if (f.dropT > 0) f.dropT--;

  if (f.ground) {
    if (f.st === 'jumpsquat') {
      f.vx = approach(f.vx, 0, c.friction >> 1);
      if (f.t >= c.jumpSquat) {
        leaveGround(f); f.st = 'air'; f.vy = I.jump ? c.jumpV : c.shortV; f.jumps = 1;
        f.vx = clamp(f.vx, -c.airSpeed, c.airSpeed);
        if (ev) ev.push({k: 'jump', slot: f.slot, x: f.x, y: f.y, v: 0});
      }
    } else if (f.st === 'land') {
      f.vx = approach(f.vx, 0, c.friction);
      if (f.t >= f.lag) { f.st = 'idle'; f.t = 0; f.lag = 0; }
    } else if (f.st === 'idle' || f.st === 'walk' || f.st === 'dash') groundControl(f, I, P, c, ev);
    else f.vx = approach(f.vx, 0, c.friction);
  } else {
    if (f.st === 'air') airControl(f, I, P, c, ev);
  }

  const px = f.x, py = f.y;
  if (f.ground) {
    f.x += f.vx;
    const s = surface(f, stage);
    if (f.x < s.x0 || f.x > s.x1) {
      // 待機・歩き・ダッシュ中は端から落ちる。それ以外（着地硬直や攻撃）は端で止まる
      if (f.st === 'idle' || f.st === 'walk' || f.st === 'dash') { leaveGround(f); f.st = 'air'; f.jumps = 1; }
      else { f.x = clamp(f.x, s.x0, s.x1); f.vx = 0; }
    }
  } else {
    f.vy -= c.gravity;
    const maxFall = f.ff ? c.fastFall : c.fallMax;
    if (f.vy < -maxFall) f.vy = -maxFall;
    f.x += f.vx; f.y += f.vy;
    const g = stage.ground;
    // 島の中にめり込んだら押し戻す（側面と底）
    if (f.x > g.x0 && f.x < g.x1 && f.y < g.y && f.y > g.y - g.depth && !(py >= g.y)) {
      if (px <= g.x0) { f.x = g.x0; f.vx = 0; }
      else if (px >= g.x1) { f.x = g.x1; f.vx = 0; }
      else { f.y = g.y - g.depth; if (f.vy > 0) f.vy = 0; }
    }
    if (f.vy <= 0) {
      if (py >= g.y && f.y <= g.y && f.x >= g.x0 && f.x <= g.x1) land(f, -1, g.y, LAND_LAG, ev);
      else if (f.dropT === 0 && I.y >= 0) {
        for (let i = 0; i < stage.platforms.length; i++) {
          const p = stage.platforms[i];
          if (py >= p.y && f.y <= p.y && f.x >= p.x0 && f.x <= p.x1) { land(f, i, p.y, LAND_LAG, ev); break; }
        }
      }
    }
  }
}
