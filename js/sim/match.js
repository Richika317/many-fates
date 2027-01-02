// 試合の進行。step(状態, 全員の入力) → 次の状態。渡された状態は書き換えない
import {STAGES} from './stage.js';
import {newFighter, stepMovement, bufferInput, GUARD, LEDGE} from './fighter.js';
import {resolveHits, resolveGrabs, hitlagFrame, land, touches, hittable, clashShot, pokes, release, staleMul, kbDamageMul, note, guarded} from './combat.js';
import {MOVES, PROJ} from './moves.js';
import {CHARS} from './chars.js';
import {ATTACK, SPECIAL, JUMP, QUIT} from './input.js';
import {spared, tally, leaders, head, lender} from './teams.js';
import {clamp, div} from './fix.js';
import {SD, blastOf} from './arena.js';

export const MATCH_FRAMES = 28800, NO_LIMIT = 1e9;   // 8 分。NO_LIMIT = 制限時間なし
export const STOCKS = [1, 2, 3, 4, 5], TIMES = [3, 5, 8, 0];   // 選べる決まり（時間は分。0 = なし）
export const okStocks = v => STOCKS.includes(v) ? v : 3, okTime = v => TIMES.includes(v) ? v : 8;
const RESPAWN_WAIT = 60;             // 撃墜から復帰までのフレーム
export const STAR_WAIT = 130;        // 星になる撃墜は約 2 秒かかる
// 踏み台ジャンプ: 相手の頭のすぐ上でジャンプを押す。after 攻撃のあと使えないフレーム、stun 踏まれた側が動けないフレーム
const STOMP = {x: 480, lo: -450, hi: 380, after: 16, stun: 24, air: 34};
const NOSTOMP = {dead: 1, revive: 1, ledge: 1, held: 1, hold: 1, throw: 1, getup: 1, dodge: 1, shield: 1, frozen: 1, stun: 1, break: 1, down: 1, tech: 1};
// 復活（スマブラSP と同じ）: 空中の足場に乗って出る。乗っている間はずっと無敵で、最長 5 秒。何か入力すると足場が消える
// 降りたあとも 2 秒無敵。足場で待ったぶんだけ短くなり、最短 1 秒。攻撃しても縮まない
// drop: 上から降りてくる間（操作できない）、gap: 何人も同時に復活したときの足場の間隔
export const REVIVE = {drop: 30, max: 300, inv: 120, least: 60, gap: 1700, from: 2600};

// team: チームの番号（書かなければ個人戦）。ta: 味方への攻撃あり
// duel: 2 人だけの試合。受けるダメージが 1.2 倍（原作の 1on1 と同じ。吹っ飛びやガードには影響しない）
export function createMatch({stage, stocks, players, duel = false, time = 8, ta = 0}) {
  const st = STAGES[stage], team = players.map((p, i) => p.team === undefined ? i : p.team), spots = placed(st.spawns, team);
  return {frame: 0, timer: time === 0 ? NO_LIMIT : time * 3600, stageId: stage, duel, over: false, res: null, events: [], projs: [], pid: 0, sd: 0, ta: ta ? 1 : 0, orbs: [],
    fighters: players.map((p, i) => ({...newFighter(i, p.char, spots[i], stocks), team: team[i]}))};
}
// 始まりの位置。チーム戦では、同じチームがとなりどうしになるよう左から並べる
function placed(spawns, team) {
  if (new Set(team).size === team.length) return spawns; const at = spawns.slice(0, team.length).sort((a, b) => a.x - b.x), out = [];
  team.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, i], n) => { out[i] = at[n]; }); return out;
}

export function clone(s) {
  return {frame: s.frame, timer: s.timer, stageId: s.stageId, duel: s.duel, over: s.over, res: s.res ? {...s.res} : null,
    events: s.events.map(e => ({...e})), projs: s.projs.map(p => ({...p, hit: [...p.hit]})), pid: s.pid, sd: s.sd, ta: s.ta, orbs: s.orbs.map(o => ({...o})), fighters: s.fighters.map(f => ({...f, hitIds: [...f.hitIds], q: [...f.q]}))};
}

