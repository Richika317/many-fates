import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Cpu} from '../js/app/ai.js';
import {createMatch, step} from '../js/sim/match.js';
test('弱い CPU も、すぐ隣の相手の前で何秒も棒立ちにならない', () => {
  for (const [lv, max] of [[3, 200], [5, 160]]) for (let seed = 1; seed <= 12; seed++) {
    let s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: 900, face: -1});
    const cpu = new Cpu(lv, seed); let i = 0; for (; i < 600; i++) { s = step(s, [cpu.think(s, 0), 0]); if (['attack', 'grab', 'hold'].includes(s.fighters[0].st)) break; } assert.ok(i < max, `Lv${lv} seed${seed}: ${i}`);
  }
});
