// 試合の進行。step(状態, 全員の入力) → 次の状態。渡された状態は書き換えない
import {STAGES} from './stage.js';
import {newFighter, stepMovement, bufferInput, GUARD, LEDGE} from './fighter.js';
import {resolveHits, resolveGrabs, hitlagFrame, land, touches, hittable} from './combat.js';
import {MOVES, PROJ} from './moves.js';
import {CHARS} from './chars.js';

export const MATCH_FRAMES = 28800;   // 8 分
const RESPAWN_WAIT = 60;             // 撃墜から復帰までのフレーム
const RESPAWN_INV = 300;             // 復帰後の無敵フレーム（最大）
const RESPAWN_ACT_INV = 6;           // 復帰後に攻撃・ガード・回避・つかみをすると、無敵はここまで縮む

export function createMatch({stage, stocks, players}) {
  const st = STAGES[stage];
  return {frame: 0, timer: MATCH_FRAMES, stageId: stage, over: false, res: null, events: [], projs: [], pid: 0,
    fighters: players.map((p, i) => newFighter(i, p.char, st.spawns[i], stocks))};
}

export function clone(s) {
  return {frame: s.frame, timer: s.timer, stageId: s.stageId, over: s.over, res: s.res ? {...s.res} : null,
    events: s.events.map(e => ({...e})), projs: s.projs.map(p => ({...p, hit: [...p.hit]})), pid: s.pid, fighters: s.fighters.map(f => ({...f, hitIds: [...f.hitIds], q: [...f.q]}))};
}

// 状態の指紋（32bit）。通信で全員の状態が同じか照合するのに使う
const NUM = ['x', 'y', 'vx', 'vy', 'face', 'plat', 't', 'jumps', 'dmg', 'stocks', 'inv', 'hitlag', 'hitstun', 'gauge', 'dropT', 'lag', 'charge', 'tapX', 'tapY', 'lastInp', 'di0', 'di1', 'ddx', 'ddy', 'stale', 'staleT', 'sh', 'dmx', 'pull', 'pvx', 'pvy', 'boost', 'partner', 'pc', 'lc', 'lgT', 'tkT', 'tkL', 'bi', 'bt', 'bx', 'by', 'fr', 'rs', 'la', 'ls', 'sdT', 'gi', 'lt', 'sjq'];
export function hash(s) {
  let h = 2166136261;
  const mix = n => { h = Math.imul(h ^ (n & 0xffff), 16777619); h = Math.imul(h ^ ((n >> 16) & 0xffff), 16777619); };
  const str = t => { for (let i = 0; i < t.length; i++) mix(t.charCodeAt(i)); mix(-1); };
  mix(s.frame); mix(s.timer); mix(s.over ? 1 : 0); mix(s.pid);
  for (const p of s.projs) { mix(p.id); mix(p.owner); mix(p.x); mix(p.y); mix(p.dir); mix(p.t); str(p.kind); for (const h of p.hit) mix(h); }
  for (const f of s.fighters) {
    for (const k of NUM) mix(f[k]);
    mix(f.ground ? 1 : 0); mix(f.ff ? 1 : 0); mix(f.airDodged ? 1 : 0); mix(f.noUp ? 1 : 0); mix(f.shot ? 1 : 0); mix(f.sj ? 1 : 0); str(f.st); str(f.move); str(f.char); str(f.dk);
    for (const id of f.hitIds) mix(id);
    for (const m of f.q) str(m);
    mix(-2);
  }
  return h >>> 0;
}

export const result = s => s.res;

function knockOut(f, s) {
  s.events.push({k: 'ko', slot: f.slot, x: f.x, y: f.y, v: 0});
  f.stocks--; f.dmg = 0; f.gauge = 0;
  f.st = 'dead'; f.t = 0; f.vx = 0; f.vy = 0; f.move = ''; f.hitIds = []; f.hitstun = 0; f.hitlag = 0; f.charge = 0; f.lag = 0; f.ff = false; f.dk = ''; f.airDodged = false; f.stale = 0; f.staleT = 0; f.sh = GUARD.max; f.q = []; f.noUp = false; f.shot = false; f.pull = 0; f.boost = 0; f.pc = 0; f.sj = false; f.lc = 0; f.lgT = 0; f.tkT = 0; f.tkL = 0; f.bt = 0; f.fr = 0; f.rs = 0; f.ls = 0; f.sdT = 0; f.gi = 0; f.lt = 0; f.sjq = 0;
  f.ground = false; f.plat = -2;
}

