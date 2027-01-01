import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, SHIELD, RUN, C_UP, GRAB} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {LEDGE} from '../js/sim/fighter.js';
import {createMatch, step, clone, hash} from '../js/sim/match.js';
import {spawn, run, altar} from './helpers.js';
const G = altar.ground, CH = ['astral', 'elfin'];
const on = (char, x = 0) => spawn(char, x);
const ready = char => { const f = on(char); Object.assign(f, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0, lgT: 0, inv: 0}); run(f, 1 + LEDGE.lock, 0); assert.equal(f.st, 'ledge'); return f; };
test('走り出しの 10F の間でも、必殺技は 4 種類とも出る', () => {
  for (const c of CH) for (const [inp, id, face] of [[RIGHT | RUN | SPECIAL, 'sspecial', 1], [LEFT | SPECIAL, 'sspecial', -1], [SPECIAL, 'nspecial', 1], [DOWN | SPECIAL, 'dspecial', 1], [UP | SPECIAL, 'uspecial', 1]])
    for (let n = 1; n < 10; n++) { const f = on(c, -3000); run(f, n, RIGHT | RUN); assert.equal(f.st, 'dash'); run(f, 1, inp); assert.equal(f.st, 'attack', c + ' ' + id + ' ' + n); assert.equal(f.move, id); assert.equal(f.face, face); }
});
test('踏み切りの間に上必殺技を入れると、跳ばずに地上から出る', () => {
  for (const c of CH) for (const n of [0, 1]) { const f = on(c); run(f, 1, JUMP); run(f, n, JUMP); assert.equal(f.st, 'jumpsquat'); run(f, 1, JUMP | UP | SPECIAL); assert.equal(f.st, 'attack'); assert.equal(f.move, 'uspecial'); assert.equal(f.ground, true); assert.equal(f.y, 0); assert.equal(f.bt, 0); }
});
test('ガードからのジャンプの踏み切りも、上必殺技で打ち切れる', () => { const f = on('astral'); run(f, 5, SHIELD); run(f, 1, SHIELD | JUMP); assert.equal(f.st, 'jumpsquat'); run(f, 1, UP | SPECIAL); assert.equal(f.move, 'uspecial'); });
test('スティックの上はじきで跳んだ踏み切りの間に攻撃を押すと、上スマッシュが地上で出る', () => {
  for (const c of CH) for (const gap of [0, 1]) { const f = on(c); if (gap) run(f, 1, UP); run(f, 1, UP | JUMP); assert.equal(f.st, 'jumpsquat'); run(f, 1, UP | JUMP | ATTACK); assert.equal(f.st, 'attack'); assert.equal(f.move, 'usmash'); assert.equal(f.ground, true); }
});
test('ジャンプボタンで跳んだときは、踏み切りの間の攻撃は今までどおり空中攻撃になる', () => {
  for (const b of [UP | ATTACK, C_UP, ATTACK]) { const f = on('astral'); run(f, 1, JUMP); run(f, 1, JUMP | b); assert.equal(f.st, 'jumpsquat'); let n = 0; while (f.st !== 'attack' && n++ < 9) run(f, 1, JUMP | b); assert.equal(f.move, b === ATTACK ? 'nair' : 'uair'); assert.equal(f.ground, false); }
});
test('崖ジャンプは、15F 目まで攻撃も回避もジャンプもできない', () => {
  const at = (char, n, b) => { const f = ready(char); run(f, 1, JUMP); assert.equal(f.st, 'air'); run(f, n - 1, 0); run(f, 1, b); return f; };
  for (const c of CH) {
    for (const n of [1, 7, 14]) { assert.equal(at(c, n, ATTACK).st, 'air', n + 'F 目の攻撃'); assert.equal(at(c, n, SHIELD).st, 'air', n + 'F 目の回避'); assert.equal(at(c, n, JUMP).jumps, 1, n + 'F 目の空中ジャンプ'); }
    assert.equal(at(c, 15, ATTACK).st, 'attack'); assert.equal(at(c, 15, SHIELD).st, 'dodge'); assert.equal(at(c, 15, JUMP).jumps, 0);
  }
});
test('崖ジャンプの終わり際に押したボタンは、動ける最初のコマに出る。早すぎる入力は消える', () => {
  const t = (n, b = ATTACK) => { const f = ready('astral'); run(f, 1, JUMP); run(f, n - 1, 0); run(f, 1, ATTACK); run(f, 14 - n, b); assert.equal(f.st, 'air'); run(f, 1, b); return f.st; };
  assert.equal(t(10), 'attack'); assert.equal(t(10, 0), 'attack'); assert.equal(t(2, 0), 'air'); assert.equal(t(2), 'attack', '押し続けていれば出る');
});
test('崖ジャンプの間も左右には動ける。ジャンプを押し続けても空中ジャンプは出ない', () => {
  const a = ready('astral'), b = ready('astral'); run(a, 1, JUMP); run(b, 1, JUMP); run(a, 14, RIGHT); run(b, 14, LEFT); assert.ok(a.x > b.x + 150);
  const h = ready('astral'); run(h, 30, JUMP); assert.equal(h.jumps, 1);
});
test('崖ジャンプの途中で攻撃を受けたら、動けない時間は残らない', () => { const f = ready('astral'); run(f, 3, JUMP); assert.ok(f.lj > 0); f.st = 'hitstun'; f.hitstun = 3; run(f, 1, 0); assert.equal(f.lj, 0); });
test('崖から離したとき（下・外）は、すぐ動ける', () => { const f = ready('astral'); run(f, 1, DOWN); run(f, 1, ATTACK); assert.equal(f.st, 'attack'); });
test('その場上がりは全体 34F で、終わるまで無敵', () => {
  for (const c of CH) { const f = ready(c); run(f, 1, UP); let n = 0; while (f.st === 'getup' && n < 99) { assert.ok(f.inv > 0, n + 'F'); run(f, 1, 0); n++; } assert.equal(n, 34); assert.equal(CHARS[c].jumpSquat, 3); }
});
test('崖ジャンプの残り時間も指紋に入る', () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), c = clone(s); c.fighters[0].lj = 5; assert.notEqual(hash(c), hash(s)); });
