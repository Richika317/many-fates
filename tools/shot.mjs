// 動作確認用: ヘッドレスのブラウザでゲームを開き、操作して画面写真を撮る
// 使い方: node tools/shot.mjs <出力フォルダ> （先に python3 -m http.server 8765 を起動しておく）
import {createRequire} from 'node:module';
const require = createRequire('/opt/npm-tools/node_modules/');
const {chromium} = require('playwright');
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']});
const page = await browser.newPage({viewport: {width: 1280, height: 720}});
const errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await page.goto('http://localhost:8765/?manual' + (process.env.Q || ''), {waitUntil: 'load'});
export const quick = async () => { await page.evaluate(() => window.__game.quick()); await page.waitForFunction(() => window.__game.state !== null, null, {timeout: 120000}); };
await page.waitForFunction(() => window.__game && window.__game.tick, null, {timeout: 20000}).catch(async () => { console.log('起動に失敗:', errors); await browser.close(); process.exit(1); });
await page.evaluate(() => window.__game.tick());
await page.screenshot({path: out + '/01-menu.png'});
export const adv = (n, draw = false) => page.evaluate(([n, d]) => window.__game.advance(n, d), [n, draw]);
export const info = () => page.evaluate(() => { const s = window.__game.state; return s && {mode: window.__game.mode, frame: s.frame, timer: s.timer, f: s.fighters.map(f => ({x: f.x, y: f.y, st: f.st, move: f.move, t: f.t, dmg: f.dmg, stocks: f.stocks, face: f.face}))}; });
export {page, browser, errors, out};
