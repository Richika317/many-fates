// 技ごとのポーズの並び。対戦の計算が出した「どの技の何フレーム目か」から、見た目のポーズを選ぶ
// 書式は 10の試練 と同じ: 関節ごとに [x, y, z]（度）。x: + で前へ倒れる / 腕と脚は - で前へ上がる、
// fore は - で曲がる、shin は + で曲がる、z は横へ開く。Y: 体の上下、T: 武器を回す速さ
//
// 区間: {until: このフレームの手前まで, pose: ポーズ名, rate: 追従の速さ, clipAt: クリップの当たる時刻(秒), back: 後ろ向きで出す, spin: 体を回す速さ(度/秒)}
// clipAt を書いた区間は 10の試練の剣・杖の振りクリップを使い、技の発生フレームに当たる瞬間が合うよう再生速度を変える

// ---- 追加ポーズ ----
const crouch = {legR: [-80, 0, -8], shinR: [120, 0, 0], legL: [-24, 0, 8], shinL: [108, 0, 0], Y: -.34};
export const EXTRA = {
  astral: {
    // 上強・上スマッシュ・上空中: 下から頭上へ斬り上げる
    upW: {hips: [8, -24, 0], chest: [16, -18, 0], armR: [34, 0, -34], foreR: [-30, 0, 0], handR: [70, 0, 0], armL: [-20, 0, 30], foreL: [-50, 0, 0], legR: [-24, 0, -6], shinR: [44, 0, 0], legL: [10, 0, 6], shinL: [32, 0, 0], Y: -.08},
    upS: {hips: [-4, 12, 0], chest: [-14, 10, 0], head: [-18, 0, 0], armR: [-172, 0, -8], foreR: [-6, 0, 0], handR: [36, 0, 0], armL: [-28, 0, 46], foreL: [-40, 0, 0], legR: [-6, 0, -5], shinR: [8, 0, 0], legL: [8, 0, 5], shinL: [10, 0, 0], Y: .04},
    upF: {hips: [-2, 30, 0], chest: [-6, 26, 0], head: [-8, 0, 0], armR: [-120, 0, 60], foreR: [-30, 0, 0], handR: [60, 0, 0], armL: [-10, 0, 36], foreL: [-44, 0, 0], legR: [-4, 0, -5], shinR: [10, 0, 0], legL: [6, 0, 5], shinL: [12, 0, 0]},
    // 下強: しゃがんで足元を突く
    lowW: {hips: [22, -10, 0], chest: [22, -10, 0], head: [-24, 0, 0], armR: [10, 0, -30], foreR: [-70, 0, 0], handR: [70, 0, 0], armL: [10, 0, 30], foreL: [-60, 0, 0], ...crouch},
    lowS: {hips: [30, 8, 0], chest: [32, 10, 0], head: [-34, 0, 0], armR: [-52, 0, 8], foreR: [-4, 0, 0], handR: [84, 0, 0], armL: [24, 0, 34], foreL: [-60, 0, 0], ...crouch},
    // 下スマッシュ: しゃがんで前を払い、振り向きざまに後ろを払う
    sweepW: {hips: [20, -40, 0], chest: [20, -30, 0], head: [-20, 30, 0], armR: [-20, 0, -80], foreR: [-30, 0, 0], handR: [80, 0, 0], armL: [0, 0, 30], foreL: [-60, 0, 0], ...crouch},
    sweepF: {hips: [26, 36, 0], chest: [26, 34, 0], head: [-26, -20, 0], armR: [-40, 0, 50], foreR: [-6, 0, 0], handR: [88, 0, 0], armL: [20, 0, 40], foreL: [-50, 0, 0], ...crouch},
    sweepB: {hips: [26, -150, 0], chest: [26, -30, 0], head: [-26, 20, 0], armR: [-40, 0, -40], foreR: [-6, 0, 0], handR: [88, 0, 0], armL: [20, 0, 40], foreL: [-50, 0, 0], ...crouch},
    // 通常空中: 体を丸めて剣ごと回る
    airSpin: {hips: [20, 0, 0], chest: [30, 0, 0], head: [-10, 0, 0], armR: [-70, 0, 70], foreR: [-8, 0, 0], handR: [80, 0, 0], armL: [-30, 0, -40], foreL: [-80, 0, 0], legR: [-70, 0, -6], shinR: [100, 0, 0], legL: [-40, 0, 6], shinL: [90, 0, 0]},
  },
  elfin: {
    upW: {hips: [6, -16, 0], chest: [12, -12, 0], armR: [20, 0, -30], foreR: [-50, 0, 0], handR: [10, 0, 0], armL: [-16, 0, 26], foreL: [-56, 0, 0], legR: [-18, 0, -5], shinR: [36, 0, 0], legL: [8, 0, 5], shinL: [26, 0, 0], Y: -.06},
    upS: {hips: [-4, 8, 0], chest: [-12, 6, 0], head: [-18, 0, 0], armR: [-168, 0, -6], foreR: [-8, 0, 0], handR: [10, 0, 0], armL: [-150, 0, 14], foreL: [-30, 0, 0], legR: [-4, 0, -4], shinR: [6, 0, 0], legL: [6, 0, 4], shinL: [8, 0, 0], Y: .05},
    upF: {hips: [0, 14, 0], chest: [-4, 12, 0], head: [-8, 0, 0], armR: [-110, 0, 30], foreR: [-40, 0, 0], handR: [0, 0, 0], armL: [-60, 0, 30], foreL: [-50, 0, 0], legR: [-4, 0, -4], shinR: [8, 0, 0], legL: [6, 0, 4], shinL: [10, 0, 0]},
    lowW: {hips: [20, -8, 0], chest: [20, -8, 0], head: [-22, 0, 0], armR: [0, 0, -24], foreR: [-80, 0, 0], handR: [0, 0, 0], armL: [0, 0, 26], foreL: [-70, 0, 0], ...crouch},
    lowS: {hips: [28, 6, 0], chest: [30, 8, 0], head: [-32, 0, 0], armR: [-48, 0, 6], foreR: [-6, 0, 0], handR: [30, 0, 0], armL: [-30, 0, 20], foreL: [-40, 0, 0], ...crouch},
    sweepW: {hips: [18, -36, 0], chest: [18, -26, 0], head: [-18, 26, 0], armR: [-10, 0, -70], foreR: [-40, 0, 0], handR: [20, 0, 0], armL: [-20, 0, 20], foreL: [-60, 0, 0], ...crouch, T: 10},
    sweepF: {hips: [24, 32, 0], chest: [24, 30, 0], head: [-24, -18, 0], armR: [-36, 0, 44], foreR: [-8, 0, 0], handR: [30, 0, 0], armL: [-10, 0, 36], foreL: [-50, 0, 0], ...crouch},
    sweepB: {hips: [24, -150, 0], chest: [24, -26, 0], head: [-24, 18, 0], armR: [-36, 0, -36], foreR: [-8, 0, 0], handR: [30, 0, 0], armL: [-10, 0, 36], foreL: [-50, 0, 0], ...crouch},
    airSpin: {hips: [16, 0, 0], chest: [24, 0, 0], head: [-8, 0, 0], armR: [-80, 0, 60], foreR: [-10, 0, 0], handR: [20, 0, 0], armL: [-40, 0, -30], foreL: [-70, 0, 0], legR: [-60, 0, -5], shinR: [90, 0, 0], legL: [-30, 0, 5], shinL: [80, 0, 0], T: 14},
  },
};