// 状態の指紋（32bit）。通信で全員の状態が同じか照合するのに使う
const NUM = ['team', 'x', 'y', 'vx', 'vy', 'face', 'plat', 't', 'jumps', 'dmg', 'stocks', 'inv', 'hitlag', 'hitstun', 'gauge', 'dropT', 'lag', 'charge', 'tapX', 'tapY', 'tapD', 'help', 'lastInp', 'di0', 'di1', 'ddx', 'ddy', 'stale', 'staleT', 'dcan', 'sh', 'dmx', 'partner', 'pc', 'lc', 'lgT', 'tkT', 'tkL', 'bi', 'bt', 'bx', 'by', 'fr', 'rs', 'la', 'ls', 'sdT', 'ae', 'airT', 'fa', 'out', 'star', 'tum', 'lk', 'tt', 'gi', 'lt', 'sjq', 'rush', 'rk', 'fi', 'tip', 'rise', 'gx', 'gy', 'adk', 'pb', 'wt', 'lj', 'sg', 'qk'];
export function hash(s) {
  let h = 2166136261;
  const mix = n => { h = Math.imul(h ^ (n & 0xffff), 16777619); h = Math.imul(h ^ ((n >> 16) & 0xffff), 16777619); };
  const str = t => { for (let i = 0; i < t.length; i++) mix(t.charCodeAt(i)); mix(-1); };
  mix(s.frame); mix(s.timer); mix(s.over ? 1 : 0); mix(s.pid); mix(s.sd); mix(s.ta); for (const o of s.orbs) { mix(o.id); mix(o.x); mix(o.y); mix(o.vy); }
  for (const p of s.projs) { mix(p.id); mix(p.owner); mix(p.x); mix(p.y); mix(p.dir); mix(p.t); mix(p.pw); mix(p.rep); str(p.mv); str(p.kind); for (const h of p.hit) mix(h); }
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
  // 上へ飛ばされた撃墜の 3 回に 2 回は、星になる（残りストックがあるときだけ。最後の 1 ストックはその場で決着）
  const star = f.y > blastOf(s).y1 && f.stocks > 1 && s.frame % 3 !== 0 ? 1 : 0; f.star = star;
  s.events.push({k: 'ko', slot: f.slot, x: f.x, y: f.y, v: star});
  f.stocks--; f.dmg = 0; f.gauge = 0;
  f.st = 'dead'; f.t = 0; f.vx = 0; f.vy = 0; f.move = ''; f.hitIds = []; f.hitstun = 0; f.hitlag = 0; f.charge = 0; f.lag = 0; f.ff = false; f.dk = ''; f.airDodged = false; f.help = 0; f.stale = 0; f.staleT = 0; f.sh = GUARD.max; f.q = []; f.noUp = false; f.shot = false; f.pc = 0; f.sj = false; f.lc = 0; f.lgT = 0; f.tkT = 0; f.tkL = 0; f.bt = 0; f.fr = 0; f.rs = 0; f.ls = 0; f.sdT = 0; f.ae = 0; f.airT = 0; f.fa = 0; f.out = 0; f.tum = 0; f.lk = 0; f.tt = 0; f.gi = 0; f.lt = 0; f.sjq = 0; f.gx = 0; f.gy = 0; f.pb = 0; f.wt = 0; f.lj = 0; f.sg = 0;
  f.ground = false; f.plat = -2;
}

const SHARE = ATTACK | SPECIAL;
function respawn(f, s, stage) {
  // 先に足場を出している人がいたら、横へずらす: 中央 → 右 → 左 → さらに右
  let x = stage.respawn.x; for (const d of [0, 1, -1, 2]) { x = stage.respawn.x + d * REVIVE.gap; if (!s.fighters.some(o => o !== f && o.st === 'revive' && Math.abs(o.x - x) < REVIVE.gap)) break; }
  f.x = x; f.vx = 0; f.vy = 0; f.face = x > stage.respawn.x ? -1 : 1; f.st = 'revive'; f.t = 0; f.jumps = 1; f.inv = 2; reviveY(f, stage);
}
function reviveY(f, stage) { const k = REVIVE.drop - f.t; f.y = stage.respawn.y + (k > 0 ? div(REVIVE.from * k * k, REVIVE.drop * REVIVE.drop) : 0); }
// 足場の上の 1 コマ。降りたら true
function onRevive(f, inp, stage) {
  f.t++; f.inv = 2; reviveY(f, stage); if (f.t <= REVIVE.drop || (inp === 0 && f.t <= REVIVE.max)) return false;
  const t = f.t > REVIVE.max ? REVIVE.max : f.t; f.st = 'air'; f.inv = REVIVE.inv - div((REVIVE.inv - REVIVE.least) * (t - REVIVE.drop), REVIVE.max - REVIVE.drop); f.t = 0; f.jumps = (inp & JUMP) !== 0 ? 2 : 1; f.lastInp = 0; return true;   // 足場からのジャンプは、空中ジャンプの回数に入れない
}

