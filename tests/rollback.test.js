// 巻き戻し方式の通信対戦: 遅れ・ばらつき・取りこぼしがあっても、全員が同じ試合になる
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, hash} from '../js/sim/match.js';
import {QUIT} from '../js/sim/input.js';
import {Rollback} from '../js/net/rollback.js';
const rnd = seed => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const BITS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 131072];
const mash = seed => { const r = rnd(seed); let i = 0, n = 0; return () => { if (n-- <= 0) { n = 2 + r() * 14 | 0; i = 0; for (const b of BITS) if (r() < .16) i |= b; } return i; }; };
const game = n => createMatch({stage: 'altar', stocks: 3, players: Array.from({length: n}, (_, i) => ({char: i % 2 ? 'elfin' : 'astral'})), duel: n === 2});
// n 人をつなぎ、frames コマまで進める。lag・jit: 届くまでのコマ数とばらつき、loss: 取りこぼしの割合
function net(n, frames, {lag = 4, jit = 3, loss = .1, delay = 2} = {}) {
  const r = rnd(77 + n + lag), P = Array.from({length: n}, (_, i) => ({s: new Rollback({state: game(n), step, slots: n, mine: i, delay}), in: mash(i + 5), hashes: [], ack: Array(n).fill(0), wait: 0, back: 0, plays: []})), wire = [];
  let T = 0; while (P.some(p => p.s.done < frames) && T < frames * 6) { T++;
    for (let i = wire.length - 1; i >= 0; i--) if (wire[i].at <= T) { const m = wire.splice(i, 1)[0]; P[m.to].s.receive(m.from, m.f, m.v); P[m.to].ack[m.from] = Math.max(P[m.to].ack[m.from], m.a); }
    P.forEach((p, i) => { if (p.next === undefined) p.next = p.in(); if (p.s.advance(p.next)) p.next = undefined; else p.wait++; p.back = Math.max(p.back, p.s.back); const t = p.s.take(); for (const s of t.final) p.hashes.push(hash(s)); p.plays.push(...t.plays);
      for (let j = 0; j < n; j++) if (j !== i && r() > loss) wire.push({at: T + lag + (r() * jit | 0), to: j, from: i, f: p.ack[j], v: p.s.inputs[i].slice(p.ack[j]), a: p.s.have(j)}); }); }
  return {P, T};
}
for (const [name, n, o] of [['2人・ふつうの回線', 2, {}], ['2人・遅い回線', 2, {lag: 12, jit: 6, loss: .2}], ['3人', 3, {lag: 6}], ['4人・取りこぼし多め', 4, {lag: 5, loss: .35}]]) test(`通信対戦: ${name}でも、全員の試合が同じ`, () => {
  const {P, T} = net(n, 900, o); for (const p of P) assert.ok(p.hashes.length >= 900, '進まなくなった'); assert.ok(P.some(p => p.back > 0), '巻き戻しが起きていない');
  for (const p of P) assert.deepEqual(p.hashes.slice(0, 900), P[0].hashes.slice(0, 900));
  let s = game(n); const all = P.map(p => p.s.inputs); for (let f = 0; f < 900; f++) { s = step(s, all[0].map(L => L[f])); if (hash(s) !== P[0].hashes[f]) assert.fail('1 台で計算した試合と、' + f + ' コマ目で違う'); }
  if (!o.lag || o.lag < 8) assert.ok(T < 1000, `待ちが多すぎる: ${T}`); });
test('通信対戦: 相手の入力が止まったら、決めたコマ数だけ進んで待つ', () => { const s = new Rollback({state: game(2), step, slots: 2, mine: 0, delay: 2, max: 8}); let n = 0; while (s.advance(0) && n < 50) n++; assert.equal(n, 10); s.receive(1, 2, [0, 0, 0]); assert.ok(s.advance(0)); });
test('通信対戦: 同じ出来事は二度見せない', () => { const {P} = net(2, 900, {lag: 6}); let s = game(2), real = 0; for (let f = 0; f < 900; f++) { s = step(s, P[0].s.inputs.map(L => L[f])); real += s.events.filter(e => e.k === 'hit').length; } for (const p of P) { const n = p.plays.filter(q => q.e.k === 'hit' && q.state.frame <= 900).length; assert.ok(n >= real && n <= real * 1.35 + 2, `本当は ${real} 回、見せたのは ${n} 回`); } });
test('通信対戦: おかしな入力が届いても壊れない', () => { const s = new Rollback({state: game(2), step, slots: 2, mine: 0}); s.receive(9, 0, [1]); s.receive(1, -4, [1]); s.receive(1, 1e9, [1]); s.receive(1, 2, 'x'); s.receive(1, 2, [null, 'a', 1.5]); assert.deepEqual(s.inputs[1].slice(2), [0, 0, 1]); });
test('QUIT: 抜けた人は、残りストックに関係なく負けになる', () => { let s = game(2); s = step(s, [0, QUIT]); assert.equal(s.fighters[1].stocks, 0); assert.ok(s.over); assert.deepEqual(s.res, {type: 'win', slot: 0}); let q = game(3); q = step(q, [0, QUIT, 0]); assert.equal(q.over, false); for (let i = 0; i < 300; i++) q = step(q, [0, QUIT, 0]); assert.equal(q.fighters[1].stocks, 0); assert.equal(q.fighters[1].st, 'dead'); });
