// スマホの操作ボタン: 指の動きを、コントローラーと同じ入力に変える
import test from 'node:test';
import assert from 'node:assert/strict';
import {Fingers, cleanLayout, DEFAULT_LAYOUT, TOUCH_PROFILE} from '../js/app/touch.js';
import {Controls} from '../js/app/controls.js';
import {ATTACK, SPECIAL, JUMP, SHIELD, GRAB} from '../js/sim/input.js';
const mk = (face = 1) => { const t = {addEventListener() {}}, c = new Controls(t), f = new Fingers(); f.on = true; f.face = () => face; c.touch = f; return {c, f, poll: () => c.poll(2, 1)[0]}; };
test('ボタンを押すと、その操作だけが入る。離すと消える', () => {
  for (const [n, bit] of [['atk', ATTACK], ['spc', SPECIAL], ['jump', JUMP], ['shield', SHIELD], ['grab', GRAB]]) { const {f, poll} = mk(); poll(); f.down(1, n, 0, 0, 40); const a = poll(); assert.ok(a & bit, n); for (const q of [ATTACK, SPECIAL, JUMP, SHIELD, GRAB]) if (q !== bit) assert.equal(a & q, 0, n); f.up(1); poll(); assert.equal(poll() & bit, 0, n + ' を離した'); }
});
test('1 コマより短い押しも、取りこぼさない', () => { const {f, poll} = mk(); poll(); f.down(1, 'atk', 0, 0, 40); f.up(1); assert.ok(poll() & ATTACK); assert.equal(poll() & ATTACK, 0); });
test('左で動かしながら、右でボタンを押せる（2 本の指）', () => { const {f, c, poll} = mk(); poll(); f.down(1, 'stick', 100, 100, 60); f.move(1, 160, 100); f.down(2, 'atk', 0, 0, 40); const a = poll(); assert.ok(a & ATTACK); const g = f.read(); assert.ok(g.axes[0] > .9); f.up(2); assert.ok(f.read().axes[0] > .9, 'ボタンを離しても、スティックはそのまま'); });
const pad = (f, c) => c.padOf(f.read(), c.touchState, TOUCH_PROFILE);
test('素早く倒すとダッシュ、ゆっくり倒すと歩き', () => {
  const {c, f} = mk(); c.touchState = c.touchState || undefined; for (let i = 0; i < 10; i++) c.poll(2, 1); f.down(1, 'stick', 0, 0, 60); c.poll(2, 1); f.move(1, 60, 0); c.frame++; assert.equal(pad(f, c).run, true);
  const q = mk(); for (let i = 0; i < 10; i++) q.c.poll(2, 1); q.f.down(1, 'stick', 0, 0, 60); for (let k = 0; k <= 30; k++) { q.f.move(1, k, 0); q.c.poll(2, 1); } const r = pad(q.f, q.c); assert.equal(r.run, false); assert.equal(r.x, 1);
});
test('スティックを上にはじいても、ジャンプにならない（上必殺のじゃまになるため）', () => { const {c, f} = mk(); for (let i = 0; i < 10; i++) c.poll(2, 1); f.down(1, 'stick', 0, 0, 60); f.move(1, 0, -60); assert.equal(c.poll(2, 1)[0] & JUMP, 0); });
test('スマッシュ: 引いた向きに出る。引かなければ、スティックの向き、それも無ければ前', () => {
  let {f} = mk(); f.down(1, 'smash', 0, 0, 40); assert.deepEqual(f.read().axes.slice(2), [0, 0], '引くのを少し待つ'); f.move(1, 0, -30); assert.deepEqual(f.read().axes.slice(2), [0, -1]); f.move(1, 30, 0); assert.deepEqual(f.read().axes.slice(2), [0, -1], 'ためている間に向きは変わらない'); f.up(1); f.read(); assert.deepEqual(f.read().axes.slice(2), [0, 0]);
  f = mk().f; f.down(1, 'stick', 0, 0, 60); f.move(1, 0, 50); f.down(2, 'smash', 0, 0, 40); assert.deepEqual(f.read().axes.slice(2), [0, 1], 'スティックが下なら下');
  f = mk(-1).f; f.down(1, 'smash', 0, 0, 40); let a; for (let i = 0; i < 12; i++) a = f.read(); assert.deepEqual(a.axes.slice(2), [-1, 0], '左を向いていれば左');
  f = mk(-1).f; f.down(1, 'smash', 0, 0, 40); f.up(1); assert.deepEqual(f.read().axes.slice(2), [-1, 0], 'すぐ離しても出る'); assert.deepEqual(f.read().axes.slice(2), [0, 0]);
});
test('小ジャンプのボタンは、1 コマだけ押して離した事になる', () => { const {f, poll} = mk(); poll(); poll(); f.down(1, 'hop', 0, 0, 30); assert.ok(poll() & JUMP); assert.equal(poll() & JUMP, 0); });
test('指が画面から消えたら（電話が来たなど）、全部離した事になる', () => { const {f, poll} = mk(); f.down(1, 'stick', 0, 0, 60); f.move(1, 60, 0); f.down(2, 'shield', 0, 0, 40); poll(); f.clear(); poll(); const g = f.read(); assert.deepEqual(g.axes, [0, 0, 0, 0]); assert.ok(g.buttons.every(b => !b.pressed)); });
test('並べ方の保存: 画面の外や、おかしな値は直す。足りない物は最初の値', () => {
  const L = cleanLayout({op: 9, l: {atk: {x: -3, y: .5, s: 99}, stick: {x: 'a', y: .2, s: 1}}}); assert.equal(L.l.atk.x, 0); assert.equal(L.l.atk.y, .5); assert.ok(L.l.atk.s <= 2); assert.ok(L.op <= 1); assert.deepEqual(L.l.stick, DEFAULT_LAYOUT.l.stick); assert.deepEqual(L.p, DEFAULT_LAYOUT.p); assert.deepEqual(cleanLayout(null), DEFAULT_LAYOUT);
});
test('ボタンが出ていない時は、何も入らない', () => { const {f, poll} = mk(); f.on = false; f.down(1, 'atk', 0, 0, 40); assert.equal(poll() & ATTACK, 0); });