function respawn(f, stage) {
  f.x = stage.respawn.x; f.y = stage.respawn.y; f.vx = 0; f.vy = 0; f.face = 1;
  f.st = 'air'; f.t = 0; f.jumps = 1; f.inv = RESPAWN_INV; f.rs = 1;
}

// 時間切れの勝敗: ストックが多い人 → 同数なら％が低い人 → それも同じなら引き分け
function timeUp(fs) {
  const alive = fs.filter(f => f.stocks > 0);
  const top = Math.max(...alive.map(f => f.stocks)), a = alive.filter(f => f.stocks === top);
  const low = Math.min(...a.map(f => f.dmg)), b = a.filter(f => f.dmg === low);
  return b.length === 1 ? {type: 'win', slot: b[0].slot} : {type: 'draw'};
}

// 飛び道具を出し、進め、当たりを調べる
function stepProjectiles(s, blast) {
  for (const f of s.fighters) {
    if (f.st !== 'attack' || f.shot || f.hitlag > 0) continue;
    const sh = MOVES[f.char][f.move].shoot; if (!sh || f.t < sh.f) continue;
    const d = PROJ[sh.kind]; f.shot = true;
    s.projs.push({id: ++s.pid, owner: f.slot, kind: sh.kind, x: f.x + f.face * d.off, y: f.y + d.y, dir: f.face, t: 0, hit: []});
    s.events.push({k: 'shoot', slot: f.slot, x: f.x + f.face * d.off, y: f.y + d.y, v: 0});
  }
  const keep = [];
  for (const p of s.projs) {
    const d = PROJ[p.kind]; p.x += p.dir * d.vx; p.y += d.vy || 0; p.t++;
    let gone = p.t >= d.life || p.x < blast.x0 || p.x > blast.x1;
    // 鎖つきの剣が台の縁に届いたら、空中にいる持ち主をそこへ引っぱる
    const o = s.fighters[p.owner], g = STAGES[s.stageId].ground;
    const nearL = p.x >= g.x0 - 300 && p.x <= g.x0 + 900 && o.x < g.x0, nearR = p.x <= g.x1 + 300 && p.x >= g.x1 - 900 && o.x > g.x1;   // 台の外にいて、剣が近い側の縁に届いたとき
    if (d.tether && !gone && !o.ground && o.st !== 'dead' && (nearL || nearR) && p.y >= g.y - 1500 && p.y <= g.y + 700) {
      const tx = p.x < g.x0 + 200 ? g.x0 + 200 : p.x > g.x1 - 200 ? g.x1 - 200 : p.x, ty = g.y + 700, n = 26;
      o.pull = n; o.pvx = Math.trunc((tx - o.x) / n); o.pvy = Math.trunc((ty - o.y) / n); o.st = 'air'; o.move = ''; o.t = 0; o.hitIds = []; o.ff = false;
      s.events.push({k: 'tether', slot: o.slot, x: p.x, y: p.y, v: 0}); gone = true;
    }
    for (const v of s.fighters) {
      if (gone || v.slot === p.owner || !hittable(v) || p.hit.includes(v.slot) || !touches(v, p.x, p.y, d.r)) continue;
      p.hit.push(v.slot);
      const cm = v.st === 'attack' ? MOVES[v.char][v.move].counter : null;
      if (cm && v.t >= cm.f0 && v.t <= cm.f1) { v.inv = 20; s.events.push({k: 'counter', slot: v.slot, x: v.x, y: v.y + 1000, v: 0}); }
      else land(s, s.fighters[p.owner], v, d, 1000, p.dir, p.x, p.y, true);
      if (!d.stay) gone = true;
    }
    if (!gone) keep.push(p);
  }
  s.projs = keep;
}

