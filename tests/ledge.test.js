import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, SHIELD} from '../js/sim/input.js';
import {CHARS} from '../js/sim/chars.js';
import {MOVES} from '../js/sim/moves.js';
import {LEDGE} from '../js/sim/fighter.js';
import {createMatch, stepMut, hash, clone} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
import {spawn, run, altar} from './helpers.js';
const G = altar.ground;
// 左の崖のすぐ外・少し下に、落ちている状態で置く
const near = (f = spawn()) => { Object.assign(f, {x: G.x0 - 400, y: G.y - 900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0, lgT: 0, inv: 0}); return f; };
const hang = (f = spawn()) => { near(f); run(f, 1, 0); assert.equal(f.st, 'ledge'); return f; };
const ready = (f = spawn()) => { hang(f); run(f, LEDGE.lock, 0); return f; };
test('落ちながら崖のそばに来ると、崖につかまる（ステージのほうを向いて止まる）', () => {
  const f = hang(); assert.equal(f.x, G.x0 - LEDGE.hangX); assert.equal(f.y, G.y - LEDGE.hangY); assert.equal(f.face, 1); assert.equal(f.vx, 0); assert.equal(f.vy, 0); assert.equal(f.lc, 1);
  run(f, 30, 0); assert.equal(f.st, 'ledge'); assert.equal(f.y, G.y - LEDGE.hangY, '落ちない');
  const r = spawn(); Object.assign(r, {x: G.x1 + 400, y: G.y - 900, vy: -60, ground: false, plat: -2, st: 'air'}); run(r, 1, 0); assert.equal(r.st, 'ledge'); assert.equal(r.face, -1); assert.equal(r.x, G.x1 + LEDGE.hangX);
});
test('下を入れている間・上昇中・遠いときは、つかまらない', () => {
  const d = near(); run(d, 1, DOWN); assert.equal(d.st, 'air');
  const u = near(); u.vy = 120; run(u, 1, 0); assert.equal(u.st, 'air');
  const far = near(); far.x = G.x0 - 1500; run(far, 1, 0); assert.equal(far.st, 'air');
});
test('つかまった最初の 2F は無敵がなく、3F 目から無敵になる', () => {
  const f = hang(); assert.equal(f.inv, 0); run(f, 1, 0); assert.equal(f.inv, 0); run(f, 1, 0); assert.ok(f.inv > 0);
});
test('つかまってから 19F は何もできない', () => {
  const f = hang(); run(f, 1, JUMP); run(f, 1, 0); run(f, 1, ATTACK); run(f, 1, 0); run(f, 1, RIGHT); run(f, LEDGE.lock - 6, 0); assert.equal(f.st, 'ledge'); assert.equal(LEDGE.lock, 19);
  run(f, 1, 0); run(f, 1, JUMP); assert.equal(f.st, 'air'); assert.ok(f.vy > 0);
});
test('崖の無敵は原作の式。着地せずにつかみ直すと無敵なし。7 回目はつかめない', () => {
  const f = spawn(), invs = [];
  for (let i = 0; i < 6; i++) { hang(f); run(f, LEDGE.noInv, 0); invs.push(f.inv); }
  assert.ok(invs[0] >= 58 && invs[0] <= 64, invs.join()); assert.deepEqual(invs.slice(1), [0, 0, 0, 0, 0]);
  const h = spawn(); h.dmg = 1200; hang(h); run(h, LEDGE.noInv, 0); assert.ok(h.inv < 22, '％が高いほど短い ' + h.inv);
  near(f); run(f, 1, 0); assert.equal(f.st, 'air', '7 回目');
});
test('着地するか攻撃を受けると、回数は元に戻る', () => {
  const f = hang(hang(hang())); assert.equal(f.lc, 3);
  Object.assign(f, {x: 0, y: 300, vy: -100, st: 'air', ground: false}); while (!f.ground) run(f, 1, 0); assert.equal(f.lc, 0);
  const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), v = s.fighters[1]; v.lc = 4;
  land(s, s.fighters[0], v, {dmg: 50, angle: 45, kb: 30, kbg: 50}, 1000, 1, v.x, v.y); assert.equal(v.lc, 0);
});
test('崖上がり: ステージ側か上で、その場に上がる。最初から上がりきるまで無敵', () => {
  for (const inp of [RIGHT, UP]) {
    const f = ready(); run(f, 1, inp); assert.equal(f.st, 'getup'); assert.ok(f.inv > 0);
    let n = 0; while (f.st === 'getup' && n++ < 100) { assert.ok(f.inv > 0, '途中で無敵が切れない'); run(f, 1, 0); }
    assert.equal(f.st, 'idle'); assert.equal(f.ground, true); assert.equal(f.y, G.y); assert.ok(f.x > G.x0 && f.x < G.x0 + 900); assert.equal(f.lc, 0);
  }
});
test('崖上がり攻撃: 攻撃ボタンで上がりながら攻撃。判定が消えるまで無敵', () => {
  const f = ready(); run(f, 1, ATTACK); assert.equal(f.st, 'attack'); assert.equal(f.move, 'getupatk'); assert.equal(f.ground, true); assert.ok(f.x > G.x0);
  const h = MOVES.astral.getupatk.hits[0]; run(f, h.f1 - 1, 0); assert.ok(f.inv > 0); run(f, 3, 0); assert.equal(f.inv, 0); assert.ok(MOVES.elfin.getupatk);
});
test('崖上がりジャンプと崖上がり回避', () => {
  const j = ready(); run(j, 1, JUMP); assert.equal(j.st, 'air'); assert.equal(j.vy, CHARS.astral.jumpV); assert.ok(j.inv > 0);
  const r = ready(); run(r, 1, SHIELD); assert.equal(r.st, 'getup'); assert.ok(r.inv > 0); let n = 0; while (r.st === 'getup' && n++ < 100) run(r, 1, 0);
  assert.equal(r.st, 'idle'); assert.ok(r.x > G.x0 + 1500, 'その場上がりより奥まで進む');
});
test('外側か下で崖を離す。離した直後はつかみ直せない', () => {
  for (const inp of [LEFT, DOWN]) { const f = ready(); run(f, 1, inp); assert.equal(f.st, 'air'); assert.equal(f.ground, false); assert.equal(f.inv, 0); run(f, 3, 0); assert.equal(f.st, 'air'); assert.equal(f.jumps, 1); }
});
test('台の端から歩いて落ちたときは、その崖にはつかまらない', () => { const f = spawn('astral', G.x0 + 300); run(f, 60, LEFT); assert.equal(f.ground, false); assert.equal(f.st, 'air'); });
test('方向を入れっぱなしでつかまっても、勝手に上がらない', () => { const f = near(); run(f, 1, RIGHT); assert.equal(f.st, 'ledge'); run(f, 40, RIGHT); assert.equal(f.st, 'ledge'); });
test('崖の状態も指紋に入る', () => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), c = clone(s); c.fighters[0].lc = 2; assert.notEqual(hash(c), hash(s)); const d = clone(s); d.fighters[0].lgT = 5; assert.notEqual(hash(d), hash(s)); });
test('崖ジャンプは空中ジャンプを使わない。ほかの上がり方の入力も、上がったあとに残らない', () => {
  for (const c of ['astral', 'elfin']) { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: c}, {char: 'elfin'}]}), f = () => s.fighters[0]; const hang = () => Object.assign(f(), {st: 'ledge', t: 0, face: 1, x: -7350, y: -1650, vx: 0, vy: 0, ground: false, plat: -2, lc: 1, jumps: 1, airT: 60, bt: 0, lastInp: 0, lgT: 0});
    hang(); for (let i = 0; i < 25; i++) stepMut(s, [0, 0]); stepMut(s, [64, 0]); for (let i = 0; i < 12; i++) stepMut(s, [0, 0]); assert.equal(f().st, 'air'); assert.equal(f().jumps, 1, c); stepMut(s, [64, 0]); assert.equal(f().jumps, 0, '押し直せば出る'); }
});
test('崖につかまってすぐ押したボタンは、動けるようになった瞬間に出る（先行入力）', () => { const s = createMatch({stage: 'summit', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}), f = s.fighters[0]; Object.assign(f, {st: 'ledge', t: 0, face: 1, x: -7350, y: -1650, vx: 0, vy: 0, ground: false, plat: -2, lc: 1, jumps: 1, airT: 60}); for (let i = 0; i < 14; i++) stepMut(s, [0, 0]); stepMut(s, [16, 0]); for (let i = 0; i < 6; i++) stepMut(s, [0, 0]); assert.equal(f.move, 'getupatk'); });
