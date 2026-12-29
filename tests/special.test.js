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
  for (const [c, kind] of [['elfin', 'fire']]) {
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
  let s = mk('elfin', 'astral', 2500); s = play(s, 1, SPECIAL, SHIELD); s = play(s, 40, 0, SHIELD); assert.equal(s.fighters[1].dmg, 0); assert.ok(s.fighters[1].sh < 5000 - 14 * 41); assert.equal(s.projs.length, 0);
});
test('上必殺技は上へ大きく上がり、着地するまで 1 回だけ。空中ジャンプも使い切る', () => {
  for (const c of ['astral', 'elfin']) {
    const f = spawn(c); run(f, CHARS[c].jumpSquat + 1, JUMP); run(f, 6, JUMP); const y0 = f.y; run(f, 1, SPECIAL | UP); let top = 0; for (let i = 0; i < 40; i++) { run(f, 1, 0); top = Math.max(top, f.y); }
    assert.ok(top > y0 + 2300, c + ' ' + (top - y0)); while (f.st === 'attack') run(f, 1, 0);
    if (!f.ground) { run(f, 1, SPECIAL | UP); assert.notEqual(f.move, 'uspecial', '2 回目は出ない'); run(f, 2, 0); const vy = f.vy; run(f, 1, JUMP); assert.ok(f.vy <= vy, '空中ジャンプも出ない'); }
    run(f, 400, 0); assert.equal(f.ground, true); run(f, 30, 0); run(f, 1, SPECIAL | UP); assert.equal(f.move, 'uspecial', '着地で回復');
  }
});
test('エルフィンの下必殺技は光の壁をその場に立て、触れた相手に 1 回だけ当たる', () => {
  let s = mk('elfin', 'astral', 1600); s = play(s, 1, SPECIAL | DOWN); s = play(s, MOVES.elfin.dspecial.shoot.f + 3);
  assert.equal(s.projs.length, 1); assert.equal(s.projs[0].kind, 'wall'); const x = s.projs[0].x; s = play(s, 10); assert.equal(s.projs.length, 1, '当たっても残る'); assert.equal(s.projs[0].x, x); assert.equal(s.fighters[1].dmg, PROJ.wall.dmg);
  s = play(s, PROJ.wall.life); assert.equal(s.projs.length, 0);
});
test('エルフィンの横必殺技は地面を走る氷で、低い位置を進む', () => { let s = mk('elfin', 'astral', 3000); s = play(s, 1, SPECIAL | RIGHT); s = play(s, MOVES.elfin.sspecial.shoot.f + 2); assert.equal(s.projs[0].kind, 'ice'); assert.ok(s.projs[0].y < 600); s = play(s, 40); assert.equal(s.fighters[1].dmg, PROJ.ice.dmg); });
test('飛び道具も状態の一部: コピーとハッシュに含まれる', () => {
  let s = mk('elfin', 'astral'); s = play(s, 1, SPECIAL); s = play(s, MOVES.elfin.nspecial.shoot.f + 2); const c = clone(s); assert.equal(hash(c), hash(s)); c.projs[0].x += 1; assert.notEqual(hash(c), hash(s)); assert.notEqual(c.projs[0], s.projs[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});
// ---- アストラルの固有スキル ----
test('グラビティ・スラッシュ: ゆっくり進む重力波を放ち、当たった相手を自分の方へ少し引き寄せる', () => {
  let s = mk('astral', 'elfin', 3000); s = play(s, 1, SPECIAL); s = play(s, MOVES.astral.nspecial.shoot.f + 1); assert.equal(MOVES.astral.nspecial.shoot.f, 13); assert.equal(MOVES.astral.nspecial.total, 33);
  assert.equal(s.projs[0].kind, 'grav'); assert.ok(PROJ.grav.vx < PROJ.fire.vx, '火の玉より遅い');
  let pulled = false; for (let i = 0; i < 60; i++) { s = play(s, 1); if (s.fighters[1].vx < 0) pulled = true; } assert.equal(s.fighters[1].dmg, PROJ.grav.dmg); assert.ok(pulled, '自分の方（左）へ引かれる'); assert.ok(s.fighters[1].x < 3000);
});
test('チェイン・アンカー: 投げた剣が相手に当たると、斬り払って吹き飛ばす', () => {
  let s = mk('astral', 'elfin', 2600); s = play(s, 1, SPECIAL | RIGHT); s = play(s, 40); assert.equal(MOVES.astral.sspecial.shoot.f, 15); assert.equal(MOVES.astral.sspecial.total, 38);
  assert.equal(s.fighters[1].dmg, PROJ.anchor.dmg); assert.ok(s.fighters[1].x > 2600);
});
test('チェイン・アンカー: 空中で投げた剣が台の縁に刺さると、鎖を巻き取ってそこへ飛ぶ（復帰）', () => {
  let s = mk('astral', 'elfin', -5000); Object.assign(s.fighters[0], {x: 9300, y: -1500, ground: false, plat: -2, st: 'air', face: -1, jumps: 0, vy: 0});
  s = play(s, 1, SPECIAL | LEFT); let ok = false; for (let i = 0; i < 120; i++) { s = play(s, 1, LEFT); if (s.fighters[0].ground) { ok = true; break; } }
  assert.ok(ok, '台に戻れる'); assert.equal(s.fighters[0].stocks, 3);
  let t = mk('astral', 'elfin', -5000); Object.assign(t.fighters[0], {x: 9300, y: -1500, ground: false, plat: -2, st: 'air', face: -1, jumps: 0, vy: 0}); t = play(t, 160, LEFT); assert.equal(t.fighters[0].stocks, 2, '使わなければ届かず落ちる');
});
test('ライジング・ボルテックス: 斜め上へ回りながら上がり、何度も当たって最後に吹き飛ばす。上がり始めはひるまない', () => {
  const m = MOVES.astral.uspecial; assert.equal(m.move.f0, 12); assert.equal(m.hits.length, 4); assert.deepEqual([m.armor.f0, m.armor.f1], [12, 19]);
  let s = mk('astral', 'elfin', 700); s.fighters[1].dmg = 500; s = play(s, 1, SPECIAL | UP); let n = 0; for (let i = 0; i < 50; i++) { s = play(s, 1); n += s.events.filter(e => e.k === 'hit' && e.slot === 1).length; }
  assert.ok(n >= 3, '多段ヒット ' + n); assert.ok(s.fighters[0].x > 300 && s.fighters[0].y > 1500 || s.fighters[0].noUp, '斜め上へ進む');
  // ひるみ耐性: 上昇開始直後に攻撃を受けても技が止まらない
  let t = mk('astral', 'astral', 900); t.fighters[1].face = -1;
  Object.assign(t.fighters[0], {st: 'attack', move: 'uspecial', t: 12, noUp: true}); Object.assign(t.fighters[1], {st: 'attack', move: 'jab1', t: MOVES.astral.jab1.hits[0].f0 - 1}); t = play(t, 3, 0, 0);
  assert.ok(t.fighters[0].dmg > 0, 'ダメージは受ける'); assert.equal(t.fighters[0].st, 'attack'); assert.equal(t.fighters[0].move, 'uspecial');
});
test('アース・ガード: 構えている間は吹き飛ばされず、受けたダメージのぶん次の斬撃が 1 回だけ強くなる', () => {
  const m = MOVES.astral.dspecial; assert.deepEqual([m.armor.f0, m.armor.f1], [6, 25]);
  let s = mk('astral', 'astral', 1000); s.fighters[1].face = -1; s = play(s, 5, SPECIAL | DOWN, 0); s = play(s, 1, 0, ATTACK); s = play(s, 10);
  const a = s.fighters[0]; assert.ok(a.dmg > 0); assert.equal(a.move, 'dspecial'); assert.equal(a.x, 0, '動かされない'); assert.ok(a.boost > 0);
  s = play(s, 80); Object.assign(s.fighters[1], {x: 1100, st: 'idle', hitstun: 0, hitlag: 0, vx: 0, vy: 0, y: 0, ground: true, plat: -1}); const before = s.fighters[1].dmg, boost = s.fighters[0].boost;
  s = play(s, 1, ATTACK); s = play(s, 20); assert.equal(s.fighters[1].dmg - before, Math.trunc((MOVES.astral.jab1.hits[0].dmg + boost) * 1.05), '受けたぶんの 1.3 倍が上乗せされる'); assert.equal(boost, Math.trunc(Math.trunc(MOVES.astral.jab1.hits[0].dmg * 1.05) * 1.3)); assert.equal(s.fighters[0].boost, 0, '1 回で消える');
});
