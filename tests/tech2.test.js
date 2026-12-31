import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, GRAB, RUN, C_LEFT, C_RIGHT, C_UP, C_DOWN, CTILT} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES, GRABS, THROWS} from '../js/sim/moves.js';
import {createMatch, step, hash, clone} from '../js/sim/match.js';
import {spawn, run, altar} from './helpers.js';
const A = CHARS.astral, G = altar.ground;
const dashing = n => { const f = spawn('astral', -3000); run(f, n, RIGHT | RUN); assert.equal(f.st, 'dash'); return f; };
const duo = (gap = 900, stage = 'summit') => { const s = createMatch({stage, stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; s.fighters[1].face = -1; return s; };
const go = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
test('走り出してすぐ（2F 以内）のつかみは、滑りながらのその場つかみになる', () => {
  const f = dashing(2); const vx = f.vx; run(f, 1, RIGHT | RUN | GRAB); assert.equal(f.dk, 'stand'); assert.ok(f.vx > vx / 2, '勢いが残る');
  const g = dashing(5); run(g, 1, RIGHT | RUN | GRAB); assert.equal(g.dk, 'dash');
});
test('走り出しの 10F は、ダッシュ攻撃・上スマッシュ・横スマッシュ・つかみ・ジャンプしか出せない', () => {
  const m = inp => { const f = dashing(4); run(f, 1, RIGHT | RUN | inp); return f.st === 'attack' ? f.move : f.st; };
  assert.equal(m(ATTACK), 'dash'); assert.equal(m(C_UP), 'usmash'); assert.equal(m(C_RIGHT), 'fsmash'); assert.equal(m(JUMP), 'jumpsquat'); assert.equal(m(GRAB), 'grab');
  assert.equal(m(C_DOWN), 'dash'); assert.equal(m(SPECIAL), 'dash'); assert.equal(m(C_UP | CTILT), 'dash');
  const r = inp => { const f = dashing(14); run(f, 1, RIGHT | RUN | inp); return f.st === 'attack' ? f.move : f.st; };
  assert.equal(r(C_DOWN), 'dsmash'); assert.equal(r(SPECIAL), 'sspecial'); assert.equal(r(C_UP | CTILT), 'utilt', '走り始めたら何でも出せる');
});
test('走っている途中で反対へ倒して切り返している間は、立っているときと同じ技が出せる', () => {
  const t = inp => { const f = dashing(14); run(f, 2, LEFT | RUN); assert.equal(f.st, 'turn'); run(f, 1, inp); return f; };
  const j = t(ATTACK); assert.equal(j.move, 'jab1'); const d = t(DOWN | ATTACK); assert.ok(d.move === 'dtilt' || d.move === 'dsmash'); assert.ok(Math.abs(d.vx) > 0, '滑りながら出る');
  const s = t(LEFT | SPECIAL); assert.equal(s.move, 'sspecial'); assert.equal(s.face, -1);
});
test('ジャンプと攻撃の同時押しで、小ジャンプから最速で空中攻撃が出る', () => {
  for (const b of [ATTACK, C_RIGHT, C_LEFT]) {
    const f = spawn(); run(f, 1, JUMP | b); assert.equal(f.st, 'jumpsquat'); run(f, A.jumpSquat, JUMP | b); assert.equal(f.ground, false); assert.equal(f.vy, A.shortV - A.gravity, '押し続けていても小ジャンプ');
    run(f, 1, JUMP | b); assert.equal(f.st, 'attack'); assert.equal(f.move, b === ATTACK ? 'nair' : b === C_RIGHT ? 'fair' : 'bair'); assert.equal(f.jumps, 1, '空中ジャンプは使わない');
  }
});
test('オートキャンセル: 空中攻撃の出始めか終わり際に着地すると、技の着地隙ではなく 2F の着地になる', () => {
  const m = MOVES.astral.fair, landAt = t => { const f = spawn(); Object.assign(f, {y: 60, vy: -100, ground: false, plat: -2, st: 'attack', move: 'fair', t}); run(f, 1, 0); assert.equal(f.ground, true); return f.lag; };
  assert.equal(landAt(0), 2); assert.equal(landAt(m.hits[0].f0), m.landLag); assert.equal(landAt(m.hits[0].f1 + 1), m.landLag); assert.equal(landAt(m.total - 3), 2);
});
test('エッジキャンセル: 着地の硬直中に勢いで台の端から出ると、硬直が消えて空中で動ける', () => {
  const f = spawn('astral', G.x1 - 20); Object.assign(f, {st: 'land', lag: 14, t: 0, vx: 90}); run(f, 2, 0); assert.equal(f.ground, false); assert.equal(f.st, 'air');
});
test('上の撃墜ライン: 吹っ飛ばされている間だけ撃墜になる。自分で上に出たときは撃墜にならない', () => {
  const top = st => { let s = duo(); Object.assign(s.fighters[1], {x: 0, y: 99999, vy: 0, ground: false, plat: -2, st, hitstun: st === 'air' ? 0 : 50}); s = go(s, 1); return s.fighters[1].st; };
  assert.equal(top('tumble'), 'dead'); assert.equal(top('hitstun'), 'dead'); assert.notEqual(top('air'), 'dead');
  let s = duo(); Object.assign(s.fighters[1], {x: 99999, ground: false, plat: -2, st: 'air'}); assert.equal(go(s, 1).fighters[1].st, 'dead', '横と下は今までどおり');
});
test('吹っ飛び硬直が切れる 4F 前から、空中攻撃が出せる', () => {
  const f = spawn(); Object.assign(f, {y: 4000, ground: false, plat: -2, st: 'tumble', hitstun: 12, vy: 50}); run(f, 1, ATTACK); assert.equal(f.st, 'tumble'); run(f, 6, 0); run(f, 1, ATTACK); assert.equal(f.st, 'attack'); assert.equal(f.move, 'nair');
});
test('押し合い: 地上では体が重ならない。回避中はすり抜けられる', () => {
  let s = duo(300); s = go(s, 30); assert.ok(s.fighters[1].x - s.fighters[0].x >= 700, String(s.fighters[1].x - s.fighters[0].x));
  let w = duo(900); w = go(w, 40, RIGHT); assert.ok(w.fighters[0].x < w.fighters[1].x, '歩いて通り抜けられない');
  let r = duo(700); r = go(r, 1, SHIELD | RIGHT); r = go(r, 40); assert.ok(r.fighters[0].x > r.fighters[1].x, '前方回避は通り抜ける');
  let a = duo(900); Object.assign(a.fighters[1], {y: 2500, ground: false, plat: -2, st: 'air', vy: 200}); a = go(a, 12, RIGHT | RUN); assert.ok(a.fighters[0].x > 900, '空中の相手の下はくぐれる');
});
test('つかみ抜け: 時間切れで放すと、両方に同じ 29F の硬直。その後 60F はつかめない', () => {
  let s = go(duo(), 1, GRAB); s = go(s, GRABS.astral.stand.f1 + 1); s = go(s, s.fighters[0].lag + 1); const [a, v] = s.fighters;
  assert.equal(GRABS.releaseLag, 29); assert.equal(a.st, 'land'); assert.equal(a.lag - a.t, v.hitstun); assert.ok(v.gi > 0 && v.gi <= 60);
  let t = go(s, 30); Object.assign(t.fighters[0], {x: 0, st: 'idle', t: 0, lag: 0, vx: 0}); Object.assign(t.fighters[1], {x: 900, y: 0, ground: true, plat: -1, st: 'idle', vx: 0, vy: 0, hitstun: 0});
  t = go(t, 1, GRAB); t = go(t, 12); assert.notEqual(t.fighters[1].st, 'held', '60F たつまではつかめない');
  let u = go(s, 70); Object.assign(u.fighters[0], {x: 0, st: 'idle', t: 0, lag: 0, vx: 0}); Object.assign(u.fighters[1], {x: 900, y: 0, ground: true, plat: -1, st: 'idle', vx: 0, vy: 0, hitstun: 0});
  u = go(u, 1, GRAB); u = go(u, 12); assert.equal(u.fighters[1].st, 'held');
});
test('投げられたあとも 60F はつかめない', () => { let s = go(duo(), 1, GRAB); s = go(s, GRABS.astral.stand.f1 + 1); s = go(s, 8); s = go(s, 1, RIGHT); s = go(s, THROWS.astral.f.at); assert.equal(s.fighters[1].gi, 60); });
test('つかみ相殺: 同時につかみ合うと、どちらもつかめず 1％ ずつ受けて弾かれる', () => {
  let s = duo(900); s = go(s, 1, 0, 0); s.fighters[1].char = 'astral'; s = go(s, 1, GRAB, GRAB); s = go(s, GRABS.astral.stand.f1 + 1); const [a, b] = s.fighters;
  assert.equal(a.dmg, 10); assert.equal(b.dmg, 10); assert.notEqual(a.st, 'hold'); assert.notEqual(b.st, 'hold'); assert.notEqual(a.st, 'held'); assert.notEqual(b.st, 'held'); assert.ok(a.vx < 0 && b.vx > 0);
});
test('崖奪い: 相手がつかまっている崖をあとからつかむと、相手は弾き出されて 25F 動けない。一度奪われた相手からは、着地か被弾まで奪えない', () => {
  const hang = (s, i) => { Object.assign(s.fighters[i], {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0, lgT: 0, inv: 0}); return go(s, 1); };
  let s = duo(900, 'altar'); s = hang(s, 0); assert.equal(s.fighters[0].st, 'ledge'); s = go(s, 30); s = hang(s, 1);
  assert.equal(s.fighters[1].st, 'ledge'); assert.equal(s.fighters[0].st, 'hitstun'); assert.equal(s.fighters[0].hitstun, 25); assert.ok(s.fighters[0].vx < 0, '外へ弾かれる'); assert.equal(s.fighters[0].lt, 1);
  s = go(s, 20); s.fighters[0].lgT = 0; s = hang(s, 0); assert.equal(s.fighters[0].st, 'ledge', '奪い返すことはできる'); assert.equal(s.fighters[1].st, 'hitstun');
  s = go(s, 20); s.fighters[1].lgT = 0; s.fighters[1].lt = 0; s = hang(s, 1); assert.equal(s.fighters[0].st, 'ledge', '一度奪われた側は、もう奪われない'); assert.notEqual(s.fighters[1].st, 'ledge', 'あとから来た側は素通りする');
});
test('空中の必殺技は、出して 4F 以内に反対へ倒すと、向きと横の勢いが反転する', () => {
  const f = spawn(); Object.assign(f, {y: 3000, ground: false, plat: -2, st: 'air', vx: 120, vy: 0, face: 1}); run(f, 1, SPECIAL); assert.equal(f.move, 'nspecial'); run(f, 2, 0); run(f, 1, LEFT);
  assert.equal(f.face, -1); assert.ok(f.vx < -60);
  const g = spawn(); Object.assign(g, {y: 3000, ground: false, plat: -2, st: 'air', vx: 120, vy: 0, face: 1}); run(g, 1, SPECIAL); run(g, 6, 0); run(g, 1, LEFT); assert.equal(g.face, 1, '5F 目以降は反転しない');
});
test('新しい状態も指紋に入る', () => { const s = duo(); for (const k of ['gi', 'lt', 'sjq']) { const c = clone(s); c.fighters[0][k] = 1; assert.notEqual(hash(c), hash(s), k); } });
test('上必殺技の上昇中は、向きに関係なく左右へ同じ速さで動ける。後ろ向きでも崖をつかめる', () => {
  const rise = (face, inp) => { const f = spawn(); Object.assign(f, {y: 3000, ground: false, plat: -2, st: 'air', vx: 0, vy: 0, face}); run(f, 1, SPECIAL | UP); const m = MOVES.astral.uspecial.move; run(f, m.f0 + 3, inp); return f.vx; };
  assert.equal(rise(1, RIGHT), -rise(1, LEFT)); assert.equal(rise(-1, RIGHT), rise(1, RIGHT)); assert.equal(rise(-1, LEFT), rise(1, LEFT)); assert.ok(rise(1, RIGHT) > 0); assert.ok(rise(1, 0) > 0, '倒さなければ向いている方へ');
  const e = spawn('elfin'); Object.assign(e, {y: 3000, ground: false, plat: -2, st: 'air', face: 1}); run(e, 1, SPECIAL | UP); run(e, MOVES.elfin.uspecial.move.f0 + 3, LEFT); assert.ok(e.vx < 0, 'エルフィンも横へ動ける');
  for (const face of [1, -1]) { const f = spawn(); Object.assign(f, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'attack', move: 'uspecial', t: 40, noUp: true, face}); run(f, 1, 0); assert.equal(f.st, 'ledge', '向き ' + face); assert.equal(f.face, 1); }
});
test('空ダ 2 式・4 式: 後ろへはじいてすぐ必殺技を押すと振り向き、続けて反対へ倒すと勢いも反転する', () => {
  const air = vx => { const f = spawn(); Object.assign(f, {y: 3000, ground: false, plat: -2, st: 'air', vx, vy: 0, face: 1}); return f; };
  const a = air(-100); run(a, 2, LEFT); run(a, 1, SPECIAL); assert.equal(a.move, 'nspecial'); assert.equal(a.face, -1, '振り向く'); assert.ok(a.vx < 0, '勢いはそのまま');
  run(a, 1, RIGHT); assert.equal(a.face, 1); assert.ok(a.vx > 50, '前へ反転する');
  const b = air(100); run(b, 2, LEFT); run(b, 9, 0); run(b, 1, SPECIAL); assert.equal(b.face, 1, '間があいたら振り向かない');
});
test('上必殺技は、斜めに入れた方を向いて、その方向へ昇る', () => {
  for (const ch of ['astral', 'elfin']) for (const face of [1, -1]) for (const [k, d] of [[LEFT, -1], [RIGHT, 1]]) for (const air of [0, 1]) {
    const f = spawn(ch); f.face = face; if (air) Object.assign(f, {y: 3000, ground: false, plat: -2, st: 'air'}); run(f, 1, SPECIAL | UP | k); assert.equal(f.move, 'uspecial'); assert.equal(f.face, d, ch + ' すぐ向く');
    run(f, MOVES[ch].uspecial.move.f0 + 2, UP | k); assert.equal(f.face, d); assert.ok(f.vx * d > 80);
  }
  const f = spawn(); f.face = 1; run(f, 1, SPECIAL | UP); run(f, 4, UP | LEFT); assert.equal(f.face, -1, '昇り始める前なら、あとから倒しても向く');
});
