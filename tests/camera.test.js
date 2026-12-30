import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FOV, follow} from '../js/view/camera.js';
const TV = Math.tan(FOV * Math.PI / 360), run = F => { const c = {ready: false}; for (let i = 0; i < 120; i++) follow(c, F, 1 / 60, 16 / 9); return c; };
test('カメラは、どこで戦っていても全員を画面の中（％表示より上）に収める', () => {
  for (const F of [[[0, 0], [900, 0]], [[-6000, 0], [6000, 3700]], [[2500, 3700], [3400, 3700]], [[-9000, -2000], [4000, 6000]], [[0, 0], [500, 9000]], [[-12000, 2000], [6000, 0]]]) {
    const f = F.map(([x, y]) => ({x, y, st: 'idle'})), c = run(f);
    for (const p of f) { const X = (p.x / 1000 - c.x) / (c.d * TV * 16 / 9), Y = y => (y - c.y) / (c.d * TV); assert.ok(Math.abs(X) < .9, `横 ${p.x} ${X}`); assert.ok(Y(p.y / 1000) > -.64, `足元 ${p.y} ${Y(p.y / 1000)}`); assert.ok(Y(p.y / 1000 + 1.8) < .9, '頭'); }
  }
});
test('離れたときは近づくときより速く引く。撃墜されて待っている人は追わない', () => {
  const near = [{x: 0, y: 0, st: 'idle'}, {x: 900, y: 0, st: 'idle'}], far = [{x: -6000, y: 0, st: 'idle'}, {x: 6000, y: 0, st: 'idle'}], a = run(near), b = run(far), d0 = a.d, d1 = b.d;
  for (let i = 0; i < 10; i++) { follow(a, far, 1 / 60, 16 / 9); follow(b, near, 1 / 60, 16 / 9); } assert.ok((a.d - d0) > 2 * (d1 - b.d));
  const c = run([{x: 0, y: 0, st: 'idle'}, {x: 90000, y: 0, st: 'dead'}]); assert.ok(Math.abs(c.x) < .1);
});
