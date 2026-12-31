import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, SHIELD, GRAB, RUN} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {GRABS, THROWS} from '../js/sim/moves.js';
import {createMatch, step, hash, clone} from '../js/sim/match.js';
import {spawn, run} from './helpers.js';
const duel = (gap = 900) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; return s; };
const play = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
const held = (b = 0) => { let s = play(duel(), 1, GRAB, b); return play(s, GRABS.astral.stand.f1 + 1, 0, b); };
const fresh = d => Math.trunc(d * 1.05);   // 記録に無い技は 1.05 倍（原作）
test('つかみボタンでつかみが出て、空振りすると隙がある', () => {
  const f = spawn(); run(f, 1, GRAB); assert.equal(f.st, 'grab'); run(f, GRABS.astral.stand.total - 1, 0); assert.equal(f.st, 'grab'); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('つかみの発生と全体: アストラルは 6F/34F・9F/42F・10F/37F（原作のマルス）、エルフィンは 7F/39F・10F/47F・11F/42F（ルフレ）', () => {
  const of = c => ['stand', 'dash', 'pivot'].flatMap(k => [GRABS[c][k].f0, GRABS[c][k].total]); assert.deepEqual(of('astral'), [6, 34, 9, 42, 10, 37]); assert.deepEqual(of('elfin'), [7, 39, 10, 47, 11, 42]);
  const d = spawn('astral', -3000); run(d, 12, RIGHT | RUN); run(d, 1, RIGHT | RUN | GRAB); assert.equal(d.st, 'grab'); assert.equal(d.dk, 'dash'); assert.ok(d.vx > 0, '走った勢いで滑る');
  run(d, 41, 0); assert.equal(d.st, 'grab'); run(d, 1, 0); assert.equal(d.st, 'idle');
  const p = spawn('astral', -3000); run(p, 12, RIGHT | RUN); run(p, 1, LEFT | RUN | GRAB); assert.equal(p.st, 'grab'); assert.equal(p.dk, 'pivot'); assert.equal(p.face, -1, '振り向いてつかむ');
  const t = spawn('astral', -3000); run(t, 12, RIGHT | RUN); run(t, 2, LEFT | RUN); assert.equal(t.st, 'turn'); run(t, 1, LEFT | RUN | GRAB); assert.equal(t.dk, 'pivot'); assert.equal(t.face, -1);
  let s = play(duel(), 1, GRAB); s = play(s, 5); assert.equal(s.fighters[1].st, 'idle', '5F 目はまだ'); s = play(s, 1); assert.equal(s.fighters[1].st, 'held', '6F 目につかむ');
});
test('ガードを押しながら攻撃でも、つかみが出る。ガードからのつかみは発生が 4F 遅い', () => {
  const f = spawn(); run(f, 4, SHIELD); run(f, 1, SHIELD | ATTACK); assert.equal(f.st, 'grab'); assert.equal(f.dk, 'shield');
  assert.equal(GRABS.astral.shield.f0, GRABS.astral.stand.f0 + 4); assert.equal(GRABS.astral.shield.total, GRABS.astral.stand.total + 4);
});
test('ガードから直接、上必殺技と上スマッシュが出せる', () => {
  const u = spawn(); run(u, 4, SHIELD); run(u, 1, SHIELD | UP | 32); assert.equal(u.st, 'attack'); assert.equal(u.move, 'uspecial');
  const s = spawn(); run(s, 4, SHIELD); run(s, 1, SHIELD | 2048); assert.equal(s.st, 'attack'); assert.equal(s.move, 'usmash');
  const n = spawn(); run(n, 4, SHIELD); run(n, 1, SHIELD | 32); assert.equal(n.st, 'shield', 'ほかの必殺技は出ない');
});
test('近くの相手をつかむと、相手は動けなくなり目の前に固定される', () => {
  const s = held(RIGHT | JUMP | ATTACK); const [a, v] = s.fighters;
  assert.equal(a.st, 'hold'); assert.equal(v.st, 'held'); assert.equal(a.partner, 1); assert.equal(v.partner, 0); assert.equal(v.x, a.x + 800); assert.ok(s.events.length >= 0);
  const t = play(s, 10, 0, LEFT | JUMP | ATTACK); assert.equal(t.fighters[1].st, 'held'); assert.equal(t.fighters[1].x, v.x);
});
test('つかみはガードしている相手にも通る', () => { let s = play(duel(), 6, 0, SHIELD); s = play(s, 1, GRAB, SHIELD); s = play(s, GRABS.astral.stand.f1 + 1, 0, SHIELD); assert.equal(s.fighters[1].st, 'held'); });
test('届かない相手や回避中の相手はつかめない', () => {
  let s = play(duel(2500), 1, GRAB); s = play(s, 12); assert.equal(s.fighters[0].st, 'grab'); assert.equal(s.fighters[1].st, 'idle');
  let t = play(duel(), 1, GRAB, SHIELD | DOWN); t = play(t, 12); assert.notEqual(t.fighters[1].st, 'held');
});
test('つかんでいる間に攻撃で、つかみ攻撃（少しずつダメージ）', () => {
  let s = held(); s = play(s, 1, ATTACK); assert.equal(s.fighters[1].dmg, fresh(GRABS.astral.pummel)); s = play(s, 2, 0); s = play(s, 1, ATTACK); assert.equal(s.fighters[1].dmg, fresh(GRABS.astral.pummel), '連打には間隔がある');
  s = play(s, GRABS.astral.pummelGap, 0); s = play(s, 1, ATTACK); assert.equal(s.fighters[1].dmg, fresh(GRABS.astral.pummel) + Math.trunc(GRABS.astral.pummel * .91), '2 回目は使い古し'); assert.equal(s.fighters[1].st, 'held');
});
test('方向を入れると、その向きへ投げる（前・後ろ・上・下）', () => {
  // 方向を入れると投げの動きに入り、決まったフレーム（at）で相手が手を離れる
  const thrown = dir => { let s = held(); s = play(s, 8, 0); s = play(s, 1, dir); const id = s.fighters[0].dk.slice(1); assert.equal(s.fighters[0].st, 'throw'); assert.equal(s.fighters[1].st, 'held', '離すまではつかんだまま'); assert.equal(s.fighters[1].dmg, 0);
    s = play(s, THROWS.astral[id].at, 0); const v = s.fighters[1]; return {s, v}; };
  let r = thrown(RIGHT); assert.equal(r.v.dmg, fresh(THROWS.astral.f.dmg)); assert.ok(r.v.vx > 0 && r.v.vy > 0); assert.equal(r.s.fighters[0].st, 'throw'); assert.equal(r.v.partner, -1);
  r = thrown(LEFT); assert.equal(r.v.dmg, fresh(THROWS.astral.b.dmg)); assert.ok(r.v.vx < 0);
  r = thrown(UP); assert.equal(r.v.dmg, fresh(THROWS.astral.u.dmg)); assert.ok(r.v.vy > Math.abs(r.v.vx) * 3);
  r = thrown(DOWN); assert.equal(r.v.dmg, fresh(THROWS.astral.d.dmg)); assert.ok(r.v.vy > 0, '地面に叩きつけて浮かせる');
  const after = play(r.s, 60); assert.equal(after.fighters[0].st, 'idle');
  assert.deepEqual(['f', 'b', 'u', 'd'].map(k => ['astral', 'elfin'].every(c => THROWS[c][k].at < THROWS[c][k].total)), [true, true, true, true]);
});
test('投げの途中で攻撃されると、相手は放される', () => {
  let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}, {char: 'astral'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 900; s.fighters[2].x = -1100; s.fighters[2].face = 1;
  const p = (n, a = 0, b = 0, c = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b, c]); };
  p(1, GRAB); p(GRABS.astral.stand.f1 + 1); p(1, 0, 0, ATTACK); p(2); p(1, UP); assert.equal(s.fighters[0].st, 'throw'); p(4); assert.ok(s.fighters[0].dmg > 0); assert.notEqual(s.fighters[1].st, 'held'); assert.equal(s.fighters[1].partner, -1);
});
test('何もしないと時間切れで放す。相手の％が高いほど長くつかめる', () => {
  let s = held(); const lag = s.fighters[0].lag; s = play(s, lag + 2); assert.notEqual(s.fighters[1].st, 'held'); assert.notEqual(s.fighters[0].st, 'hold'); assert.equal(s.fighters[1].dmg, 0);
  let t = duel(); t.fighters[1].dmg = 800; t = play(t, 1, GRAB); t = play(t, GRABS.astral.stand.f1 + 1); assert.ok(t.fighters[0].lag > lag);
});
test('つかんでいる側が攻撃されると、相手は放される', () => {
  let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}, {char: 'astral'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 900; s.fighters[2].x = -1100; s.fighters[2].face = 1;
  const p = (n, a = 0, b = 0, c = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b, c]); };
  p(1, GRAB); p(GRABS.astral.stand.f1 + 1); assert.equal(s.fighters[1].st, 'held'); p(1, 0, 0, ATTACK); p(12); assert.ok(s.fighters[0].dmg > 0); assert.notEqual(s.fighters[1].st, 'held');
});
test('つかみ中の関係も状態の一部（コピーとハッシュ）', () => { const s = held(), c = clone(s); assert.equal(hash(c), hash(s)); c.fighters[1].partner = -1; assert.notEqual(hash(c), hash(s)); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); });
test('ジャンプの着地には硬直がある。急降下で着地すると少し長い', () => {
  const A = CHARS.astral, f = spawn(); run(f, A.jumpSquat + 1, JUMP); while (!f.ground) run(f, 1, 0); assert.equal(f.st, 'land'); assert.equal(f.lag, 4);
  run(f, 3, RIGHT | RUN); assert.equal(f.st, 'land', '硬直中は動けない'); assert.equal(f.vx, 0); run(f, 1, 0); assert.equal(f.st, 'idle');
  const g = spawn(); run(g, A.jumpSquat + 1, JUMP); while (g.vy > -20) run(g, 1, 0); run(g, 1, DOWN); while (!g.ground) run(g, 1, DOWN); assert.equal(g.lag, 4);
});
test('小ジャンプの着地は 2F。小ジャンプでも急降下や空中ジャンプをすると 4F', () => {
  const A = CHARS.astral, hop = () => { const f = spawn(); run(f, 1, JUMP); run(f, A.jumpSquat, 0); assert.equal(f.vy, A.shortV - A.gravity); return f; };
  const f = hop(); while (!f.ground) run(f, 1, 0); assert.equal(f.lag, 2); run(f, 1, 0); assert.equal(f.st, 'land'); run(f, 1, 0); assert.equal(f.st, 'idle');
  const g = hop(); while (g.vy > -20) run(g, 1, 0); run(g, 1, DOWN); while (!g.ground) run(g, 1, DOWN); assert.equal(g.lag, 4);
  const d = hop(); run(d, 6, 0); run(d, 1, JUMP); while (!d.ground) run(d, 1, 0); assert.equal(d.lag, 4);
  const w = hop(); while (!w.ground) run(w, 1, 0); run(w, 3, 0); run(w, A.jumpSquat + 1, JUMP); while (!w.ground) run(w, 1, 0); assert.equal(w.lag, 4, '次の大ジャンプには持ち越さない');
});
