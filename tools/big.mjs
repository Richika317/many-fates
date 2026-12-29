// 動作確認用: 技の決まったフレームを大きく撮って並べる。node tools/big.mjs <出力> <場面名,...>
// 場面 = キャラ:技:フレーム/フレーム/…[:相手までの距離]   例 astral:fsmash:18/22/26:1500
import {page, browser, errors, adv} from './shot.mjs';
import fs from 'node:fs';
const [, , out, list] = process.argv; await page.setViewportSize({width: 900, height: 560});
const jobs = list.split(',').map(s => { const [c, id, fr, gap] = s.split(':'); return {c, id, fr: fr.split('/').map(Number), gap: gap ? +gap : 0}; }), shots = [];
for (const c of ['astral', 'elfin']) {
  const js = jobs.filter(j => j.c === c); if (!js.length) continue;
  await page.evaluate(c => { const G = window.__game; G.cfg.chars = [c, c === 'astral' ? 'elfin' : 'astral']; G.cfg.slots[0].kind = G.cfg.slots[1].kind = 'human'; G.quick(); }, c);
  await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); await adv(320);
  await page.evaluate(() => { document.querySelector('.hud').style.display = 'none'; window.__game.controls.poll = n => { const o = new Array(n).fill(0); o[0] = window.__p1 || 0; return o; }; });
  for (const j of js) {
    await page.evaluate(({id, gap}) => { const g = window.__game, s = g.state, air = /air/.test(id); s.projs = []; window.__p1 = id === 'shield' ? 128 : id === 'dash' ? 0 : 0;
      const base = {vx: 0, vy: 0, hitlag: 0, hitstun: 0, lag: 0, inv: 0, dmg: 300, sh: 5000, partner: -1, move: '', t: 0, dk: '', gi: 0, pull: 0, stale: 0};
      Object.assign(s.fighters[0], base, {x: -600, y: 0, face: 1, ground: true, plat: -1, st: 'idle'}); Object.assign(s.fighters[1], base, {x: gap ? -600 + gap : 6000, y: gap ? 0 : 1900, plat: gap ? -1 : 1, face: -1, ground: true, st: 'idle'});
      g.state = s; g.cam = {x: gap ? gap / 2000 - .2 : .3, y: 1.1, d: 6.2}; }, j);
    await adv(30, true);
    await page.evaluate(({id}) => { const g = window.__game, s = g.state; if (id === 'shield') return; const air = /air/.test(id); Object.assign(s.fighters[0], {st: 'attack', move: id, t: 0, hitIds: [], charge: 0, shot: false}); if (air) Object.assign(s.fighters[0], {y: 500, vy: 60, ground: false, plat: -2}); g.state = s; }, j);
    let at = 0; const row = []; for (const f of j.fr) { await adv(f - at, true); at = f; row.push((await page.screenshot({clip: {x: 170, y: 60, width: 560, height: 420}})).toString('base64')); }
    shots.push({name: c + ' ' + j.id, row}); await page.evaluate(() => { window.__p1 = 0; }); await adv(40, true);
  }
}
fs.writeFileSync(out + '.json', JSON.stringify(shots)); console.log('errors', errors.filter(e => !/404/.test(e)).slice(0, 4)); await browser.close();
