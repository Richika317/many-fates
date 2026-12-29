import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, DOWN, JUMP, SHIELD, RUN} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES} from '../js/sim/moves.js';
import {DODGE, GUARD} from '../js/sim/fighter.js';
import {createMatch} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
import {spawn, run, altar} from './helpers.js';
const HIT = {dmg: 100, angle: 45, kb: 40, kbg: 80};
test('ガード: 押した瞬間に出る・最低 3F は出る・解除の隙は 11F', () => {
  assert.equal(GUARD.minHold, 3); assert.equal(GUARD.release, 11);
  const f = spawn(); run(f, 1, SHIELD); assert.equal(f.st, 'shield'); run(f, 2, 0); assert.equal(f.st, 'shield', '3F 目までは解けない'); run(f, 1, 0); assert.equal(f.st, 'shieldoff');
  run(f, 10, 0); assert.equal(f.st, 'shieldoff'); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('ガードからは 1F 目からジャンプで抜けられる', () => { const f = spawn(); run(f, 1, SHIELD); run(f, 1, SHIELD | JUMP); assert.equal(f.st, 'jumpsquat'); });
test('ジャストガード: ガードを解いて 1〜5F の間に受けると無傷で、すぐ動ける', () => {
  const mk = t => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); const [a, v] = s.fighters; v.st = 'shieldoff'; v.t = t; v.lag = GUARD.release; v.sh = 3000; land(s, a, v, HIT, 1000, 1, v.x, v.y + 1000); return {s, a, v}; };
  for (const t of [0, 4]) { const r = mk(t); assert.equal(r.v.dmg, 0); assert.equal(r.v.sh, 3000); assert.equal(r.v.st, 'idle'); assert.ok(r.a.hitlag > r.v.hitlag, '攻撃した側のほうが長く止まる'); assert.ok(r.s.events.some(e => e.k === 'parry')); }
  const late = mk(5); assert.equal(late.v.dmg, 100); assert.notEqual(late.v.st, 'idle');
});
test('ジャンプの踏み切りは 2 人とも 3F', () => { assert.equal(CHARS.astral.jumpSquat, 3); assert.equal(CHARS.elfin.jumpSquat, 3); });
test('空中回避の着地の隙: その場は 10F、方向つきは 11〜20F（着地が早いほど長い）', () => {
  const air = (inp, wait) => { const f = spawn('astral', 0, 0); f.ground = false; f.plat = -2; f.st = 'air'; f.y = wait; f.vy = -100; run(f, 1, inp); assert.equal(f.st, 'dodge'); while (!f.ground) run(f, 1, inp); return f.lag; };
  assert.equal(air(SHIELD, 600), 10);
  const early = air(SHIELD | DOWN, 400), lateLag = air(SHIELD | RIGHT, 150);
  assert.equal(early, 20); assert.ok(lateLag >= 11 && lateLag < 20, String(lateLag));
});
test('鎖の技（チェイン・アンカー）で着地したときの隙は 8F', () => { assert.equal(MOVES.astral.sspecial.landLag, 8); });
test('回避の発生と全体: その場 3F/25F、前後 4F/30F、その場の空中回避 3F/45F', () => {
  assert.deepEqual([DODGE.spot.i0, DODGE.spot.total, DODGE.rollF.i0, DODGE.rollF.total, DODGE.rollB.i0, DODGE.rollB.total, DODGE.air.i0, DODGE.air.total], [3, 25, 4, 30, 4, 30, 3, 45]);
  const f = spawn(); run(f, 1, SHIELD | DOWN); run(f, 24, 0); assert.equal(f.st, 'dodge'); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('走り出しの 10F はガードできない（最速で 11F 目）', () => {
  const f = spawn('astral', -3000); run(f, 9, RIGHT | RUN); assert.equal(f.st, 'dash'); run(f, 1, RIGHT | RUN | SHIELD); assert.equal(f.st, 'dash', '10F 目はまだ出ない');
  run(f, 1, RIGHT | RUN | SHIELD); assert.notEqual(f.st, 'dash'); assert.ok(f.st === 'shield' || f.st === 'dodge');
  const g = spawn('astral', -3000); run(g, 9, RIGHT | RUN); run(g, 1, LEFT | RUN); assert.equal(g.st, 'dash'); assert.equal(g.face, -1, '10F 以内は切り返せる');
  const h = spawn('astral', -3000); run(h, 11, RIGHT | RUN); run(h, 1, LEFT | RUN); assert.equal(h.st, 'turn');
});
test('台降り: 下を 2F 入れ続けて、3F 目からすり抜ける', () => {
  const p = altar.platforms[0], f = spawn('astral', (p.x0 + p.x1) / 2, p.y); f.plat = 0;
  run(f, 2, DOWN, altar); assert.equal(f.ground, true); run(f, 1, DOWN, altar); assert.equal(f.ground, false);
  const g = spawn('astral', (p.x0 + p.x1) / 2, p.y); g.plat = 0; run(g, 2, DOWN, altar); run(g, 5, 0, altar); assert.equal(g.ground, true, '2F で離すと降りない');
});
test('ガード硬直 = INT(ダメージ × 0.8 + 2)', () => {
  for (const [dmg, want] of [[100, 10], [135, 12], [30, 4], [220, 19], [900, 59]]) {   // 最大 59F
    const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.st = 'shield'; v.t = 9; v.sh = 99999;
    land(s, a, v, {dmg, angle: 45, kb: 40, kbg: 80}, 1000, 1, v.x, v.y + 1000); assert.equal(v.hitstun, want, dmg / 10 + '%');
  }
});
test('ヒットストップ = INT(ダメージ × 0.65 + 6)。当てた側も受けた側も同じだけ止まる', () => {
  for (const [dmg, want] of [[100, 12], [30, 7], [220, 20], [135, 14]]) {
    const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters;
    land(s, a, v, {dmg, angle: 45, kb: 40, kbg: 80}, 1000, 1, v.x, v.y + 1000); assert.equal(a.hitlag, want); assert.equal(v.hitlag, want);
  }
});
test('ヒットストップの補正: 技ごとの倍率（hl、％）と電撃（1.5 倍）', () => {
  const stop = h => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; land(s, a, v, {dmg: 100, angle: 45, kb: 40, kbg: 80, ...h}, 1000, 1, v.x, v.y + 1000); return a.hitlag; };
  assert.equal(stop({}), 12); assert.equal(stop({hl: 150}), 18); assert.equal(stop({elec: true}), 18); assert.equal(stop({hl: 50, elec: true}), 9);
});
test('ガードさせたときのヒットストップは、当てたときの 0.67 倍', () => {
  const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.st = 'shield'; v.t = 9;
  land(s, a, v, {dmg: 100, angle: 45, kb: 40, kbg: 80}, 1000, 1, v.x, v.y + 1000); assert.equal(a.hitlag, 8); assert.equal(v.hitlag, 8);
});
