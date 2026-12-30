// キャラごとの基本性能。速度は 単位/フレーム（1000 = 1 ワールド単位）、フレームは 1/60 秒
// アストラル: 重くて落下が速い剣士。エルフィン: 軽くてふわりと跳ぶ魔法使い
// 落ち方は原作に合わせる（原作の 1 = ここの 100）: 落下 マルス 1.58 / アイク 1.65 / ルフレ 1.5、重力 0.075 / 0.092 / 0.089。急降下は落下の 1.6 倍
// 横の速さも原作に合わせる: 歩き アイク 0.912 / ルフレ 0.936、空中 アイク 1.134 / ルフレ 1.05、走り アイク 約 1.5。エルフィンの走りはルフレより少し速くしてある
// rise: 大ジャンプの最初の 4 コマだけ、このぶん余分に上がる（原作と同じく、跳びはじめだけ速い）。kbGravity: 吹っ飛んでいる間の重力（飛ぶ距離の計算用）
// width: 立っているとき押し合う幅。hurt: 攻撃が当たる体の太さ（見た目の体に合わせて細い）
// 滞空: 原作の 小ジャンプ/大ジャンプ は アイク 37/48F、ルフレ 38/52F。ここの床と撃墜ラインは原作の約 0.68 倍の高さなので、重力を弱めて時間のほうを合わせてある
// burst: 走り出し（最初の 10F）の速さ。原作はどのキャラも走りより速い。hop: 小ジャンプの初速 = shortV
// air: 空中回避 { 当たらない i0〜i1, その場 n, 横 s, 上 u, 下 d, 斜め上 du, 斜め下 dd の全体フレーム }（アイク・ルフレの値）
export const CHARS = {
  astral: {name: 'アストラル', walk: 92, dash: 152, burst: 168, airSpeed: 113, airAccel: 7, jumpSquat: 3, jumpV: 184, shortV: 152, airJumpV: 168, rise: 60,
    air: {i0: 4, i1: 31, d1: 22, n: 49, s: 82, u: 108, d: 66, du: 96, dd: 76},
    gravity: 8, fallMax: 165, fastFall: 264, kbGravity: 12, weight: 106, height: 1700, width: 420, hurt: 290, friction: 7},
  elfin: {name: 'エルフィン', walk: 94, dash: 142, burst: 160, airSpeed: 107, airAccel: 8, jumpSquat: 3, jumpV: 176, shortV: 137, airJumpV: 179, rise: 60,
    air: {i0: 3, i1: 30, d1: 21, n: 51, s: 86, u: 114, d: 73, du: 103, dd: 79},
    gravity: 7, fallMax: 148, fastFall: 237, kbGravity: 10, weight: 93, height: 1650, width: 400, hurt: 280, friction: 6},
};
