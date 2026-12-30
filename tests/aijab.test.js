import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Cpu} from '../js/app/ai.js';
import {createMatch, step} from '../js/sim/match.js';
import {ATTACK} from '../js/sim/input.js';
test('CPU は、弱が当たったら 4 段目まで出し切る', () => {
  for (const c of ['astral', 'elfin']) for (const lv of [7, 9]) {
    let s = createMatch({stage: 'altar', stocks: 3, players: [{char: c}, {char: 'astral'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: 1100, face: -1, dmg: 300});
    const cpu = new Cpu(lv, 5), seen = []; s = step(s, [ATTACK, 0]); for (let i = 0; i < 160; i++) { s = step(s, [i < 8 ? 0 : cpu.think(s, 0), 0]); const f = s.fighters[0]; if (f.st === 'attack' && f.hitIds.length && seen[seen.length - 1] !== f.move) seen.push(f.move); if (f.st !== 'attack') break; }
    assert.deepEqual(seen, ['jab1', 'jab2', 'jab3', 'jab4'], c + ' Lv' + lv); }
});
test('CPU は、弱が空振りしたら続きの段を出さない', () => {
  for (const c of ['astral', 'elfin']) for (let seed = 1; seed < 6; seed++) {
    let s = createMatch({stage: 'summit', stocks: 3, players: [{char: c}, {char: 'astral'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: 3000, face: -1});
    const cpu = new Cpu(9, seed); s = step(s, [ATTACK, 0]); for (let i = 0; i < 6; i++) cpu.press(ATTACK, 1, 5);
    for (let i = 0; i < 60 && s.fighters[0].st === 'attack'; i++) { s = step(s, [cpu.think(s, 0), 0]); assert.ok(!/^jab[234]/.test(s.fighters[0].move), c + ' ' + s.fighters[0].move); } }
});
