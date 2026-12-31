// 1 回押したボタンは 1 回だけ使う。どの場面から跳んでも、空中ジャンプまで勝手に出ない
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, stepMut} from '../js/sim/match.js';
const I = {hitlag: 0, move: '', t: 0, hitstun: 0, lag: 0, dk: '', inv: 0, vx: 0, vy: 0, ground: true, plat: -1, x: 0, y: 0, st: 'idle', jumps: 1, bt: 0, lastInp: 0, sh: 5000, charge: 0, hitIds: [], fr: 0, partner: -1}, J = 64, S = 128, R = 2, RUN = 8192;
const left = (set, seq, n = 34) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); for (let i = 0; i < 60; i++) stepMut(s, [0, 0]); Object.assign(s.fighters[0], I, set); Object.assign(s.fighters[1], I, {x: 5000}); let min = 9, up = false; for (let i = 0; i < n; i++) { stepMut(s, [seq(i), 0]); const f = s.fighters[0]; if (f.st === 'air') { up = true; min = Math.min(min, f.jumps); } } return up ? min : 'とばない'; };
test('ガード・切り返し・硬直のどこから、どの長さで押しても、空中ジャンプは残る', () => {
  for (let at = 1; at < 16; at++) for (const len of [1, 2, 4, 8]) { const on = i => i >= at && i < at + len;
    for (const hold of [true, false]) assert.equal(left({}, i => (i < (hold ? 99 : at) ? S : 0) | (on(i) ? J : 0)), 1, `ガード ${at} ${len} ${hold}`);
    const t = left({st: 'turn', face: -1, vx: -140}, i => R | RUN | (on(i) ? J : 0)); assert.equal(t, 1, `切り返し ${at} ${len}`); }
  for (const [n, set] of [['着地', {st: 'land', lag: 10}], ['ガード解除', {st: 'shieldoff', lag: 11}], ['受け身', {st: 'tech', dk: 'techS', lag: 26, t: 17}]]) for (let at = 2; at < 10; at++) assert.equal(left(set, i => i === at ? J : 0), 1, n + at);
});
test('ジャンプと攻撃の同時押し（小ジャンプ攻撃）は、いままでどおり出る', () => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); for (let i = 0; i < 60; i++) stepMut(s, [0, 0]); let mv = ''; for (let i = 0; i < 10; i++) { stepMut(s, [i < 2 ? J | 16 : 0, 0]); if (s.fighters[0].st === 'attack') mv = s.fighters[0].move; } assert.equal(mv, 'nair'); });
