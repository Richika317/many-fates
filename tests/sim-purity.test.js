// 対戦の計算(js/sim)が、ブラウザごとに結果が変わりうる機能や画面まわりに触れていないことを確かめる
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
const DIR = new URL('../js/sim/', import.meta.url);
const BANNED = ['Math.sin', 'Math.cos', 'Math.tan', 'Math.atan2', 'Math.pow', 'Math.exp', 'Math.log', 'Math.random', 'Date', 'performance', "from 'three'", 'document', 'window'];
test('js/sim は禁止された機能を使わない', () => {
  for (const name of readdirSync(DIR).filter(n => n.endsWith('.js'))) {
    const src = readFileSync(new URL(name, DIR), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const word of BANNED) assert.ok(!src.includes(word), `${name} が ${word} を使っている`);
    for (const m of src.matchAll(/from\s+'([^']+)'/g)) assert.ok(m[1].startsWith('./'), `${name} が sim の外 (${m[1]}) を読み込んでいる`);
  }
});
