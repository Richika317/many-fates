import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Eyes} from '../js/view/eyes.js';
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
// dt=1/120 で n 秒ぶん進めて、毎回の値を集める
const film = (e, sec, o = {}) => { const out = []; for (let i = 0; i < sec * 120; i++) out.push({t: i / 120, ...e.step(1 / 120, o)}); return out; };
const blinks = L => { const r = []; let on = null; for (const q of L) { if (q.shut > .02 && !on) on = {a: q.t, top: q.t, m: 0}; if (on && q.shut > on.m + 1e-6) { on.m = q.shut; on.top = q.t; } if (on && q.shut <= .02) { r.push({...on, b: q.t}); on = null; } } return r; };
test('まばたきは途中の半目を通り、閉じるほうが開けるほうより速い', () => {
  const L = film(new Eyes(seq(.4, .9)), 12), B = blinks(L); assert.ok(B.length >= 2); assert.ok(L.filter(q => q.shut > .2 && q.shut < .8).length > 6, '半目のコマがある');
  for (const b of B) { assert.ok(b.m > .98); const last = L.filter(q => q.t >= b.a && q.t <= b.b && q.shut > .98).pop().t; assert.ok(b.top - b.a < b.b - last, `閉 ${b.top - b.a} 開 ${b.b - last}`); assert.ok(b.b - b.a < .45); }
});
test('まばたきの間は毎回ちがう', () => { let s = 7; const B = blinks(film(new Eyes(() => (s = s * 16807 % 2147483647) / 2147483647), 60)), g = B.slice(1).map((b, i) => b.a - B[i].b); assert.ok(B.length > 8 && B.length < 45, String(B.length)); assert.ok(Math.max(...g) > Math.min(...g) * 2.5); });
test('閉じると眉が下がり、長く閉じるほど大きい', () => { const e = new Eyes(() => .5), a = film(e, .5, {hold: true}).pop(); assert.ok(a.shut > .98 && a.brow > .006); const n = Math.max(...film(new Eyes(() => .5), 6).map(q => q.brow)); assert.ok(n > .002 && n < a.brow); });
test('長く閉じたあと、瞳は少し上から下りてくる', () => { const e = new Eyes(() => .5); film(e, .6, {hold: true}); const L = film(e, .8), half = L.find(q => q.shut < .5), end = L.pop(); assert.ok(half.gy < end.gy - .006, `${half.gy} → ${end.gy}`); });
test('下を見ると、まぶたも下がる', () => { const down = film(new Eyes(() => .5), .6, {look: 1}).pop(), up = film(new Eyes(() => .5), .6, {look: -1}).pop(); assert.ok(down.gy > .004 && up.gy < -.004); assert.ok(down.shut > .08 && up.shut < .02); });
test('視線が止まった直後だけ、瞳がゆれる', () => { const e = new Eyes(() => .5); film(e, .5); const L = film(e, .9, {look: 1}), v = (a, b) => { const q = L.filter(x => x.t > a && x.t < b).map(x => x.gy); return Math.max(...q) - Math.min(...q); }; assert.ok(v(.06, .2) > .0008); assert.ok(v(.6, .85) < .0003); });
