// 1 対 1 で撃墜したときに出す残りストック。決着のとき（GAME SET が出る）と 3 人以上では出さない
export const scoreOf = s => s.fighters.length === 2 && s.fighters.every(f => f.stocks > 0) ? s.fighters.map(f => f.stocks) : null;
