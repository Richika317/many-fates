// 下投げ → 空中前 → 空中前 → 上必殺 で、崖の外へ落とせる（台の右寄りで決めたとき）。急降下の着地をはさむ
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMatch, step} from '../js/sim/match.js';
import {GRABS} from '../js/sim/moves.js';
import {STAGES} from '../js/sim/stage.js';
import {RIGHT as R, DOWN as D, UP, JUMP as J, GRAB, SPECIAL as SP, RUN, C_RIGHT as CR} from '../js/sim/input.js';
const stun = v => v.st === 'hitstun' || v.st === 'tumble';
test('下投げ → 空中前 → 空中前 → 上必殺: 0〜50％で、ひるんでいる間に全部つながり、場外へ落ちる', () => {
  const G = STAGES.altar.ground;
  for (const pct of [0, 20, 50]) {
    let s0 = createMatch({stage: 'altar', stocks: 2, players: [{char: 'astral'}, {char: 'elfin'}]}); Object.assign(s0.fighters[0], {x: 3200, face: 1}); Object.assign(s0.fighters[1], {x: 4100, dmg: pct * 10});
    s0 = step(s0, [GRAB, 0]); for (let i = 0; i < GRABS.astral.stand.f1 + 8; i++) s0 = step(s0, [0, 0]); s0 = step(s0, [D, 0]); for (let i = 0; i < 120 && s0.fighters[0].st !== 'idle'; i++) s0 = step(s0, [0, 0]);
    // 決まった入力を試し、当たったところの状態を返す
    const go = (s, f, want) => { const d = s.fighters[1].dmg; for (let i = 0; i < 46; i++) { if (!stun(s.fighters[1])) return null; s = step(s, [f(i, s.fighters[0]), 0]); if (s.fighters[1].dmg > d) return s.fighters[0].move === want ? s : null; } return null; };
    const land = (w, k, h) => (i, a) => i < w ? (a.ground ? R | RUN : R | (a.vy < 0 && !a.ff && !(a.lastInp & D) ? D : 0)) : i < w + h ? J | R : i === w + k ? CR | R : R;
    let done = false; const first = [4, 6, 8, 10].map(q => go(s0, i => i < 1 ? J | R : i === q ? CR | R : R, 'fair')).filter(Boolean); assert.ok(first.length, pct + '%: 1 回目');
    for (const a of first) for (let w = 12; w <= 30 && !done; w++) for (const [k, h] of [[4, 1], [6, 1], [8, 1], [10, 1], [8, 8], [12, 8], [14, 1]]) { const b = go(a, land(w, k, h), 'fair'); if (!b) continue;
      for (let u = 6; u <= 30 && !done; u++) for (const dj of [0, 1]) { let c = go(b, i => dj ? i >= u && i < u + 3 ? J | R : i >= u + 3 && i < u + 6 ? SP | UP | R : R : i >= u && i < u + 3 ? SP | UP | R : R, 'uspecial'); if (!c) continue;
        for (let i = 0; i < 160 && !done; i++) { c = step(c, [0, 0]); const v = c.fighters[1]; if (v.stocks < 2 || v.x > G.x1 && v.y < G.y) done = true; } if (done) break; } if (done) break; }
    assert.ok(done, pct + '%: 場外へ落とせる');
  }
});
