import test from 'node:test'; import assert from 'node:assert/strict';
import {Controls} from '../js/app/controls.js'; import {defaultProfile, Profiles, ACTIONS, bindKey} from '../js/app/profiles.js'; import {spawn, run} from './helpers.js';
const top = (code, hold) => { const c = new Controls({addEventListener() {}}), f = spawn(); let y = 0, n = 0, was = true; for (let i = 0; i < 70; i++) { if (i < hold) c.down.add(code); else c.down.delete(code); run(f, 1, c.poll(1, [true])[0]); if (was && !f.ground) n++; was = f.ground; y = Math.max(y, f.y); } return [y, n]; };
test('小ジャンプのキー: 長く押しても小ジャンプで、1 回しか跳ばない', () => { const [hop, n] = top('KeyI', 2), [long, m] = top('KeyI', 30), [full] = top('Space', 30); assert.equal(hop, long); assert.equal(n, 1); assert.equal(m, 1); assert.ok(full > hop * 1.4); });
test('前に作った操作設定にも小ジャンプが付く。そのキーを使っていたら、付けずに元の操作を守る', () => {
  const old = (kb = {}) => { const p = defaultProfile('はな'); delete p.kb.hop; Object.assign(p.kb, kb); return new Profiles({getItem: () => JSON.stringify({list: [p], sel: []}), setItem() {}}).get('はな'); };
  assert.equal(old().kb.hop, 'KeyI'); const q = old({attack: 'KeyI'}); assert.equal(q.kb.attack, 'KeyI'); assert.equal(q.kb.hop, ''); assert.equal(bindKey(q, 'hop', 'KeyO').kb.hop, 'KeyO'); assert.equal(new Set(Object.values(defaultProfile().kb)).size, ACTIONS.length);
});
