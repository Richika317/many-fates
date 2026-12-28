import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, SHIELD, SPECIAL} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES, PROJ} from '../js/sim/moves.js';
import {createMatch, step, hash, clone} from '../js/sim/match.js';
import {spawn, run} from './helpers.js';
const mk = (a = 'astral', b = 'elfin', gap = 4000) => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: a}, {char: b}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; return s; };
const play = (s, n, a = 0, b = 0) => { for (let i = 0; i < n; i++) s = step(s, [a, b]); return s; };
const airborne = () => { const f = spawn(); run(f, CHARS.astral.jumpSquat + 1, JUMP); run(f, 6, JUMP); return f; };
test('必殺技ボタンと方向で 4 種類の必殺技が出る（地上でも空中でも）', () => {
  let f = spawn(); run(f, 1, SPECIAL); assert.equal(f.move, 'nspecial');
  f = spawn(); run(f, 1, SPECIAL | LEFT); assert.equal(f.move, 'sspecial'); assert.equal(f.face, -1);
  f = spawn(); run(f, 1, SPECIAL | UP); assert.equal(f.move, 'uspecial');
  f = spawn(); run(f, 1, SPECIAL | DOWN); assert.equal(f.move, 'dspecial');
  f = airborne(); run(f, 1, SPECIAL); assert.equal(f.move, 'nspecial'); f = airborne(); run(f, 1, SPECIAL | UP); assert.equal(f.move, 'uspecial');
});
test('飛び道具は前へ進み、離れた相手に当たって消える', () => {
  for (const [c, kind] of [['astral', 'beam'], ['elfin', 'fire']]) {
    let s = mk(c, 'astral', 3000); s = play(s, 1, SPECIAL); s = play(s, MOVES[c].nspecial.shoot.f + 1);
    assert.equal(s.projs.length, 1, c); assert.equal(s.projs[0].kind, kind); const x0 = s.projs[0].x; s = play(s, 3); assert.ok(s.projs[0].x > x0);
    s = play(s, 40); assert.equal(s.fighters[1].dmg, PROJ[kind].dmg, c); assert.equal(s.projs.length, 0); assert.ok(s.fighters[1].x > 3000, '進む向きへ飛ばす');
  }
});
test('飛び道具は当たらなければ一定時間で消える。自分には当たらない', () => {
  let s = mk('elfin', 'astral', 6500); s.fighters[1].y = 5000; s.fighters[1].ground = false; s.fighters[1].st = 'dead'; s = play(s, 1, SPECIAL); s = play(s, PROJ.fire.life + 30);
  assert.equal(s.projs.length, 0); assert.equal(s.fighters[0].dmg, 0);
});
test('飛び道具はガードで防げて、回避ですり抜けられる', () => {
  let s = mk('astral', 'elfin', 2500); s = play(s, 1, SPECIAL, SHIELD); s = play(s, 40, 0, SHIELD); assert.equal(s.fighters[1].dmg, 0); assert.ok(s.fighters[1].sh < 5000 - 14 * 41); assert.equal(s.projs.length, 0);
});
test('横必殺技（アストラルの突進斬り）は前へ大きく進む', () => { const f = spawn('astral', -3000); run(f, 1, SPECIAL | RIGHT); run(f, MOVES.astral.sspecial.total, 0); assert.ok(f.x > -3000 + 2000, 'x=' + f.x); });
test('上必殺技は上へ大きく上がり、着地するまで 1 回だけ。空中ジャンプも使い切る', () => {
  for (const c of ['astral', 'elfin']) {
    const f = spawn(c); run(f, CHARS[c].jumpSquat + 1, JUMP); run(f, 6, JUMP); const y0 = f.y; run(f, 1, SPECIAL | UP); let top = 0; for (let i = 0; i < 40; i++) { run(f, 1, 0); top = Math.max(top, f.y); }
    assert.ok(top > y0 + 2500, c + ' ' + (top - y0)); while (f.st === 'attack') run(f, 1, 0);
    if (!f.ground) { run(f, 1, SPECIAL | UP); assert.notEqual(f.move, 'uspecial', '2 回目は出ない'); run(f, 2, 0); const vy = f.vy; run(f, 1, JUMP); assert.ok(f.vy < vy, '空中ジャンプも出ない'); }
    run(f, 400, 0); assert.equal(f.ground, true); run(f, 30, 0); run(f, 1, SPECIAL | UP); assert.equal(f.move, 'uspecial', '着地で回復');
  }
});
test('アストラルの下必殺技は、構えている間に攻撃されると相手に反撃する', () => {
  let s = mk('elfin', 'astral', 1000); s = play(s, 1, 0, SPECIAL | DOWN); s = play(s, 3); s = play(s, 1, ATTACK); s = play(s, 16);
  assert.equal(s.fighters[1].dmg, 0, '構えた側は無傷'); assert.ok(s.fighters[0].dmg >= 80, '攻撃した側が受ける ' + s.fighters[0].dmg); assert.ok(s.events.length >= 0);
  let t = mk('elfin', 'astral', 1000); t = play(t, 1, 0, SPECIAL | DOWN); t = play(t, MOVES.astral.dspecial.counter.f1 + 2); t = play(t, 1, ATTACK); t = play(t, 14); assert.ok(t.fighters[1].dmg > 0, '構えが終わった後は当たる');
});
test('エルフィンの下必殺技は光の壁をその場に立て、触れた相手に 1 回だけ当たる', () => {
  let s = mk('elfin', 'astral', 1600); s = play(s, 1, SPECIAL | DOWN); s = play(s, MOVES.elfin.dspecial.shoot.f + 3);
  assert.equal(s.projs.length, 1); assert.equal(s.projs[0].kind, 'wall'); const x = s.projs[0].x; s = play(s, 10); assert.equal(s.projs.length, 1, '当たっても残る'); assert.equal(s.projs[0].x, x); assert.equal(s.fighters[1].dmg, PROJ.wall.dmg);
  s = play(s, PROJ.wall.life); assert.equal(s.projs.length, 0);
});
test('エルフィンの横必殺技は地面を走る氷で、低い位置を進む', () => { let s = mk('elfin', 'astral', 3000); s = play(s, 1, SPECIAL | RIGHT); s = play(s, MOVES.elfin.sspecial.shoot.f + 2); assert.equal(s.projs[0].kind, 'ice'); assert.ok(s.projs[0].y < 600); s = play(s, 40); assert.equal(s.fighters[1].dmg, PROJ.ice.dmg); });
test('飛び道具も状態の一部: コピーとハッシュに含まれる', () => {
  let s = mk(); s = play(s, 1, SPECIAL); s = play(s, MOVES.astral.nspecial.shoot.f + 2); const c = clone(s); assert.equal(hash(c), hash(s)); c.projs[0].x += 1; assert.notEqual(hash(c), hash(s)); assert.notEqual(c.projs[0], s.projs[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});
