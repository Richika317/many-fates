import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOVES, THROWS, GRABS} from '../js/sim/moves.js';
import {createMatch, step} from '../js/sim/match.js';
import {land} from '../js/sim/combat.js';
const C_UP = 2048, C_DOWN = 4096, CTILT = 16384, GRAB = 256, DOWN = 8;
const other = c => c === 'astral' ? 'elfin' : 'astral';
// 台の中央で当てたとき、何％から横か上の撃墜ラインを越えるか（ベクトル変更なし。台の外へ落ちただけは数えない）
const koAt = (atk, h) => { for (let p = 0; p <= 400; p += 5) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: atk}, {char: other(atk)}]}); const [a, v] = s.fighters; a.x = -500; v.x = 500; v.dmg = p * 10; land(s, a, v, h, 1000, 1, v.x, v.y + 1000); for (let i = 0, y = 0; i < 260; i++) { y = s.fighters[1].y; s = step(s, [0, 0]); if (s.fighters[1].stocks < 2) { if (y > -3000) return p; break; } } } return 999; };
// 技を当てたあと、当てた側が相手より何フレーム早く動けるか（プラスなら次の技が間に合う）
const advantage = (atk, inp, pct, gap = 900) => {
  let s = createMatch({stage: 'summit', stocks: 2, players: [{char: atk}, {char: other(atk)}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; s.fighters[1].dmg = pct * 10;
  s = step(s, [inp, 0]); let hit = false, fa = -1, fv = -1;
  for (let i = 1; i < 400 && (fa < 0 || fv < 0); i++) { s = step(s, [0, 0]); const [a, v] = s.fighters; if (v.dmg > pct * 10) hit = true; if (hit && fa < 0 && a.st === 'idle') fa = i; if (hit && fv < 0 && v.st !== 'hitstun' && v.st !== 'tumble' && v.st !== 'land' && v.st !== 'down' && v.st !== 'tech') fv = i; }
  assert.ok(hit, atk + ' の技が当たらなかった'); return fv - fa;
};
test('コンボ用の技: 序盤（0〜30％）は当てた側が先に動けて相手も近い。後半（120％）は遠くへ飛んでつながらない', () => {
  // 当てたあと、当てた側が動けるようになった瞬間の、相手までの距離
  const farAt = (atk, inp, pct, gap) => { let s = createMatch({stage: 'summit', stocks: 2, players: [{char: atk}, {char: other(atk)}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = gap; s.fighters[1].dmg = pct * 10; s = step(s, [inp, 0]);
    for (let i = 1; i < 200; i++) { s = step(s, [0, 0]); const [a, v] = s.fighters; if (v.dmg > pct * 10 && a.st === 'idle') return {d: Math.hypot(v.x - a.x, v.y - a.y), st: v.st}; } return {d: 0, st: ''}; };
  for (const [c, id, inp] of [['astral', 'dtilt', C_DOWN | CTILT], ['astral', 'utilt', C_UP | CTILT], ['elfin', 'dtilt', C_DOWN | CTILT], ['elfin', 'utilt', C_UP | CTILT]]) {
    const h = MOVES[c][id].hits[0], gap = id === 'utilt' ? 300 : 900; assert.ok(h.angle >= 60 && h.angle <= 90, `${c}.${id} 角度 ${h.angle}`); assert.ok(koAt(c, h) >= 180, `${c}.${id} は撃墜技ではない: ${koAt(c, h)}%`);
    for (const p of [0, 30]) { const adv = advantage(c, inp, p, gap), near = farAt(c, inp, p, gap); assert.ok(adv >= 5, `${c}.${id} @${p}%: 有利 ${adv}F`); assert.ok(near.d < 2900, `${c}.${id} @${p}%: 距離 ${Math.round(near.d)}`); }
    const late = farAt(c, inp, 120, gap); assert.equal(late.st, 'tumble', `${c}.${id} @120% は大きく吹っ飛ぶ`); assert.ok(late.d > 3000, `${c}.${id} @120%: 距離 ${Math.round(late.d)}`);
  }
});
test('弱攻撃は 1 段目から 2 段目へ間に合う長さ。空中攻撃のコンボ技は着地の隙が短い', () => {
  assert.ok(MOVES.astral.jab1.total <= 18 && MOVES.astral.jab2.total <= 18);
  for (const [c, id, lag] of [['astral', 'nair', 6], ['astral', 'uair', 7], ['elfin', 'nair', 6], ['elfin', 'fair', 9]]) assert.ok(MOVES[c][id].landLag <= lag, `${c}.${id} 着地 ${MOVES[c][id].landLag}F`);
  for (const [c, id] of [['astral', 'nair'], ['elfin', 'nair']]) assert.ok(koAt(c, MOVES[c][id].hits[0]) >= 200, `${c}.${id}`);
});
test('撃墜用の技: 台の中央から、決めた％のあたりで撃墜できる（強すぎず弱すぎず）', () => {
  const want = {astral: {usmash: [105, 125], dsmash: [120, 145], dash: [155, 185]}, elfin: {fsmash: [130, 155], usmash: [135, 150], uair: [130, 160]}};
  for (const c in want) for (const id in want[c]) { const k = koAt(c, id === 'usmash' ? MOVES[c][id].hits.filter(h => !h.need).pop() : MOVES[c][id].hits[0]), [lo, hi] = want[c][id]; assert.ok(k >= lo && k <= hi, `${c}.${id}: ${k}%（目標 ${lo}〜${hi}）`); }
  assert.ok(MOVES.astral.fsmash.total >= 45, '強い技は隙も大きい');
});
test('投げ: 下投げと上投げはコンボ用（先に動ける）。撃墜の強さは、上投げはアストラル、後ろ投げはエルフィンのほうが強い', () => {
  const adv = (dir, pct) => { let s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); s.fighters[0].x = 0; s.fighters[0].face = 1; s.fighters[1].x = 900; s.fighters[1].dmg = pct * 10;
    s = step(s, [GRAB, 0]); for (let i = 0; i < GRABS.astral.stand.f1 + 8; i++) s = step(s, [0, 0]); s = step(s, [dir, 0]); let fa = -1, fv = -1, out = false;
    for (let i = 1; i < 400 && (fa < 0 || fv < 0); i++) { s = step(s, [0, 0]); const [a, v] = s.fighters; if (v.st !== 'held') out = true; if (fa < 0 && a.st === 'idle') fa = i; if (out && fv < 0 && v.st !== 'hitstun' && v.st !== 'tumble' && v.st !== 'land' && v.st !== 'down' && v.st !== 'tech') fv = i; } return fv - fa; };
  for (const p of [0, 30]) { assert.ok(adv(DOWN, p) >= 8, '下投げ @' + p + '%: ' + adv(DOWN, p)); assert.ok(adv(4, p) >= 6, '上投げ @' + p + '%: ' + adv(4, p)); }
  const k = (c, id) => koAt(c, THROWS[c][id]); assert.ok(k('astral', 'd') >= 300); assert.ok(k('astral', 'u') >= 180 && k('astral', 'u') <= 210, '上投げ ' + k('astral', 'u')); assert.ok(k('elfin', 'u') > k('astral', 'u') + 60); assert.ok(k('elfin', 'b') < k('astral', 'b') - 10); assert.ok(k('elfin', 'f') >= 180 && k('astral', 'f') >= 180);
});
test('弱い攻撃でひるんだまま着地しても、ひるみは残りの時間だけ続く（着地で消えない）', () => {
  let s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'elfin'}, {char: 'astral'}]});
  Object.assign(s.fighters[1], {x: 900, y: 60, vx: 0, vy: -80, ground: false, plat: -2, st: 'hitstun', hitstun: 15});
  s = step(s, [0, 0]); const v = s.fighters[1]; assert.equal(v.ground, true); assert.equal(v.st, 'hitstun'); assert.equal(v.hitstun, 14);
  for (let i = 0; i < 13; i++) s = step(s, [0, 0]); assert.equal(s.fighters[1].st, 'hitstun'); s = step(s, [0, 0]); assert.equal(s.fighters[1].st, 'idle');
});
test('吹っ飛ぶ速さ: 同じ強さなら前より大きく飛ぶ（強さ × 3 が 1 フレームの速さ。撃墜する強さでは、撃墜ラインの遠さに合わせて 1 割ほど足す）', () => {
  const s = createMatch({stage: 'summit', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}), [a, v] = s.fighters; v.dmg = 100;
  land(s, a, v, {dmg: 100, angle: 90, kb: 60, kbg: 100}, 1000, 1, v.x, v.y + 1000); const kb = Math.round(v.hitstun / .4); assert.ok(Math.abs(v.vy - kb * 3) <= 8, `vy ${v.vy} kb ${kb}`);
  const S = d => { const t = createMatch({stage: 'summit', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}), [b, w] = t.fighters; w.dmg = d; land(t, b, w, {dmg: 100, angle: 90, kb: 60, kbg: 100}, 1000, 1, w.x, w.y + 1000); return w.vy / (w.hitstun / .4 * 3); }; assert.ok(S(1500) > S(200) * 1.06 && S(1500) < S(200) * 1.16);
});

test('エルフィンの横スマッシュ（ため無し）: 台の端なら、ベクトル変更で耐えられても 130％ で横の撃墜ラインを越える', () => {
  for (const vic of ['astral', 'elfin']) for (const inp of [0, 1, 4, 5, 8, 9]) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: 'elfin'}, {char: vic}]}); const [a, v] = s.fighters; a.x = 4800; v.x = 5800; v.dmg = 1300; land(s, a, v, MOVES.elfin.fsmash.hits[0], 1000, 1, v.x, v.y + 1000);
    let y = 0, n = 0; while (s.fighters[1].stocks === 2 && n++ < 200) { y = s.fighters[1].y; s = step(s, [0, inp]); } assert.ok(s.fighters[1].stocks < 2 && y > -3000, `${vic} 入力${inp} 高さ${y}`); }
});
