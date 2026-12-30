// キャラごとの基本性能。速度は 単位/フレーム（1000 = 1 ワールド単位）、フレームは 1/60 秒
// アストラル: 重くて落下が速い剣士。エルフィン: 軽くてふわりと跳ぶ魔法使い
// 落ち方は原作に合わせる（原作の 1 = ここの 100）: 落下 マルス 1.58 / アイク 1.65 / ルフレ 1.5、重力 0.075 / 0.092 / 0.089。急降下は落下の 1.6 倍
// 横の速さも原作に合わせる: 歩き アイク 0.912 / ルフレ 0.936、空中 アイク 1.134 / ルフレ 1.05、走り アイク 約 1.5。エルフィンの走りはルフレより少し速くしてある
// rise: 大ジャンプの最初の 4 コマだけ、このぶん余分に上がる（原作と同じく、跳びはじめだけ速い）。kbGravity: 吹っ飛んでいる間の重力（飛ぶ距離の計算用）
// width: 立っているとき押し合う幅。hurt: 攻撃が当たる体の太さ（見た目の体に合わせて細い）
export const CHARS = {
  astral: {name: 'アストラル', walk: 92, dash: 152, airSpeed: 113, airAccel: 9, jumpSquat: 3, jumpV: 186, shortV: 134, airJumpV: 188, rise: 150,
    gravity: 10, fallMax: 165, fastFall: 264, kbGravity: 15, weight: 106, height: 1700, width: 420, hurt: 290, friction: 7},
  elfin: {name: 'エルフィン', walk: 94, dash: 142, airSpeed: 107, airAccel: 9, jumpSquat: 3, jumpV: 185, shortV: 134, airJumpV: 203, rise: 150,
    gravity: 9, fallMax: 148, fastFall: 237, kbGravity: 12, weight: 86, height: 1650, width: 400, hurt: 280, friction: 6},
};
