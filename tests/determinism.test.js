import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, clone, hash} from '../js/sim/match.js';
import {rng} from './helpers.js';
const N = 3600;
const mk = () => createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}, {char: 'elfin'}, {char: 'astral'}]});
// 種つきの擬似乱数で、4 人ぶんの入力を N フレーム作る（数フレームごとに変える）
const script = seed => { const r = rng(seed), cur = [0, 0, 0, 0], out = []; for (let i = 0; i < N; i++) { for (let p = 0; p < 4; p++) if (r() % 5 === 0) cur[p] = r() & 16383; out.push([...cur]); } return out; };
test('同じ入力を 2 回流すと、毎フレームのハッシュが一致する', () => {
  const inputs = script(11); let a = mk(), b = mk(); let hits = 0, kos = 0;
  for (let i = 0; i < N; i++) { a = step(a, inputs[i]); b = step(b, inputs[i]); assert.equal(hash(a), hash(b), 'frame ' + i); hits += a.events.filter(e => e.k === 'hit').length; kos += a.events.filter(e => e.k === 'ko').length; }
  assert.ok(hits > 5, '入力列の中で実際に攻撃が当たっていること hits=' + hits);
});
test('途中で 8 フレーム巻き戻して流し直しても、最終状態が一致する', () => {
  const inputs = script(23); let straight = mk(); for (let i = 0; i < N; i++) straight = step(straight, inputs[i]);
  let s = mk(); const hist = [];
  for (let i = 0; i < N; i++) {
    hist.push(clone(s)); s = step(s, inputs[i]);
    if (i % 60 === 59) { let r = hist[i - 7]; for (let j = i - 7; j <= i; j++) r = step(r, inputs[j]); assert.equal(hash(r), hash(s), 'frame ' + i); s = r; }
  }
  assert.equal(hash(s), hash(straight)); assert.equal(JSON.stringify(s), JSON.stringify(straight));
});
test('step は渡された状態を書き換えない', () => {
  const inputs = script(5); let s = mk(); for (let i = 0; i < 200; i++) s = step(s, inputs[i]);
  const before = JSON.stringify(s); const n = step(s, inputs[200]);
  assert.equal(JSON.stringify(s), before); assert.notEqual(n, s); assert.notEqual(n.fighters[0], s.fighters[0]);
});
test('状態が少しでも違えばハッシュが変わる', () => {
  const s = mk(), t = clone(s); t.fighters[2].x += 1; assert.notEqual(hash(s), hash(t));
  const u = clone(s); u.fighters[1].dmg += 1; assert.notEqual(hash(s), hash(u));
  assert.equal(hash(s), hash(clone(s))); assert.ok(Number.isInteger(hash(s)));
});
test('状態は JSON にしても変わらず、数値はすべて整数', () => {
  const inputs = script(31); let s = mk(); for (let i = 0; i < 1500; i++) s = step(s, inputs[i]);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  const walk = (v, path) => { if (typeof v === 'number') assert.ok(Number.isInteger(v), path + '=' + v); else if (v && typeof v === 'object') for (const k in v) walk(v[k], path + '.' + k); else assert.ok(['string', 'boolean'].includes(typeof v) || v === null, path + ' ' + typeof v); };
  walk(s, 's');
});
