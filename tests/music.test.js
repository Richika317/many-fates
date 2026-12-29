import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {createMusic, SONGS} from '../js/app/music.js';
import {STAGES} from '../js/sim/stage.js';

const fake = () => { const log = []; return {log, vol: {sfx: .8, bgm: .6}, bgm: n => log.push(n), stopBgm() {}, setVol() {}}; };
const store = (init = {}) => ({d: init, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; }});

test('どの場面の曲も、音源のファイルがある', () => {
  const man = JSON.parse(readFileSync(new URL('../audio/manifest.json', import.meta.url))).bgm, au = fake(), m = createMusic(au, store());
  for (const s of ['title', 'home', 'chars', 'stage']) m.menu(s); m.win(); for (const id in STAGES) for (let i = 0; i < 4; i++) assert.ok(m.battle(id), id + ' の曲名');
  for (const n of [...au.log, ...Object.keys(SONGS)]) assert.ok(statSync(new URL('../audio/' + man[n], import.meta.url)).size > 1e5, n);
});
test('同じステージで続けて遊ぶと、曲が交互に変わる', () => { const au = fake(), m = createMusic(au, store()); m.battle('altar'); m.battle('altar'); m.battle('altar'); assert.notEqual(au.log[0], au.log[1]); assert.equal(au.log[0], au.log[2]); });
test('音量は 0〜1 に収まり、次に開いたときも残る', () => { const s = store(), a = createMusic(fake(), s); a.set('bgm', 7); assert.equal(a.get('bgm'), 1); a.set('bgm', .2); a.set('sfx', 0); const au = fake(), b = createMusic(au, s); assert.equal(b.get('bgm'), .2); assert.equal(b.get('sfx'), 0); });
test('こわれた保存データでも始められる', () => { const m = createMusic(fake(), store({'manyfates.volume': '{oops'})); assert.equal(m.get('bgm'), .5); });
