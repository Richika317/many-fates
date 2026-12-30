// 原作の決まり: 踏み台ジャンプ、画面外のダメージ、星になる撃墜
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, SCREEN, STAR_WAIT} from '../js/sim/match.js';
import {CHARS} from '../js/sim/chars.js';
import {STAGES} from '../js/sim/stage.js';
import {JUMP} from '../js/sim/input.js';
const mk = (a, b = {}, o = {}) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}], ...o}); Object.assign(s.fighters[0], a); Object.assign(s.fighters[1], {x: 0, face: -1}, b); return s; };
const AIR = {ground: false, plat: -2, st: 'air'}, top = CHARS.elfin.height;
test('踏み台ジャンプ: 頭の上でジャンプすると、空中ジャンプを使わずに跳び、地上の相手は固まる', () => {
  const s = step(mk({x: 100, y: top + 80, vy: -40, jumps: 1, ...AIR}), [JUMP, 0]), [a, v] = s.fighters; assert.ok(s.events.some(e => e.k === 'stomp')); assert.ok(a.vy > 120); assert.equal(a.jumps, 1); assert.equal(v.st, 'hitstun'); assert.equal(v.dmg, 0); assert.ok(v.hitstun > 15 && v.ground);
});
test('踏み台ジャンプ: 空中の相手は下へ落ちる。離れていれば、ふつうの空中ジャンプになる', () => {
  const s = step(mk({x: 100, y: 5000 + top + 80, vy: -40, ...AIR}, {y: 5000, vy: 0, ...AIR}), [JUMP, 0]); assert.equal(s.fighters[1].st, 'tumble'); assert.ok(s.fighters[1].vy < 0);
  const t = step(mk({x: 1500, y: top + 80, vy: -40, jumps: 1, ...AIR}), [JUMP, 0]); assert.equal(t.fighters[0].jumps, 0); assert.equal(t.fighters[1].st, 'idle');
});
test('画面の外にいると 1 秒ごとに 1％（1on1 は 1.2％）。150％ で止まる', () => {
  const go = (d, duel) => { let s = mk({x: 0}, {dmg: d}, {duel}); for (let i = 0; i < 60; i++) { Object.assign(s.fighters[1], {x: SCREEN.x + 800, y: 4000, vx: 0, vy: 0, ...AIR}); s = step(s, [0, 0]); } return s.fighters[1].dmg - d; };
  assert.equal(go(500, false), 10); assert.equal(go(500, true), 12); assert.equal(go(1500, true), 0);
});
test('上へ飛ばされた撃墜は、星になることがある（復活は約 2 秒後）。最後の 1 ストックは必ずその場で決着', () => {
  const up = {y: STAGES.summit.blast.y1 + 50, vy: 100, ground: false, plat: -2, st: 'tumble', hitstun: 50}; let star = 0, side = 0;
  for (let k = 0; k < 9; k++) { let s = mk({x: 4000}, {...up}); s.frame = k; s = step(s, [0, 0]); const f = s.fighters[1]; assert.equal(f.st, 'dead'); assert.equal(f.stocks, 2); if (f.star) { star++; let n = 0; while (s.fighters[1].st === 'dead' && n < 300) { s = step(s, [0, 0]); n++; } assert.equal(n, STAR_WAIT); } else side++; }
  assert.ok(star === 6 && side === 3, `${star} ${side}`);
  for (let k = 0; k < 3; k++) { let s = mk({x: 4000}, {...up, stocks: 1}); s.frame = k; s = step(s, [0, 0]); assert.equal(s.fighters[1].star, 0); assert.ok(s.over); }
});
