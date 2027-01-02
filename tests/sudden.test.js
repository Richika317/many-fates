import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, clone, hash, suddenDeath, NO_LIMIT, lastSecond} from '../js/sim/match.js';
import {SD, blastOf, viewOf} from '../js/sim/arena.js';
import {STAGES} from '../js/sim/stage.js';
import {SHIELD} from '../js/sim/input.js';
import {Cpu} from '../js/app/ai.js';
const mk = (stage = 'altar', n = 2) => { const s = createMatch({stage, stocks: 1, players: Array.from({length: n}, (_, i) => ({char: i % 2 ? 'elfin' : 'astral'})), duel: n === 2, time: 3}); s.timer = 1; const t = step(s, Array(n).fill(0)); return suddenDeath(t); };
const run = (s, n, inp = [0, 0]) => { for (let i = 0; i < n && !s.over; i++) s = step(s, inp); return s; };
test('サドンデス: 時間切れは無い。ふつうの試合の撃墜ラインは変わらない', () => { const s = mk(); assert.equal(s.timer, NO_LIMIT); assert.equal(s.sd, 1); const m = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); assert.equal(m.sd, 0); m.frame = 99999; assert.deepEqual(blastOf(m), STAGES.altar.blast); });
test('撃墜ラインは、だんだん中央へ迫り、決まった広さで止まる。台の中央は最後まで残る', () => {
  for (const id of ['altar', 'summit']) { const s = mk(id); let w = 1e9; for (let t = 0; t <= SD.shrink + 600; t += 30) { s.frame = t; const b = blastOf(s), v = viewOf(s); assert.ok(b.x1 - b.x0 <= w); w = b.x1 - b.x0; assert.ok(v.w <= b.x1 && v.w > 3000); } assert.equal(w, SD.end.x * 2); const b = blastOf(s); assert.ok(b.x1 > 3400 && b.y1 > STAGES[id].spawns[0].y + 3700 && b.y0 < -1800); }
});
test('せまくなった撃墜ラインの外に立っていると撃墜される', () => { let s = mk(); s.fighters[1].x = 6000; s = run(s, 300); assert.equal(s.over, false); s = run(s, SD.shrink); assert.equal(s.over, true); assert.equal(s.res.slot, 0); });
test('せまくなりきって 14 秒たつと、光の玉が降り、当たると撃墜。最後は必ず決着する', () => {
  let s = mk(); const at = SD.shrink + SD.wait; for (let i = 0; i < at; i++) { assert.equal(s.orbs.length, 0); s = step(s, [0, 0]); } assert.equal(s.over, false); let seen = 0, boom = 0; for (let i = 0; i < 6000 && !s.over; i++) { s = step(s, [0, 0]); seen = Math.max(seen, s.orbs.length); boom += s.events.filter(e => e.k === 'orb').length; for (const o of s.orbs) assert.ok(Math.abs(o.x) <= SD.end.x); } assert.ok(seen > 0 && boom > 0); assert.equal(s.over, true);
});
test('光の玉は、ガードと無敵で防げる', () => { let s = mk(); s.frame = 500; s.orbs = [{id: 1, x: s.fighters[0].x, y: 2600, vy: -100}]; const g = structuredClone(s); s.fighters[0].inv = 200; s = run(s, 60); assert.equal(s.fighters[0].dmg, 3000); const t = run(g, 60, [SHIELD, 0]); assert.equal(t.fighters[0].dmg, 3000); assert.ok(t.fighters[0].sh < 4500 - 15 * 30); });
test('巻き戻し: 写しは元と混ざらず、指紋は玉の場所で変わる。同じ状態からは同じ結果', () => { let s = run(mk(), SD.shrink + SD.wait + 20); assert.ok(s.orbs.length); const c = clone(s); assert.equal(hash(c), hash(s)); c.orbs[0].x += 1; assert.notEqual(hash(c), hash(s)); assert.equal(hash(run(s, 200)), hash(run(clone(s), 200))); });
test('CPU は、迫る撃墜ラインから中央へ逃げる。自滅で終わらない', () => {
  let self = 0, end = 0; for (let k = 0; k < 8; k++) { let s = mk(k % 2 ? 'summit' : 'altar'); const c = [new Cpu(3 + k % 4 * 2, k * 7 + 1), new Cpu(3 + k % 4 * 2, k * 7 + 2)]; for (const f of s.fighters) { f.dmg = 0; f.x = f.slot ? 5600 : -5600; } let prev = s; for (let i = 0; i < SD.shrink + 200 && !s.over; i++) { prev = s; s = step(s, c.map((q, n) => q.think(s, n))); } if (s.over) { end++; const v = prev.fighters.find(f => s.fighters[f.slot].stocks === 0); if (v && !/hitstun|tumble|held|frozen/.test(v.st)) self++; } } assert.ok(self <= 1, `自滅 ${self}`);
});
test('終了 5 秒前の数字: 5・4・3・2・1 が 1 秒ずつ。決着後と、時間制限なしでは出ない', () => { let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}], duel: true, time: 3}); s.timer = 361; const seen = []; for (let i = 0; i < 400 && !s.over; i++) { s = step(s, [0, 0]); const n = lastSecond(s); if (n) seen.push(n); } assert.deepEqual([...new Set(seen)], [5, 4, 3, 2, 1]); for (const k of [5, 4, 3, 2, 1]) assert.ok(Math.abs(seen.filter(x => x === k).length - 60) <= 1); assert.equal(lastSecond(s), 0); assert.equal(lastSecond(mk()), 0); });
