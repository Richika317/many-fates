import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, DOWN, JUMP, RUN, ATTACK, pack} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {spawn, run, rng, altar} from './helpers.js';
const A = CHARS.astral, P0 = altar.platforms[0], PX = (P0.x0 + P0.x1) / 2;
test('生成直後は地面に立って待機している', () => {
  const f = spawn('astral', -3000, 0);
  assert.equal(f.st, 'idle'); assert.equal(f.ground, true); assert.equal(f.plat, -1); assert.equal(f.x, -3000); assert.equal(f.y, 0);
  assert.equal(f.dmg, 0); assert.equal(f.stocks, 3); assert.equal(f.face, 1); assert.equal(f.char, 'astral');
});
test('右を押し続けると歩き、速度は walk を超えない', () => {
  const f = spawn(); let max = 0;
  for (let i = 0; i < 60; i++) { run(f, 1, RIGHT); max = Math.max(max, f.vx); }
  assert.ok(f.x > 3000, 'x=' + f.x); assert.equal(max, A.walk); assert.equal(f.st, 'walk'); assert.equal(f.face, 1);
});
test('左を押すと左を向いて左へ進む', () => { const f = run(spawn(), 30, LEFT); assert.ok(f.x < 0); assert.equal(f.face, -1); });
test('方向と RUN でダッシュし、dash の速度に達する', () => { const f = run(spawn('astral', -4000), 30, RIGHT | RUN); assert.equal(f.vx, A.dash); assert.equal(f.st, 'dash'); });
test('入力をやめると止まって待機に戻る', () => { const f = run(run(spawn(), 30, RIGHT), 30, 0); assert.equal(f.vx, 0); assert.equal(f.st, 'idle'); });
test('ジャンプは jumpSquat フレーム後に離陸し、同じ地面に着地して待機に戻る', () => {
  const f = spawn();
  run(f, A.jumpSquat, JUMP); assert.equal(f.st, 'jumpsquat'); assert.equal(f.ground, true);
  run(f, 1, JUMP); assert.equal(f.st, 'air'); assert.equal(f.ground, false); assert.ok(f.y > 0);
  let top = 0, sawLand = false;
  for (let i = 0; i < 200; i++) { run(f, 1, 0); top = Math.max(top, f.y); if (f.st === 'land') sawLand = true; }
  assert.ok(top > 2000 && top < 2800, 'top=' + top); assert.ok(sawLand); assert.equal(f.st, 'idle'); assert.equal(f.y, 0); assert.equal(f.ground, true); assert.equal(f.vy, 0);
});
test('離陸前にジャンプを離すと小ジャンプになり、大ジャンプより低い', () => {
  const top = held => { const f = spawn(); run(f, 2, JUMP); run(f, A.jumpSquat, held ? JUMP : 0); let m = 0; for (let i = 0; i < 120; i++) { run(f, 1, held && i < 20 ? JUMP : 0); m = Math.max(m, f.y); } return m; };
  const full = top(true), short = top(false);
  assert.ok(short > 800 && short < full * 0.65, `short=${short} full=${full}`);
});
test('空中ジャンプは 1 回だけ出て、着地で回復する', () => {
  const f = spawn(); run(f, A.jumpSquat + 1, JUMP); run(f, 10, 0);
  run(f, 1, JUMP); assert.equal(f.vy, A.airJumpV - A.gravity); assert.equal(f.jumps, 0);
  run(f, 10, 0); const vy = f.vy; run(f, 1, JUMP); assert.equal(f.vy, vy - A.gravity, '2回目は出ない');
  run(f, 300, 0); assert.equal(f.ground, true); assert.equal(f.jumps, 1);
});
test('落下中に下を弾くと急降下する', () => {
  const f = spawn(); run(f, A.jumpSquat + 1, JUMP); while (f.vy > 0) run(f, 1, 0);
  run(f, 3, 0); run(f, 1, DOWN); assert.equal(f.vy, -A.fastFall);
  run(f, 2, DOWN); assert.equal(f.vy, -A.fastFall);
});
test('上昇中に下を押しても急降下しない', () => { const f = spawn(); run(f, A.jumpSquat + 1, JUMP); run(f, 2, DOWN); assert.ok(f.vy > 0); });
test('すり抜け床は下から通り抜けて上に着地でき、下を弾くと降りられる', () => {
  const f = spawn('astral', PX, 0); run(f, A.jumpSquat + 1, JUMP);
  let passed = false; for (let i = 0; i < 200; i++) { run(f, 1, i < 20 ? JUMP : 0); if (!f.ground && f.y > P0.y) passed = true; }
  assert.ok(passed, '床より上まで上がる'); assert.equal(f.y, P0.y); assert.equal(f.plat, 0); assert.equal(f.ground, true); assert.equal(f.st, 'idle');
  run(f, 3, DOWN); assert.equal(f.ground, false, '床から降りる');
  run(f, 200, 0); assert.equal(f.y, 0); assert.equal(f.plat, -1);
});
test('下を押したまま落ちると床をすり抜ける', () => {
  const f = spawn('astral', PX, 0); run(f, A.jumpSquat + 1, JUMP); while (f.vy > 0) run(f, 1, JUMP);
  run(f, 200, DOWN); assert.equal(f.y, 0); assert.equal(f.plat, -1);
});
test('地面の端から歩いて出ると空中になる', () => {
  const f = spawn('astral', altar.ground.x1 - 200, 0); run(f, 10, RIGHT);
  assert.equal(f.ground, false); assert.equal(f.st, 'air'); assert.ok(f.x > altar.ground.x1);
  run(f, 20, 0); assert.ok(f.y < 0, '落ちていく');
});
test('島の側面は通り抜けられない', () => {
  const f = spawn('astral', altar.ground.x1 + 800, -1000); f.ground = false; f.plat = -2; f.st = 'air';
  run(f, 5, LEFT); assert.ok(f.x >= altar.ground.x1, 'x=' + f.x);
});
test('同じ入力列を 2 回流すと同じ状態になり、数値はすべて整数', () => {
  const play = () => { const f = spawn('elfin', -3000, 0), r = rng(7); let inp = 0; for (let i = 0; i < 2000; i++) { if (i % 6 === 0) inp = r() & (LEFT | RIGHT | DOWN | JUMP | RUN); run(f, 1, inp); } return f; };
  const a = play(), b = play();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  for (const [k, v] of Object.entries(a)) if (typeof v === 'number') assert.ok(Number.isInteger(v), k + '=' + v);
});
test('スティックの倒し具合で歩く速さが 3 段階に変わる', () => {
  const sp = lv => run(spawn('astral', -3000), 40, pack({x: 1, y: 0, lv})).vx;
  assert.equal(sp(3), A.walk); assert.ok(sp(1) < sp(2) && sp(2) < sp(3)); assert.ok(sp(1) >= 30 && sp(1) <= A.walk / 2, 'ゆっくり歩き ' + sp(1));
});
test('ダッシュは出だしから速い', () => { const f = run(spawn('astral', -4000), 2, RIGHT | RUN); assert.ok(f.vx >= A.dash * 0.8, 'vx=' + f.vx); assert.equal(f.st, 'dash'); });
test('ダッシュ中に反対へ入れると、すぐには止まらず滑ってから向きを変える', () => {
  const f = run(spawn('astral', -4000), 20, RIGHT | RUN); run(f, 2, LEFT | RUN); assert.ok(f.vx > 0, 'まだ右へ滑っている'); assert.equal(f.st, 'turn');
  run(f, 30, LEFT | RUN); assert.equal(f.st, 'dash'); assert.ok(f.vx < 0); assert.equal(f.face, -1);
});
test('地上で下を入れている間はしゃがみ、離すと立つ', () => {
  const f = spawn(); run(f, 5, DOWN); assert.equal(f.st, 'crouch'); assert.equal(f.ground, true); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('しゃがみから攻撃すると下強攻撃、ジャンプもできる', () => {
  let f = spawn(); run(f, 8, DOWN); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dtilt');
  f = spawn(); run(f, 8, DOWN); run(f, 1, DOWN | JUMP); assert.equal(f.st, 'jumpsquat');
});
test('すり抜け床の上で下を入れ続けると、3F 目に降りる', () => { const p = altar.platforms[0], f = spawn('astral', PX, p.y); f.plat = 0; run(f, 3, DOWN); assert.equal(f.ground, false); });
test('ダッシュをやめると、慣性で少し滑ってから止まる', () => {
  const f = run(spawn('astral', -4000), 20, RIGHT | RUN), x0 = f.x; let n = 0; while (f.vx !== 0 && n < 100) { run(f, 1, 0); n++; }
  assert.ok(n >= 18 && n <= 34, '止まるまで ' + n + ' フレーム'); assert.ok(f.x - x0 >= 1500, '滑る距離 ' + (f.x - x0));
});
test('歩き出しは少しずつ速くなる', () => { const f = run(spawn(), 3, RIGHT); assert.ok(f.vx > 0 && f.vx < A.walk); });
test('ダッシュの出だしで反対へはじくと、滑らずにすぐ反対へダッシュする（左右にくり返せる）', () => {
  const f = run(spawn('astral', 0), 5, RIGHT | RUN); run(f, 1, LEFT | RUN);
  assert.equal(f.st, 'dash'); assert.equal(f.face, -1); assert.ok(f.vx <= -A.dash * 0.8, 'vx=' + f.vx);
  run(f, 4, LEFT | RUN); run(f, 1, RIGHT | RUN); assert.equal(f.st, 'dash'); assert.equal(f.face, 1); assert.ok(f.vx >= A.dash * 0.8);
  for (let i = 0; i < 6; i++) { run(f, 6, LEFT | RUN); run(f, 6, RIGHT | RUN); } assert.ok(Math.abs(f.x) < 1500, 'その場で往復できる x=' + f.x);
});
