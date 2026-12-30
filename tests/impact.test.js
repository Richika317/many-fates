import test from 'node:test'; import assert from 'node:assert/strict';
import {willKO, decisive, Impact} from '../js/app/impact.js'; import {createMatch, step} from '../js/sim/match.js';
const mk = (stocks, vx) => { const s = createMatch({stage: 'altar', stocks: 3, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s.fighters[1], {stocks, y: 1500, ground: false, plat: -2, st: 'tumble', hitstun: 90, vx, vy: 200, inv: 0, dmg: 1500}); return s; };
test('決めの一撃の見きわめ: このまま飛べば撃墜されるときだけ、最後のストックのときだけ', () => {
  assert.equal(willKO(mk(1, 900), 1), true); assert.equal(willKO(mk(1, 60), 1), false); assert.equal(decisive(mk(1, 900), 1), true); assert.equal(decisive(mk(2, 900), 1), false);
  const s = mk(1, 900), a = JSON.stringify(s); willKO(s, 1); assert.equal(JSON.stringify(s), a, '本物の対戦は変えない');
});
test('カットインは 30 コマ止まり、白黒は 50 コマに 1 回まで。弱い当たりでは出ない', () => {
  globalThis.document = {createElement: () => ({classList: {add() {}, remove() {}}, style: {setProperty() {}}, hidden: true})};
  const m = new Impact({append() {}}, {style: {}}), s = mk(1, 900); s.fighters[0].hitlag = 9; s.fighters[0].st = 'attack'; s.fighters[0].move = 'fsmash'; s.events = [{k: 'hit', slot: 1, x: 0, y: 0, v: 200}]; m.consume(s, ['#f00', '#00f']); assert.equal(m.hold, 30); let n = 0; while (m.tick()) n++; assert.equal(n, 29);
  m.clear(); const w = mk(3, 900); w.frame = 200; w.events = [{k: 'hit', slot: 1, x: 0, y: 0, v: 30}]; m.consume(w, []); assert.equal(m.bw, 0); w.events[0].v = 200; m.consume(w, []); assert.ok(m.bw > 0); assert.equal(m.hold, 0); m.bw = 0; w.frame += 20; m.consume(w, []); assert.equal(m.bw, 0); w.frame += 40; m.consume(w, []); assert.ok(m.bw > 0); delete globalThis.document;
});