// 時間切れの勝敗: ストックの合計が多いチーム → 同数なら％の合計が低いチーム → それも同じなら引き分け（個人戦では 1 人 = 1 チーム）
function timeUp(fs) { const b = leaders(fs.filter(f => f.stocks > 0)); return b.length === 1 ? {type: 'win', slot: head(b[0]).slot} : {type: 'draw'}; }

// サドンデス: 決着がつかなかった人だけで、1 ストック・300％ から始める（原作と同じ）
// 時間切れの 5 秒前から 5・4・3・2・1。それ以外は 0
export const lastSecond = s => s.over || s.timer > 300 || s.timer <= 0 ? 0 : div(s.timer + 59, 60);
export const SUDDEN = {dmg: 3000};   // 時間切れは無い（原作）。かわりに撃墜ラインが迫る（arena.js）
export function suddenDeath(s) {
  const fs = s.fighters, alive = fs.filter(f => f.stocks > 0), tied = new Set(alive.length ? leaders(alive).map(q => q.team) : fs.filter(f => f.st === 'dead' && f.t === 0).map(f => f.team));   // 並んだチームの全員。全滅なら、同時に最後の 1 つを失ったチーム
  if (tied.size < 2) return null;
  const n = createMatch({stage: s.stageId, stocks: 1, players: fs.map(f => ({char: f.char, team: f.team})), duel: s.duel, ta: s.ta}); n.timer = NO_LIMIT; n.sd = 1;
  for (const f of n.fighters) if (tied.has(f.team)) f.dmg = SUDDEN.dmg; else { f.stocks = 0; f.st = 'dead'; f.ground = false; f.plat = -2; }
  return n;
}

