// 色ちがい: 番号の決まりと、重ならないようにする決まり。見た目だけなので、試合の計算には入れない
export const SKINS = 4;
// 選ぶ画面の見本 [服の色, 差し色]
export const SWATCH = {astral: [['#3e3336', '#b3213a'], ['#36426e', '#3f97d2'], ['#ddd7d2', '#6a46ad'], ['#2c4a3f', '#cf6b2e']], elfin: [['#6f4043', '#5a7f58'], ['#3c4a80', '#d9aa42'], ['#3d3944', '#b83246'], ['#b8687f', '#55a7ae']]};
export const okSkin = n => Number.isInteger(n) && n >= 0 && n < SKINS ? n : 0;
// 番号 n は、i 番の人が使ってよいか（同じキャラのほかの人が使っていないか）
export const free = (P, i, n) => !P.some((p, j) => j !== i && !p.rnd && p.char === P[i].char && okSkin(p.skin) === n);
// 前の人から順に見て、重なっていたら空いている色へずらす
export function settle(P) { P.forEach((p, i) => { p.skin = okSkin(p.skin); if (p.rnd) return; const before = P.slice(0, i).filter(q => !q.rnd && q.char === p.char).map(q => q.skin); for (let k = 0; before.includes(p.skin) && k < SKINS; k++) p.skin = (p.skin + 1) % SKINS; }); return P; }
// おまかせ（rnd）: 始める時に、キャラと、空いている色を決める。印は残すので、選ぶ画面にもどると「おまかせ」のまま
export const any = (L, r = Math.random) => L[Math.min(L.length - 1, r() * L.length | 0)];
export function roll(P, chars, r = Math.random) { settle(P); const done = P.filter(p => !p.rnd); for (const p of P) if (p.rnd) { p.char = any(chars, r); const open = [0, 1, 2, 3].filter(n => !done.some(q => q.char === p.char && q.skin === n)); p.skin = any(open, r); done.push(p); } return P; }
export function nextSkin(P, i) { let n = okSkin(P[i].skin); for (let k = 0; k < SKINS; k++) { n = (n + 1) % SKINS; if (free(P, i, n)) return n; } return okSkin(P[i].skin); }
export const art = (kind, char, skin) => `./img/${kind}_${char}${okSkin(skin) ? '_' + skin : ''}.webp`;
// 「おまかせ」の絵: 2 人の影に「？」。face: 丸い札や小さな印に入れるもの
export const veil = () => `<img class="art sil" src="./img/cut_elfin.webp" alt="" style="--fx:54%"><img class="art sil" src="./img/cut_astral.webp" alt="" style="--fx:60%"><i class="qm" aria-hidden="true">？</i>`;
export const QTILE = '<i class="q" aria-hidden="true">？</i><b>おまかせ</b>';
// 選ぶ画面の丸い見本。attr: 番号からボタンの印を作る。ほかの人が使っている色は押せない
export const dots = (P, i, attr) => `<div class="iro" role="group" aria-label="色">${SWATCH[P[i].char].map(([a, b], n) => `<button ${attr(n)} class="${okSkin(P[i].skin) === n ? 'on' : ''}" style="--a:${a};--b:${b}" aria-label="色 ${n + 1}" ${free(P, i, n) ? '' : 'disabled'}></button>`).join('')}</div>`;
