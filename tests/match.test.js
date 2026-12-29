import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STAGES} from '../js/sim/stage.js';
import {createMatch, step, result} from '../js/sim/match.js';
const mk = (stocks = 2, n = 2) => createMatch({stage: 'altar', stocks, players: Array.from({length: n}, (_, i) => ({char: i % 2 ? 'elfin' : 'astral'}))});
const play = (s, n) => { for (let i = 0; i < n; i++) s = step(s, s.fighters.map(() => 0)); return s; };
const out = f => { f.x = STAGES.altar.blast.x1 + 500; f.ground = false; f.plat = -2; f.st = 'air'; };
test('試合は初期位置・8分・指定のストックで始まる', () => {
  const s = mk(3);
  assert.equal(s.timer, 28800); assert.equal(s.frame, 0); assert.equal(s.over, false); assert.equal(result(s), null);
  assert.deepEqual(s.fighters.map(f => [f.x, f.y, f.stocks, f.char]), [[-3200, 0, 3, 'astral'], [3200, 0, 3, 'elfin']]);
  assert.equal(s.fighters[0].face, 1); assert.equal(s.fighters[1].face, -1);
  assert.equal(mk(2, 4).fighters.length, 4);
});
test('1 フレームごとに frame が増え timer が減る', () => { const s = play(mk(), 10); assert.equal(s.frame, 10); assert.equal(s.timer, 28790); });
test('撃墜ラインの外に出るとストックが 1 減り、％とゲージが 0 に戻る', () => {
  let s = mk(3); s.fighters[1].dmg = 900; s.fighters[1].gauge = 50; out(s.fighters[1]); s = play(s, 1);
  const f = s.fighters[1]; assert.equal(f.stocks, 2); assert.equal(f.dmg, 0); assert.equal(f.gauge, 0); assert.equal(f.st, 'dead');
  assert.ok(s.events.some(e => e.k === 'ko' && e.slot === 1)); assert.equal(result(s), null);
});
test('上下の撃墜ラインでも撃墜になる', () => {
  let s = mk(3); s.fighters[0].y = STAGES.altar.blast.y1 + 500; s.fighters[0].ground = false; s.fighters[0].st = 'tumble'; s.fighters[0].hitstun = 30; s = play(s, 1); assert.equal(s.fighters[0].stocks, 2);
  let t = mk(3); t.fighters[0].x = STAGES.altar.ground.x1 + 3000; t.fighters[0].y = STAGES.altar.blast.y0 + 100; t.fighters[0].ground = false; t.fighters[0].st = 'air'; t = play(t, 30); assert.equal(t.fighters[0].stocks, 2);
});
test('撃墜から 60 フレーム後に上から復帰し、120 フレーム無敵になる', () => {
  let s = mk(3); out(s.fighters[1]); s = play(s, 1); s = play(s, 59); assert.equal(s.fighters[1].st, 'dead');
  s = play(s, 1); const f = s.fighters[1];
  assert.notEqual(f.st, 'dead'); assert.equal(f.x, STAGES.altar.respawn.x); assert.ok(f.y > 5000); assert.equal(f.inv, 300); assert.equal(f.vx, 0);
  s = play(s, 300); assert.equal(s.fighters[1].ground, true); assert.equal(s.fighters[1].inv, 0);
});
test('2 ストックで 2 回撃墜すると相手の勝ちになる', () => {
  let s = mk(2); out(s.fighters[1]); s = play(s, 61); assert.equal(result(s), null);
  out(s.fighters[1]); s = play(s, 1);
  assert.equal(s.fighters[1].stocks, 0); assert.equal(s.over, true); assert.deepEqual(result(s), {type: 'win', slot: 0});
});
test('ストックが尽きた人は復帰しない', () => { let s = mk(2, 3); s.fighters[2].stocks = 1; out(s.fighters[2]); s = play(s, 200); assert.equal(s.fighters[2].st, 'dead'); assert.equal(s.over, false); });
test('同じフレームに全員が最後のストックを失うと引き分け', () => {
  let s = mk(2); for (const f of s.fighters) { f.stocks = 1; out(f); } s = play(s, 1);
  assert.deepEqual(result(s), {type: 'draw'});
});
test('時間切れはストックが多い人の勝ち', () => { let s = mk(3); s.timer = 1; s.fighters[0].stocks = 1; s.fighters[0].dmg = 0; s.fighters[1].dmg = 900; s = play(s, 1); assert.equal(s.timer, 0); assert.deepEqual(result(s), {type: 'win', slot: 1}); });
test('時間切れでストックが同じなら％が低い人の勝ち', () => { let s = mk(3); s.timer = 1; s.fighters[0].dmg = 300; s.fighters[1].dmg = 310; s = play(s, 1); assert.deepEqual(result(s), {type: 'win', slot: 0}); });
test('時間切れでストックも％も同じなら引き分け', () => { let s = mk(3); s.timer = 1; s = play(s, 1); assert.deepEqual(result(s), {type: 'draw'}); });
test('4 人で時間切れのとき、同率の上位が複数いれば引き分け、1 人なら勝ち', () => {
  let s = mk(3, 4); s.timer = 1; s.fighters[2].stocks = 1; s.fighters[3].stocks = 1; s = play(s, 1); assert.deepEqual(result(s), {type: 'draw'});
  let t = mk(3, 4); t.timer = 1; t.fighters[0].dmg = 500; t.fighters[1].dmg = 400; t.fighters[2].dmg = 100; t.fighters[3].dmg = 700; t = play(t, 1); assert.deepEqual(result(t), {type: 'win', slot: 2});
});
test('時間切れと最後の撃墜が同じフレームなら、撃墜による勝ちを優先する', () => {
  let s = mk(3); s.timer = 1; s.fighters[0].stocks = 1; s.fighters[1].stocks = 3; s.fighters[1].stocks = 1; s.fighters[0].dmg = 0; s.fighters[1].dmg = 900; out(s.fighters[0]); s = play(s, 1);
  assert.deepEqual(result(s), {type: 'win', slot: 1});
});
test('決着後は進めても状態が変わらない', () => {
  let s = mk(2); s.fighters[1].stocks = 1; out(s.fighters[1]); s = play(s, 1); const before = JSON.stringify({...s, events: []});
  s = play(s, 30); assert.equal(JSON.stringify({...s, events: []}), before);
});
test('塔の頂でも試合を始めて進められる', () => { let s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); s = play(s, 120); assert.equal(s.stageId, 'summit'); assert.equal(s.fighters[0].ground, true); });