// 押し合い: 同じ面に立っている 2 人は体が重ならない（回避・受け身・つかみ中などは除く）
const SOLID = {idle: 1, walk: 1, dash: 1, turn: 1, crouch: 1, jumpsquat: 1, land: 1, shield: 1, shieldoff: 1, attack: 1, grab: 1, throw: 1, stun: 1, down: 1, hitstun: 1};
const PUSH_GAP = 60, PUSH_MAX = 120;
function pushApart(fs) {
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j];
    if (!a.ground || !b.ground || a.plat !== b.plat || !SOLID[a.st] || !SOLID[b.st]) continue;
    const min = CHARS[a.char].width + CHARS[b.char].width - PUSH_GAP, d = b.x - a.x, over = min - (d < 0 ? -d : d);
    if (over <= 0) continue;
    const half = (over + 1) >> 1 > PUSH_MAX ? PUSH_MAX : (over + 1) >> 1, dir = d >= 0 ? 1 : -1;
    a.x -= dir * half; b.x += dir * half;
  }
}
// 崖奪い: 同じ崖に 2 人つかまったら、先にいたほうが弾き出される。一度奪われた人は、着地か被弾まで奪われない
function ledgeTrump(s) {
  const fs = s.fighters;
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    if (fs[i].st !== 'ledge' || fs[j].st !== 'ledge' || fs[i].face !== fs[j].face) continue;
    const old = fs[i].t >= fs[j].t ? fs[i] : fs[j], nw = old === fs[i] ? fs[j] : fs[i];
    if (old.lt === 1) { nw.st = 'air'; nw.t = 0; nw.lgT = LEDGE.regrab; nw.vy = -40; nw.inv = 0; if (nw.lc > 0) nw.lc--; continue; }
    old.st = 'hitstun'; old.t = 0; old.hitstun = LEDGE.trump; old.vx = -old.face * 90; old.vy = 120; old.lt = 1; old.inv = 0; old.lgT = LEDGE.regrab;
    s.events.push({k: 'guard', slot: old.slot, x: old.x, y: old.y + 1600, v: 0});
  }
}

export function step(state, inputs) { return stepMut(clone(state), inputs); }
// 渡された状態をそのまま書き換えて 1 フレーム進める（先読みで何百フレームも進めるとき用。ふだんは step を使う）
export function stepMut(s, inputs) {
  s.events = [];
  if (s.over) return s;
  const stage = STAGES[s.stageId], b = stage.blast;
  s.frame++;
  const prev = s.fighters.map(f => f.lastInp);
  for (const f of s.fighters) {
    const inp = inputs[f.slot] | 0;
    if (f.st === 'dead') {
      f.t++;
      if (f.stocks > 0 && f.t >= RESPAWN_WAIT) respawn(f, stage);
    } else if (f.hitlag > 0) { f.hitlag--; bufferInput(f, inp, f.lastInp); hitlagFrame(f, inp, f.lastInp, stage.ground); }
    else stepMovement(f, inp, f.lastInp, stage, s.events);
    if (f.rs === 1) { if (f.inv === 0) f.rs = 0; else if (f.st === 'attack' || f.st === 'shield' || f.st === 'dodge' || f.st === 'grab') { f.rs = 0; if (f.inv > RESPAWN_ACT_INV) f.inv = RESPAWN_ACT_INV; } }
    f.lastInp = inp;
  }
  pushApart(s.fighters);
  ledgeTrump(s);
  resolveHits(s);
  resolveGrabs(s, inputs, prev);
  stepProjectiles(s, b);
  for (const f of s.fighters) if (f.st !== 'dead' && (f.x < b.x0 || f.x > b.x1 || f.y < b.y0 || (f.y > b.y1 && (f.st === 'hitstun' || f.st === 'tumble')))) knockOut(f, s);   // 上は、吹っ飛ばされている間だけ撃墜
  s.timer--;
  if (s.fighters.length > 1) {
    const alive = s.fighters.filter(f => f.stocks > 0);
    if (alive.length === 1) s.res = {type: 'win', slot: alive[0].slot};
    else if (alive.length === 0) s.res = {type: 'draw'};
    else if (s.timer <= 0) s.res = timeUp(s.fighters);
  } else if (s.timer <= 0) s.res = {type: 'draw'};
  if (s.res) s.over = true;
  return s;
}
