import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Profiles, defaultProfile, bindKey, bindPad, DEFAULT_NAME, ACTIONS, PAD_ACTIONS, keyLabel} from '../js/app/profiles.js';
const store = (init = {}) => { const m = {...init}; return {getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, m}; };
test('最初は「標準」だけがあり、全員がそれを使う', () => {
  const p = new Profiles(store());
  assert.deepEqual(p.names(), [DEFAULT_NAME]); assert.equal(p.selected(0), DEFAULT_NAME); assert.equal(p.selected(1), DEFAULT_NAME);
  const d = p.get(DEFAULT_NAME); assert.equal(d.kb.attack, 'KeyJ'); assert.equal(d.kb.jump, 'Space'); assert.deepEqual(d.pad.attack, [1]); assert.deepEqual(d.pad.jump, [2, 3]); assert.equal(d.tapJump, true);
  for (const a of ACTIONS) assert.ok(d.kb[a.id], a.id); for (const a of PAD_ACTIONS) assert.ok(d.pad[a].length > 0, a);
});
test('名前をつけて保存した設定は、開き直しても残る', () => {
  const s = store(), p = new Profiles(s);
  const mine = bindKey(defaultProfile('たろう'), 'attack', 'KeyH');
  assert.deepEqual(p.save(mine), {ok: true}); p.select(0, 'たろう');
  const q = new Profiles(s);
  assert.deepEqual(q.names(), [DEFAULT_NAME, 'たろう']); assert.equal(q.get('たろう').kb.attack, 'KeyH'); assert.equal(q.selected(0), 'たろう'); assert.equal(q.selected(1), DEFAULT_NAME);
});
test('同じ名前で保存すると上書きになる', () => {
  const p = new Profiles(store()); p.save(defaultProfile('はな')); p.save(bindKey(defaultProfile('はな'), 'jump', 'KeyM'));
  assert.deepEqual(p.names(), [DEFAULT_NAME, 'はな']); assert.equal(p.get('はな').kb.jump, 'KeyM');
});
test('名前は前後の空白を除き、空や長すぎる名前、「標準」への上書きは断る', () => {
  const p = new Profiles(store());
  assert.equal(p.save(defaultProfile('  ')).ok, false); assert.equal(p.save(defaultProfile('あ'.repeat(13))).ok, false); assert.equal(p.save(defaultProfile(DEFAULT_NAME)).ok, false);
  assert.equal(p.save(defaultProfile('  じろう ')).ok, true); assert.deepEqual(p.names(), [DEFAULT_NAME, 'じろう']);
  for (const r of [p.save(defaultProfile('')), p.save(defaultProfile(DEFAULT_NAME))]) assert.ok(typeof r.error === 'string' && r.error.length > 0);
});
test('設定は 20 個まで保存できる', () => {
  const p = new Profiles(store()); for (let i = 0; i < 19; i++) assert.equal(p.save(defaultProfile('n' + i)).ok, true);
  assert.equal(p.save(defaultProfile('over')).ok, false); assert.equal(p.save(bindKey(defaultProfile('n3'), 'attack', 'KeyH')).ok, true, '上書きはできる');
});
test('消した設定を選んでいた人は「標準」に戻る。「標準」は消せない', () => {
  const p = new Profiles(store()); p.save(defaultProfile('たろう')); p.select(1, 'たろう');
  assert.equal(p.remove(DEFAULT_NAME), false); assert.equal(p.remove('たろう'), true);
  assert.deepEqual(p.names(), [DEFAULT_NAME]); assert.equal(p.selected(1), DEFAULT_NAME); assert.equal(p.get('たろう').name, DEFAULT_NAME, '無い名前は標準を返す');
});
test('無い名前は選べない', () => { const p = new Profiles(store()); p.select(0, 'だれ'); assert.equal(p.selected(0), DEFAULT_NAME); });
test('保存データが壊れていても「標準」で始まる', () => {
  for (const bad of ['{', '[]', '{"list":[{"name":5}],"sel":"x"}', 'null']) { const p = new Profiles(store({'manyfates.profiles.v1': bad})); assert.deepEqual(p.names(), [DEFAULT_NAME]); assert.equal(p.get(p.selected(0)).kb.attack, 'KeyJ'); }
});
test('保存できない環境でも落ちない', () => { const p = new Profiles({getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }}); assert.equal(p.save(defaultProfile('a')).ok, true); assert.deepEqual(p.names(), [DEFAULT_NAME, 'a']); });
test('キーを割り当てると、同じキーを使っていた他の操作と入れ替わる', () => {
  const p = bindKey(defaultProfile('a'), 'attack', 'Space');
  assert.equal(p.kb.attack, 'Space'); assert.equal(p.kb.jump, 'KeyJ', 'ジャンプは攻撃の元のキーになる');
  assert.equal(new Set(Object.values(p.kb)).size, ACTIONS.length, 'キーは重ならない'); assert.equal(defaultProfile('a').kb.attack, 'KeyJ', '元の設定は書き換えない');
});
test('コントローラーのボタンは、他の操作から外して割り当てる。1 つの操作に 2 つまで', () => {
  let p = bindPad(defaultProfile('a'), 'attack', 2);
  assert.deepEqual(p.pad.attack, [1, 2]); assert.deepEqual(p.pad.jump, [3]);
  p = bindPad(p, 'attack', 0); assert.deepEqual(p.pad.attack, [2, 0], '古い方から外れる'); assert.deepEqual(p.pad.special, []);
  p = bindPad(p, 'attack', 0); assert.deepEqual(p.pad.attack, [2, 0], '同じボタンは増えない');
});
test('キーの表示名', () => { assert.equal(keyLabel('KeyJ'), 'J'); assert.equal(keyLabel('Space'), 'スペース'); assert.equal(keyLabel('ArrowLeft'), '←'); assert.equal(keyLabel('Digit3'), '3'); assert.equal(keyLabel('ShiftLeft'), '左Shift'); assert.equal(keyLabel(''), '—'); });
test('右スティックの役割は最初はスマッシュで、強攻撃に変えて保存できる', () => {
  const s = store(), p = new Profiles(s); assert.equal(p.get(DEFAULT_NAME).cStick, 'smash');
  p.save({...defaultProfile('たろう'), cStick: 'tilt'}); assert.equal(new Profiles(s).get('たろう').cStick, 'tilt');
  assert.equal(bindKey(p.get('たろう'), 'attack', 'KeyH').cStick, 'tilt', '他の変更で消えない');
  const bad = new Profiles(store({'manyfates.profiles.v1': JSON.stringify({list: [{name: 'x', cStick: 'zzz'}], sel: []})})); assert.equal(bad.get('x').cStick, 'smash');
});
test('キーボードには歩きのキーがある', () => { assert.equal(defaultProfile().kb.walk, 'ShiftLeft'); assert.ok(ACTIONS.some(a => a.id === 'walk')); });
