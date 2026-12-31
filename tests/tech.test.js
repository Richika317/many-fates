import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, ATTACK, SHIELD, GRAB, JUMP} from '../js/sim/input.js';
import {TECH} from '../js/sim/fighter.js';
import {createMatch, hash, clone} from '../js/sim/match.js';
import {spawn, run, altar} from './helpers.js';
const G = altar.ground;
// 吹っ飛び状態で、台の上へ落ちてくる
const fall = () => { const f = spawn(); Object.assign(f, {x: 0, y: 2600, vx: 0, vy: -40, ground: false, plat: -2, st: 'tumble', hitstun: 300, t: 0}); return f; };
const N = (() => { const f = fall(); let n = 0; while (!f.ground) { run(f, 1, 0); n++; } return n; })();   // 着地するフレーム（何フレーム目の run で着地するか）
// 着地の before フレーム前に btn を 1 回押す。before=0 は着地するフレーム
const press = (before, btn = SHIELD, f = fall()) => { run(f, N - 1 - before, 0); run(f, 1, btn); run(f, before, 0); assert.equal(f.ground, true); return f; };
test('受け身を取らないと、ダウンする', () => { const f = fall(); run(f, N, 0); assert.equal(f.st, 'down'); assert.equal(f.ground, true); assert.equal(f.vy, 0); });
test('受け身: 着地の瞬間か、その 12F 前までにガード（かつかみ）を押すと成立', () => {
  assert.deepEqual([TECH.early, TECH.lockout, TECH.spot, TECH.roll, TECH.inv, TECH.downWait, TECH.downAuto], [12, 28, 26, 40, 20, 25, 245]);
  for (const b of [0, 5, 12]) { const f = press(b); assert.equal(f.st, 'tech', b + 'F 前'); assert.equal(f.dk, 'techS'); assert.equal(f.lag, 26); assert.equal(f.inv, 20); }
  assert.equal(press(13).st, 'down', '13F 前は早すぎる'); assert.equal(press(3, GRAB).st, 'tech');
});
test('その場受け身は全体 26F', () => { const f = press(0); run(f, 25, 0); assert.equal(f.st, 'tech'); run(f, 1, 0); assert.equal(f.st, 'idle'); });
test('移動受け身: 方向を入れていると前後へ転がる。全体 40F、無敵 20F', () => {
  for (const d of [LEFT, RIGHT]) {
    const f = fall(); run(f, N - 1, 0); run(f, 1, SHIELD | d); assert.equal(f.st, 'tech'); assert.equal(f.dk, 'techR'); assert.equal(f.lag, 40); assert.equal(f.inv, 20);
    run(f, 39, d); assert.equal(f.st, 'tech'); assert.ok(d === LEFT ? f.x < -800 : f.x > 800, 'x=' + f.x); run(f, 1, 0); assert.equal(f.st, 'idle');
  }
});
test('受け身の入力は、一度押すと 28F は受け付けない（連打では取れない）', () => {
  const f = fall(); run(f, N - 1 - 20, 0); run(f, 1, SHIELD); run(f, 17, 0); run(f, 1, SHIELD); run(f, 2, 0); assert.equal(f.ground, true); assert.equal(f.st, 'down');
  const g = fall(); g.y = 11000; let n = 0; const h = fall(); h.y = 11000; while (!h.ground) { run(h, 1, 0); n++; }
  run(g, n - 1 - 31, 0); run(g, 1, SHIELD); run(g, 28, 0); run(g, 1, SHIELD); run(g, 2, 0); assert.equal(g.st, 'tech', '28F たてばまた取れる');
});
test('ダウン: 25F たつまでは起き上がれず、放っておくと 245F で起き上がる', () => {
  const f = fall(); run(f, N, 0); run(f, 1, UP); run(f, 1, 0); run(f, 1, ATTACK); run(f, 21, 0); assert.equal(f.st, 'down');
  const g = fall(); run(g, N, 0); run(g, 244, 0); assert.equal(g.st, 'down'); run(g, 1, 0); assert.equal(g.st, 'tech'); assert.equal(g.dk, 'riseS'); run(g, 60, 0); assert.equal(g.st, 'idle');
});
test('ダウンからの起き上がり: 上でその場、左右で転がる、攻撃で起き上がり攻撃', () => {
  const down = () => { const f = fall(); run(f, N, 0); run(f, TECH.downWait, 0); return f; };
  const u = down(); run(u, 1, UP); assert.equal(u.dk, 'riseS'); assert.ok(u.inv > 0);
  const j = down(); run(j, 1, JUMP); assert.equal(j.dk, 'riseS');
  const l = down(); run(l, 1, LEFT); assert.equal(l.dk, 'riseR'); run(l, 60, 0); assert.equal(l.st, 'idle'); assert.ok(l.x < -800);
  const a = down(); run(a, 1, ATTACK); assert.equal(a.st, 'attack'); assert.equal(a.move, 'downatk'); assert.ok(a.inv > 0);
});
test('壁や天井にぶつかる瞬間も受け身が取れる（その場で止まる）', () => {
  const f = spawn(); Object.assign(f, {x: G.x0 - 300, y: G.y - 1200, vx: 200, vy: 0, ground: false, plat: -2, st: 'tumble', hitstun: 100}); run(f, 1, SHIELD); run(f, 3, 0);
  assert.ok(f.st === 'air' || f.st === 'ledge'); assert.equal(f.vx, 0); assert.equal(f.hitstun, 0);
});
test('受け身の受付も指紋に入る', () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), c = clone(s); c.fighters[0].tkT = 3; assert.notEqual(hash(c), hash(s)); const d = clone(s); d.fighters[0].tkL = 3; assert.notEqual(hash(d), hash(s)); });