// ---- 技 → ポーズの並び ----
const clip = (until, pose, clipAt, extra) => [{until, pose, clipAt, rate: 99, ...extra}];
const three = (w, s, total, [pw, ps, pf], rates = [26, 44, 12]) => [{until: w, pose: pw, rate: rates[0]}, {until: s, pose: ps, rate: rates[1]}, {until: total, pose: pf, rate: rates[2]}];

export const POSE_OF = {
  astral: {
    jab1: clip(30, 'k1', .184), jab2: clip(28, 'k2', .130), jab3: clip(36, 'k3', .162),
    dash: three(12, 22, 49, ['rush0', 'rush', 'a1f']),
    ftilt: three(9, 17, 38, ['a1w', 'a1s', 'a1f']),
    utilt: three(8, 18, 36, ['upW', 'upS', 'upF']),
    dtilt: three(5, 11, 25, ['lowW', 'lowS', 'lowW']),
    fsmash: clip(69, 'k4', .312),
    usmash: three(15, 27, 60, ['upW', 'upS', 'upF'], [18, 48, 10]),
    dsmash: [{until: 11, pose: 'sweepW', rate: 22}, {until: 20, pose: 'sweepF', rate: 46}, {until: 30, pose: 'sweepB', rate: 46}, {until: 62, pose: 'sweepB', rate: 10}],
    nair: [{until: 9, pose: 'airSpin', rate: 30}, {until: 26, pose: 'airSpin', rate: 30, spin: 1000}, {until: 46, pose: 'fall', rate: 12}],
    fair: clip(46, 'k1h', .16),
    bair: clip(38, 'k2h', .12, {back: true}),
    uair: three(11, 24, 42, ['upW', 'upS', 'upF'], [30, 50, 12]),
    dair: clip(52, 'k4h', .115),
    nspecial: three(9, 20, 41, ['a1w', 'a1s', 'a1f']),
    sspecial: three(12, 24, 47, ['a1w', 'a1s', 'a1f'], [20, 44, 10]),
    uspecial: [{until: 11, pose: 'upW', rate: 30}, {until: 30, pose: 'upS', rate: 44, spin: 1400}, {until: 36, pose: 'a1s', rate: 44}, {until: 52, pose: 'fall', rate: 10}],
    dspecial: [{until: 32, pose: 'shield', rate: 30}, {until: 56, pose: 'idle', rate: 10}],
  },
  elfin: {
    jab1: clip(26, 'e1', .172), jab2: clip(30, 'e2', .24), jab3: clip(30, 'e3', .165),
    dash: clip(34, 'e3', .165),
    ftilt: three(4, 11, 27, ['a1w', 'a1s', 'a1f']),
    utilt: three(3, 12, 26, ['upW', 'upS', 'upF']),
    dtilt: three(3, 8, 20, ['lowW', 'lowS', 'lowW']),
    fsmash: clip(52, 'e4', .325),
    usmash: three(10, 20, 44, ['upW', 'upS', 'upF'], [18, 48, 10]),
    dsmash: [{until: 10, pose: 'sweepW', rate: 22}, {until: 16, pose: 'sweepF', rate: 46}, {until: 23, pose: 'sweepB', rate: 46}, {until: 46, pose: 'sweepB', rate: 10}],
    nair: [{until: 23, pose: 'airSpin', rate: 30, spin: 900}, {until: 34, pose: 'fall', rate: 12}],
    fair: clip(30, 'e1h', .09),
    bair: clip(32, 'e2h', .14, {back: true}),
    uair: three(3, 11, 30, ['upW', 'upS', 'upF'], [36, 50, 12]),
    dair: clip(42, 'e4h', .155),
    nspecial: [{until: 10, pose: 'upW', rate: 26}, {until: 22, pose: 'cast', rate: 40}, {until: 36, pose: 'idle', rate: 10}],
    sspecial: [{until: 14, pose: 'lowW', rate: 26}, {until: 28, pose: 'lowS', rate: 40}, {until: 44, pose: 'idle', rate: 10}],
    uspecial: [{until: 28, pose: 'upS', rate: 30}, {until: 40, pose: 'fall', rate: 10}],
    dspecial: [{until: 12, pose: 'upW', rate: 26}, {until: 28, pose: 'cast', rate: 40}, {until: 42, pose: 'idle', rate: 10}],
  },
};

// 経過フレーム t が入る区間の番号（最後を過ぎたら最後の区間）
export function segmentAt(segs, t) {
  for (let i = 0; i < segs.length; i++) if (t < segs[i].until) return i;
  return segs.length - 1;
}
