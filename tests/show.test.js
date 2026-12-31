// 見せ方（本家の映像と比べて直した 6 つ）: 撃墜の見きわめ・煙の帯・残りストックの表示
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, stepMut, hash} from '../js/sim/match.js';
import {lethal} from '../js/view/lethal.js';
import {Smoke, band} from '../js/view/smoke.js';
import {scoreOf} from '../js/view/score.js';
import * as THREE from 'three';
const I = {st: 'idle', t: 0, move: '', hitlag: 0, hitstun: 0, lag: 0, vx: 0, vy: 0, ground: true, plat: -1, y: 0, inv: 0, partner: -1, charge: 0};
const hitWith = (id, dmg, x = 0) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], I, {x, face: 1, st: 'attack', move: id}); Object.assign(s.fighters[1], I, {x: x + 1500, face: -1, dmg}); for (let i = 0; i < 60; i++) { stepMut(s, [0, 0]); if (s.events.some(e => e.k === 'hit')) return s; } throw new Error('当たらない'); };
test('撃墜する一撃だけを見きわめる。対戦の状態は変えない', () => { const s = hitWith('fsmash', 1800), h = hash(s); assert.equal(lethal(s, 1), true); assert.equal(hash(s), h); assert.equal(lethal(hitWith('fsmash', 200), 1), false); assert.equal(lethal(hitWith('ftilt', 0), 1), false); });
test('見きわめは、本当に撃墜になるかと合っている', () => { let ok = 0, n = 0; for (let d = 0; d <= 2400; d += 200) for (const x of [-3000, 0, 3000]) { const s = hitWith('fsmash', d, x), say = lethal(s, 1); let ko = false; for (let i = 0; i < 90 && !ko; i++) { stepMut(s, [0, 0]); ko = s.events.some(e => e.k === 'ko'); if (s.fighters[1].st !== 'tumble' && !ko) break; } n++; if (say === ko) ok++; } assert.ok(ok / n > .9, `${ok}/${n}`); });
test('煙は、道すじに同じ間隔で、すき間なく重なる', () => { const S = {x: 0, y: 0, n: 0}, P = []; for (let i = 1; i <= 8; i++) band(S, i * .7, i * .3, (x, y, r) => P.push([x, y, r])); assert.ok(P.length > 20); for (let i = 1; i < P.length; i++) assert.ok(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < P[i][2] + P[i - 1][2] - .1, `${i} 番目に切れ目`); });
test('煙は 2 枚の絵だけで描き、時間がたつと全部消える', () => { const sc = new THREE.Scene(), s = new Smoke(sc); for (let i = 0; i < 50; i++) s.put(i * .2, 0, 0, .3, .5); assert.equal(sc.children.length, 2); assert.equal(s.live, 50); for (let i = 0; i < 60; i++) s.update(1 / 60); assert.equal(s.live, 0); assert.ok(sc.children.every(m => !m.visible)); });
test('残りストックの表示は、2 人の試合で、決着していないときだけ', () => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[1].stocks = 2; assert.deepEqual(scoreOf(s), [3, 2]); s.fighters[1].stocks = 0; assert.equal(scoreOf(s), null); assert.equal(scoreOf(createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}, {char: 'elfin'}]})), null); });
test('真横から見ると線になる振りにも、太さをつける。もともと太い所は変えない', async () => { const {fatten} = await import('../js/view/vfx.js'); const n = 12, mk = f => { const a = new Float32Array(n * 6), o = new Float32Array(n * 2).fill(1); for (let i = 0; i < n; i++) a.set(f(i), i * 6); return {n, a, o}; };
  const flat = mk(i => [i * .1, 1, 0, i * .2, 1, .5]); fatten(flat); for (let i = 1; i < n - 1; i++) assert.ok(Math.abs(flat.a[i * 6 + 1] - flat.a[i * 6 + 4]) > .2, `${i}`); const wide = mk(i => [i * .2, 0, 0, i * .2, 1, 0]), w0 = [...wide.a]; fatten(wide); assert.deepEqual([...wide.a], w0); });
