// チーム戦の画面側の決まり: 名前、分け方、色
import {tint} from '../view/fighterview.js';
export const TEAMS = ['赤', '青', '黄', '緑'];
export const okTeam = (t, d = 0) => Number.isInteger(t) && t >= 0 && t < TEAMS.length ? t : d;
export const teamName = t => TEAMS[t] + 'チーム';
// 2 つ以上のチームに分かれているか
export const split = P => new Set(P.map(p => p.team)).size > 1;
// 1 つのチームに固まっていたら、後ろの半分を別のチームへ移す
export function share(P) { P.forEach((p, i) => { p.team = okTeam(p.team, i < P.length / 2 ? 0 : 1); }); if (P.length > 1 && !split(P)) { const t = P[0].team; P.forEach((p, i) => { if (i >= P.length / 2) p.team = t === 1 ? 0 : 1; }); } return P; }
// 画面の色を、枠の色かチームの色にそろえる
export const paint = (P, on) => tint(on ? [0, 1, 2, 3].map(i => P[i] ? okTeam(P[i].team) : i) : null);
export const flag = (p, attr, can = true) => `<button class="tflag" ${attr} ${can ? '' : 'disabled'} aria-label="${teamName(p.team)}。押すと変わる">${teamName(p.team)}</button>`;
