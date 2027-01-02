// ファイター選択: コマを置く決まり
import test from 'node:test';
import assert from 'node:assert/strict';
import {Table, step} from '../js/app/fsel.js';
const H = [{kind: 'human'}, {kind: 'cpu'}, {kind: 'human'}, {kind: 'cpu'}];
test('最初は誰も置いていない。全員置くと準備完了になる', () => {
  const t = new Table(); t.fit(2); assert.equal(t.ready(), false); t.put(0); assert.equal(t.ready(), false); t.put(1); assert.equal(t.ready(), true);
  t.lift(1); assert.equal(t.ready(), false, '取り上げると、準備完了ではなくなる');
});
test('人を足すと、足した人だけがまだの状態になる。へらすと、その人の分は消える', () => {
  const t = new Table(); t.fit(2); t.put(0); t.put(1); t.fit(3); assert.equal(t.ready(), false); assert.deepEqual(t.on, [true, true, false]); t.fit(2); assert.equal(t.ready(), true); t.fit(3); assert.equal(t.on[2], false);
});
test('手が次に持つコマ: 自分のコマが先、次に CPU。コントローラーを持つほかの人のコマは取らない', () => {
  const t = new Table(); t.fit(4); const no = () => false;
  assert.equal(t.next(0, H, no, i => i === 2), 0); t.put(0); assert.equal(t.next(0, H, no, i => i === 2), 1); t.put(1); assert.equal(t.next(0, H, no, i => i === 2), 3, '2P は自分のコントローラーで置く');
  assert.equal(t.next(0, H, i => i === 3, no), 2, 'コントローラーが無い人の分は、かわりに置ける'); assert.equal(t.next(2, H, no, i => i === 2), 2); assert.equal(t.next(0, H, i => i === 3, i => i === 2), -1, 'ほかの手が持っているコマは取らない');
});
test('ルールの値は、端まで行くと反対の端へ回る', () => { assert.equal(step([1, 2, 3], 3, 1), 1); assert.equal(step([1, 2, 3], 1, -1), 3); assert.equal(step([0, 5, 7], 5, 1), 7); });
