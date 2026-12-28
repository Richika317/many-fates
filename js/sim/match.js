// 試合の進行。step(状態, 全員の入力) → 次の状態。渡された状態は書き換えない
import {STAGES} from './stage.js';
import {newFighter, stepMovement, GUARD} from './fighter.js';
import {resolveHits} from './combat.js';

export const MATCH_FRAMES = 28800;   // 8 分
const RESPAWN_WAIT = 60;             // 撃墜から復帰までのフレーム
const RESPAWN_INV = 120;             // 復帰後の無敵フレーム

export function createMatch({stage, stocks, players}) {
  const st = STAGES[stage];
  return {frame: 0, timer: MATCH_FRAMES, stageId: stage, over: false, res: null, events: [],
    fighters: players.map((p, i) => newFighter(i, p.char, st.spawns[i], stocks))};
}

export function clone(s) {
  return {frame: s.frame, timer: s.timer, stageId: s.stageId, over: s.over, res: s.res ? {...s.res} : null,
    events: s.events.map(e => ({...e})), fighters: s.fighters.map(f => ({...f, hitIds: [...f.hitIds], q: [...f.q]}))};
}

// 状態の指紋（32bit）。通信で全員の状態が同じか照合するのに使う
const NUM = ['x', 'y', 'vx', 'vy', 'face', 'plat', 't', 'jumps', 'dmg', 'stocks', 'inv', 'hitlag', 'hitstun', 'gauge', 'dropT', 'lag', 'charge', 'tapX', 'tapY', 'lastInp', 'di0', 'di1', 'ddx', 'ddy', 'stale', 'staleT', 'sh', 'dmx'];
export function hash(s) {
  let h = 2166136261;
  const mix = n => { h = Math.imul(h ^ (n & 0xffff), 16777619); h = Math.imul(h ^ ((n >> 16) & 0xffff), 16777619); };
  const str = t => { for (let i = 0; i < t.length; i++) mix(t.charCodeAt(i)); mix(-1); };
  mix(s.frame); mix(s.timer); mix(s.over ? 1 : 0);
  for (const f of s.fighters) {
    for (const k of NUM) mix(f[k]);
    mix(f.ground ? 1 : 0); mix(f.ff ? 1 : 0); mix(f.airDodged ? 1 : 0); str(f.st); str(f.move); str(f.char); str(f.dk);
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
  f.st = 'dead'; f.t = 0; f.vx = 0; f.vy = 0; f.move = ''; f.hitIds = []; f.hitstun = 0; f.hitlag = 0; f.charge = 0; f.lag = 0; f.ff = false; f.dk = ''; f.airDodged = false; f.stale = 0; f.staleT = 0; f.sh = GUARD.max; f.q = [];
  f.ground = false; f.plat = -2;
}

function respawn(f, stage) {
  f.x = stage.respawn.x; f.y = stage.respawn.y; f.vx = 0; f.vy = 0; f.face = 1;
  f.st = 'air'; f.t = 0; f.jumps = 1; f.inv = RESPAWN_INV;
}

// 時間切れの勝敗: ストックが多い人 → 同数なら％が低い人 → それも同じなら引き分け
function timeUp(fs) {
  const alive = fs.filter(f => f.stocks > 0);
  const top = Math.max(...alive.map(f => f.stocks)), a = alive.filter(f => f.stocks === top);
  const low = Math.min(...a.map(f => f.dmg)), b = a.filter(f => f.dmg === low);
  return b.length === 1 ? {type: 'win', slot: b[0].slot} : {type: 'draw'};
}

export function step(state, inputs) {
  const s = clone(state);
  s.events = [];
  if (s.over) return s;
  const stage = STAGES[s.stageId], b = stage.blast;
  s.frame++;
  for (const f of s.fighters) {
    const inp = inputs[f.slot] | 0;
    if (f.st === 'dead') {
      f.t++;
      if (f.stocks > 0 && f.t >= RESPAWN_WAIT) respawn(f, stage);
    } else if (f.hitlag > 0) f.hitlag--;
    else stepMovement(f, inp, f.lastInp, stage, s.events);
    f.lastInp = inp;
  }
  resolveHits(s);
  for (const f of s.fighters) if (f.st !== 'dead' && (f.x < b.x0 || f.x > b.x1 || f.y < b.y0 || f.y > b.y1)) knockOut(f, s);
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
