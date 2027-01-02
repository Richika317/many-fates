// 重い時に、見た目に響かない物から順に軽くする
import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS, Pace, firstLevel} from '../js/view/quality.js';
test('ぼかす（細かさを下げる）のは、ほかを全部軽くした後', () => { const i = LEVELS.findIndex(l => l.q < 1); assert.ok(i >= 3); for (const k of ['bump', 'extra', 'full']) assert.equal(LEVELS[i][k], false, k); for (let n = 1; n < LEVELS.length; n++) assert.ok(LEVELS[n].q <= LEVELS[n - 1].q); assert.ok(LEVELS.at(-1).q >= .5); });
test('一瞬の引っかかりでは下げない。ずっと遅い時だけ 1 段ずつ下げる', () => {
  const p = new Pace(0); for (let i = 0; i < 600; i++) assert.equal(p.tick(i % 60 === 0 ? .1 : 1 / 60), false); let n = 0; for (let i = 0; i < 100; i++) if (p.tick(1 / 30)) n++; assert.equal(n, 1); assert.equal(p.level, 1); for (let i = 0; i < 5000; i++) p.tick(1 / 20); assert.equal(p.level, LEVELS.length - 1);
});
test('速さを数字で出せる', () => { const p = new Pace(0); for (let i = 0; i < 400; i++) p.tick(1 / 30); assert.ok(Math.abs(p.fps() - 30) < 2); });
test('スマホは、最初から軽い段で始める。画面のぼかしからは始めない', () => { assert.equal(firstLevel(false), 0); const l = LEVELS[firstLevel(true)]; assert.equal(l.q, 1); assert.equal(l.full, false); });
