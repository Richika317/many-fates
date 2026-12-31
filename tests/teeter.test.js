import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {RIGHT, LEFT, RUN, LV1, ATTACK} from '../js/sim/input.js';
import {STAGES} from '../js/sim/stage.js';
const X = STAGES.summit.ground.x1, mk = o => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: X - 600, face: 1}, o); s.fighters[1].x = 0; return s; };
const run = (s, inp, n) => { for (let i = 0; i < n; i++) s = step(s, [typeof inp === 'function' ? inp(i) : inp, 0]); return s; };
test('スティックを浅く倒した歩きでは崖から落ちず、端でよろける。離しても続く', () => {
  let s = run(mk(), RIGHT | LV1, 120), f = s.fighters[0]; assert.ok(f.ground); assert.equal(f.x, X); assert.equal(f.st, 'idle'); assert.equal(f.tt, 1); s = run(s, 0, 60); assert.equal(s.fighters[0].tt, 1);
});
test('深く倒した歩きと走りは、そのまま落ちる', () => { assert.equal(run(mk(), RIGHT, 60).fighters[0].ground, false); assert.equal(run(mk(), RIGHT | RUN, 30).fighters[0].ground, false); });
test('走って止まる滑りでは落ちず、端でよろける', () => { let s = mk({x: X - 2500}); for (let i = 0; i < 160; i++) s = step(s, [s.fighters[0].x < X - 200 && i < 90 && !s.go ? RIGHT | RUN : (s.go = 1, 0), 0]); const f = s.fighters[0]; assert.ok(f.ground); assert.equal(f.x, X); assert.equal(f.tt, 1); });
test('端に立っていても、歩いて来たのでなければよろけない。内向きでもよろけない', () => { assert.equal(run(mk({x: X - 50}), 0, 30).fighters[0].tt, 0); assert.equal(run(mk({x: X - 300}), i => i < 3 ? LEFT | LV1 : 0, 30).fighters[0].tt, 0); });
test('よろけている間も、攻撃や内向きの歩きはすぐ出せる', () => { const s = run(mk(), RIGHT | LV1, 120); assert.equal(run(s, ATTACK, 2).fighters[0].st, 'attack'); const b = run(s, LEFT | LV1, 6).fighters[0]; assert.equal(b.tt, 0); assert.ok(b.x < X); });
