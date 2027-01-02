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
const fresh = d => Math.trunc(d * 1.05);   // 記録に無い技は 1.05 倍（原作）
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
    s = play(s, 40); assert.equal(s.fighters[1].dmg, fresh(PROJ[kind].dmg), c); assert.equal(s.projs.length, 0); assert.ok(s.fighters[1].x > 3000, '進む向きへ飛ばす');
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
test('飛び道具も状態の一部: コピーとハッシュに含まれる', () => {
  let s = mk('elfin', 'astral'); s = play(s, 1, SPECIAL); s = play(s, MOVES.elfin.nspecial.shoot.f + 2); const c = clone(s); assert.equal(hash(c), hash(s)); c.projs[0].x += 1; assert.notEqual(hash(c), hash(s)); assert.notEqual(c.projs[0], s.projs[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});
// ---- アストラルの必殺技 ----
const until = (s, n, a = 0, b = 0, f = () => {}) => { for (let i = 0; i < n; i++) { s = step(s, [a, b]); f(s, i); } return s; };
test('通常必殺: 小さい火球を飛ばす。後隙は原作のルフレのサンダーくらい', () => {
  const m = MOVES.astral.nspecial; assert.equal(m.shoot.kind, 'ember'); assert.ok(m.total - m.shoot.f <= 24); assert.ok(PROJ.ember.r < PROJ.fire.r && PROJ.ember.dmg < PROJ.fire.dmg);
  let s = mk('astral', 'elfin', 3000); s = play(s, 1, SPECIAL); s = play(s, 45); assert.equal(s.fighters[1].dmg, fresh(PROJ.ember.dmg)); assert.ok(s.fighters[1].x > 3000);
});
test('横必殺: ちょうど 3 回斬り、3 回目で軽く浮かせる（コンボの始まり。本人の注文）。0〜100％で途中で抜けられない', () => {
  for (const pct of [0, 50, 100]) for (const gap of [900, 1800, 2600]) {
    let s = mk('astral', 'elfin', gap); s.fighters[1].dmg = pct * 10; s = play(s, 1, SPECIAL | RIGHT); let n = 0, free = false, launched = false;
    s = until(s, 150, 0, 0, t => { const v = t.fighters[1]; n += t.events.filter(e => e.k === 'hit' && e.slot === 1).length; if (n > 0 && n < 3 && v.hitstun <= 0) free = true; if (n === 3 && v.vy > 60 && v.vx < 200) launched = true; });
    assert.equal(n, 3, `${pct}% ${gap}`); assert.equal(free, false, '途中で抜けられない'); assert.ok(launched);
  }
});
test('横必殺: 当たらなければ、最後まで振って大きな隙が出る。後ろの相手には当たらない', () => {
  let s = mk('astral', 'elfin', 6400); s = play(s, 1, SPECIAL | RIGHT); let n = 0; s = until(s, 100, 0, 0, t => { if (t.fighters[0].st === 'attack') n++; }); const c = MOVES.astral.sspecial; assert.ok(n >= c.hits[2].f1 + 20, '全体 ' + n); assert.equal(s.fighters[1].dmg, 0);
  let b = mk('astral', 'elfin', -900); b.fighters[0].x = 0; b.fighters[1].x = -900; b.fighters[0].face = 1; b = play(b, 1, SPECIAL | RIGHT); b = play(b, 90); assert.equal(b.fighters[1].dmg, 0, '後ろには当たらない');
});
test('上必殺: 当て続けながら上がり、最後に斜め下へたたき落とす', () => {
  for (const pct of [0, 60, 120]) { let s = mk('astral', 'elfin', 700); s.fighters[1].dmg = pct * 10; s = play(s, 1, SPECIAL | UP); let n = 0, top = 0, last = null;
    s = until(s, 90, 0, 0, t => { const v = t.fighters[1], h = t.events.filter(e => e.k === 'hit' && e.slot === 1).length; n += h; if (h) last = {vx: v.vx, vy: v.vy}; top = Math.max(top, v.y); });
    assert.ok(n >= 7, `${pct}%: ${n} 回`); assert.ok(top > 2000, '一緒に上がる ' + top); assert.ok(last.vy < -100 && last.vx > 60, '斜め下へ ' + JSON.stringify(last)); }
});
test('上必殺: 頂点の空中で叩き切り、降りない。そのあとは尻もち落下で、着地するまで何も出せない。崖には戻れる', () => {
  let s = mk('astral', 'elfin', 6400); s = play(s, 1, SPECIAL | UP); let y36 = 0, y44 = 0; s = until(s, 54, 0, 0, t => { const a = t.fighters[0]; if (a.t === 36) y36 = a.y; if (a.t === 45) y44 = a.y; });
  assert.ok(y36 > 2800); assert.ok(Math.abs(y44 - y36) < 200, '叩き切る間は高さを保つ'); const f = s.fighters[0]; assert.equal(f.st, 'air'); assert.equal(f.help, 1);
  for (const i of [ATTACK, SPECIAL, JUMP, SHIELD]) { const q = play(s, 3, i); assert.equal(q.fighters[0].st, 'air', '尻もち落下中は動けない ' + i); }
  const x = f.x, q = play(s, 12, LEFT); assert.ok(q.fighters[0].x < x, '左右には流れる'); s = until(s, 120, 0, 0, () => {}); assert.equal(s.fighters[0].st, 'idle'); assert.equal(s.fighters[0].help, 0);
  let o = mk('astral', 'elfin', 0); Object.assign(o.fighters[0], {x: 7600, y: -1800, ground: false, plat: -2, st: 'air', face: -1, jumps: 0, vy: 0}); o = play(o, 1, SPECIAL | UP); o = play(o, 60, LEFT); assert.ok(o.fighters[0].st === 'ledge' || o.fighters[0].ground, o.fighters[0].st);
});
test('上必殺: 上がり始めはひるまない', () => {
  const m = MOVES.astral.uspecial; let t = mk('astral', 'astral', 900); t.fighters[1].face = -1; Object.assign(t.fighters[0], {st: 'attack', move: 'uspecial', t: m.armor.f0, noUp: true}); Object.assign(t.fighters[1], {st: 'attack', move: 'jab1', t: MOVES.astral.jab1.hits[0].f0 - 1}); t = play(t, 3, 0, 0);
  assert.ok(t.fighters[0].dmg > 0); assert.equal(t.fighters[0].move, 'uspecial');
});
test('下必殺: 盾を構えて突進し、当たると止まって吹き飛ばす', () => {
  let s = mk('astral', 'elfin', 2600); s.fighters[1].dmg = 600; s = play(s, 1, SPECIAL | DOWN); let at = 0; s = until(s, 60, 0, 0, t => { if (!at && t.fighters[1].dmg > 600) at = t.fighters[0].x; });
  assert.ok(at > 800, '前へ進んで当てる ' + at); assert.ok(s.fighters[1].x > 4000); assert.ok(s.fighters[0].x < at + 500, '通り抜けない');
  let m = mk('astral', 'elfin', 6400); m = play(m, 1, SPECIAL | DOWN); m = play(m, 60); assert.ok(m.fighters[0].x > 2500 && m.fighters[0].x < 4800, String(m.fighters[0].x));
});
test('下必殺: 前から来た飛び道具をはね返し、撃った相手に当たる。後ろからの弾は返せない', () => {
  let s = mk('astral', 'elfin', 6400); s.fighters[1].face = -1; s.projs.push({id: 90, owner: 1, kind: 'fire', x: 2400, y: 1000, dir: -1, t: 0, hit: [], pw: 1000, mv: '', rep: 100000}); s = play(s, 1, SPECIAL | DOWN); let n = 0; s = until(s, 60, 0, 0, t => { n += t.events.filter(e => e.k === 'reflect').length; });
  assert.equal(n, 1); assert.equal(s.fighters[0].dmg, 0); assert.equal(s.fighters[1].dmg, Math.trunc(PROJ.fire.dmg * 1.3), '1.3 倍で返る');
  let b = mk('astral', 'elfin', 5000); b.fighters[1].y = 4000; b.projs.push({id: 90, owner: 1, kind: 'fire', x: -2400, y: 1000, dir: 1, t: 0, hit: [], pw: 1000, mv: '', rep: 100000}); b = play(b, 1, SPECIAL | DOWN); b = play(b, 60); assert.ok(b.fighters[0].dmg > 0);
  const c = clone(s); c.projs.push({id: 5, owner: 0, kind: 'fire', x: 0, y: 0, dir: 1, t: 0, hit: [], pw: 1000, mv: '', rep: 100000}); const d = clone(c); d.projs[d.projs.length - 1].pw = 1300; assert.notEqual(hash(c), hash(d));
});
// ---- エルフィンの必殺技 ----
const E = MOVES.elfin, cast = (s, inp, hold) => { s = play(s, 1, inp); s = play(s, hold, inp); return s; };
test('通常必殺: 長押しで火球が大きく強くなる（最大 1.5 倍）', () => {
  const shot = hold => { let s = cast(mk('elfin', 'astral', 4500), SPECIAL, hold), pw = 0; s = until(s, 140, 0, 0, t => { if (t.projs[0]) pw = t.projs[0].pw; }); return {pw, dmg: s.fighters[1].dmg}; };
  const a = shot(0), b = shot(35), c = shot(70); assert.equal(a.pw, 1000); assert.equal(a.dmg, fresh(PROJ.fire.dmg)); assert.ok(b.pw > 1100 && b.pw < 1500); assert.equal(c.pw, 1500); assert.equal(c.dmg, fresh(PROJ.fire.dmg * 1.5)); assert.ok(b.dmg > a.dmg && b.dmg < c.dmg);
  // 大きさ: 高い所の相手に、ためた火球だけが触れる
  const reach = pw => { const s = mk('elfin', 'astral', 2000); Object.assign(s.fighters[1], {y: 1000 + PROJ.fire.r + 90, ground: false, plat: -2, st: 'air', inv: 0}); s.projs.push({id: 9, owner: 0, kind: 'fire', x: 1850, y: 1000, dir: 1, t: 0, hit: [], pw, mv: '', rep: 100000}); return step(s, [0, 0]).fighters[1].dmg > 0; }; assert.equal(reach(1000), false); assert.equal(reach(1500), true);
});
test('横必殺: 杖から雷を横に出す。ためるほど遠くへ届き、強くなる', () => {
  const far = hold => { let r = 0, d = 0; for (let gap = 800; gap <= 6000; gap += 200) { let s = cast(mk('elfin', 'astral', gap), SPECIAL | RIGHT, hold); s = play(s, 60); if (s.fighters[1].dmg) { r = gap; d = s.fighters[1].dmg; } } return [r, d]; };
  const a = far(0), b = far(30), c = far(100); assert.ok(a[0] >= 1800 && a[0] < 2900, String(a)); assert.ok(b[0] > a[0] + 500, String(b)); assert.ok(c[0] > b[0] + 700, String(c)); assert.ok(b[1] > a[1] && c[1] > b[1] && c[1] >= a[1] * 1.6, [a, b, c].join(' / '));
});
test('下必殺: 途中で離すと氷塊。火球より速く、約 10％ の確率で凍らせる', () => {
  assert.ok(PROJ.icebolt.vx > PROJ.fire.vx); let s = cast(mk('elfin', 'astral', 3500), SPECIAL | DOWN, 0); let kind = ''; s = until(s, 60, 0, 0, t => { if (t.projs[0]) kind = t.projs[0].kind; }); assert.equal(kind, 'icebolt'); assert.ok(s.fighters[1].dmg >= PROJ.icebolt.dmg);
  let n = 0; const N = 3000; for (let i = 0; i < N; i++) { let t = mk('elfin', 'astral', 2000); t.frame = i * 7; t.fighters[1].dmg = i % 900; t.projs.push({id: i % 50, owner: 0, kind: 'icebolt', x: 1700, y: 900, dir: 1, t: 0, hit: [], pw: 1000, mv: '', rep: 100000}); t = step(t, [0, 0]); if (t.fighters[1].st === 'frozen') n++; } assert.ok(n / N > .07 && n / N < .13, `${n}/${N}`);
});
test('凍った相手は動けないが、時間かレバガチャでとける。攻撃を当てると飛ぶ', () => {
  const ice = () => { const s = mk('elfin', 'astral', 1200); Object.assign(s.fighters[1], {st: 'frozen', t: 0, lag: 90, face: -1}); return s; };
  const time = mash => { let s = ice(), n = 0; while (s.fighters[1].st === 'frozen' && n < 200) { s = step(s, [0, mash && n % 2 ? ATTACK : 0]); n++; } return n; }; assert.ok(time(false) >= 85 && time(false) <= 92); assert.ok(time(true) < 60);
  let s = ice(); s = play(s, 1, ATTACK); s = play(s, 14); assert.ok(s.fighters[1].dmg > 0); assert.notEqual(s.fighters[1].st, 'frozen');
  let a = ice(); Object.assign(a.fighters[1], {y: 1500, ground: false, plat: -2}); a = play(a, 60); assert.equal(a.fighters[1].ground, true); assert.equal(a.fighters[1].st, 'frozen', '落ちても凍ったまま');
});
test('下必殺: 最大までためると竜巻。連続で当てながら押し、最後に吹き飛ばす', () => {
  for (const pct of [0, 80]) { let s = mk('elfin', 'astral', 2500); s.fighters[0].x = -4000; s.fighters[1].x = -1000; s.fighters[1].dmg = pct * 10; s = cast(s, SPECIAL | DOWN, 82); const x0 = s.fighters[1].x; let n = 0, kind = s.projs[0]?.kind, free = false, end = null;
    assert.equal(kind || 'tornado', 'tornado'); s = until(s, 200, 0, 0, t => { const v = t.fighters[1], h = t.events.filter(e => e.k === 'hit' && e.slot === 1); if (t.projs[0]) kind = t.projs[0].kind; n += h.length; if (h.length) end = {v: h[0].v, x: v.x, sp: Math.hypot(v.vx, v.vy)}; else if (n > 0 && t.projs.length && v.hitstun <= 0) free = true; });
    assert.equal(kind, 'tornado'); assert.ok(n >= 6, `${n} 回`); assert.ok(end.x > x0 + 1500, '押している ' + (end.x - x0)); assert.equal(free, false, '途中で抜けない'); assert.ok(end.v > PROJ.tornado.dmg * 2 && end.sp > 150, JSON.stringify(end)); }
});
test('竜巻と必殺技のためは、離すと止まる。最大ためは自動で出る', () => { let s = mk('elfin', 'astral', 6000); s = cast(s, SPECIAL | DOWN, E.dspecial.charge.max + E.dspecial.shoot.f + 3); assert.equal(s.projs.length, 1); });
test('横必殺: 最後の斬り上げは相手を吹っ飛ばさず浮かせ、0〜150％ のどこでも、どう逃げても、上必殺が全部つながる', () => {
  for (const other of ['astral', 'elfin']) for (const pct of [0, 30, 60, 100, 150]) for (const gap of [900, 2200]) for (const di of [0, 1, 2, 4, 8, 5, 6, 9, 10]) {
    let s = mk('astral', other, gap); s.fighters[1].dmg = pct * 10; s = step(s, [SPECIAL | RIGHT, 0]); let up = false, n = 0, slip = false, far = 0;
    for (let i = 0; i < 190 && !s.over; i++) { const a = s.fighters[0], v = s.fighters[1]; if (a.move === 'uspecial') up = true; const w = a.st === 'attack' && a.move === 'sspecial' && a.t >= 40; if (!up) far = Math.max(far, Math.abs(v.x - a.x));
      if (n > 0 && n < 10 && v.hitstun <= 0 && v.hitlag <= 0) slip = true; if (up && a.st !== 'attack') break; s = step(s, [!up && w ? (i % 2 ? UP | SPECIAL : UP) : 0, v.hitlag > 0 || v.hitstun > 0 ? (i % 3 ? di : 0) : di]); n += s.events.filter(e => e.k === 'hit' && e.slot === 1).length; }
    assert.ok(up && n >= 10, `${other} ${pct}% 距離${gap} 入力${di}: 合計 ${n} 回`); assert.equal(slip, false, `${other} ${pct}% 距離${gap} 入力${di}: 途中で動ける`); assert.ok(far < 3000, '飛びすぎ ' + far);
  }
});
