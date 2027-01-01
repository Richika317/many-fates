// 刃を立てる角度の表が、技の長さに合っていて、急に回らず、終わりに戻ること
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bladeRoll} from '../js/view/hasuji.js';
import {MOVES} from '../js/sim/moves.js';
const IDS = ['dash', 'ftilt', 'utilt', 'dtilt', 'getupatk', 'downatk', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair'];
test('刃すじ: 1 コマに 50 度をこえて回らず、技の終わりには元の向きへ戻る', () => {
  for (const id of IDS) { const n = MOVES.astral[id].total; let top = 0; for (let t = 1; t <= n; t++) { const a = bladeRoll('astral', id, t), b = bladeRoll('astral', id, t - 1); assert.ok(Number.isFinite(a) && Math.abs(a) <= 160, id + t); assert.ok(Math.abs(a - b) <= 50, `${id} ${t}: ${b} → ${a}`); top = Math.max(top, Math.abs(a)); } assert.ok(top > 5, id); assert.ok(Math.abs(bladeRoll('astral', id, n)) <= 15, `${id} の終わり ${bladeRoll('astral', id, n)}`); }
});
test('刃すじ: 弱 4 段とエルフィンの杖は回さない', () => { for (const id of ['jab1', 'jab2', 'jab3', 'jab4']) for (let t = 0; t < 30; t++) assert.equal(bladeRoll('astral', id, t), 0); for (const id of IDS) assert.equal(bladeRoll('elfin', id, 9), 0); });
