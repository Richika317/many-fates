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
// 個人戦とチーム戦の切り替え。attr(決まりの名前, 値): ボタンに付ける印
const two = (o, k, names, attr, can) => `<span class="seg" role="group">${names.map((t, n) => `<button ${attr(k, n)} class="${(o[k] || 0) === n ? 'on' : ''}" ${can ? '' : 'disabled'}>${t}</button>`).join('')}</span>`;
export const rule = (o, attr, can = true) => `<span class="rule">${two(o, 'tm', ['個人戦', 'チーム戦'], attr, can)}${o.tm ? `<span class="ta"><small>味方への攻撃</small>${two(o, 'ta', ['なし', 'あり'], attr, can)}</span>` : ''}</span>`;
