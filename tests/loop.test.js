import {test} from 'node:test';
import assert from 'node:assert/strict';
import {framesToRun, makeLoop} from '../js/app/loop.js';
test('1 フレームぶんの時間で 1 フレーム進む', () => assert.equal(framesToRun(16.7, 0).n, 1));
test('足りない時間は持ち越し、たまったら進む', () => { const a = framesToRun(10, 0); assert.equal(a.n, 0); assert.equal(a.carry, 10); assert.equal(framesToRun(10, a.carry).n, 1); });
test('裏に回して戻ったあとは最大 5 フレームだけ進め、残りは捨てる', () => assert.deepEqual(framesToRun(1000, 0), {n: 5, carry: 0}));
test('長く回しても進むフレーム数は 60fps からずれない', () => { let c = 0, n = 0; for (let i = 0; i < 1000; i++) { const r = framesToRun(1000 / 144, c); c = r.carry; n += r.n; } assert.ok(Math.abs(n - 1000 * 60 / 144) <= 1, 'n=' + n); });
test('ループは進めた回数だけ stepFn を呼び、毎回 renderFn を 1 回呼ぶ', () => {
  let t = 0, steps = 0, renders = 0; const loop = makeLoop({stepFn: () => steps++, renderFn: () => renders++, now: () => t});
  loop.tick(); t += 50; loop.tick(); assert.equal(steps, 3); assert.equal(renders, 2);
  t += 5000; loop.tick(); assert.equal(steps, 8, '一度に進めるのは 5 まで');
});
test('裏に回っている間は、1 回で 1 秒ぶんまで取り戻す', async () => { const {makeLoop: mk} = await import('../js/app/loop.js'); let t = 0, n = 0, d = 0; const l = mk({stepFn: () => n++, renderFn: () => d++, now: () => t}); l.run(); t = 1000; l.run(); assert.ok(n >= 59 && n <= 60, String(n)); t = 9000; l.run(); assert.ok(n <= 120); assert.equal(d, 0); });
