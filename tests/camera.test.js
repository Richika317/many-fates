import {STAGES} from '../js/sim/stage.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FOV, follow} from '../js/view/camera.js';
const TV = Math.tan(FOV * Math.PI / 360), run = F => { const c = {ready: false}; for (let i = 0; i < 120; i++) follow(c, F, 1 / 60, 16 / 9); return c; };
test('カメラは、どこで戦っていても全員を画面の中（％表示より上）に収める', () => {
  for (const F of [[[0, 0], [900, 0]], [[-6000, 0], [6000, 3700]], [[2500, 3700], [3400, 3700]], [[-9000, -2000], [4000, 6000]], [[0, 0], [500, 6500]], [[-9000, 2000], [6000, 0]]]) {
    const f = F.map(([x, y]) => ({x, y, st: 'idle'})), c = run(f);
    for (const p of f) { const X = (p.x / 1000 - c.x) / (c.d * TV * 16 / 9), Y = y => (y - c.y) / (c.d * TV); assert.ok(Math.abs(X) < .9, `横 ${p.x} ${X}`); assert.ok(Y(p.y / 1000) > -.64, `足元 ${p.y} ${Y(p.y / 1000)}`); assert.ok(Y(p.y / 1000 + 1.8) < .9, '頭'); }
  }
});
test('離れたときは近づくときより速く引く。撃墜されて待っている人は追わない', () => {
  const near = [{x: 0, y: 0, st: 'idle'}, {x: 900, y: 0, st: 'idle'}], far = [{x: -6000, y: 0, st: 'idle'}, {x: 6000, y: 0, st: 'idle'}], a = run(near), b = run(far), d0 = a.d, d1 = b.d;
  for (let i = 0; i < 10; i++) { follow(a, far, 1 / 60, 16 / 9); follow(b, near, 1 / 60, 16 / 9); } assert.ok((a.d - d0) > 2 * (d1 - b.d));
  const c = run([{x: 0, y: 0, st: 'idle'}, {x: 90000, y: 0, st: 'dead'}]); assert.ok(Math.abs(c.x) < .1);
});
// 原作: 画面のふちはカメラの限界（cam）より外へ出ない。撃墜ラインはその外なので、消える瞬間は画面に映らない
test('撃墜ラインは、どこで誰が戦っていても画面の外', () => {
  for (const id of ['altar', 'summit']) { const B = STAGES[id].blast, C = STAGES[id].cam; for (const asp of [16 / 9, 2.16, 4 / 3]) for (const x of [-18500, -12000, 0, 9000, 18500]) for (const y of [-10000, 0, 6000, 13500]) for (const o of [[-6000, 0], [0, 3700], [6000, 0], [x, y]]) {
    const cam = {}, f = [{x, y, st: 'tumble'}, {x: o[0], y: o[1], st: 'idle'}]; for (let i = 0; i < 300; i++) follow(cam, f, 1 / 60, asp, false, -.6, C); const hw = cam.d * TV * asp, hh = cam.d * TV, at = [id, asp, x, y, o].join();
    assert.ok(cam.x + hw < B.x1 / 1000 - 3 && cam.x - hw > B.x0 / 1000 + 3, '横 ' + at); assert.ok(cam.y + hh < B.y1 / 1000 - 2.5, '上 ' + at); assert.ok(cam.y - hh > B.y0 / 1000 + 2.5, '下 ' + at); } }
});
