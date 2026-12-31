import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LEFT, RIGHT, UP, DOWN, ATTACK, SPECIAL, JUMP, RUN, C_LEFT, C_RIGHT, C_UP, C_DOWN, CTILT} from '../js/sim/input.js';
import {MOVES} from '../js/sim/moves.js';
import {CHARS} from '../js/sim/chars.js';
import {STAGES} from '../js/sim/stage.js';
import {createMatch, step} from '../js/sim/match.js';
import {hittable, land} from '../js/sim/combat.js';
import {Cpu} from '../js/app/ai.js';
import {spawn, run} from './helpers.js';
const G = STAGES.altar.ground, other = c => c === 'astral' ? 'elfin' : 'astral';
const duel = (c, gap, pct = 0) => { const s = createMatch({stage: 'summit', stocks: 2, players: [{char: c}, {char: other(c)}]}); s.fighters[0].x = -2500; s.fighters[0].face = 1; s.fighters[1].x = -2500 + gap; s.fighters[1].dmg = pct * 10; return s; };
const stunned = v => v.st === 'hitstun' || v.st === 'tumble';
const free = a => a.st === 'idle' || a.st === 'walk' || a.st === 'dash' || a.st === 'land' || a.st === 'crouch';
// 技の途中から始めて、moves の順に「相手がひるんでいる間に」当て続けられる入力を探す。見つかれば当てた数を返す
function chain(s0, moves) {
  let best = 0, bestLog = [];
  const go = (s, i, log) => {
    if (i > best) { best = i; bestLog = log; } if (i === moves.length || best === moves.length) return;
    // 着地して動けるようになるまで前へ倒しておく（急降下は 2 通り試す）
    for (const drift of [RIGHT, 0, LEFT]) for (const ff of [false, true]) {
      let t = s; for (let k = 0; k < 60 && !(t.fighters[0].ground && free(t.fighters[0]) && t.fighters[0].st !== 'land'); k++) { if (!stunned(t.fighters[1])) return; const a = t.fighters[0]; t = step(t, [(a.ground ? RIGHT : drift) | (ff && !a.ground && a.vy < 0 && !a.ff && !(a.lastInp & DOWN) ? DOWN : 0), 0]); }
      for (const wait of [0, 2, 5, 9]) for (const delay of moves[i] === 'fair' ? [0, 3, 6, 10] : [0, 4, 8, 12]) for (const full of [0, 1]) for (const dir of [RIGHT, 0, LEFT]) {
        let u = t; const inp = [];
        for (let k = 0; k < wait; k++) inp.push(RIGHT | RUN);
        inp.push(dir | JUMP, dir | (full ? JUMP : 0), dir | (full ? JUMP : 0), dir | (full ? JUMP : 0)); for (let k = 0; k < delay; k++) inp.push(dir); inp.push(dir | (moves[i] === 'fair' ? C_RIGHT : SPECIAL | UP));
        for (let k = 0; k < 45; k++) { const v = u.fighters[1]; if (!stunned(v)) break; const d0 = v.dmg; u = step(u, [k < inp.length ? inp[k] : dir, 0]); if (u.fighters[1].dmg > d0) { go(u, i + 1, [...log, `${moves[i]} 待${wait} 遅${delay} ${full ? '大' : '小'} ${dir === RIGHT ? '前' : dir ? '後' : '-'}${ff ? ' 急' : ''}`]); break; } if (u.fighters[0].st !== 'attack' && k > inp.length + 2) break; }
        if (best === moves.length) return;
      }
    }
  };
  go(s0, 0, []); return {n: best, log: bestLog};
}
test('下強は斜め上へ飛び、空中前につながる（2 人とも）', () => {
  for (const c of ['astral', 'elfin']) { const h = MOVES[c].dtilt.hits[0]; assert.ok(h.angle >= 55 && h.angle <= 72);
    for (const pct of [0, 30, 60]) { let s = duel(c, 1100, pct); s = step(s, [C_DOWN | CTILT, 0]); for (let i = 0; i < 14 && s.fighters[1].dmg === pct * 10; i++) s = step(s, [0, 0]); assert.ok(stunned(s.fighters[1])); assert.equal(chain(s, ['fair']).n, 1, `${c} @${pct}%`); } }
});
const koAt = (c, h) => { for (let p = 0; p <= 300; p += 5) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: c}, {char: other(c)}]}); const [a, v] = s.fighters; a.x = -500; v.x = 500; v.dmg = p * 10; land(s, a, v, h, 1000, 1, v.x, v.y + 1000); for (let i = 0; i < 260; i++) { s = step(s, [0, 0]); if (s.fighters[1].stocks < 2) return p; } } return 999; };
// 相手がひるみのあと台へ戻ろうとしても（横＋空中ジャンプ）、横か上の線を越える％。koAt は落ちていくだけの相手も撃墜に数えるので、実戦より低く出る
const realKo = (c, o, h, air = true) => { for (let p = 0; p <= 300; p += 5) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: c}, {char: o}]}); const [a, v] = s.fighters; a.x = -900; Object.assign(v, {x: 0, dmg: p * 10}, air ? {y: 700, ground: false, plat: -2, st: 'air'} : {}); land(s, a, v, h.angle > 90 ? {...h, angle: 180 - h.angle} : h, 1050, 1, 0, 1700);
  for (let i = 0, y = 700; i < 200; i++) { const f = s.fighters[1]; y = f.y; s = step(s, [0, stunned(f) ? 0 : LEFT | (i % 2 ? JUMP : 0)]); if (s.fighters[1].stocks < 2) { if (y > -3000) return p; break; } if (i > 90 && !stunned(f)) break; } } return 999; };
