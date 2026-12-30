// 原作（SP）の細かい決まり: 1on1 の 1.2 倍、小ジャンプ攻撃の 0.85 倍、攻撃の種類で変わるガード硬直
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
import {ATTACK, JUMP, SHIELD} from '../js/sim/input.js';
const mk = (duel = false) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}], duel}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: 900, face: -1}); return s; };
const hit = {dmg: 100, angle: 45, kb: 40, kbg: 80};
test('1on1: 受けるダメージだけ 1.2 倍。吹っ飛びとガードは変わらない', () => {
  const go = (d, shield) => { const s = mk(d), v = s.fighters[1]; v.dmg = 500; if (shield) { v.st = 'shield'; v.sh = 5000; } land(s, s.fighters[0], v, hit, 1000, 1, 0, 0); return v; };
  assert.equal(go(false).dmg, 600); assert.equal(go(true).dmg, 620); assert.equal(go(true).vx, go(false).vx); assert.equal(go(true).hitstun, go(false).hitstun); assert.equal(go(true, true).sh, go(false, true).sh);
});
test('小ジャンプから出した空中攻撃は 0.85 倍。大ジャンプなら等倍', () => {
  const go = full => { let s = mk(); s.fighters[1].x = 500; for (let i = 0; i < 60 && s.fighters[1].dmg === 0; i++) s = step(s, [i < (full ? 10 : 1) ? JUMP : i === 26 ? ATTACK : 0, 0]); return s.fighters[1].dmg; };
  const a = go(false); assert.ok(a > 0); let s = mk(); Object.assign(s.fighters[0], {y: 700, vy: -20, ground: false, plat: -2, st: 'air', sj: false}); s.fighters[1].x = 500; for (let i = 0; i < 40 && s.fighters[1].dmg === 0; i++) s = step(s, [i === 0 ? ATTACK : 0, 0]);
  assert.equal(a, Math.trunc(80 * Math.trunc(850 * 1.05) / 1000)); assert.equal(s.fighters[1].dmg, 84);
});
test('ガード硬直: 空中攻撃 0.33 倍、スマッシュ 0.725 倍、飛び道具 0.29 倍、ほかは等倍', () => {
  const go = (move, proj) => { const s = mk(), [a, v] = s.fighters; a.st = 'attack'; a.move = move; v.st = 'shield'; v.sh = 5000; land(s, a, v, {...hit, dmg: 150}, 1000, 1, 0, 0, proj); return v.hitstun; };
  assert.deepEqual([go('ftilt', false), go('fsmash', false), go('bair', false), go('', true)], [14, 10, 5, 5]);
});