// 飛び道具を出し、進め、当たりを調べる
function stepProjectiles(s, blast) {
  for (const f of s.fighters) {
    if (f.st !== 'attack' || f.shot || f.hitlag > 0) continue;
    const sh = MOVES[f.char][f.move].shoot; if (!sh || f.t < sh.f) continue;
    const ch = MOVES[f.char][f.move].charge, kind = sh.full && ch && f.charge >= ch.max ? sh.full : sh.kind, d = PROJ[kind], pw = ch && ch.pw ? 1000 + Math.trunc(ch.pw * f.charge / ch.max) : 1000; f.shot = true;
    s.projs.push({id: ++s.pid, owner: f.slot, kind, x: f.x + f.face * d.off, y: f.y + d.y, dir: f.face, t: 0, hit: [], pw, mv: f.move, rep: staleMul(f.q, f.move)});   // 使い古しの具合は、撃った時に決まる
    s.events.push({k: 'shoot', slot: f.slot, x: f.x + f.face * d.off, y: f.y + d.y, v: 0});
  }
  // 飛び道具のダメージの倍率。最初に当たったときに 1 回だけ記録する（はね返された弾は記録しない）
  const power = (p, v, leak) => { if (p.mv) { note(s.fighters[p.owner], p.mv, guarded(v) && !leak); p.mv = ''; } return [Math.trunc(p.pw * p.rep / 100000), Math.trunc(p.pw * kbDamageMul(p.rep) / 100000)]; };
  const keep = [], all = s.projs.map(p => [p, PROJ[p.kind]]);
  for (const [p, d] of all) { p.x += p.dir * d.vx; p.y += d.vy || 0; p.t++; }
  for (const p of s.projs) {
    const d = PROJ[p.kind]; let gone = !!p.gone || p.t >= d.life || p.x < blast.x0 || p.x > blast.x1;
    if (!gone && clashShot(s, p, d, all)) gone = true;
    if (d.multi) {
      // 竜巻: 決まった間隔で当て続け、中心へ吸い寄せながら運ぶ。消えるときに吹き飛ばす
      const last = p.t >= d.life || gone; if (last || p.t % d.multi.gap === 0) for (const v of s.fighters) {
        if (v.slot === p.owner || spared(s, s.fighters[p.owner], v) || !hittable(v) || !touches(v, p.x, p.y, d.r)) continue;
        const pull = Math.trunc((p.x + p.dir * 100 - v.x) / 8), up = Math.trunc((p.y - 300 - v.y) / 8);
        const [mul, kbMul] = power(p, v, false); land(s, s.fighters[p.owner], v, last ? {...d.end} : {dmg: d.dmg, angle: d.angle, kb: d.kb, kbg: d.kbg, carry: {x: p.dir * d.vx + pull, y: up + 35, n: d.multi.stun}}, mul, p.dir, p.x, v.y + 800, true, kbMul);
      }
      if (!last) keep.push(p); else s.events.push({k: 'burst', slot: p.owner, x: p.x, y: p.y, v: 0}); continue;
    }
    for (const v of s.fighters) {
      if (gone || v.slot === p.owner || spared(s, s.fighters[p.owner], v) || !hittable(v) || p.hit.includes(v.slot) || !touches(v, p.x, p.y, Math.trunc(d.r * p.pw / 1000))) continue;
      // 盾の突進は、前から来た飛び道具をはね返す。持ち主が入れ替わり、1.3 倍の強さで戻っていく
      const rm = v.st === 'attack' ? MOVES[v.char][v.move].reflect : null;
      if (rm && !d.stay && v.t >= rm.f0 && v.t <= rm.f1 && p.dir === -v.face) { p.owner = v.slot; p.dir = v.face; p.t = 0; p.hit = []; p.mv = ''; p.rep = 100000; p.pw = p.pw * 13 / 10 > 2000 ? 2000 : Math.trunc(p.pw * 13 / 10); s.events.push({k: 'reflect', slot: v.slot, x: p.x, y: p.y, v: 0}); break; }
      p.hit.push(v.slot);
      const cm = v.st === 'attack' ? MOVES[v.char][v.move].counter : null;
      if (cm && v.t >= cm.f0 && v.t <= cm.f1) { v.inv = 20; s.events.push({k: 'counter', slot: v.slot, x: v.x, y: v.y + 1000, v: 0}); }
      else { const leak = pokes(v, p.x, p.y, Math.trunc(d.r * p.pw / 1000)), [mul, kbMul] = power(p, v, leak); land(s, s.fighters[p.owner], v, leak ? {...d, poke: true} : d, mul, p.dir, p.x, p.y, true, kbMul); }
      if (!d.stay) gone = true;
    }
    if (!gone) keep.push(p);
  }
  s.projs = keep.filter(p => !p.gone);
}

// サドンデスの光の玉: 空から落ちてきて、人か床に触れると、まわりを巻きこんではじける。落ちる場所は試合の状態から決まる（だれの画面でも同じ）
const ORB = {dmg: 250, angle: 65, kb: 70, kbg: 85, hl: 100};
function stepOrbs(s, stage, b) {
  const O = SD.orb, n = s.frame - SD.shrink - SD.wait;
  if (n >= 0) { const gap = Math.max(O.least, O.gap - div(n, O.faster)); if (s.orbs.length === 0 && n === 0 || s.orbs.every(o => s.frame - o.id >= gap)) { let x = Math.imul(s.frame ^ 0x5bd1e995, 2654435761) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0; x ^= x >>> 13; const w = b.x1 - 500; s.orbs.push({id: s.frame, x: (x >>> 0) % (w * 2) - w, y: b.y1 + O.y, vy: O.vy}); } }
  const keep = [];
  for (const o of s.orbs) {
    const y0 = o.y; o.vy = Math.max(O.max, o.vy - O.g); o.y += o.vy; let at = null;
    for (const f of stage.platforms.concat([stage.ground])) if (at === null && y0 >= f.y && o.y <= f.y && o.x >= f.x0 && o.x <= f.x1) at = f.y;
    if (at === null && s.fighters.some(f => hittable(f) && touches(f, o.x, o.y, O.r))) at = o.y;
    if (at === null) { if (o.y > b.y0) keep.push(o); continue; }
    s.events.push({k: 'orb', slot: 0, x: o.x, y: at, v: o.id});
    for (const v of s.fighters) if (hittable(v) && touches(v, o.x, at, O.blast)) land(s, {slot: -1, dmg: 0, x: o.x, face: 1, move: '', t: 0}, v, ORB, 1000, v.x >= o.x ? 1 : -1, v.x, v.y + 900, true);
  }
  s.orbs = keep;
}

