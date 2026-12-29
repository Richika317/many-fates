// 動作確認用: 動きを連続コマにして 1 枚に並べる。node tools/strip.mjs <出力.png> <キャラ> <場面,場面…>
import {page, browser, errors, adv} from './shot.mjs';
import fs from 'node:fs';
const [, , outFile = '/tmp/shots/strip.png', char = 'astral', pick = ''] = process.argv;
await page.setViewportSize({width: 640, height: 360});
await page.evaluate(c => { window.__game.cfg.chars = [c, c === 'astral' ? 'elfin' : 'astral']; window.__game.cfg.slots[1].kind = 'human'; }, char);
await page.evaluate(() => window.__game.quick()); await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); await adv(300);
await page.evaluate(() => { document.querySelector('.hud').style.display = 'none'; const g = window.__game, orig = g.controls.poll.bind(g.controls); g.controls.poll = (n, h) => { const o = orig(n, h); o[1] = window.__p2 || 0; return o; }; });
const reset0 = (x = -2000, foe = 9000) => page.evaluate(([x, foe]) => { const g = window.__game, s = g.state; window.__p2 = 0; Object.assign(s.fighters[0], {x, y: 0, vx: 0, vy: 0, face: 1, ground: true, plat: -1, st: 'idle', move: '', t: 0, dmg: 0, hitlag: 0, hitstun: 0, lag: 0, dk: '', stale: 0, sh: 5000, lastInp: 0, tapX: 99, tapY: 99, airDodged: false});
  Object.assign(s.fighters[1], {x: foe > 8000 ? 6000 : foe, y: foe > 8000 ? 1900 : 0, plat: foe > 8000 ? 1 : -1, vx: 0, vy: 0, face: -1, ground: true, st: 'idle', move: '', t: 0, dmg: 0, hitlag: 0, hitstun: 0, sh: 5000, inv: 0}); g.state = s; }, [x, foe]);
