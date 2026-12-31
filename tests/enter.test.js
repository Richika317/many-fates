// 登場の見た目は、試合が始まったら必ず消える
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ENTRY, LAST, enterAt, enterGlow} from '../js/view/enter.js';
test('登場は全員ぶん、カウントが終わる前に終わる', () => { for (const n of [2, 3, 4]) for (let i = 0; i < n; i++) assert.ok(enterAt(i, n) >= 0 && enterAt(i, n) + LAST < ENTRY + 96, `${i}/${n}`); assert.equal(enterGlow(40), 0); });
test('登場の時計は、試合が始まったら undefined にする（null は 0 以上と判定され、ずっと光ったままになる）', () => {
  const s = fs.readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8'); assert.ok(!/\.ent = null/.test(s)); assert.match(s, /mode = 'fight'; for \(const v of views\) v\.ent = undefined/); assert.equal(undefined >= 0, false);
});
