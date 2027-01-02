// 実況の声と、観客の声: いつ、どれを鳴らすか
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Crowd, WOW, CALLS, VOICES} from '../js/app/crowd.js';
const B = {x0: -18600, x1: 18600, y0: -10850, y1: 14880}, G = {x0: -6200, x1: 6200};
const F = o => ({slot: 0, x: 0, y: 0, vx: 0, vy: 0, st: 'idle', ground: true, dmg: 0, ...o});
const S = (fs, events = [], frame = 0) => ({fighters: fs, events, frame, over: false});
const names = L => L.map(q => q.n);
test('撃墜されそうな強さで飛んだ時だけ、どよめく', () => {
  const c = new Crowd(B, G); assert.deepEqual(names(c.step(S([F({vx: WOW - 10, vy: 0, st: 'tumble', ground: false})], [{k: 'hit', slot: 0, v: 100}]))), []);
  assert.deepEqual(names(c.step(S([F({vx: WOW * .8, vy: WOW * .8, st: 'tumble', ground: false})], [{k: 'hit', slot: 0, v: 100}]))), ['cwow']);
});
test('立て続けには、どよめかない', () => { const c = new Crowd(B, G), h = () => S([F({vx: WOW + 50, st: 'tumble', ground: false})], [{k: 'hit', slot: 0, v: 100}]); assert.equal(c.step(h()).length, 1); for (let i = 0; i < 60; i++) assert.equal(c.step(h()).length, 0); for (let i = 0; i < 200; i++) c.step(S([F({})])); assert.equal(c.step(h()).length, 1); });
test('撃墜は、いつも歓声。直前にどよめいていても鳴る', () => { const c = new Crowd(B, G); c.step(S([F({vx: WOW + 50, st: 'tumble', ground: false})], [{k: 'hit', slot: 0, v: 100}])); assert.deepEqual(names(c.step(S([F({st: 'dead'})], [{k: 'ko', slot: 0, x: 18700, y: 0}]))), ['cko']); });
test('落ちそうな時に心配の声。1 回の場外で 1 回だけ。戻れたら、ほっとした歓声', () => {
  const c = new Crowd(B, G), out = F({x: 9000, y: -6000, st: 'air', ground: false, dmg: 900}); assert.deepEqual(names(c.step(S([F({x: 7000, y: 500, st: 'air', ground: false, dmg: 900})]))), [], '台のすぐ外では鳴らない');
  assert.deepEqual(names(c.step(S([out]))), ['cgasp']); for (let i = 0; i < 100; i++) assert.deepEqual(c.step(S([out])), []); assert.deepEqual(names(c.step(S([F({x: 6200, y: -900, st: 'ledge', ground: false, dmg: 900})]))), ['csave']); assert.deepEqual(c.step(S([F({dmg: 900})])), []);
});
test('心配の声のあと落ちた時は、ほっとした歓声は鳴らない', () => { const c = new Crowd(B, G); c.step(S([F({x: 9000, y: -7000, st: 'air', ground: false, dmg: 900})])); assert.deepEqual(names(c.step(S([F({st: 'dead'})], [{k: 'ko', slot: 0}]))), ['cko']); assert.deepEqual(c.step(S([F({st: 'revive', y: 5300})])), []); });
test('通信対戦: 撃墜は確定してから別に鳴らすので、二重に鳴らない', () => { const c = new Crowd(B, G); c.net = true; assert.deepEqual(c.step(S([F({st: 'dead'})], [{k: 'ko', slot: 0}])), []); assert.deepEqual(names(c.ko()), ['cko']); });
test('画面に出る文字と、実況の声の対応が全部ある', () => { for (const t of ['3', '2', '1', 'GO!', '5', '4', 'TIME UP', 'GAME SET', 'SUDDEN DEATH']) assert.ok(CALLS[t], t); });
test('音源の一覧に入っている声は、ファイルがある', () => { const m = JSON.parse(fs.readFileSync('audio/manifest.json')).sfx; for (const n of VOICES) if (m[n]) assert.ok(fs.existsSync('audio/' + m[n]), n); });
