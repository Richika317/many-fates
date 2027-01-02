import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, clone, hash, suddenDeath} from '../js/sim/match.js';
import {ATTACK, SPECIAL, GRAB, JUMP, QUIT} from '../js/sim/input.js';
import {Cpu} from '../js/app/ai.js';
const C = ['astral', 'elfin', 'astral', 'elfin'];
const mk = (teams = [0, 0, 1, 1], o = {}) => createMatch({stage: 'summit', stocks: 3, players: teams.map((team, i) => ({char: C[i], team})), ...o});
const close = s => { s.fighters.forEach((f, i) => { f.x = i < 2 ? i * 900 - 450 : 6000 + i * 200; f.face = i ? -1 : 1; }); return s; };
const run = (s, n, inp) => { for (let i = 0; i < n && !s.over; i++) s = step(s, typeof inp === 'function' ? inp(i, s) : inp); return s; };
const jab = i => [i % 20 === 2 ? ATTACK : 0, 0, 0, 0], grab = i => [i % 50 === 2 ? GRAB : 0, 0, 0, 0], fire = i => [i % 60 === 2 ? SPECIAL : 0, 0, 0, 0];
test('個人戦: 今までどおり全員が敵', () => { const s = createMatch({stage: 'summit', stocks: 3, players: C.map(char => ({char}))}); assert.deepEqual(s.fighters.map(f => f.team), [0, 1, 2, 3]); assert.ok(run(close(s), 60, jab).fighters[1].dmg > 0); });
test('味方への攻撃なし: 攻撃・つかみ・飛び道具・踏み台が味方をすり抜ける', () => { for (const f of [jab, grab, fire]) { const s = run(close(mk()), 130, f); assert.equal(s.fighters[1].dmg, 0); assert.equal(s.fighters[1].hitstun, 0); assert.ok(s.fighters.every(q => q.partner < 0)); } let s = close(mk()); Object.assign(s.fighters[0], {x: 450, y: 1700, ground: false, plat: -2, st: 'air', vy: -20, jumps: 0}); s = run(s, 20, i => [i % 2 ? JUMP : 0, 0, 0, 0]); assert.equal(s.fighters[1].st, 'idle'); });
test('味方への攻撃あり: 味方にも当たる。つかみもできる', () => { assert.ok(run(close(mk([0, 0, 1, 1], {ta: 1})), 60, jab).fighters[1].dmg > 0); let held = false; run(close(mk([0, 0, 1, 1], {ta: 1})), 60, (i, s) => { if (s.fighters[1].st === 'held') held = true; return grab(i); }); assert.ok(held); });
test('敵には、味方をはさんでいても当たる', () => { const s = close(mk([0, 0, 1, 1])); s.fighters[2].x = 500; s.fighters[1].x = 450; const e = run(s, 60, jab); assert.equal(e.fighters[1].dmg, 0); assert.ok(e.fighters[2].dmg > 0); });
const out = (s, ...L) => { for (const i of L) Object.assign(s.fighters[i], {stocks: 1, x: 90000, ground: false, plat: -2, st: 'air'}); return s; };
test('相手のチームが全員いなくなると勝ち。1 人残っていれば続く', () => { let s = step(out(mk(), 2), [0, 0, 0, 0]); assert.equal(s.over, false); s = step(out(s, 3), [0, 0, 0, 0]); assert.equal(s.over, true); assert.equal(s.res.type, 'win'); assert.equal(s.fighters[s.res.slot].team, 0); });
test('勝ったチームの代表は、残りストックの多い人', () => { const s = mk(); s.fighters[0].stocks = 1; const e = step(out(s, 2, 3), [0, 0, 0, 0]); assert.equal(e.res.slot, 1); });
test('時間切れ: チームの合計ストック → 合計％ → 同じならサドンデスで、そのチームの全員が戦う', () => {
  let s = mk(); s.timer = 1; s.fighters[0].stocks = 1; assert.equal(step(s, [0, 0, 0, 0]).fighters[step(s, [0, 0, 0, 0]).res.slot].team, 1);
  s = mk(); s.timer = 1; s.fighters[3].dmg = 10; assert.equal(s.fighters[step(s, [0, 0, 0, 0]).res.slot].team, 0);
  s = mk([0, 0, 1, 1], {ta: 1}); s.timer = 1; s.fighters[0].dmg = 100; s.fighters[3].dmg = 100; const e = step(s, [0, 0, 0, 0]); assert.equal(e.res.type, 'draw'); const n = suddenDeath(e); assert.deepEqual(n.fighters.map(f => [f.team, f.stocks, f.dmg]), [[0, 1, 3000], [0, 1, 3000], [1, 1, 3000], [1, 1, 3000]]); assert.equal(n.ta, 1);
  s = mk([0, 1, 2, 2]); s.timer = 1; s.fighters[2].stocks = 1; s.fighters[3].stocks = 1; assert.deepEqual(suddenDeath(step(s, [0, 0, 0, 0])).fighters.map(f => f.stocks), [1, 1, 0, 0]);
});
const AB = ATTACK | SPECIAL;
test('ストックを借りる: 無くなった人が攻撃＋必殺を押すと、2 つ以上持つ味方から 1 つもらって戻る', () => {
  let s = run(step(out(mk(), 0), [0, 0, 0, 0]), 90, [0, 0, 0, 0]); assert.equal(s.fighters[0].stocks, 0); assert.equal(run(s, 30, [ATTACK, 0, 0, 0]).fighters[0].stocks, 0);
  const t = run(s, 2, [AB, 0, 0, 0]); assert.equal(t.fighters[0].stocks, 1); assert.equal(t.fighters[1].stocks, 2); assert.equal(t.fighters[0].st, 'revive'); assert.equal(t.fighters[0].dmg, 0); assert.ok(step(s, [AB, 0, 0, 0]).events.some(e => e.k === 'share'));
  s.fighters[1].stocks = 1; assert.equal(run(s, 5, [AB, 0, 0, 0]).fighters[0].stocks, 0);
});
test('借りられない場合: 敵からは取れない・個人戦では無い・サドンデスでは無い・抜けた人は戻らない', () => {
  const f = createMatch({stage: 'summit', stocks: 3, players: C.map(char => ({char}))}); assert.equal(run(run(step(out(f, 0), [0, 0, 0, 0]), 90, [0, 0, 0, 0]), 3, [AB, 0, 0, 0]).fighters[0].stocks, 0);
  let s = run(step(mk(), [QUIT, 0, 0, 0]), 90, [QUIT, 0, 0, 0]); assert.equal(run(s, 20, i => [i % 2 ? QUIT | AB : QUIT, 0, 0, 0]).fighters[0].stocks, 0);
});
test('始まりの位置: 同じチームはとなりどうし', () => { const x = mk([0, 1, 0, 1]).fighters.map(f => [f.x, f.team]).sort((a, b) => a[0] - b[0]).map(q => q[1]); assert.deepEqual(x, [0, 0, 1, 1]); const s = mk([0, 1, 0, 1]); assert.ok(s.fighters.every(f => f.x < 0 === f.face > 0)); });
test('指紋と写し: チームと決まりも入る', () => { const a = mk(), b = clone(a); assert.equal(hash(a), hash(b)); b.ta = 1; assert.notEqual(hash(a), hash(b)); b.ta = 0; b.fighters[0].team = 1; assert.notEqual(hash(a), hash(b)); });
test('CPU のチーム戦: 味方をねらわず決着し、無くなった人は味方のストックを借りる', () => {
  for (let k = 0; k < 3; k++) { let s = mk([0, 0, 1, 1], {stocks: 3, time: 0}), n = 0; const c = C.map((_, i) => new Cpu(5, i * 9 + k + 1)); for (; n < 60000 && !s.over; n++) s = step(s, c.map((q, i) => q.think(s, i))); assert.equal(s.over, true, n + ' コマで決着しない'); assert.equal(s.res.type, 'win'); }
  let s = step(out(mk([0, 0, 1, 1], {time: 0}), 0), [0, 0, 0, 0]), share = 0; const c = C.map((_, i) => new Cpu(5, i + 1)); for (let n = 0; n < 200; n++) { s = step(s, c.map((q, i) => q.think(s, i))); share += s.events.filter(e => e.k === 'share').length; } assert.equal(share, 1); assert.equal(s.fighters[0].stocks, 1);
});
test('CPU の Lv.9 も、味方を敵と数えない', () => { const s = mk(); s.fighters.forEach((f, i) => { f.x = [-300, 300, 4000, 5000][i]; }); let t = s; const c = new Cpu(9, 3); for (let i = 0; i < 150; i++) t = step(t, [c.think(t, 0), 0, 0, 0]); assert.ok(t.fighters[0].x > 1500, '敵のほうへ行く ' + t.fighters[0].x); });
