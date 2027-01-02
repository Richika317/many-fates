import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SKINS, okSkin, free, settle, nextSkin, art, SWATCH, roll, any} from '../js/app/skins.js';
import {dyeRGB, dyed} from '../ra/iro.js';
import {CHARS} from '../js/sim/chars.js';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
test('色の番号: 変な値は 0 にもどす', () => { for (const v of [undefined, null, -1, 4, 1.5, '2', NaN, {}]) assert.equal(okSkin(v), 0); for (let i = 0; i < SKINS; i++) assert.equal(okSkin(i), i); });
test('同じキャラが 4 人いても、色は全員ちがう。先にいる人の色は変えない', () => { const P = [2, 2, 2, 2].map(skin => ({char: 'astral', skin})); settle(P); assert.equal(P[0].skin, 2); assert.equal(new Set(P.map(p => p.skin)).size, 4); });
test('ちがうキャラなら同じ番号でよい', () => { const P = [{char: 'astral', skin: 1}, {char: 'elfin', skin: 1}]; settle(P); assert.deepEqual(P.map(p => p.skin), [1, 1]); });
test('次の色: ほかの人が使っている色は飛ばす', () => { const P = [{char: 'astral', skin: 0}, {char: 'astral', skin: 1}, {char: 'elfin', skin: 2}]; assert.equal(nextSkin(P, 0), 2); assert.equal(nextSkin(P, 1), 2); assert.equal(free(P, 1, 0), false); assert.equal(free(P, 1, 3), true); });
test('絵の名前: 0 番は元の絵のまま。見本の色は全部ある', () => { assert.equal(art('fc', 'astral', 0), './img/fc_astral.webp'); assert.equal(art('cut', 'elfin', 2), './img/cut_elfin_2.webp'); for (const c of Object.keys(CHARS)) assert.equal(SWATCH[c].length, SKINS); });
test('0 番の色は元のまま。服だけ変わり、肌・髪・金具・白い布は変わらない', () => {
  for (const [c, keep, change] of [['astral', ['#ffe8e6', '#edebf0', '#bc9b71', '#fae4d0', '#d2d0dd'], ['#453c3d', '#2e262a', '#80162b', '#bd263e']], ['elfin', ['#ffe4dd', '#efeff2', '#b58963', '#cebdc0', '#d1d3e2', '#5f8a48'], ['#512f31', '#74464a', '#363144', '#2e314d', '#5a7559', '#345436']]]) {
    for (const h of [...keep, ...change]) assert.ok(same(dyeRGB(c, 0, hex(h)), hex(h)));
    for (let s = 1; s < SKINS; s++) { for (const h of keep) assert.ok(same(dyeRGB(c, s, hex(h)), hex(h)), `${c}${s} ${h}`); for (const h of change) { const o = dyeRGB(c, s, hex(h)); assert.ok(!same(o, hex(h)), `${c}${s} ${h}`); assert.ok(o.every(v => v >= 0 && v <= 1)); } }
  }
});
test('染めた布は、形・骨の付き方を分け合い、色だけ別に持つ。2 回目は作り直さない', () => {
  const g = new THREE.BufferGeometry(), c = new THREE.Color('#453c3d'); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array([0, 1, 2].flatMap(() => [c.r * 255, c.g * 255, c.b * 255, 200])), 4, true)); g.setIndex([0, 1, 2]);
  const d = dyed(g, 'astral', 1); assert.notEqual(d, g); assert.equal(d.attributes.position, g.attributes.position); assert.equal(d.index, g.index); assert.equal(d.attributes.color.getW(0), g.attributes.color.getW(0)); assert.equal(dyed(g, 'astral', 1), d); assert.equal(dyed(g, 'astral', 0), g); assert.equal(dyed(d, 'astral', 2), dyed(g, 'astral', 2)); assert.equal(dyed(d, 'astral', 0), g);
});
test('おまかせ: 始める時に決まる。色はほかの人と重ならず、おまかせの印は残る', () => {
  let n = 7; const r = () => (n = n * 16807 % 2147483647) / 2147483647, seen = new Set(); for (let k = 0; k < 40; k++) { const P = [{char: 'astral', skin: 0}, {char: 'astral', skin: 0, rnd: 1}, {char: 'elfin', skin: 1, rnd: 1}, {char: 'astral', skin: 0, rnd: 1}]; roll(P, Object.keys(CHARS), r); assert.deepEqual([P[0].char, P[0].skin, !!P[0].rnd], ['astral', 0, false]); assert.ok(P.slice(1).every(p => p.rnd)); assert.equal(new Set(P.map(p => p.char + p.skin)).size, 4); seen.add(P[1].char); } assert.equal(seen.size, 2);
});
test('おまかせの人の隠れたキャラは、ほかの人が選べる色をふさがない', () => { const P = [{char: 'astral', skin: 1, rnd: 1}, {char: 'astral', skin: 1}]; assert.equal(free(P, 1, 1), true); settle(P); assert.equal(P[1].skin, 1); });
test('おまかせのステージ: どれかに決まる', () => { assert.equal(any(['a', 'b'], () => 0), 'a'); assert.equal(any(['a', 'b'], () => .99), 'b'); });
