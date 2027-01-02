import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, JUMP, RUN, SHIELD, C_RIGHT, C_LEFT, C_UP, C_DOWN, CTILT} from '../js/sim/input.js';
import {MOVES, PROJ} from '../js/sim/moves.js';
import {CHARS} from '../js/sim/chars.js';
import {spawn, run} from './helpers.js';
import {createMatch, step} from '../js/sim/match.js';
const IDS_OF = {astral: ['jab4'], elfin: ['jab4']}, IDS = ['jab1', 'jab2', 'jab3', 'dash', 'ftilt', 'utilt', 'dtilt', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair'];
const AIR = ['nair', 'fair', 'bair', 'uair', 'dair'];
const airborne = (char = 'astral') => { const f = spawn(char); run(f, CHARS[char].jumpSquat + 1, JUMP); run(f, 6, JUMP); return f; };
const SP = ['nspecial', 'sspecial', 'uspecial', 'dspecial'];
test('2 キャラが通常技 15 種・必殺技 4 種・崖上がり攻撃を持つ', () => { for (const c of ['astral', 'elfin']) assert.deepEqual(Object.keys(MOVES[c]).sort(), [...IDS, ...IDS_OF[c], ...SP, 'getupatk', 'downatk'].sort()); });
test('すべての判定のフレームと数値が正しい範囲にある', () => {
  for (const c of ['astral', 'elfin']) for (const id of IDS) {
    const m = MOVES[c][id]; assert.ok(Number.isInteger(m.total) && m.total > 0 && m.hits.length > 0, `${c}.${id}`);
    for (const h of m.hits) {
      assert.ok(0 <= h.f0 && h.f0 <= h.f1 && h.f1 < m.total, `${c}.${id} frames`);
      assert.ok(h.r > 0 && h.dmg > 0 && h.angle >= 0 && h.angle <= 361 && h.kb >= 0 && h.kbg >= 0, `${c}.${id} values`);
      for (const k of ['f0', 'f1', 'x', 'y', 'r', 'dmg', 'angle', 'kb', 'kbg']) assert.ok(Number.isInteger(h[k]), `${c}.${id}.${k}`);
    }
  }
});
test('空中攻撃は着地硬直を持ち、スマッシュはため設定を持ち、弱は次の段へつながる', () => {
  for (const c of ['astral', 'elfin']) {
    for (const id of AIR) assert.ok(MOVES[c][id].landLag > 3, `${c}.${id}`);
    for (const id of ['fsmash', 'usmash', 'dsmash']) { const ch = MOVES[c][id].charge; assert.equal(ch.max, 60); assert.ok(ch.from > 0 && ch.from < MOVES[c][id].hits[0].f0); }
    assert.equal(MOVES[c].jab1.cancel.to, 'jab2'); assert.equal(MOVES[c].jab2.cancel.to, 'jab3');
  }
});
test('アストラルの空中攻撃の着地の隙は、コンボ用の前がいちばん短く、撃墜用の後ろ・下が長い。、通常空中攻撃は出始めの方が強い', () => {
  const m = MOVES.astral; assert.deepEqual(['nair', 'fair', 'bair', 'uair', 'dair'].map(id => m[id].landLag), [6, 4, 11, 7, 14]);
  assert.equal(m.nair.hits.length, 2); assert.ok(m.nair.hits[0].dmg > m.nair.hits[1].dmg); assert.equal(m.nair.hits[0].f0, 7); assert.equal(m.nair.hits[1].f1, 19);
  assert.deepEqual([m.jab1.hits[0].f0, m.jab2.hits[0].f0, m.jab3.hits[0].f0, m.jab4.hits[0].f0], [5, 5, 9, 12]); assert.deepEqual([m.jab1, m.jab2, m.jab3, m.jab4].map(x => x.hits[0].dmg), [25, 25, 30, 60]);
});
test('アストラルの方が判定が長く、エルフィンの方が発生が速い', () => {
  for (const id of ['ftilt', 'fair', 'bair']) { assert.ok(Math.abs(MOVES.astral[id].hits[0].x) > Math.abs(MOVES.elfin[id].hits[0].x)); assert.ok(MOVES.astral[id].hits[0].f0 > MOVES.elfin[id].hits[0].f0); }
});
test('地上で攻撃を押すと弱攻撃が出て、終わると待機に戻る', () => {
  const f = spawn(); run(f, 1, ATTACK); assert.equal(f.st, 'attack'); assert.equal(f.move, 'jab1');
  run(f, MOVES.astral.jab1.total, 0); assert.equal(f.st, 'idle'); assert.equal(f.move, '');
});
test('弱攻撃はつなぎ時間以降にもう一度押すと次の段になる', () => {
  const f = spawn(), m = MOVES.astral;
  run(f, 1, ATTACK); run(f, m.jab1.cancel.f, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab2');
  run(f, m.jab2.cancel.f, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab3');
  run(f, m.jab3.cancel.f, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab4'); run(f, 14, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab4', '4 段目からはつながらない');
});
test('つなぎ時間の少し前に押した分は覚えていて、つなぎ時間になったら次の段になる', () => { const f = spawn(), n = MOVES.astral.jab1.cancel.f; run(f, 1, ATTACK); run(f, 2, 0); run(f, 1, ATTACK); assert.equal(f.move, 'jab1'); run(f, n - 4, 0); assert.equal(f.move, 'jab1'); run(f, 2, 0); assert.equal(f.move, 'jab2'); });
test('当たっていれば、押しっぱなしで 4 段目まで出て全部つながる', () => { for (const me of ['astral', 'elfin']) for (const gap of [1100, 1500, 1800]) { let s = createMatch({stage: 'summit', stocks: 3, players: [{char: me}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: gap, face: -1}); const L = []; for (let i = 0; i < 150 && !L.includes('jab4'); i++) { const v0 = s.fighters[1]; s = step(s, [ATTACK, L.length ? SHIELD : 0]); if (s.events.some(e => e.k === 'hit')) L.push(s.fighters[0].move + (L.length && v0.hitstun === 0 ? 'とぎれ' : '')); } assert.equal(L.join(), 'jab1,jab2,jab3,jab4', me + gap); } });
test('空振りの押しっぱなしでは、次の段にならない', () => { const f = spawn(); run(f, MOVES.astral.jab1.total - 1, ATTACK); assert.equal(f.move, 'jab1'); });
test('1 秒に 6 回の連打でも、弱 4 段が全部つながる', () => { for (const me of ['astral', 'elfin']) for (const gap of [1100, 1500, 1800]) for (const n of [5, 6, 7, 8, 9, 10]) for (const w of [1, 3, 4]) { let s = createMatch({stage: 'summit', stocks: 3, players: [{char: me}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {x: 0, face: 1}); Object.assign(s.fighters[1], {x: gap, face: -1}); const L = []; let bad = ''; for (let i = 0; i < 150 && !L.includes('jab4'); i++) { const v0 = s.fighters[1]; s = step(s, [i % n < w ? ATTACK : 0, L.length ? SHIELD : 0]); if (s.events.some(e => e.k === 'hit')) { if (L.length && v0.hitstun === 0) bad = 'とぎれた'; L.push(s.fighters[0].move); } } assert.equal(L.join() + bad, 'jab1,jab2,jab3,jab4', `${me} ${gap} ${n}コマごと`); } });
test('方向を入れてしばらくしてから攻撃すると強攻撃', () => {
  let f = spawn(); run(f, 8, RIGHT); run(f, 1, RIGHT | ATTACK); assert.equal(f.move, 'ftilt');
  f = spawn(); run(f, 8, UP); run(f, 1, UP | ATTACK); assert.equal(f.move, 'utilt');
  f = spawn(); run(f, 8, DOWN); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dtilt');
});
test('方向と攻撃を同時に押すとスマッシュ', () => {
  let f = spawn(); run(f, 1, LEFT | ATTACK); assert.equal(f.move, 'fsmash'); assert.equal(f.face, -1);
  f = spawn(); run(f, 2, UP); run(f, 1, UP | ATTACK); assert.equal(f.move, 'usmash');
  f = spawn(); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dsmash');
});
test('スマッシュ方向の入力だけでスマッシュが出る', () => {
  let f = spawn(); run(f, 1, C_RIGHT); assert.equal(f.move, 'fsmash'); assert.equal(f.face, 1);
  f = spawn(); run(f, 1, C_LEFT); assert.equal(f.move, 'fsmash'); assert.equal(f.face, -1);
  f = spawn(); run(f, 1, C_UP); assert.equal(f.move, 'usmash');
  f = spawn(); run(f, 1, C_DOWN); assert.equal(f.move, 'dsmash');
});
test('ダッシュ中に攻撃するとダッシュ攻撃', () => { const f = spawn('astral', -4000); run(f, 20, RIGHT | RUN); run(f, 1, RIGHT | RUN | ATTACK); assert.equal(f.move, 'dash'); });
test('空中では方向に応じた空中攻撃が出る', () => {
  let f = airborne(); run(f, 1, ATTACK); assert.equal(f.move, 'nair');
  f = airborne(); run(f, 1, RIGHT | ATTACK); assert.equal(f.move, 'fair'); assert.equal(f.face, 1, '空中では向きが変わらない');
  f = airborne(); run(f, 1, LEFT | ATTACK); assert.equal(f.move, 'bair'); assert.equal(f.face, 1);
  f = airborne(); run(f, 1, UP | ATTACK); assert.equal(f.move, 'uair');
  f = airborne(); run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dair');
  f = airborne(); run(f, 1, C_LEFT); assert.equal(f.move, 'bair');
});
test('スマッシュは攻撃を押し続けると最大までたまり、離すと出る', () => {
  const m = MOVES.astral.fsmash;
  const full = spawn(); run(full, 1, RIGHT | ATTACK); let n = 1; while (full.st === 'attack' && n < 400) { run(full, 1, ATTACK); n++; }
  assert.equal(n - 1, m.total + m.charge.max + 120, 'ため最大のぶんだけ長くなる');
  const none = spawn(); run(none, 1, RIGHT | ATTACK); run(none, m.charge.from + 2, 0); assert.equal(none.charge, 0);
  const half = spawn(); run(half, 1, RIGHT | ATTACK); run(half, m.charge.from + 30, ATTACK); assert.equal(half.charge, 30); run(half, 1, 0); run(half, 3, 0); assert.equal(half.charge, 30); assert.equal(half.t, m.charge.from + 4);
});
test('空中攻撃が終わると空中の状態に戻る', () => { const f = airborne('elfin'); f.y += 9000; run(f, 1, UP | ATTACK); run(f, MOVES.elfin.uair.total, 0); assert.equal(f.st, 'air'); assert.equal(f.move, ''); });
test('空中攻撃中に着地すると、その技の着地硬直になる', () => {
  const f = spawn(); run(f, CHARS.astral.jumpSquat + 1, 0 | JUMP); run(f, 1, 0); while (f.vy > -100) run(f, 1, 0);
  run(f, 1, DOWN | ATTACK); assert.equal(f.move, 'dair');
  while (!f.ground) run(f, 1, 0);
  assert.equal(f.st, 'land'); assert.equal(f.lag, MOVES.astral.dair.landLag); assert.equal(f.move, '');
  run(f, MOVES.astral.dair.landLag - 1, 0); assert.equal(f.st, 'land'); run(f, 1, 0); assert.equal(f.st, 'idle');
});
test('攻撃中はジャンプも移動もできない', () => {
  const f = spawn(); run(f, 8, RIGHT); run(f, 1, RIGHT | ATTACK); run(f, 5, LEFT | JUMP);
  assert.equal(f.st, 'attack'); assert.equal(f.ground, true); assert.equal(f.face, 1);
});
test('右スティックを強攻撃に設定していると、倒した方向の強攻撃が出る', () => {
  let f = spawn(); run(f, 1, C_RIGHT | CTILT); assert.equal(f.move, 'ftilt'); assert.equal(f.face, 1);
  f = spawn(); run(f, 1, C_LEFT | CTILT); assert.equal(f.move, 'ftilt'); assert.equal(f.face, -1);
  f = spawn(); run(f, 1, C_UP | CTILT); assert.equal(f.move, 'utilt');
  f = spawn(); run(f, 1, C_DOWN | CTILT); assert.equal(f.move, 'dtilt');
});
test('強攻撃の設定でも、空中では倒した方向の空中攻撃が出る', () => {
  let f = airborne(); run(f, 1, C_LEFT | CTILT); assert.equal(f.move, 'bair');
  f = airborne(); run(f, 1, C_UP | CTILT); assert.equal(f.move, 'uair');
});
test('強攻撃の設定は、ボタンでのスマッシュには影響しない', () => { const f = spawn(); run(f, 1, LEFT | ATTACK | CTILT); assert.equal(f.move, 'fsmash'); });
test('アストラルの技の発生とダメージは設計の表どおり（吹っ飛ばしと後隙は、コンボ用・撃墜用に分けて調整してある）', () => {
  const m = MOVES.astral, row = (id, i = 0) => { const h = m[id].hits[i]; return [h.f0, h.dmg]; };
  assert.deepEqual(row('jab4'), [12, 60]); assert.deepEqual(row('ftilt'), [12, 125]); assert.deepEqual(row('utilt'), [11, 120]);
  assert.deepEqual(row('dtilt'), [7, 80]); assert.deepEqual(row('dash'), [15, 140]); assert.deepEqual(row('fsmash'), [29, 220]);
  assert.deepEqual(row('usmash'), [25, 170]); assert.deepEqual(row('dsmash'), [27, 190]);
  assert.deepEqual(row('nair', 0), [7, 80]); assert.equal(m.nair.hits[1].dmg, 65); assert.deepEqual(row('fair'), [8, 100]); assert.deepEqual(row('bair'), [10, 140]);
  assert.deepEqual(row('uair'), [9, 110]); assert.deepEqual(row('dair', 0), [13, 150]); assert.deepEqual(row('dair', 1), [13, 120]);
});
test('空中攻撃の発生・全体・着地の隙は表どおり（全体は原作に近づけ、着地すれば早く動ける）', () => {
  const row = (c, id) => { const m = MOVES[c][id]; return [m.hits[0].f0, m.total, m.landLag]; };
  assert.deepEqual(['nair', 'fair', 'bair', 'uair', 'dair'].map(id => row('astral', id)), [[7, 44, 6], [8, 28, 4], [10, 50, 11], [9, 42, 7], [13, 50, 14]]);
  assert.deepEqual(['nair', 'fair', 'bair', 'uair', 'dair'].map(id => row('elfin', id)), [[4, 40, 6], [7, 36, 9], [9, 40, 11], [10, 45, 11], [13, 59, 16]]);
});

test('スマッシュは最大まで溜めたあとも、押している間は 2 秒まで構えていられる。威力は 1.4 倍のまま', () => {
  let s = createMatch({stage: 'altar', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[0], {st: 'attack', move: 'fsmash', t: 0, ground: true, y: 0, plat: -1}); const from = MOVES.astral.fsmash.charge.from; let held = 0;
  for (let i = 0; i < 400; i++) { s = step(s, [ATTACK, 0]); const f = s.fighters[0]; if (f.move === 'fsmash' && f.t === from) held++; if (held === 100) assert.equal(f.charge, 60); }
  assert.ok(held >= 180 && held <= 182, '構えていた長さ ' + held);
});
// 原作の弱: 1〜3 段目は相手を浮かせず、地面に立たせたままのけぞらせる。先のほうで当てると手前へ引き寄せて、次の段が届く
const ESCAPE = {ガード: () => SHIELD, 後ろに倒す: () => RIGHT, 前に倒す: () => LEFT, 上: () => UP, ジャンプ: i => i % 2 ? JUMP : 0, 後ろへジャンプ: i => (i % 2 ? JUMP : 0) | RIGHT, 攻撃: i => i % 2 ? ATTACK : 0, 回避: i => i % 2 ? SHIELD | RIGHT : RIGHT};
test('弱 4 段は、1 段目が当たれば、相手がどう逃げようとしても最後までつながる', () => {
  const bad = [];
  for (const me of ['astral', 'elfin']) for (const other of ['elfin', 'astral']) for (const dmg of [0, 300, 600, 1000, 1500]) for (let gap = 600; gap <= 2300; gap += 100) for (const e in ESCAPE) {
    let s = createMatch({stage: 'altar', stocks: 3, players: [{char: me}, {char: other}]}), was = dmg; const hit = []; Object.assign(s.fighters[0], {x: -1500, face: 1}); Object.assign(s.fighters[1], {x: -1500 + gap, face: -1, dmg});
    for (let i = 0; i < 170; i++) { s = step(s, [i % 2 ? 0 : ATTACK, hit.length ? ESCAPE[e](i) : 0]); const [a, v] = s.fighters; if (v.dmg !== was) { was = v.dmg; hit.push(a.move); if (a.move !== 'jab4' && !v.ground) { bad.push(`${me} → ${other} ${dmg / 10}% ${gap} ${a.move} で浮いた`); break; } } if (i > 20 && a.st !== 'attack') break; }
    if (hit.length && hit[0] === 'jab1' && hit.join() !== 'jab1,jab2,jab3,jab4') bad.push(`${me} → ${other} ${dmg / 10}% ${gap} ${e}: ${hit}`); }
  assert.equal(bad.length, 0, bad.length + ' 件: ' + bad.slice(0, 12).join(' / '));
});
