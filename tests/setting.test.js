// 試合の決まり: ストック 1〜5、制限時間 3・5・8 分・なし
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step, MATCH_FRAMES, NO_LIMIT, okTime, okStocks} from '../js/sim/match.js';
import {clock} from '../js/view/hud.js';
const P = [{char: 'astral'}, {char: 'elfin'}];
test('制限時間を選べる。何も指定しなければ 8 分', () => {
  assert.equal(createMatch({stage: 'altar', stocks: 3, players: P}).timer, MATCH_FRAMES);
  assert.equal(createMatch({stage: 'altar', stocks: 3, time: 3, players: P}).timer, 3 * 3600);
});
test('時間なし: 時計は減らず、時間切れにならない', () => {
  let s = createMatch({stage: 'altar', stocks: 5, time: 0, players: P}); assert.equal(s.timer, NO_LIMIT);
  for (let i = 0; i < 300; i++) s = step(s, [0, 0]);
  assert.equal(s.timer, NO_LIMIT); assert.equal(s.over, false); assert.equal(clock(s.timer), '');
});
test('おかしな値は、決まった範囲に直す', () => {
  assert.deepEqual([0, 1, 5, 6, 'x', null].map(okStocks), [3, 1, 5, 3, 3, 3]);
  assert.deepEqual([0, 3, 5, 8, 4, -1, 'x'].map(okTime), [0, 3, 5, 8, 8, 8, 8]);
});
