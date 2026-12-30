import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ahead, LEAD} from '../js/app/ahead.js';
import {Cpu} from '../js/app/ai.js';
import {createMatch, step} from '../js/sim/match.js';
const mk = () => createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]});
test('答えは、見た状態の LEAD コマ先のぶんとして返る。渡した状態は書きかえない', () => { const s = mk(), was = JSON.stringify(s), r = new Ahead(new Cpu(9, 1), 0).next(s); assert.equal(r.at, s.frame + LEAD); assert.equal(typeof r.inp, 'number'); assert.equal(JSON.stringify(s), was); });
test('もう送った入力を入れた「その時」を見て考える', () => {
  const seen = [], q = {think: s => { seen.push([s.frame, s.fighters[0].lastInp]); return seen.length; }}, a = new Ahead(q, 0); let s = mk(); const m = new Map();
  for (let i = 0; i < 6; i++) { const r = a.next(s); m.set(r.at, r.inp); s = step(s, [m.get(s.frame) || 0, 0]); }
  assert.deepEqual(seen.map(x => x[1]), [0, 0, 1, 2, 3, 4].map((v, i) => i < 1 ? 0 : i)); assert.deepEqual(seen.map(x => x[0] - seen[0][0]), [0, 1, 2, 3, 4, 5]);
});
test('裏で考える形でも、ちゃんと攻めて試合が終わる', () => { let s = createMatch({stage: 'altar', stocks: 1, players: [{char: 'astral'}, {char: 'elfin'}]}); const A = [0, 1].map(i => ({a: new Ahead(new Cpu(7, i + 3), i), m: new Map()})); for (let f = 0; f < 60 * 200 && !s.over; f++) s = step(s, A.map(q => { const r = q.a.next(s); q.m.set(r.at, r.inp); const v = q.m.get(s.frame) || 0; q.m.delete(s.frame); return v; })); assert.ok(s.over && s.res.type === 'win'); });
