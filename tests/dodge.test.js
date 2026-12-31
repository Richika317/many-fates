import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, SHIELD, RUN} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES} from '../js/sim/moves.js';
import {intangible, DODGE} from '../js/sim/fighter.js';
import {createMatch, step} from '../js/sim/match.js';
import {spawn, run, altar} from './helpers.js';
const A = CHARS.astral;
const air = () => { const f = spawn(); run(f, A.jumpSquat + 1, JUMP); run(f, 8, JUMP); return f; };
test('ガードを押したまま下を入れると、その場回避になり、動かずに待機へ戻る', () => {
  const f = spawn('astral', 500); run(f, 3, SHIELD); run(f, 1, SHIELD | DOWN);
  assert.equal(f.st, 'dodge'); assert.equal(f.dk, 'spot'); assert.equal(f.lag, DODGE.spot.total);
  run(f, DODGE.spot.total - 1, SHIELD); assert.equal(f.st, 'dodge'); run(f, 1, 0); assert.equal(f.st, 'idle'); assert.equal(f.x, 500); assert.equal(f.dk, '');
});
test('その場回避は決まった間だけ攻撃が当たらない', () => {
  const f = spawn(); run(f, 1, SHIELD | DOWN); const on = [];
  for (let t = 1; t <= DODGE.spot.total; t++) { run(f, 1, 0); if (intangible(f)) on.push(t); }
  assert.equal(on[0], DODGE.spot.i0); assert.equal(on[on.length - 1], DODGE.spot.i1); assert.equal(on.length, DODGE.spot.i1 - DODGE.spot.i0 + 1);
  assert.ok(DODGE.spot.i0 >= 2 && DODGE.spot.i1 < DODGE.spot.total - 5, '出だしと終わりに隙がある');
});
test('ガードと前で前方回避: 前へ移動し、終わると振り向く', () => {
  const f = spawn('astral', 0); f.face = 1; run(f, 1, SHIELD | RIGHT);
  assert.equal(f.dk, 'rollF'); run(f, DODGE.rollF.total, 0);
  assert.equal(f.st, 'idle'); assert.ok(f.x > 1400 && f.x < 1900, 'x=' + f.x); assert.equal(f.face, -1);
});
test('ガードと後ろで後方回避: 後ろへ移動し、向きはそのまま。原作と同じく前方回避より 5F 遅い', () => {
  const f = spawn('astral', 0); f.face = 1; run(f, 1, SHIELD | LEFT);
  assert.equal(f.dk, 'rollB'); run(f, DODGE.rollB.total, 0);
  assert.equal(f.st, 'idle'); assert.ok(f.x < -1400 && f.x > -1900, 'x=' + f.x); assert.equal(f.face, 1); assert.equal(DODGE.rollB.total, DODGE.rollF.total + 5);
});
test('前後回避は台の端で止まり、落ちない', () => { const f = spawn('astral', altar.ground.x1 - 300); f.face = 1; run(f, 1, SHIELD | RIGHT); run(f, 40, 0); assert.equal(f.ground, true); assert.equal(f.x, altar.ground.x1); });
test('床の上でガードと下を入れると、床を降りずにその場回避になる', () => {
  const p = altar.platforms[0], f = spawn('astral', (p.x0 + p.x1) / 2, p.y); f.plat = 0; run(f, 2, SHIELD); run(f, 1, SHIELD | DOWN);
  assert.equal(f.dk, 'spot'); assert.equal(f.ground, true);
});
test('空中でガードを押すと空中回避。着地するまで 1 回だけ', () => {
  const f = air(); run(f, 1, SHIELD); assert.equal(f.st, 'dodge'); assert.equal(f.dk, 'air'); assert.equal(f.airDodged, true);
  run(f, A.air.n, 0); if (!f.ground) { assert.equal(f.st, 'air'); run(f, 1, SHIELD); assert.equal(f.st, 'air', '2 回目は出ない'); }
  run(f, 300, 0); assert.equal(f.ground, true); assert.equal(f.airDodged, false);
});
test('方向を入れた空中回避はその方向へ進む。斜めは速さが変わらないよう縦横を縮める', () => {
  const f = air(); const y0 = f.y, x0 = f.x; run(f, 1, SHIELD | RIGHT | UP); assert.equal(f.dk, 'airDir');
  run(f, 1, 0); const dvx = f.vx, dvy = f.vy; assert.ok(dvx > 0 && dvy > 0); assert.equal(dvx, dvy);
  run(f, 10, 0); assert.ok(f.x > x0 + 1000 && f.y > y0 + 1000);
  const g = air(); run(g, 1, SHIELD | RIGHT); run(g, 1, 0); assert.ok(g.vx > dvx, '真横の方が横の速さは大きい'); assert.equal(g.vy, 0, '進んでいる間は落ちない');
  assert.ok(A.air.s > A.air.n && A.air.u > A.air.s && A.air.d < A.air.s, '方向つきは隙が大きく、上へ行くほど長い');
});
test('空中回避中に着地すると、長めの着地硬直になる', () => {
  const f = air(); while (f.vy > -60) run(f, 1, 0); while (f.y > 900) run(f, 1, 0);
  run(f, 1, SHIELD | DOWN); assert.equal(f.dk, 'airDir'); while (!f.ground) run(f, 1, 0);
  assert.equal(f.st, 'land'); assert.equal(f.lag, 20); assert.equal(f.dk, '');
});
test('回避を続けて使うと、隙が増えて当たらない時間が減る。時間をおくと元に戻る', () => {
  const f = spawn(); run(f, 1, SHIELD | DOWN); const lag1 = f.lag, inv1 = f.di1 - f.di0; run(f, lag1, 0);
  run(f, 1, SHIELD | DOWN); assert.ok(f.lag > lag1); const lag2 = f.lag; run(f, lag2, 0);
  run(f, 1, SHIELD | DOWN); assert.ok(f.lag > lag2); assert.ok(f.di1 - f.di0 < inv1); run(f, f.lag, 0);
  for (let i = 0; i < 8; i++) { run(f, 1, SHIELD | DOWN); run(f, f.lag, 0); }
  assert.ok(f.lag <= DODGE.spot.total + 15, '悪化には上限がある'); assert.ok(f.di1 - f.di0 >= 3);
  run(f, 900, 0); run(f, 1, SHIELD | DOWN); assert.equal(f.lag, lag1); assert.equal(f.di1 - f.di0, inv1);
});
test('攻撃中は回避できず、回避中は攻撃もジャンプもできない', () => {
  const f = spawn(); run(f, 1, ATTACK); run(f, 2, 0); run(f, 1, SHIELD | DOWN); assert.equal(f.st, 'attack');
  const g = spawn(); run(g, 1, SHIELD | DOWN); run(g, 3, ATTACK | JUMP); assert.equal(g.st, 'dodge'); assert.equal(g.ground, true);
});
test('ガードだけ、方向だけでは回避にならない', () => { const f = spawn(); run(f, 5, SHIELD); assert.notEqual(f.st, 'dodge'); const g = spawn(); run(g, 5, DOWN); assert.notEqual(g.st, 'dodge'); });
test('回避で攻撃をすり抜け、当たらない時間が切れた後は当たる', () => {
  const duel = () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 1100; return s; };
  const h = MOVES.astral.jab1.hits[0];
  let s = duel(); s = step(s, [0, SHIELD | DOWN]); for (let i = 0; i < DODGE.spot.i0 - h.f0 + 1; i++) s = step(s, [0, 0]); s = step(s, [ATTACK, 0]); for (let i = 0; i < h.f1 + 2; i++) s = step(s, [0, 0]);
  assert.equal(s.fighters[1].dmg, 0, 'すり抜ける');
  let t = duel(); t = step(t, [0, SHIELD | DOWN]); for (let i = 0; i < DODGE.spot.i1 - h.f0 + 1; i++) t = step(t, [0, 0]); t = step(t, [ATTACK, 0]); for (let i = 0; i < h.f1 + 2; i++) t = step(t, [0, 0]);
  assert.equal(t.fighters[1].dmg, Math.trunc(h.dmg * 1.05), '終わり際の隙には当たる');
});
test('攻撃を受けると、空中回避がもう一度使えるようになる', () => {
  let s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1;
  Object.assign(s.fighters[1], {x: 1100, y: 600, ground: false, plat: -2, st: 'air', airDodged: true, vy: 0});
  Object.assign(s.fighters[1], {y: 0, ground: true, plat: -1, st: 'idle'});   // 当たるまで位置が変わらないよう地上に置く
  s = step(s, [ATTACK, 0]); for (let i = 0; i < MOVES.astral.jab1.hits[0].f1 + 2; i++) s = step(s, [0, 0]);
  assert.ok(s.fighters[1].dmg > 0); assert.equal(s.fighters[1].airDodged, false);
});
test('回避の隙は原作（アイク・ルフレ）の値: その場 26F、前 30F、後ろ 35F、空中 49 / 51F、横への空中 82 / 86F', () => {
  assert.deepEqual([DODGE.spot.total, DODGE.rollF.total, DODGE.rollB.total, CHARS.astral.air.n, CHARS.elfin.air.n, CHARS.astral.air.s, CHARS.elfin.air.s], [26, 30, 35, 49, 51, 82, 86]);
  const f = air(); run(f, 1, SHIELD | RIGHT); assert.equal(f.lag, A.air.s); const g = air(); run(g, 1, SHIELD | UP); assert.equal(g.lag, A.air.u);
});
test('その場の空中回避は、それまでの勢いを保ったまま動く', () => {
  const f = spawn(); run(f, A.jumpSquat + 1, JUMP | RIGHT); run(f, 10, JUMP | RIGHT); const vx = f.vx, vy = f.vy; assert.ok(vx > 60);
  run(f, 1, SHIELD); assert.equal(f.dk, 'air'); assert.equal(f.vx, vx); assert.equal(f.vy, vy - A.gravity);
  run(f, 5, 0); assert.ok(f.vx >= vx - 15, '横の勢いが残る vx=' + f.vx);
});
test('方向つきの空中回避は、それまでの横の勢いに上乗せされる', () => {
  const go = pre => { const f = spawn(); run(f, A.jumpSquat + 1, JUMP | pre); run(f, 10, JUMP | pre); const x0 = f.x; run(f, 1, SHIELD | RIGHT); run(f, 14, 0); return f.x - x0; };
  assert.ok(go(RIGHT) > go(0) + 400, '勢いがあるほうが遠くへ進む'); assert.ok(go(LEFT) < go(0) - 400, '逆向きの勢いがあると進みにくい');
});
test('ダッシュからその場回避をすると、慣性で少し滑る', () => { const f = run(spawn('astral', -4000), 20, RIGHT | RUN), x0 = f.x; run(f, 1, SHIELD | DOWN); assert.equal(f.dk, 'spot'); run(f, 12, 0); assert.ok(f.x > x0 + 600, '滑った距離 ' + (f.x - x0)); });
test('その場回避は終わり際を攻撃で打ち切れる', () => {
  const f = spawn(); run(f, 1, SHIELD | DOWN); run(f, DODGE.spot.cancel - 2, 0); run(f, 1, ATTACK); assert.equal(f.st, 'dodge', 'まだ早い');
  const g = spawn(); run(g, 1, SHIELD | DOWN); run(g, DODGE.spot.cancel, 0); run(g, 1, ATTACK); assert.equal(g.st, 'attack');
});
test('空中回避は続けて使っても隙は増えず、当たらない時間だけが減る', () => {
  const f = spawn(); f.stale = 3; f.staleT = 60; run(f, A.jumpSquat + 1, JUMP); run(f, 6, JUMP); run(f, 1, SHIELD); assert.equal(f.lag, A.air.n); assert.ok(f.di0 > A.air.i0);
});
test('方向つきの空中回避は、進み終わったあとも勢いが残って流れる', () => {
  const f = spawn(); run(f, A.jumpSquat + 1, JUMP); run(f, 8, JUMP); run(f, 1, SHIELD | RIGHT); run(f, 19, 0);
  assert.ok(f.vx >= 90, '進み終わった直後の横の速さ ' + f.vx); const x = f.x; run(f, 10, 0); assert.ok(f.x - x >= 600, 'その後も流れる ' + (f.x - x));
});
