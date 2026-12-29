// 動きの自動チェック（歩きと走り）: 足のすべり、歩数、関節のカクつき、前傾を測る
// node tools/ugoki.mjs <出力フォルダ>   （先に python3 -m http.server 8765）
import {page, browser, adv} from './shot.mjs';
const sweep = process.argv[3] === 'sweep';
await page.evaluate(() => { const c = window.__game.cfg; c.count = 2; c.chars = ['astral', 'elfin']; for (const s of c.slots) s.kind = 'human'; window.__game.quick(); });
await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); await adv(300);
const run = (slot, inp, stride) => page.evaluate(([slot, inp, stride]) => {
  const G = window.__game, {views, STRIDE} = G.view(), v = views[slot], n = v.k.nodes, ch = G.state.fighters[slot].char;
  const dash = !!(inp & 8192), key = dash ? 'dash' : 'walk', keep = {...STRIDE[ch]}; if (stride) { STRIDE[ch][key] = stride; STRIDE[ch].walkMax = 99; }
  const put = x => { const s = G.state; s.fighters.forEach((f, i) => Object.assign(f, {x: i === slot ? x : 6000, y: i === slot ? 0 : 1900, plat: i === slot ? -1 : 1, ground: true, face: 1, st: 'idle', vx: i === slot ? f.vx : 0})); G.state = s; };
  put(-5000); const f = () => G.state.fighters[slot], V = v.g.position.constructor, W = o => { const p = new V(); o.getWorldPosition(p); return p; };
  const poll = G.controls.poll; G.controls.poll = c => { const o = new Array(c).fill(0); o[slot] = inp; return o; };
  const F = []; let last = null;
  for (let i = 0; i < 200; i++) {
    if (f().x > 4500) { const vx = f().vx, st = f().st, t = f().t, s = G.state; s.fighters[slot].x -= 8000; G.state = s; v.last = {x: f().x, y: 0}; for (const k of 'RL') { const q = v.feet && v.feet.s[k]; if (q) { if (q.x !== undefined) q.x -= 8; if (q.px !== undefined) q.px -= 8; } } }
    // 描画はせず、骨だけ進める
    const x0 = f().x; G.step1(); v.sync(f(), 1 / 60);
    const q = {}; for (const j of ['legR', 'legL', 'shinR', 'shinL', 'footR', 'footL', 'hips', 'chest', 'armR', 'armL', 'foreR', 'foreL']) if (n[j]) q[j] = n[j].quaternion.toArray();
    if (i >= 60) F.push({d: (f().x - x0) / 1000, R: [W(n.footR).x - v.g.position.x, W(n.footR).y], L: [W(n.footL).x - v.g.position.x, W(n.footL).y], hy: W(n.head).y, hx: W(n.head).x - W(n.hips).x, hipy: W(n.hips).y, q});
  }
  G.controls.poll = poll; Object.assign(STRIDE[ch], keep); return F;
}, [slot, inp, stride]);
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)))) * 180 / Math.PI;
function measure(F) {
  const sp = F.reduce((s, f) => s + f.d, 0) / F.length; let slip = 0, steps = 0, on = 0, travel = 0;
  for (const s of ['R', 'L']) { const lo = Math.min(...F.map(f => f[s][1])); let was = false; for (let i = 1; i < F.length; i++) { const down = F[i][s][1] < lo + .03 && F[i - 1][s][1] < lo + .03; if (down) { on++; slip += Math.abs(F[i][s][0] - F[i - 1][s][0] + F[i].d); travel += F[i].d; if (!was) steps++; } was = down; } }
  const x = F.map(f => f.R[0]), m = x.reduce((a, b) => a + b) / x.length; const ac = []; for (let k = 8; k < 90; k++) { let c = 0; for (let i = 0; i + k < x.length; i++) c += (x[i] - m) * (x[i + k] - m); ac[k] = c / (x.length - k); }
  const top = Math.max(...ac.slice(12)); let T = 0; for (let k = 12; k < 89 && !T; k++) if (ac[k] > top * .85 && ac[k] >= ac[k - 1] && ac[k] >= ac[k + 1]) T = k;   // 最初の山（2 周期ぶんを 1 周期と数えない）
  const js = {}; let jw = 0, jn = ''; for (const j in F[0].q) for (let i = 2; i < F.length; i++) { const a = Math.abs(ang(F[i].q[j], F[i - 1].q[j]) - ang(F[i - 1].q[j], F[i - 2].q[j])); if (a > jw) { jw = a; jn = j; } js[j] = Math.max(js[j] || 0, Math.round(a)); }
  return {speed: +(sp * 60).toFixed(1), period: T, stepsPerMin: Math.round(7200 / T), slipCmPerStep: +(slip / Math.max(1, steps) * 100).toFixed(1), slipRatio: +(slip / travel).toFixed(2), stancePct: Math.round(on / (2 * F.length) * 100), jerk: `${jn} ${jw.toFixed(1)}`, legs: ['legR', 'shinR', 'footR', 'legL', 'shinL', 'footL'].map(j => js[j]).join('/'), lean: Math.round(Math.atan2(F.reduce((s, f) => s + f.hx, 0) / F.length, F.reduce((s, f) => s + f.hy - f.hipy, 0) / F.length) * 180 / Math.PI)};
}
for (const [slot, name] of [[0, 'astral'], [1, 'elfin']]) for (const [inp, k] of [[2, '歩き'], [2 | 8192, '走り']]) {
  if (!sweep) console.log(name, k, JSON.stringify(measure(await run(slot, inp))));
  else for (const st of k === '走り' ? [.04, .05, .06, .07, .08] : [.02, .03, .04, .05, .06, .08]) console.log(name, k, st, JSON.stringify(measure(await run(slot, inp, st))));
}
await browser.close();
