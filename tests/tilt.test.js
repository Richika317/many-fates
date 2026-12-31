// 盾を傾ける・空中回避の連発で距離が縮む
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, hash} from '../js/sim/match.js';
import {SHIELD, SPECIAL, LEFT, RIGHT, UP, DOWN, SOFT, JUMP, pack, unpack} from '../js/sim/input.js';
import {pokes, shieldAt, TILT} from '../js/sim/combat.js';
import {CHARS} from '../js/sim/chars.js';
import {Controls} from '../js/app/controls.js';
const start = () => { let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = -4000; s.fighters[1].x = 4000; return s; };
const run = (s, n, i) => { for (let k = 0; k < n; k++) s = step(s, [i, 0]); return s; };
test('SOFT は詰めても戻る', () => { assert.equal(unpack(pack({x: 1, y: 0, shield: true, soft: true})).soft, true); assert.equal(unpack(pack({x: 1, y: 0})).soft, false); });
for (const [name, bit] of [['必殺技を押しながら', SPECIAL], ['ゆっくり倒す', SOFT]]) test(`盾: ${name}なら、回避せずに盾が傾く`, () => {
  let s = run(start(), 10, SHIELD); s = run(s, 2, SHIELD | bit); s = run(s, 20, SHIELD | bit | RIGHT); const f = s.fighters[0]; assert.equal(f.st, 'shield'); assert.equal(f.gx, 1000); assert.equal(f.gy, 0);
  s = run(s, 20, SHIELD | bit | DOWN); assert.equal(s.fighters[0].st, 'shield'); assert.equal(s.fighters[0].gy, -1000); assert.equal(s.fighters[0].gx, 0);
  s = run(s, 20, SHIELD | bit | UP | LEFT); const g = s.fighters[0]; assert.ok(Math.abs(Math.hypot(g.gx, g.gy) - 1000) < 12, '斜めも同じ長さ'); });
test('盾: 必殺技を離しただけでは回避が出ない。はじくと出る', () => {
  let s = run(start(), 10, SHIELD); s = run(s, 2, SHIELD | SPECIAL); s = run(s, 6, SHIELD | SPECIAL | RIGHT); s = run(s, 5, SHIELD | RIGHT); assert.equal(s.fighters[0].st, 'shield');
  s = run(s, 2, SHIELD); s = run(s, 1, SHIELD | RIGHT); assert.equal(s.fighters[0].dk, 'rollF'); });
test('盾: ゆっくり倒したあとで、はじけば回避になる', () => { let s = run(start(), 10, SHIELD); s = run(s, 3, SHIELD | SOFT | RIGHT); s = run(s, 1, SHIELD | RIGHT); assert.equal(s.fighters[0].dk, 'rollF'); });
test('盾: 傾けたほうの、はみ出た所を守れる', () => {
  let s = run(start(), 10, SHIELD); s.fighters[0].sh = 1800; const h = CHARS.astral.height, f = s.fighters[0], y = f.y + 60; assert.ok(pokes(f, f.x, y, 60), '小さい盾では足に当たる');
  s = run(s, 20, SHIELD | SPECIAL | DOWN); assert.ok(!pokes(s.fighters[0], s.fighters[0].x, y, 60), '下へ傾けると守れる'); assert.ok(TILT > 100 && TILT < 200); assert.equal(shieldAt(s.fighters[0])[1], s.fighters[0].y + (h >> 1) - Math.trunc(h * TILT / 1000)); });
test('盾: 解くと傾きは戻り、指紋にも入る', () => { let s = run(start(), 10, SHIELD); s = run(s, 20, SHIELD | SPECIAL | RIGHT); const t = structuredClone(s); t.fighters[0].gx = 0; assert.notEqual(hash(s), hash(t)); s = run(s, 30, 0); s = run(s, 1, SHIELD); assert.equal(s.fighters[0].gx, 0); });
test('方向つき空中回避: 連発すると距離が 1 / .933 / .867 / .8 / .733 / .667 倍', () => {
  const go = stale => { let s = start(); const f = s.fighters[0]; f.ground = false; f.plat = -2; f.y = 9000; f.st = 'air'; f.stale = stale; f.staleT = 300; const x = f.x; s = run(s, 1, SHIELD | RIGHT); assert.equal(s.fighters[0].dk, 'airDir'); s = run(s, 16, 0); return s.fighters[0].x - x; };
  const d = [0, 1, 2, 3, 4, 5].map(go); [1, .933, .867, .8, .733, .667].forEach((k, i) => assert.ok(Math.abs(d[i] / d[0] - k) < .012, `${i} 回目 ${d[i] / d[0]}`)); });
const pad = (x, y, b = []) => ({index: 0, connected: true, axes: [x, y, 0, 0], buttons: Array.from({length: 16}, (_, i) => ({pressed: b.includes(i)}))});
const ctl = () => { const t = {addEventListener() {}}, c = new Controls(t); return c; };
const withPad = (seq, f) => { const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); let g = null; Object.defineProperty(globalThis, 'navigator', {value: {getGamepads: () => [g]}, configurable: true}); try { const c = ctl(); let out = 0; for (const [x, y, b] of seq) { g = pad(x, y, b); out = c.poll(2, [true, false])[0]; f && f(unpack(out)); } return unpack(out); } finally { if (old) Object.defineProperty(globalThis, 'navigator', old); } };
test('コントローラー: ゆっくり倒すと SOFT、はじくと SOFT ではない', () => {
  const slow = []; for (let i = 0; i <= 30; i++) slow.push([i / 34, 0]); assert.equal(withPad(slow).soft, true); assert.equal(withPad([[0, 0], [0, 0], [.6, 0], [1, 0], [1, 0]]).soft, false);
  const down = []; for (let i = 0; i <= 30; i++) down.push([0, i / 34]); assert.equal(withPad(down).soft, true); assert.equal(withPad([[0, 0], [0, .6], [0, 1]]).soft, false); });
test('コントローラー: ゆっくり倒せば歩く', () => { const slow = []; for (let i = 0; i <= 30; i++) slow.push([i / 34, 0]); assert.equal(withPad(slow).run, false); });
test('キーボード: 歩きのキーを押しながらなら SOFT', () => { const c = ctl(), K = c.profs[0].kb; c.down.add(K.walk); c.down.add(K.shield); c.down.add(K.right); assert.equal(unpack(c.poll(2, [true, false])[0]).soft, true); c.down.delete(K.walk); assert.equal(unpack(c.poll(2, [true, false])[0]).soft, true, '方向を離すまで続く'); c.down.delete(K.right); c.poll(2, [true, false]); c.down.add(K.right); assert.equal(unpack(c.poll(2, [true, false])[0]).soft, false); });