// 押し合い: 同じ面に立っている 2 人は体が重ならない（回避・受け身・つかみ中などは除く）
const SOLID = {idle: 1, frozen: 1, walk: 1, dash: 1, turn: 1, crouch: 1, jumpsquat: 1, land: 1, shield: 1, shieldoff: 1, attack: 1, grab: 1, throw: 1, stun: 1, down: 1, hitstun: 1};
const PUSH_GAP = 60, PUSH_MAX = 120;
const cutting = f => f.st === 'attack' && !!MOVES[f.char][f.move].flash;   // 切り抜け中は相手をすり抜ける
function pushApart(fs) {
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j];
    if (!a.ground || !b.ground || a.plat !== b.plat || !SOLID[a.st] || !SOLID[b.st] || cutting(a) || cutting(b)) continue;
    const min = CHARS[a.char].width + CHARS[b.char].width - PUSH_GAP, d = b.x - a.x, over = min - (d < 0 ? -d : d);
    if (over <= 0) continue;
    const half = (over + 1) >> 1 > PUSH_MAX ? PUSH_MAX : (over + 1) >> 1, dir = d >= 0 ? 1 : -1;
    a.x -= dir * half; b.x += dir * half;
  }
}
// 崖奪い: 同じ崖に 2 人つかまったら、先にいたほうが弾き出される。一度奪われた人は、着地か被弾まで奪われない
// 剣の先に刺さっている相手を、刃先の場所に合わせて運ぶ。技が終わる・受けた側が別の状態になると外れる
const BODY = 850;   // 体のまん中の高さ
function tipHold(s) {
  for (const v of s.fighters) {
    if (!v.tip) continue; const a = s.fighters[v.tip - 1], m = a && a.st === 'attack' ? MOVES[a.char][a.move] : null;
    if (!m || !m.tip || a.t >= m.tip.end || v.st !== 'hitstun') { v.tip = 0; continue; }
    const K = m.tip.path; let i = 0; while (i < K.length - 2 && a.t >= K[i + 1][0]) i++; const [t0, x0, y0] = K[i], [t1, x1, y1] = K[i + 1], u = clamp(a.t, t0, t1) - t0, d = t1 - t0;
    v.x = a.x + a.face * (x0 + div((x1 - x0) * u, d)); v.y = a.y + y0 + div((y1 - y0) * u, d) - BODY; v.vx = 0; v.vy = 0; v.ground = false; v.plat = -2; v.face = -a.face; if (v.hitstun < 6) v.hitstun = 6;
  }
}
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
// 踏み台ジャンプ（原作）: 空中ジャンプを使わずに跳べる。地上の相手は少し固まり、空中の相手は下へ落とされる
function stomp(f, inp, s) {
  if (f.st !== 'air' || f.help || f.fa > 0 || (inp & JUMP) === 0 || (f.lastInp & JUMP) !== 0) return false;
  for (const v of s.fighters) {
    if (v === f || spared(s, f, v) || NOSTOMP[v.st] || !hittable(v) || v.partner >= 0) continue; const top = CHARS[v.char].height, dx = f.x - v.x, dy = f.y - (v.y + (v.st === 'crouch' ? (top * 6) / 10 | 0 : top));
    if (dx > STOMP.x || dx < -STOMP.x || dy < STOMP.lo || dy > STOMP.hi) continue;
    f.vy = CHARS[f.char].jumpV; f.ff = false; f.sj = false; f.t = 0;
    v.move = ''; v.hitIds = []; v.charge = 0; v.dk = ''; v.lag = 0; v.t = 0; v.vx = 0; v.ls = 0; v.rush = 0; v.rk = 0; v.ff = false;
    if (v.ground) { v.st = 'hitstun'; v.hitstun = STOMP.stun; } else { v.st = 'tumble'; v.hitstun = STOMP.air; v.vy = -60; v.la = 270; }
    s.events.push({k: 'stomp', slot: f.slot, x: f.x, y: f.y, v: v.slot}); return true;
  }
  return false;
}
// 画面の外（撃墜ラインの内側）にいる間: 1 秒ごとに 1％ 受ける。150％ で止まる
function offScreen(f, s) {
  if (s.sd) return;   // サドンデスでは、画面のふちがそのまま撃墜ライン
  const c = STAGES[s.stageId].cam; if (f.x <= c.x && f.x >= -c.x && f.y >= c.y0 && f.y <= c.y1) { f.out = 0; return; }
  if (++f.out % 60 === 0 && f.dmg < 1500) f.dmg += s.duel ? 12 : 10;
}
// 渡された状態をそのまま書き換えて 1 フレーム進める（先読みで何百フレームも進めるとき用。ふだんは step を使う）
export function stepMut(s, inputs) {
  s.events = [];
  if (s.over) return s;
  const stage = STAGES[s.stageId];
  s.frame++; const b = blastOf(s);
  const prev = s.fighters.map(f => f.lastInp);
  for (const f of s.fighters) {
    const inp = inputs[f.slot] | 0;
    if ((inp & QUIT) !== 0 && f.stocks > 0) { f.stocks = 1; if (f.st === 'dead') f.stocks = 0; else { if (f.partner >= 0) { const v = s.fighters[f.partner]; if (f.st === 'held') release(v, f); else release(f, v); } knockOut(f, s); } }   // 抜けた人は、その場で負け
    if (f.st === 'dead') {
      f.t++;
      if (f.stocks > 0 && f.t >= (f.star ? STAR_WAIT : RESPAWN_WAIT)) respawn(f, s, stage);
      else if (f.stocks <= 0 && f.t >= RESPAWN_WAIT && (inp & QUIT) === 0 && (inp & SHARE) === SHARE && (f.lastInp & SHARE) !== SHARE) { const q = lender(s, f); if (q) { q.stocks--; f.stocks = 1; respawn(f, s, stage); s.events.push({k: 'share', slot: f.slot, x: f.x, y: f.y, v: q.slot}); } }   // 味方のストックを 1 つ借りて戻る（原作のおすそわけ）
    } else if (f.st === 'revive' && !onRevive(f, inp, stage)) { /* 足場の上で待っている */ }
    else if (f.hitlag > 0) { f.hitlag--; bufferInput(f, inp, f.lastInp); hitlagFrame(f, inp, f.lastInp, stage.ground, s.events); }
    else {
      const on = stomp(f, inp, s); stepMovement(f, inp, on ? f.lastInp | JUMP : f.lastInp, stage, s.events);
// 飛び出しの倍速: 1 コマに最大 5 コマぶん進む。ひるみの長さは rk のぶんだけ縮む
      for (let n = 0; n < 4 && f.rush > 0; n++) { if (f.st !== 'tumble' || f.ground) { f.rush = 0; break; } f.rush--; stepMovement(f, inp, inp, stage, s.events); if (f.rk > 0) f.rk--; else if (f.st === 'tumble') f.hitstun++; }
    }
    if (f.fi > 0) f.fi--;
    f.fa = f.st === 'attack' ? STOMP.after : f.fa > 0 ? f.fa - 1 : 0; if (f.st !== 'dead' && f.st !== 'revive') offScreen(f, s);
    f.lastInp = inp;
  }
  tipHold(s);
  pushApart(s.fighters);
  ledgeTrump(s);
  resolveHits(s);
  resolveGrabs(s, inputs, prev);
  stepProjectiles(s, b); if (s.sd) stepOrbs(s, stage, b);
  for (const f of s.fighters) if (f.st !== 'dead' && (f.x < b.x0 || f.x > b.x1 || f.y < b.y0 || (f.y > b.y1 && (f.st === 'hitstun' || f.st === 'tumble')))) knockOut(f, s);   // 上は、吹っ飛ばされている間だけ撃墜
  if (s.timer < NO_LIMIT) s.timer--;
  if (s.fighters.length > 1) {
    const alive = tally(s.fighters.filter(f => f.stocks > 0));
    if (alive.length === 1) s.res = {type: 'win', slot: head(alive[0]).slot};
    else if (alive.length === 0) s.res = {type: 'draw'};
    else if (s.timer <= 0) s.res = timeUp(s.fighters);
  } else if (s.timer <= 0) s.res = {type: 'draw'};
  if (s.res) s.over = true;
  return s;
}