test('横へ飛ばす撃墜技: 台の中央から、戻ろうとする相手でも決めた％の前後で撃墜できる（2 人の相手の平均）', () => {
  for (const [c, id, want] of [['elfin', 'bair', 120], ['astral', 'bair', 130], ['astral', 'ftilt', 150], ['astral', 'fsmash', 112]]) { const k = ['astral', 'elfin'].map(o => realKo(c, o, MOVES[c][id].hits[0], id === 'bair')); assert.ok(Math.abs((k[0] + k[1]) / 2 - want) <= 5 && Math.abs(k[0] - k[1]) <= 25, `${c}.${id} ${k.join('% / ')}%（目標 ${want}）`); }
});
test('撃墜できる技は、その強さに見合う隙がある（原作のアイク・クラウド・ルフレの同じ技が目安）', () => {
  const row = (c, id) => { const m = MOVES[c][id]; return [m.hits[0].f0, m.total, m.landLag || 0]; };
  assert.deepEqual([row('astral', 'bair'), row('astral', 'ftilt'), row('elfin', 'bair'), row('elfin', 'uair')], [[10, 50, 11], [12, 41, 0], [9, 40, 11], [10, 45, 11]]);
});
test('空中下はメテオ: 空中の相手を真下へ、ふつうの落下より速く落とす', () => {
  for (const c of ['astral', 'elfin']) for (const h of MOVES[c].dair.hits.filter((h, i) => i === 0 || h.angle === 270)) { assert.equal(h.angle, 270); let s = duel(c, 0, 80); const v = s.fighters[1]; Object.assign(v, {x: 9500, y: 800, ground: false, plat: -2, st: 'air'}); land(s, s.fighters[0], v, h, 1000, 1, v.x, v.y); assert.equal(v.vx, 0); assert.ok(v.vy < -CHARS[v.char].fallMax, `${c} ${v.vy}`); v.hitlag = 0; s = step(s, [0, 0]); assert.ok(s.fighters[1].vy < -CHARS[v.char].fallMax, '頭打ちにならない'); }
});
test('空中上は、小ジャンプの降りぎわに出すと目の前の地上の相手に当たる', () => {
  for (const c of ['astral', 'elfin']) for (const gap of [900, 1150]) { let hit = false; for (let q = 8; q < 34 && !hit; q++) { let s = duel(c, gap); s = step(s, [JUMP, 0]); for (let i = 0; i < 44; i++) { s = step(s, [i === q ? C_UP : 0, 0]); if (s.fighters[1].dmg > 0) hit = true; } } assert.ok(hit, `${c} ${gap}`); }
});
test('アストラルの上必殺技の高さは前の約半分', () => {
  const f = spawn(); Object.assign(f, {x: 9000, y: 3000, ground: false, plat: -2, st: 'air', vy: 0}); let top = 0, low = 1e9; run(f, 1, SPECIAL | UP); for (let i = 0; i < 60; i++) { run(f, 1, 0); if (i < 12) low = Math.min(low, f.y); top = Math.max(top, f.y - low); } assert.ok(top > 3000 && top < 4200, '高さ ' + top);
});
test('エルフィンの上必殺技はワープ: 消えている間は当たらず、倒した方向へ移る。倒さなければ真上', () => {
  const m = MOVES.elfin.uspecial.move, go = inp => { const f = spawn('elfin'); Object.assign(f, {x: 9500, y: 3000, ground: false, plat: -2, st: 'air', vy: 0}); run(f, 1, SPECIAL | UP); run(f, m.f0 - 1, inp); run(f, m.f1 - m.f0, inp); assert.equal(hittable(f), false); run(f, 1, inp); run(f, 1, 0); assert.equal(hittable(f), true); return [f.x - 9500, f.y - 3000]; };
  const u = go(0); assert.equal(u[0], 0); assert.ok(u[1] > 3500 && u[1] < 5000, String(u)); const r = go(RIGHT); assert.ok(r[0] > 3500 && Math.abs(r[1]) < 700, String(r)); const d = go(UP | LEFT); assert.ok(d[0] < -2500 && d[1] > 2300, String(d));
});
test('台の下は逆三角形: 坂に頭をぶつけても上へ滑り、崖か台の上に戻れる', () => {
  for (const c of ['astral', 'elfin']) for (const [x, side] of [[-4600, -1], [4600, 1], [-5800, -1]]) {
    const f = spawn(c); const down = Math.round(G.depth * (1 - Math.abs(x) / 6600)); Object.assign(f, {x, y: -down - CHARS[c].height - 300, ground: false, plat: -2, st: 'air', vy: 0, vx: 0, jumps: 1});
    let y0 = f.y, ok = false; run(f, 1, JUMP); for (let i = 0; i < 15; i++) run(f, 1, 0); if (f.st === 'ledge') continue; assert.ok(f.y > y0 + 1300, `${c} ${x}: 空中ジャンプで上がる ${f.y - y0}`); assert.ok(side < 0 ? f.x < x : f.x > x, '外へずれる');
    run(f, 1, SPECIAL | UP); for (let i = 0; i < 110 && !ok; i++) { run(f, 1, c === 'elfin' ? UP : 0); ok = f.st === 'ledge' || f.ground; } assert.ok(ok, `${c} ${x}: 戻れた ${f.x},${f.y} ${f.st}`);
  }
});
test('上必殺技は、昇っている途中で崖の所に来たら打ち切ってつかまる', () => {
  for (const c of ['astral', 'elfin']) { const f = spawn(c); Object.assign(f, {x: G.x0 - 400, y: -3600, ground: false, plat: -2, st: 'air', vy: 0, face: -1}); run(f, 1, SPECIAL | UP); let t = 0; while (f.st !== 'ledge' && t++ < 40) run(f, 1, c === 'elfin' ? UP : RIGHT); assert.equal(f.st, 'ledge', c); assert.equal(f.move, ''); assert.ok(t < MOVES[c].uspecial.total - 10); }
});
test('CPU は、撃墜できそうな時だけスマッシュを振る', () => {
  for (const lv of [3, 6, 9]) { let n = 0, bad = 0; for (let seed = 1; seed <= 2; seed++) { let s = createMatch({stage: 'altar', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); const a = new Cpu(lv, seed), b = new Cpu(5, seed + 5); for (let i = 0; i < 9000 && !s.over; i++) { const was = s.fighters[0].move, foe = s.fighters[1].dmg; s = step(s, [a.think(s, 0), b.think(s, 1)]); const m = s.fighters[0].move; if (m !== was && /smash/.test(m)) { n++; if (foe < 550) bad++; } } } assert.equal(bad, 0, `Lv${lv}: 低い％で ${bad}/${n} 回`); }
});
