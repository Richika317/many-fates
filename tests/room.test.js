// 通信対戦の部屋: 集まる・始める・抜ける・試合が全員同じになる
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, hash, step, suddenDeath} from '../js/sim/match.js';
import {SD} from '../js/sim/arena.js';
import {Room, cleanName, delayFor, SILENT} from '../js/net/room.js';
import {simId} from '../js/net/simid.js';
const rnd = seed => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const BITS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 131072];
const mash = seed => { const r = rnd(seed); let i = 0, n = 0; return () => { if (n-- <= 0) { n = 2 + r() * 14 | 0; i = 0; for (const b of BITS) if (r() < .16) i |= b; } return i; }; };
// 1 コマずつ進む、うその回線
class World {
  constructor(o = {}) { this.o = {lag: 3, jit: 3, loss: .05, ...o}; this.t = 0; this.wire = []; this.r = rnd(3); this.rooms = []; }
  now = () => this.t * 1000 / 60;
  pair() { const w = this, mk = () => ({send(m) { if (this.cut || w.r() < w.o.loss) return; const s = JSON.stringify(m), p = this.peer; w.wire.push({at: w.t + w.o.lag + (w.r() * w.o.jit | 0), f: () => { if (!p.cut) p.onmsg?.(JSON.parse(s)); }}); }, close() { if (this.cut) return; this.cut = true; const p = this.peer; w.wire.push({at: w.t + w.o.lag, f: () => { if (!p.cut) { p.cut = true; p.onclose?.(); } }}); }}), a = mk(), b = mk(); a.peer = b; b.peer = a; return [a, b]; }
  step(n = 1) { while (n-- > 0) { this.t++; const go = this.wire.filter(x => x.at <= this.t); this.wire = this.wire.filter(x => x.at > this.t); go.forEach(x => x.f()); for (const r of this.rooms) r.tick(); this.each?.(); } }
  host(o = {}) { const r = new Room({host: true, name: 'ホスト', char: 'astral', sim: 1, now: this.now, ...o}); this.rooms.push(r); return r; }
  join(h, o = {}) { const [a, b] = this.pair(); h.add(a); const r = new Room({host: false, name: 'ゲスト', char: 'elfin', sim: 1, now: this.now, link: b, ...o}); r.raw = b; this.rooms.push(r); return r; }
}
const state = I => createMatch({stage: I.stage, stocks: I.stocks, players: I.players.map(p => ({char: p.char})), duel: I.players.length === 2});
test('部屋: 集まって、キャラを変えて、始めるまで', () => {
  const w = new World(), h = w.host(), a = w.join(h, {name: 'あ'}), b = w.join(h, {name: 'い'}); w.step(200); assert.equal(h.info.players.length, 3); assert.deepEqual(b.info.players, h.info.players); assert.deepEqual([h.slot, a.slot, b.slot].sort(), [0, 1, 2]);
  a.pick({char: 'astral'}); h.set({stage: 'summit', stocks: 2}); w.step(100); assert.equal(h.info.players[a.slot].char, 'astral'); assert.equal(b.info.stage, 'summit'); assert.equal(b.info.stocks, 2);
  assert.ok(h.start()); w.step(60); assert.equal(a.info.phase, 'load'); h.loaded(); a.loaded(); w.step(60); assert.equal(h.info.phase, 'load', '全員そろうまで始めない'); b.loaded(); w.step(100); for (const r of [h, a, b]) assert.equal(r.info.phase, 'play'); });
test('部屋: 5人目・試合中・版が違う人は入れない', () => { const w = new World({loss: 0}), h = w.host(); for (let i = 0; i < 3; i++) w.join(h); w.step(100); const x = w.join(h); w.step(100); assert.equal(x.over, 'full'); assert.equal(h.info.players.length, 4);
  const w2 = new World({loss: 0}), h2 = w2.host(), v = w2.join(h2, {sim: 2}); w2.step(60); assert.equal(v.over, 'ver'); w2.join(h2); w2.step(60); h2.start(); const y = w2.join(h2); w2.step(60); assert.equal(y.over, 'busy'); });
