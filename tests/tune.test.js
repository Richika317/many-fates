import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOVES, THROWS, GRABS} from '../js/sim/moves.js';
import {createMatch, step} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
const C_UP = 2048, C_DOWN = 4096, CTILT = 16384, GRAB = 256, DOWN = 8;
const other = c => c === 'astral' ? 'elfin' : 'astral';
// 台の中央で当てたとき、何％から撃墜になるか（ベクトル変更なし）
const koAt = (atk, h) => { for (let p = 0; p <= 400; p += 5) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: atk}, {char: other(atk)}]}); const [a, v] = s.fighters; a.x = -500; v.x = 500; v.dmg = p * 10; land(s, a, v, h, 1000, 1, v.x, v.y + 1000); for (let i = 0; i < 260; i++) { s = step(s, [0, 0]); if (s.fighters[1].stocks < 2) return p; } } return 999; };
// 技を当てたあと、当てた側が相手より何フレーム早く動けるか（プラスなら次の技が間に合う）
const advantage = (atk, inp, pct, gap = 900) => {
  let s = createMatch({stage: 'summit', stocks: 2, players: [{char: atk}, {char: other(atk)}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; s.fighters[1].dmg = pct * 10;
  s = step(s, [inp, 0]); let hit = false, fa = -1, fv = -1;
  for (let i = 1; i < 200 && (fa < 0 || fv < 0); i++) { s = step(s, [0, 0]); const [a, v] = s.fighters; if (v.dmg > pct * 10) hit = true; if (hit && fa < 0 && a.st === 'idle') fa = i; if (hit && fv < 0 && v.st !== 'hitstun' && v.st !== 'tumble' && v.st !== 'land' && v.st !== 'down' && v.st !== 'tech') fv = i; }
  assert.ok(hit, atk + ' の技が当たらなかった'); return fv - fa;
};
test('コンボ用の技: 当てたあと、0％ でも 80％ でも当てた側が先に動ける。相手は近くに浮き、撃墜はしにくい', () => {
  for (const [c, id, inp] of [['astral', 'dtilt', C_DOWN | CTILT], ['astral', 'utilt', C_UP | CTILT], ['elfin', 'dtilt', C_DOWN | CTILT], ['elfin', 'utilt', C_UP | CTILT]]) {
    const h = MOVES[c][id].hits[0]; assert.ok(h.angle >= 70 && h.angle <= 90, `${c}.${id} 角度 ${h.angle}`); assert.ok(koAt(c, h) >= 220, `${c}.${id} は撃墜技ではない: ${koAt(c, h)}%`);
    for (const p of [0, 40, 80]) { const adv = advantage(c, inp, p, id === 'utilt' ? 300 : 900); assert.ok(adv >= 5, `${c}.${id} @${p}%: 有利 ${adv}F`); }
  }
});
test('弱攻撃は 1 段目から 2 段目へ間に合う長さ。空中攻撃のコンボ技は着地の隙が短い', () => {
  assert.ok(MOVES.astral.jab1.total <= 18 && MOVES.astral.jab2.total <= 18);
  for (const [c, id, lag] of [['astral', 'nair', 6], ['astral', 'uair', 7], ['elfin', 'nair', 6], ['elfin', 'uair', 6], ['elfin', 'fair', 7]]) assert.ok(MOVES[c][id].landLag <= lag, `${c}.${id} 着地 ${MOVES[c][id].landLag}F`);
  for (const [c, id] of [['astral', 'nair'], ['elfin', 'nair'], ['elfin', 'uair']]) assert.ok(koAt(c, MOVES[c][id].hits[0]) >= 220, `${c}.${id}`);
});
test('撃墜用の技: 台の中央から、決めた％のあたりで撃墜できる（強すぎず弱すぎず）', () => {
  const want = {astral: {fsmash: [85, 100], usmash: [105, 120], dsmash: [125, 145], bair: [110, 125], fair: [135, 150], ftilt: [140, 160], dash: [155, 175]}, elfin: {fsmash: [100, 120], usmash: [120, 140], dsmash: [140, 160], bair: [130, 145]}};
  for (const c in want) for (const id in want[c]) { const k = koAt(c, MOVES[c][id].hits[0]), [lo, hi] = want[c][id]; assert.ok(k >= lo && k <= hi, `${c}.${id}: ${k}%（目標 ${lo}〜${hi}）`); }
  assert.ok(MOVES.astral.fsmash.total >= 60, '強い技は隙も大きい');
});
test('投げ: 下投げと上投げはコンボ用（先に動ける・撃墜しない）、後ろ投げは撃墜用', () => {
  const adv = (dir, pct) => { let s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 900; s.fighters[1].dmg = pct * 10;
    s = step(s, [GRAB, 0]); for (let i = 0; i < GRABS.stand.f1 + 8; i++) s = step(s, [0, 0]); s = step(s, [dir, 0]); let fa = -1, fv = -1, out = false;
    for (let i = 1; i < 200 && (fa < 0 || fv < 0); i++) { s = step(s, [0, 0]); const [a, v] = s.fighters; if (v.st !== 'held') out = true; if (fa < 0 && a.st === 'idle') fa = i; if (out && fv < 0 && v.st !== 'hitstun' && v.st !== 'tumble' && v.st !== 'land' && v.st !== 'down' && v.st !== 'tech') fv = i; } return fv - fa; };
  for (const p of [0, 50]) { assert.ok(adv(DOWN, p) >= 8, '下投げ @' + p + '%: ' + adv(DOWN, p)); assert.ok(adv(4, p) >= 6, '上投げ @' + p + '%: ' + adv(4, p)); }
  assert.ok(koAt('astral', THROWS.d) >= 300); const b = koAt('astral', THROWS.b); assert.ok(b >= 135 && b <= 155, '後ろ投げ ' + b + '%'); assert.ok(koAt('astral', THROWS.f) >= 185);
});
test('弱い攻撃でひるんだまま着地しても、ひるみは残りの時間だけ続く（着地で消えない）', () => {
  let s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'elfin'}, {char: 'astral'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 900;
  s = step(s, [C_DOWN | CTILT, 0]); let landed = -1, stun = 0;
  for (let i = 1; i < 60 && landed < 0; i++) { const pre = s.fighters[1]; s = step(s, [0, 0]); const v = s.fighters[1]; if (!pre.ground && v.ground) { landed = i; stun = pre.hitstun; assert.equal(v.st, 'hitstun'); assert.ok(v.hitstun >= stun - 1 && v.hitstun > 0); } }
  assert.ok(landed > 0 && stun > 2, '着地したとき、まだひるみが残っている: ' + stun);
});