const reset = async (x, foe) => { await reset0(x, foe); await page.evaluate(() => { const g = window.__game, s = g.state; for (const f of s.fighters) Object.assign(f, {gi: 0, partner: -1, pc: 0, tkT: 0, tkL: 0, bt: 0, fr: 0, lgT: 0, lc: 0, lt: 0, dk: '', lag: 0, inv: 0, sjq: 0, ls: 0, lastInp: 0}); g.state = s; }); };
const keys = async (down, up = []) => { for (const k of up) await page.keyboard.up(k); for (const k of down) await page.keyboard.down(k); };
const shots = [];
async function film(name, cells, stepN, who = 0) {
  const row = [];
  for (let i = 0; i < cells; i++) {
    await page.evaluate(w => { const f = window.__game.state.fighters[w]; window.__game.cam = {x: f.x / 1000, y: f.y / 1000 + .95, d: 6.6}; }, who);
    await adv(stepN, true); row.push(await page.screenshot({clip: {x: 190, y: 40, width: 260, height: 280}}));
  }
  shots.push({name, row});
}
const S = {
  idle: async () => { await reset(); await adv(20, true); await film('idle', 10, 6); },
  walk: async () => { await reset(-5000); await adv(10, true); await keys(['ShiftLeft', 'KeyD']); await adv(12, true); await film('walk', 12, 3); await keys([], ['KeyD', 'ShiftLeft']); },
  dash: async () => { await reset(-5000); await adv(10, true); await keys(['KeyD']); await adv(2, true); await keys([], ['KeyD']); await adv(2, true); await keys(['KeyD']); await film('dash', 12, 3); await keys([], ['KeyD']); },
  jump: async () => { await reset(); await adv(10, true); await keys(['Space']); await film('jump', 12, 5); await keys([], ['Space']); },
  jab: async () => { await reset(); await adv(10, true); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ']); await film('jab1', 9, 2); },
  ftilt: async () => { await reset(); await keys(['KeyD']); await adv(8, true); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ', 'KeyD']); await film('ftilt', 11, 3); },
  utilt: async () => { await reset(); await keys(['KeyW']); await adv(8, true); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ', 'KeyW']); await film('utilt', 12, 3); },
  usmash: async () => { await reset(); await adv(10, true); await keys(['ArrowUp']); await adv(1, true); await keys([], ['ArrowUp']); await film('usmash', 12, 4); },
  fair: async () => { await reset(); await keys(['Space']); await adv(14, true); await keys(['KeyJ', 'KeyD'], ['Space']); await adv(1, true); await keys([], ['KeyJ', 'KeyD']); await film('fair', 12, 3); },
  dtilt: async () => { await reset(); await keys(['KeyS']); await adv(8, true); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ', 'KeyS']); await film('dtilt', 10, 2); },
  dsmash: async () => { await reset(); await adv(10, true); await keys(['ArrowDown']); await adv(1, true); await keys([], ['ArrowDown']); await film('dsmash', 12, 4); },
  fsmash: async () => { await reset(); await adv(10, true); await keys(['ArrowRight']); await adv(1, true); await keys([], ['ArrowRight']); await film('fsmash', 12, 4); },
  roll: async () => { await reset(); await adv(10, true); await keys(['KeyL', 'KeyD']); await film('rollF', 11, 3); await keys([], ['KeyL', 'KeyD']); },
  spot: async () => { await reset(); await adv(10, true); await keys(['KeyL', 'KeyS']); await film('spot', 9, 3); await keys([], ['KeyL', 'KeyS']); },
  guard: async () => { await reset(); await adv(10, true); await keys(['KeyL']); await film('guard', 6, 4); await keys([], ['KeyL']); },
  hurt: async () => { await reset(0, 1100); await adv(10, true); await page.evaluate(() => { window.__p2 = 16; }); await adv(1, true); await page.evaluate(() => { window.__p2 = 0; }); await film('hurt(弱)', 10, 2); },
  launch: async () => { await reset(0, 1300); await page.evaluate(() => { const s = window.__game.state; s.fighters[0].dmg = 900; window.__game.state = s; window.__p2 = 1024; }); await adv(1, true); await page.evaluate(() => { window.__p2 = 0; }); await adv(14, true); await film('launch', 12, 4); },
  grab: async () => { await reset(0, 900); await adv(10, true); await keys(['KeyU']); await adv(1, true); await keys([], ['KeyU']); await film('つかみ→つかみ攻撃→前投げ', 5, 3); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ']); await film('', 2, 4); await keys(['KeyD']); await film('', 6, 4); await keys([], ['KeyD']); },
  whiff: async () => { await reset(); await adv(10, true); await keys(['KeyU']); await adv(1, true); await keys([], ['KeyU']); await film('つかみ空振り', 8, 5); },
  landing: async () => { await reset(); await keys(['Space']); await adv(44, true); await keys([], ['Space']); await film('着地', 10, 1); },
  ledge: async () => { await reset(); await page.evaluate(() => { const g = window.__game, s = g.state; Object.assign(s.fighters[0], {x: -7000, y: -900, vx: 0, vy: -60, ground: false, plat: -2, st: 'air', t: 0}); g.state = s; }); await film('崖つかまり→その場上がり', 4, 6); await keys(['KeyD']); await film('', 8, 5); await keys([], ['KeyD']); },
  down: async () => { await reset(); await page.evaluate(() => { const g = window.__game, s = g.state; Object.assign(s.fighters[0], {x: -2000, y: 1500, vx: 0, vy: -40, ground: false, plat: -2, st: 'tumble', hitstun: 300, t: 0}); g.state = s; }); await film('ダウン→起き上がり', 5, 5); await keys(['KeyW']); await film('', 5, 6); await keys([], ['KeyW']); },
  throws: async () => { for (const [k, n] of [['KeyD', '前投げ'], ['KeyA', '後ろ投げ'], ['KeyW', '上投げ'], ['KeyS', '下投げ']]) { await reset(0, 900); await adv(6, true); await keys(['KeyU']); await adv(1, true); await keys([], ['KeyU']); await film('つかみ→' + n, 5, 2); await adv(4, true); await keys([k]); await adv(1, true); await keys([], [k]); await film('', 9, 3); } },
  pummel: async () => { await reset(0, 900); await adv(6, true); await keys(['KeyU']); await adv(1, true); await keys([], ['KeyU']); await adv(14, true); await keys(['KeyJ']); await adv(1, true); await keys([], ['KeyJ']); await film('つかみ攻撃', 8, 2); },
  land2: async () => { await reset(); await keys(['Space']); await adv(30, true); await keys([], ['Space']); await page.evaluate(() => { const g = window.__game, s = g.state; let n = 0; while (!(g.state.fighters[0].vy < 0 && g.state.fighters[0].y < 500) && n++ < 200) g.advance(1, true); }); await film('大ジャンプの着地', 13, 2); await reset(); await keys(['Space']); await adv(2, true); await keys([], ['Space']); await adv(6, true); await page.evaluate(() => { const g = window.__game; let n = 0; while (!(g.state.fighters[0].vy < 0 && g.state.fighters[0].y < 400) && n++ < 200) g.advance(1, true); }); await film('小ジャンプの着地', 13, 2); },
  jump2: async () => { await reset(); await keys(['Space']); await film('ジャンプ', 6, 4); await keys([], ['Space']); await adv(1, true); await keys(['Space']); await film('2段', 8, 3); await keys([], ['Space']); await film('落下', 5, 6); },
  upb: async () => { await reset(); await keys(['KeyW']); await adv(1, true); await keys(['KeyK']); await adv(1, true); await keys([], ['KeyK', 'KeyW']); await film('上必殺', 13, 4); },
  // 全部の攻撃を、出始めから終わりまで 10 コマずつ
  attacks: async () => { for (const id of ['jab2', 'ftilt', 'utilt', 'dtilt', 'fsmash', 'usmash', 'dsmash', 'fair', 'bair', 'uair', 'dair']) {
    await reset(); await adv(12, true); const tot = await page.evaluate(async id => { const {MOVES} = await import('./js/sim/moves.js'), g = window.__game, s = g.state, air = /air/.test(id), f = s.fighters[0]; Object.assign(f, {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false}); if (air) Object.assign(f, {y: 2600, vy: 150, ground: false, plat: -2}); g.state = s; return MOVES[f.char][id].total; }, id);
    await film(id, 12, Math.max(1, Math.round(tot * .62 / 12))); } },
  // 必殺技: 地上で 4 つ
  specials: async () => { for (const id of ['nspecial', 'sspecial', 'uspecial', 'dspecial']) {
    await reset(); await adv(12, true); const tot = await page.evaluate(async id => { const {MOVES} = await import('./js/sim/moves.js'), g = window.__game, s = g.state, f = s.fighters[0]; Object.assign(f, {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false}); g.state = s; return MOVES[f.char][id].total; }, id);
    await film(id, 12, Math.max(1, Math.round(tot / 13))); } },
  guardhit: async () => { await reset(0, 1100); await adv(6, true); await keys(['KeyL']); await film('guard', 4, 2); await page.evaluate(() => { window.__p2 = 16; }); await adv(1, true); await page.evaluate(() => { window.__p2 = 0; }); await film('guard hit', 8, 2); await keys([], ['KeyL']); await film('', 3, 3); },
  nair: async () => { await reset(); await keys(['Space']); await adv(14, true); await keys(['KeyJ'], ['Space']); await adv(1, true); await keys([], ['KeyJ']); await film('nair', 11, 3); },
  airdodge: async () => { await reset(); await keys(['Space']); await adv(16, true); await keys(['KeyL', 'KeyD'], ['Space']); await film('airdodge', 11, 3); await keys([], ['KeyL', 'KeyD']); },
};
for (const n of (pick ? pick.split(',') : Object.keys(S))) { await S[n](); await adv(30, false); }
fs.writeFileSync(outFile + '.json', JSON.stringify(shots.map(s => ({name: s.name, row: s.row.map(b => b.toString('base64'))}))));
console.log('errors:', errors.filter(e => !/404/.test(e)).slice(0, 5)); await browser.close();
