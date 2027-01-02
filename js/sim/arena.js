// 撃墜ライン。ふつうの試合はステージの決まりのまま。サドンデスでは、始まった時から中央へ迫る（原作の Screen Shrink。せまくなりきって 14 秒後から爆弾が降るのも原作と同じ）
// せまくなる速さと最後の広さは資料に数字が無いので、こちらで決めた
import {STAGES} from './stage.js';
import {div} from './fix.js';
export const SD = {shrink: 900, wait: 840, from: 16500, end: {x: 5900, y0: -2800, y1: 5900}, wide: 9800, off: 1200,   // from: 始まりの撃墜ライン（横）、wide: 始まりの画面の広さ（半分）、off: 画面のふちから撃墜ラインまで。原作と同じで、画面の外へ出てから撃墜になる
  orb: {gap: 54, least: 22, faster: 90, vy: -45, g: 2, max: -150, r: 300, blast: 1050, y: 900, life: 400}};
const t01 = s => { const u = s.frame > SD.shrink ? SD.shrink : s.frame; return u; };
const mix = (a, b, u) => a + div((b - a) * u, SD.shrink);
export function blastOf(s) { const b = STAGES[s.stageId].blast; if (!s.sd) return b; const u = t01(s); return {x0: mix(-SD.from, -SD.end.x, u), x1: mix(SD.from, SD.end.x, u), y0: mix(b.y0, SD.end.y0, u), y1: mix(b.y1, SD.end.y1, u)}; }
// 写す広さ（横の半分）と高さの中心。撃墜ラインは、いつも画面のふちの少し外
export function viewOf(s) { const b = blastOf(s), w = b.x1 - SD.off < SD.wide ? b.x1 - SD.off : SD.wide; return {w, y: mix(2600, 1450, t01(s))}; }
