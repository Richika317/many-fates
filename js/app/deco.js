// 画面の飾り。塔の天球儀（時計の文字盤）と、目盛り。メニュー・試合前・結果で同じ部品を使う
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const ticks = (n, r0, r1, every, long) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % every ? r1 : long, c = Math.cos(a), s = Math.sin(a); d += `M${(c * r0).toFixed(1)} ${(s * r0).toFixed(1)}L${(c * r).toFixed(1)} ${(s * r).toFixed(1)}`; } return d; };
// 文字盤。外の輪はゆっくり右へ、内の輪は左へ回る。num: 文字を付ける
export const dial = (cls = '', {num = true} = {}) => `<svg class="dial ${cls}" viewBox="-500 -500 1000 1000" aria-hidden="true">
  <g class="d1"><circle r="488" class="w3"/><circle r="440" class="w1"/><path d="${ticks(120, 488, 470, 10, 446)}" class="w2"/>${num ? ROMAN.map((t, i) => `<text transform="rotate(${i * 30}) translate(0 -392)">${t}</text>`).join('') : ''}</g>
  <g class="d2"><circle r="350" class="w3"/><circle r="318" class="w1"/><path d="${ticks(72, 350, 336, 6, 322)}" class="w2"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M0 -378L16 -350L0 -322L-16 -350Z" class="gem"/>`).join('')}</g>
  <g class="d3"><circle r="236" class="w1"/><path d="${ticks(36, 236, 222, 3, 210)}" class="w1"/></g></svg>`;
