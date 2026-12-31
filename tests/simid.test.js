// 武器の通り道が違う版どうしは、別の版とみなしてつながせない
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BLADES} from '../js/sim/blades.js';
import {simId} from '../js/net/simid.js';
test('武器の通り道が 1 つ違うだけでも、版の指紋が変わる', async () => {
  const a = simId(), first = o => { for (const k in o) if (typeof o[k] === 'number') return [o, k]; else if (o[k] && typeof o[k] === 'object') { const r = first(o[k]); if (r) return r; } }, [o, k] = first(BLADES.astral.uair || BLADES);
  o[k] += 1; const {simId: again} = await import('../js/net/simid.js?again'); const b = again(); o[k] -= 1; assert.notEqual(a, b);
});
