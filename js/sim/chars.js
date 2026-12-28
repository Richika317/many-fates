// キャラごとの基本性能。速度は 単位/フレーム（1000 = 1 ワールド単位）、フレームは 1/60 秒
// アストラル: 重くて落下が速い剣士。エルフィン: 軽くてふわりと跳ぶ魔法使い
export const CHARS = {
  astral: {name: 'アストラル', walk: 110, dash: 180, airSpeed: 142, airAccel: 11, jumpSquat: 3, jumpV: 265, shortV: 165, airJumpV: 230,
    gravity: 15, fallMax: 220, fastFall: 350, weight: 106, height: 1700, width: 420, friction: 7},
  elfin: {name: 'エルフィン', walk: 100, dash: 165, airSpeed: 152, airAccel: 13, jumpSquat: 4, jumpV: 245, shortV: 155, airJumpV: 235,
    gravity: 12, fallMax: 185, fastFall: 300, weight: 86, height: 1650, width: 400, friction: 6},
};
