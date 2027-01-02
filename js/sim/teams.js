// チーム。個人戦では全員の team が別の番号なので、この判定だけで「全員が敵」になる
export const mates = (a, b) => a !== b && a.team === b.team;
// 攻撃も、つかみも、踏み台も効かない相手（味方への攻撃「なし」のときの味方）
export const spared = (s, a, b) => !s.ta && mates(a, b);
// チームごとの合計。fs: 数える人
export function tally(fs) { const M = new Map(); for (const f of fs) { const q = M.get(f.team) || {team: f.team, stocks: 0, dmg: 0, who: []}; q.stocks += f.stocks; q.dmg += f.dmg; q.who.push(f); M.set(f.team, q); } return [...M.values()]; }
// いちばん残りの多いチーム（ストックの合計 → ％の合計）。並んだら全部返す
export function leaders(fs) { const T = tally(fs), top = Math.max(...T.map(q => q.stocks)), a = T.filter(q => q.stocks === top), low = Math.min(...a.map(q => q.dmg)); return a.filter(q => q.dmg === low); }
// チームの代表: 残りストックの多い人 → ％の低い人 → 番号の若い人
export const head = q => [...q.who].sort((a, b) => b.stocks - a.stocks || a.dmg - b.dmg || a.slot - b.slot)[0];
// ストックを借りられる味方（2 つ以上持つ人のうち、いちばん多く持つ人）
export const lender = (s, f) => s.sd || f.stocks > 0 ? null : s.fighters.filter(q => mates(q, f) && q.stocks > 1).sort((a, b) => b.stocks - a.stocks || a.slot - b.slot)[0] || null;
