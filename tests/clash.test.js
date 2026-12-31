// 相殺: 地上のふつうの技どうし、技と飛び道具、飛び道具どうし（原作の Priority の決まり）
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {MOVES, PROJ} from '../js/sim/moves.js';
const mk = (a, b, gap, ca = 'astral', cb = 'astral') => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: ca}, {char: cb}]}); Object.assign(s.fighters[0], {x: 0, face: 1, ...a}); Object.assign(s.fighters[1], {x: gap, face: -1, ...b}); return s; };
const atk = (move, t, c = 'astral') => ({st: 'attack', move, t: MOVES[c][move].hits[0].f0 - 1 - t});
const go = (s, n) => { const ev = []; for (let i = 0; i < n; i++) { s = step(s, [0, 0]); ev.push(...s.events); } return [s, ev]; };
test('同じくらいの強さの地上技がぶつかると、どちらもダメージなしで弾かれ、同時に動ける', () => {
  const [s, ev] = go(mk(atk('ftilt', 0), atk('ftilt', 0), 2600), 3), [a, b] = s.fighters;
  assert.ok(ev.some(e => e.k === 'clash')); assert.deepEqual([a.dmg, b.dmg, a.st, b.st, a.dk, b.dk], [0, 0, 'land', 'land', 'clash', 'clash']); assert.equal(a.lag, Math.trunc((12.5 + 4) * 15 / 8)); assert.equal(a.lag, b.lag);
  const [e] = go(s, a.hitlag + a.lag + 2); assert.equal(e.fighters[0].st, 'idle'); assert.equal(e.fighters[1].st, 'idle');
});
test('ダメージの差が 9％ を超えると、強いほうだけが勝って技を続ける', () => {
  const [s, ev] = go(mk(atk('fsmash', -1), atk('ftilt', 0), 3300), 4), [a, b] = s.fighters; assert.ok(ev.some(e => e.k === 'clash')); assert.equal(a.st, 'attack'); assert.equal(b.dk, 'clash'); assert.equal(a.dmg, 0);
});
test('空中攻撃どうしは相殺しない（相打ちになる）', () => {
  const air = {ground: false, plat: -2, y: 3000}; const [, ev] = go(mk({...atk('nair', 0), ...air}, {...atk('nair', 0), ...air}, 1500), 4); assert.ok(!ev.some(e => e.k === 'clash')); assert.ok(ev.filter(e => e.k === 'hit').length === 2);
});
const shot = (s, kind, x, dir, owner) => { s.projs.push({id: ++s.pid, owner, kind, x, y: PROJ[kind].y, dir, t: 0, hit: [], pw: 1000, mv: '', rep: 100000}); return s; };
test('地上の技は飛び道具を打ち消せる。空中攻撃は打ち消して、そのまま続く', () => {
  const g = shot(mk(atk('ftilt', 0), {}, 6000), 'fire', 2700, -1, 1); const [s, ev] = go(g, 3); assert.ok(ev.some(e => e.k === 'clash')); assert.equal(s.projs.length, 0); assert.equal(s.fighters[0].dmg, 0); assert.equal(s.fighters[0].dk, 'clash');
  const f = shot(mk({...atk('fair', 0), ground: false, plat: -2, y: 400}, {}, 6000), 'ember', 2300, -1, 1); const [t] = go(f, 4); assert.equal(t.projs.length, 0); assert.equal(t.fighters[0].st, 'attack');
});
test('飛び道具どうしがぶつかると消える', () => { let s = mk({}, {}, 9000); s.fighters[0].x = -4000; shot(s, 'fire', -500, 1, 0); shot(s, 'fire', 600, -1, 1); const [t, ev] = go(s, 6); assert.equal(t.projs.length, 0); assert.ok(ev.some(e => e.k === 'clash')); });