test('部屋: 抜けた人の枠はつまる。ホストが抜けると部屋は終わる', () => { const w = new World({loss: 0}), h = w.host(), a = w.join(h, {name: 'a'}), b = w.join(h, {name: 'b'}); w.step(60); a.leave(); w.step(100); assert.deepEqual(h.info.players.map(p => p.name), ['ホスト', 'b']); assert.equal(b.slot, 1); h.leave(); w.step(60); assert.equal(b.over, 'host'); });
test('部屋: 何も届かなくなった人は、切れたとみなす', () => { const w = new World({loss: 0}), h = w.host(), a = w.join(h); w.step(60); a.raw.cut = true; a.raw.peer.close = function () { this.cut = true; }; w.step(SILENT / 1000 * 60 + 120); assert.equal(h.info.players.length, 1); });
test('名前: 記号を取り除き、長さをそろえる', () => { assert.equal(cleanName('<b onclick="x">あいう'), 'b onclic'); assert.equal(cleanName(''), 'ななし'); assert.equal(cleanName({}), '[object '.trim()); assert.equal(delayFor(20), 2); assert.equal(delayFor(500), 5); });
function match(w, rooms, frames, onT) {
  const P = rooms.map((r, i) => { r.loaded(); return {r, in: mash(i + 20), hs: [], res: null}; }); w.step(120); for (const p of P) { assert.equal(p.r.info.phase, 'play'); p.st = p.r.begin(0, state(p.r.info)); p.r.on.desync = f => assert.fail('ずれた ' + f); }
  P.forEach((p, i) => { p.wait = i * 7; }); let T = 0;   // 始まる時刻もずれている
  w.each = () => { T++; onT?.(T, P); for (const p of P) { if (p.r.over || p.dead || p.wait-- > 0) continue; if (p.res) { p.st.pump(); continue; } const q = p.st.tick(p.in()); for (const s of q.final) { p.hs.push(hash(s)); if (s.over && !p.res) p.res = s.res; } } };
  while (P.some(p => !p.dead && !p.r.over && !p.res && p.hs.length < frames) && T < frames * 3) w.step(); w.each = null; return {P, T};
}
for (const n of [2, 4]) test(`部屋: ${n}人の試合が、全員同じになる。待ちも少ない`, () => { const w = new World({lag: 3}), h = w.host(), R = [h]; for (let i = 1; i < n; i++) R.push(w.join(h)); w.step(200); h.start(); w.step(60); const {P, T} = match(w, R, 1200); const m = Math.min(...P.map(p => p.hs.length)); assert.ok(m >= 1200 || P.every(p => p.res)); for (const p of P) assert.deepEqual(p.hs.slice(0, m), P[0].hs.slice(0, m)); assert.ok(T < m * 1.08 + 90, `${m} コマに ${T}`); });
test('部屋: 試合中に抜けると、2人なら残った人の勝ち', () => { const w = new World({loss: 0}), h = w.host(), a = w.join(h); w.step(100); h.start(); w.step(60); const {P} = match(w, [h, a], 1500, (T, P) => { if (T === 300) { a.leave(); P[1].dead = true; } }); assert.deepEqual(P[0].res, {type: 'win', slot: 0}); });
test('部屋: 3人のとき1人が切れても、残りの2人で続き、同じ試合のまま', () => { const w = new World(), h = w.host(), a = w.join(h), b = w.join(h); w.step(200); h.start(); w.step(60); const {P} = match(w, [h, a, b], 1500, (T, P) => { if (T === 300) { const d = P.find(p => p.r === a); a.leave(); d.dead = true; } }); const A = P[0], B = P[2], m = Math.min(A.hs.length, B.hs.length); assert.ok(m > 600 || A.res); assert.deepEqual(A.hs.slice(0, m), B.hs.slice(0, m)); });
test('計算の指紋: 何度調べても同じ', () => { const a = simId(); assert.ok(a > 0); assert.equal(simId(), a); });
test('部屋を作った人が決めた制限時間とストックが、参加した人にも届く。おかしな値は直す', () => {
  const r = new Room({host: true, name: 'a', char: 'astral', sim: 1, now: () => 0}); r.set({stocks: 5, time: 3}); assert.equal(r.info.stocks, 5); assert.equal(r.info.time, 3);
  r.set({time: 0}); assert.equal(r.info.time, 0); r.set({stocks: 99}); assert.equal(r.info.stocks, 3);
  const g = new Room({host: false, name: 'b', char: 'elfin', sim: 1, now: () => 0, link: {send() {}, close() {}}});
  g.link.onmsg({t: 'room', q: 1, you: 1, info: {...r.info, stocks: 4, time: 5, players: [{name: 'a', char: 'astral'}, {name: 'b', char: 'elfin'}]}}); assert.equal(g.info.stocks, 4); assert.equal(g.info.time, 5);
  g.link.onmsg({t: 'room', q: 2, you: 1, info: {...r.info, stocks: -3, time: 77, players: [{name: 'a', char: 'astral'}, {name: 'b', char: 'elfin'}]}}); assert.equal(g.info.stocks, 3); assert.equal(g.info.time, 8);
});
test('色ちがい: 全員に同じ色が届き、同じキャラは必ずちがう色になる。変な値は 0 に直す', () => {
  const w = new World({loss: 0}), h = w.host(), a = w.join(h, {name: 'a', char: 'astral', skin: 0}), b = w.join(h, {name: 'b', char: 'astral', skin: 99}); w.step(100);
  const seen = r => r.info.players.map(p => p.char + p.skin); h.pick({char: 'astral', skin: 1}); w.step(60); a.pick({skin: 1}); w.step(60);
  assert.deepEqual(seen(a), seen(h)); assert.deepEqual(seen(b), seen(h)); assert.equal(new Set(seen(h)).size, 3); assert.equal(h.info.players[0].skin, 1);
  a.pick({char: 'elfin', skin: 1}); w.step(60); assert.equal(h.info.players[1].char + h.info.players[1].skin, 'elfin1'); assert.deepEqual(seen(b), seen(h));
  h.start(); w.step(60); const was = seen(h); a.loaded(); b.loaded(); h.loaded(); w.step(60); assert.deepEqual(seen(h), was); assert.deepEqual(seen(a), was); assert.deepEqual(seen(b), was);
});
test('部屋: おまかせは、始める時にホストが決めて全員に配る。部屋にもどると「おまかせ」のまま', () => {
  const w = new World({loss: 0}), h = w.host(), a = w.join(h), b = w.join(h); w.step(60); h.pick({rnd: 1}); a.pick({rnd: 1}); h.set({stage: 'rnd'}); w.step(60); for (const r of [h, a, b]) { assert.deepEqual(r.info.players.map(p => p.rnd), [1, 1, 0]); assert.equal(r.info.rs, 1); }
  const got = new Set(); for (let k = 0; k < 12; k++) { h.start(); w.step(60); const s = r => JSON.stringify([r.info.stage, r.info.players.map(p => [p.char, p.skin])]); assert.equal(s(a), s(h)); assert.equal(s(b), s(h)); assert.equal(new Set(h.info.players.map(p => p.char + p.skin)).size, 3); got.add(h.info.stage + h.info.players[0].char); h.lobby(); w.step(90); assert.deepEqual(a.info.players.map(p => p.rnd), [1, 1, 0]); } assert.ok(got.size > 1);
  a.pick({char: 'elfin'}); h.set({stage: 'summit'}); w.step(60); assert.equal(h.info.players[a.slot].rnd, 0); assert.equal(h.info.players[a.slot].char, 'elfin'); assert.equal(b.info.rs, 0); assert.equal(b.info.stage, 'summit'); const q = h.q; w.step(200); assert.equal(h.q, q, '変わっていないのに配り続けない');
});
test('部屋: サドンデス（迫る撃墜ラインと光の玉）も、全員同じになる', () => {
  const w = new World({lag: 4, loss: .05}), h = w.host(), a = w.join(h), R = [h, a]; w.step(100); h.start(); w.step(60); for (const r of R) r.loaded(); w.step(120);
  const mk = I => { const s = state(I); s.timer = 1; const n = suddenDeath(step(s, [0, 0])); n.frame = SD.shrink + SD.wait - 30; for (const f of n.fighters) f.dmg = 0; return n; };
  const P = R.map((r, i) => { r.on.desync = f => assert.fail('ずれた ' + f); return {st: r.begin(1, mk(r.info)), in: mash(i + 5), hs: [], orb: 0, over: 0}; });
  w.each = () => { for (const p of P) { if (p.over) { p.st.pump(); continue; } for (const s of p.st.tick(p.in()).final) { if (p.over) break; p.hs.push(hash(s)); p.orb += s.orbs.length; if (s.over) p.over = 1; } } }; w.step(900); w.each = null;
  const n = Math.min(P[0].hs.length, P[1].hs.length); assert.ok(n > 60, '進んだ ' + n); assert.ok(P[0].orb > 0); assert.deepEqual(P[0].hs.slice(0, n), P[1].hs.slice(0, n));
});
test('部屋: チーム戦。決まりはホスト、チームは本人が選ぶ。入った順に少ないほうへ分かれる', () => {
  const w = new World({loss: 0}), h = w.host(), a = w.join(h), b = w.join(h), c = w.join(h); w.step(80); assert.deepEqual([h.info.tm, h.info.ta], [0, 0]); assert.deepEqual(h.info.players.map(p => p.team), [0, 1, 0, 1]);
  h.set({tm: 1, ta: 1}); a.pick({team: 2}); w.step(60); for (const r of [h, a, b, c]) { assert.deepEqual([r.info.tm, r.info.ta], [1, 1]); assert.equal(r.info.players[a.slot].team, 2); }
  a.pick({char: 'astral'}); w.step(60); assert.equal(h.info.players[a.slot].team, 2); a.pick({team: 99}); w.step(60); assert.equal(h.info.players[a.slot].team, 0);
  for (const r of [a, b, c]) r.pick({team: 0}); w.step(60); assert.equal(h.start(), false, '1 チームだけでは始まらない'); h.set({tm: 0}); assert.equal(h.start(), true);
});
