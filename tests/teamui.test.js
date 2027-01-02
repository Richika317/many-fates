import test from 'node:test';
import assert from 'node:assert/strict';
import {share, split, paint, teamName, okTeam} from '../js/app/team.js';
import {SLOT_COLOR} from '../js/view/fighterview.js';
test('チーム分け: 決めていなければ前半と後半。1 つに固まっていたら分ける', () => { const t = L => share(L.map(team => ({team}))).map(p => p.team); assert.deepEqual(t([undefined, undefined, undefined, undefined]), [0, 0, 1, 1]); assert.deepEqual(t([undefined, undefined, undefined]), [0, 0, 1]); assert.deepEqual(t([1, 1, 1, 1]), [1, 1, 0, 0]); assert.deepEqual(t([2, 0, 2, 3]), [2, 0, 2, 3]); assert.equal(split([{team: 1}, {team: 1}]), false); });
test('色: チーム戦ではチームの色、もどすと枠の色', () => { const base = [...SLOT_COLOR]; paint([{team: 1}, {team: 1}, {team: 3}], true); assert.deepEqual(SLOT_COLOR, [base[1], base[1], base[3], base[3]]); paint([], false); assert.deepEqual(SLOT_COLOR, base); assert.equal(teamName(3), '緑チーム'); assert.equal(okTeam(7), 0); });
