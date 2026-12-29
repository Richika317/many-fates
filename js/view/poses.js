import {bodyClips} from './body.js';
// 技ごとのポーズの並び。対戦の計算が出した「どの技の何フレーム目か」から、見た目のポーズを選ぶ
// 書式は 10の試練 と同じ: 関節ごとに [x, y, z]（度）。x: + で前へ倒れる / 腕と脚は - で前へ上がる、
// fore は - で曲がる、shin は + で曲がる、z は横へ開く。Y: 体の上下、T: 武器を回す速さ
//
// 区間: {until: このフレームの手前まで, pose: ポーズ名, rate: 追従の速さ, clipAt: クリップの当たる時刻(秒), back: 後ろ向きで出す, spin: 体を回す速さ(度/秒)}
// clipAt を書いた区間は 10の試練の剣・杖の振りクリップを使い、技の発生フレームに当たる瞬間が合うよう再生速度を変える

// ---- 追加ポーズ ----
const crouch = {legR: [-80, 0, -8], shinR: [120, 0, 0], legL: [-24, 0, 8], shinL: [108, 0, 0], Y: -.34};
// つかみ: 空いた手を前へ伸ばす → つかんで引き寄せる → 投げる
const GRAB_POSES = {
  grabReach: {hips: [10, 22, 0], chest: [16, 24, 0], head: [-14, -20, 0], armL: [-92, 0, 8], foreL: [-6, 0, 0], armR: [24, 0, -26], foreR: [-40, 0, 0], legR: [-30, 0, -6], shinR: [40, 0, 0], legL: [22, 0, 6], shinL: [26, 0, 0], Y: -.06},
  holdP: {hips: [2, 14, 0], chest: [4, 16, 0], head: [-4, -12, 0], armL: [-78, 0, 4], foreL: [-34, 0, 0], armR: [16, 0, -22], foreR: [-46, 0, 0], legR: [-14, 0, -6], shinR: [20, 0, 0], legL: [12, 0, 6], shinL: [16, 0, 0]},
  hang: {hips: [-4, 0, 0], chest: [-8, 0, 0], head: [-16, 0, 0], armL: [-172, 0, 8], foreL: [-6, 0, 0], armR: [-172, 0, -8], foreR: [-6, 0, 0], legR: [-10, 0, -4], shinR: [24, 0, 0], legL: [4, 0, 4], shinL: [16, 0, 0]},
  downP: {hips: [-82, 0, 0], chest: [4, 0, 0], head: [16, 0, 0], armL: [-20, 0, 70], foreL: [-10, 0, 0], armR: [-20, 0, -70], foreR: [-10, 0, 0], legR: [6, 0, -8], shinR: [6, 0, 0], legL: [10, 0, 8], shinL: [10, 0, 0], Y: -.72},
  throwP: {hips: [12, -30, 0], chest: [20, -34, 0], head: [-12, 24, 0], armL: [-118, 0, -30], foreL: [-4, 0, 0], armR: [30, 0, -40], foreR: [-30, 0, 0], legR: [-34, 0, -6], shinR: [36, 0, 0], legL: [26, 0, 6], shinL: [30, 0, 0], Y: -.05},
};
export const EXTRA = {
  astral: {
    ...GRAB_POSES,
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
    ...GRAB_POSES,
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

// ---- つながった動き（クリップ）----
// コマ: [時刻(秒), ポーズ]。コマの間はなめらかに補間される。B: 1 は「待機の姿勢へ戻る」
// 構え（溜め）→ 振り → 振り抜き → 戻り、の順に作る。振りの前に体を沈めて引き、振ったあとは勢いで流れてから戻す
for (const c of ['astral', 'elfin']) {
  const E = EXTRA[c], staff = c === 'elfin', hand = staff ? 10 : 60;
  // 剣（杖）を体の前へ水平に出した姿勢。下から上へ振る途中で通る
  const fwd = {hips: [4, 4, 0], chest: [4, 6, 0], armR: [-92, 0, -8], foreR: [-10, 0, 0], handR: [hand, 0, 0], armL: [-20, 0, 34], foreL: [-46, 0, 0], legR: [-18, 0, -6], shinR: [30, 0, 0], legL: [14, 0, 6], shinL: [18, 0, 0]};
  // さらに深く沈んだ構え
  const deep = {...E.upW, hips: [14, -30, 0], chest: [22, -22, 0], legR: [-40, 0, -6], shinR: [70, 0, 0], legL: [4, 0, 6], shinL: [48, 0, 0]};
  // 振り抜いて後ろへ流れた姿勢
  const over = {...E.upF, hips: [-8, 6, 0], chest: [-12, 4, 0], head: [-10, 0, 0], armR: [-158, 0, 34], foreR: [-38, 0, 0]};
  E.upF = {...E.upF, hips: [-2, 8, 0], chest: [-4, 6, 0], armR: [-112, 0, 24]};
  const rest = {B: 1};
  // ===== ここから、このゲーム用に作った動き =====
  // 作る順: 腰（重心）→ 足 → 上半身 → 腕 → 頭。ため（ゆっくり）→ 一瞬 → 振り抜いて戻る
  // つかみ: 空いた手を引いて腰を落とし、前足を踏み出して腰から伸びる
  const gWind = {hips: [6, -22, 0], chest: [8, -28, 0], head: [-6, 26, 0], legR: [-18, 0, -5], shinR: [40, 0, 0], legL: [8, 0, 5], shinL: [34, 0, 0], armL: [26, 0, 26], foreL: [-84, 0, 0], armR: [10, 0, -18], foreR: [-40, 0, 0]};
  const gReach = {hips: [20, 26, 0], chest: [22, 34, 0], head: [-24, -30, 0], legR: [-58, 0, -6], shinR: [66, 0, 0], legL: [30, 0, 6], shinL: [16, 0, 0], armL: [-98, 0, 4], foreL: [-4, 0, 0], armR: [36, 0, -30], foreR: [-56, 0, 0]};
  const gMiss = {hips: [14, 14, 0], chest: [18, 18, 0], head: [-14, -14, 0], legR: [-44, 0, -6], shinR: [52, 0, 0], legL: [22, 0, 6], shinL: [20, 0, 0], armL: [-70, 0, 14], foreL: [-30, 0, 0], armR: [26, 0, -24], foreR: [-50, 0, 0]};
  E.grabK = {K: [[.045, gWind], [.10, gReach], [.20, gReach], [.34, gMiss], [.52, rest]]};
  // つかんで引き寄せた構え。足を前後に開いて腰を落とし、相手を自分の胸元へ
  const hold = {hips: [6, 12, 0], chest: [4, 18, 0], head: [-6, -14, 0], legR: [-30, 0, -8], shinR: [40, 0, 0], legL: [18, 0, 8], shinL: [26, 0, 0], armL: [-74, 0, 2], foreL: [-52, 0, 0], armR: [20, 0, -26], foreR: [-60, 0, 0]};
  E.holdP = hold;
  // つかみ攻撃: 引きつけてひざを入れる
  E.pummelK = {...hold, K: [[.04, {...hold, hips: [-6, 4, 0], chest: [-10, 10, 0], legR: [-70, 0, -4], shinR: [96, 0, 0], foreL: [-80, 0, 0]}], [.085, {...hold, hips: [10, 16, 0], chest: [12, 20, 0], legR: [-96, 0, -4], shinR: [60, 0, 0], foreL: [-96, 0, 0]}], [.2, hold]]};
  // つかまれた側: 胸元をつかまれて体が浮き、のけぞる
  E.heldP = {hips: [-12, 0, 4], chest: [-16, 0, -6], head: [14, 8, 10], armL: [-10, 0, 34], foreL: [-46, 0, 0], armR: [-6, 0, -30], foreR: [-52, 0, 0], legR: [-20, 0, -4], shinR: [44, 0, 0], legL: [6, 0, 6], shinL: [28, 0, 0]};
  // 前投げ: 引きつけてから、腰を回して突き放す
  const tfW = {...hold, hips: [-4, -26, 0], chest: [-6, -32, 0], head: [0, 26, 0], legR: [-12, 0, -8], shinR: [30, 0, 0], legL: [10, 0, 8], shinL: [36, 0, 0], armL: [-50, 0, 20], foreL: [-104, 0, 0]};
  const tfP = {hips: [18, 34, 0], chest: [20, 40, 0], head: [-18, -34, 0], legR: [-62, 0, -6], shinR: [58, 0, 0], legL: [34, 0, 6], shinL: [10, 0, 0], armL: [-104, 0, -8], foreL: [-2, 0, 0], armR: [44, 0, -34], foreR: [-40, 0, 0]};
  E.throwF = {K: [[.07, tfW], [.125, tfW], [.175, tfP], [.30, {...tfP, hips: [14, 28, 0], chest: [14, 30, 0]}], [.56, rest]]};
  // 後ろ投げ: 相手を抱えたまま踏み込み、振り向きざまに放り投げる
  const tbW = {...hold, hips: [10, 36, 0], chest: [12, 44, 0], head: [-8, -30, 0], legR: [-50, 0, -8], shinR: [60, 0, 0], legL: [24, 0, 8], shinL: [30, 0, 0], foreL: [-90, 0, 0]};
  const tbT = {hips: [-10, -80, 0], chest: [-14, -50, 0], head: [6, 40, 0], legR: [-10, 0, -10], shinR: [24, 0, 0], legL: [-30, 0, 10], shinL: [44, 0, 0], armL: [-120, 0, 50], foreL: [-30, 0, 0], armR: [20, 0, -40], foreR: [-50, 0, 0]};
  const tbP = {hips: [12, 30, 0], chest: [10, 36, 0], head: [-12, -30, 0], legR: [-48, 0, -8], shinR: [50, 0, 0], legL: [30, 0, 8], shinL: [14, 0, 0], armL: [-112, 0, -14], foreL: [-4, 0, 0], armR: [40, 0, -30], foreR: [-44, 0, 0]};
  E.throwB = {K: [[.08, tbW], [.17, tbT], [.225, tbP], [.36, tbP], [.66, rest]]};
  // 上投げ: 深くしゃがんで相手の下に入り、全身を伸ばして真上へ放る
  const tuW = {hips: [22, 0, 0], chest: [20, 0, 0], head: [-26, 0, 0], legR: [-78, 0, -10], shinR: [112, 0, 0], legL: [-46, 0, 10], shinL: [104, 0, 0], armL: [-40, 0, 12], foreL: [-96, 0, 0], armR: [-20, 0, -16], foreR: [-80, 0, 0]};
  const tuP = {hips: [-10, 0, 0], chest: [-18, 0, 0], head: [-30, 0, 0], legR: [-4, 0, -5], shinR: [4, 0, 0], legL: [6, 0, 5], shinL: [6, 0, 0], armL: [-176, 0, 10], foreL: [-4, 0, 0], armR: [-150, 0, -24], foreR: [-20, 0, 0]};
  E.throwU = {K: [[.07, tuW], [.13, tuW], [.19, tuP], [.33, tuP], [.6, rest]]};
  // 下投げ: 頭の上まで持ち上げ、ひざを落として地面へ叩きつける
  const tdW = {hips: [-8, 0, 0], chest: [-14, 0, 0], head: [-10, 0, 0], legR: [-8, 0, -8], shinR: [10, 0, 0], legL: [8, 0, 8], shinL: [10, 0, 0], armL: [-160, 0, 8], foreL: [-30, 0, 0], armR: [-130, 0, -20], foreR: [-40, 0, 0]};
  const tdP = {hips: [40, 6, 0], chest: [38, 8, 0], head: [-40, 0, 0], legR: [-92, 0, -10], shinR: [118, 0, 0], legL: [-30, 0, 10], shinL: [110, 0, 0], armL: [-38, 0, -4], foreL: [-6, 0, 0], armR: [10, 0, -30], foreR: [-50, 0, 0]};
  E.throwD = {K: [[.10, tdW], [.17, tdW], [.24, tdP], [.40, tdP], [.66, rest]]};
  // 着地: 触れた瞬間 → いちばん沈む → 胸と腕が遅れて沈む → 起き上がる（3 つを同じコマにしない）
  const ld0 = {hips: [4, 0, 0], chest: [4, 0, 0], legR: [-16, 0, -5], shinR: [30, 0, 0], legL: [-10, 0, 5], shinL: [24, 0, 0], armL: [-14, 0, 22], foreL: [-30, 0, 0], armR: [-10, 0, -20], foreR: [-34, 0, 0]};
  const ld1 = {hips: [12, 0, 0], chest: [10, 0, 0], head: [-6, 0, 0], legR: [-46, 0, -7], shinR: [78, 0, 0], legL: [-34, 0, 7], shinL: [68, 0, 0], armL: [0, 0, 26], foreL: [-36, 0, 0], armR: [4, 0, -24], foreR: [-40, 0, 0]};
  const ld2 = {hips: [14, 0, 0], chest: [20, 0, 0], head: [-14, 0, 0], legR: [-40, 0, -7], shinR: [66, 0, 0], legL: [-30, 0, 7], shinL: [58, 0, 0], armL: [14, 0, 20], foreL: [-28, 0, 0], armR: [16, 0, -18], foreR: [-32, 0, 0]};
  E.landK = {K: [[.025, ld0], [.07, ld1], [.12, ld2], [.26, rest]]};
  E.landSoft = {K: [[.025, ld0], [.06, {...ld1, legR: [-30, 0, -6], shinR: [52, 0, 0], legL: [-22, 0, 6], shinL: [44, 0, 0]}], [.18, rest]]};
  // ダウン: 背中から落ちて一度はずみ、手足が遅れて床に落ちる
  const dn = {hips: [-84, 0, 0], chest: [2, 0, 0], head: [14, 0, 6], armL: [-24, 0, 66], foreL: [-12, 0, 0], armR: [-18, 0, -74], foreR: [-16, 0, 0], legR: [4, 0, -10], shinR: [8, 0, 0], legL: [12, 0, 8], shinL: [14, 0, 0]};
  const dnHit = {hips: [-66, 0, 0], chest: [-20, 0, 0], head: [-14, 0, 0], armL: [-80, 0, 50], foreL: [-30, 0, 0], armR: [-70, 0, -56], foreR: [-36, 0, 0], legR: [-44, 0, -8], shinR: [50, 0, 0], legL: [-30, 0, 8], shinL: [60, 0, 0]};
  E.downK = {...dn, K: [[.03, dnHit], [.10, {...dn, legR: [-20, 0, -10], shinR: [30, 0, 0]}], [.2, dn]]};
  // 起き上がり: 横向きに転がって手をつく → 片ひざ → 立つ
  const rs1 = {hips: [-40, 30, 10], chest: [20, 20, 0], head: [-10, 0, 0], armL: [-60, 0, 20], foreL: [-40, 0, 0], armR: [-30, 0, -40], foreR: [-70, 0, 0], legR: [-70, 0, -8], shinR: [100, 0, 0], legL: [-20, 0, 8], shinL: [70, 0, 0]};
  const rs2 = {hips: [26, 8, 0], chest: [24, 6, 0], head: [-26, 0, 0], armL: [-30, 0, 14], foreL: [-20, 0, 0], armR: [-10, 0, -20], foreR: [-50, 0, 0], legR: [-96, 0, -8], shinR: [116, 0, 0], legL: [-10, 0, 8], shinL: [108, 0, 0]};
  const rs3 = {hips: [14, 0, 0], chest: [14, 0, 0], head: [-10, 0, 0], legR: [-40, 0, -6], shinR: [60, 0, 0], legL: [-16, 0, 6], shinL: [40, 0, 0], armL: [0, 0, 16], foreL: [-30, 0, 0], armR: [6, 0, -18], foreR: [-40, 0, 0]};
  E.riseK = {K: [[.10, rs1], [.24, rs2], [.36, rs3], [.5, rest]]};
  // 崖つかまり: 片手でぶら下がり（武器の手は下ろす）、片ひざを軽く曲げる。体は少し斜め
  E.hang = {hips: [-6, 14, 5], chest: [-8, 12, -5], head: [-24, 0, 0], armL: [-174, 0, 6], foreL: [-6, 0, 0], armR: [14, 0, -20], foreR: [-24, 0, 0], legR: [-18, 0, -4], shinR: [40, 0, 0], legL: [4, 0, 4], shinL: [14, 0, 0]};
  // 崖上がり: 腕で体を引き上げる → 片ひざを台にかける → 立つ
  const cl1 = {hips: [10, 0, 0], chest: [-4, 0, 0], head: [-26, 0, 0], armL: [-120, 0, 30], foreL: [-110, 0, 0], armR: [-116, 0, -34], foreR: [-112, 0, 0], legR: [-60, 0, -6], shinR: [90, 0, 0], legL: [-30, 0, 6], shinL: [60, 0, 0]};
  const cl2 = {hips: [34, 0, 0], chest: [30, 0, 0], head: [-36, 0, 0], armL: [-20, 0, 24], foreL: [-14, 0, 0], armR: [-14, 0, -28], foreR: [-20, 0, 0], legR: [-108, 0, -10], shinR: [120, 0, 0], legL: [-10, 0, 6], shinL: [30, 0, 0]};
  E.climbK = {K: [[.14, cl1], [.28, cl2], [.40, rs3], [.53, rest]]};
  E.upSlash = {K: [[.07, E.upW], [.143, deep], [.20, fwd], [.26, E.upS], [.34, over], [.48, E.upF], [.66, rest]]};            // 下から頭上へ切り上げる
  E.upSlashBig = {K: [[.10, E.upW], [.225, deep], [.282, fwd], [.34, E.upS], [.42, over], [.54, over], [.72, E.upF], [.92, rest]]};   // 大きく溜めて切り上げる
  E.upSlashAir = {K: [[.08, E.upW], [.17, fwd], [.23, E.upS], [.32, over], [.5, E.upF], [.7, rest]]};
  // 足元への突き: しゃがんで引き、低く突き、引き戻す
  const reach = {...E.lowS, hips: [36, 14, 0], chest: [36, 16, 0], armR: [-66, 0, 18], foreR: [-2, 0, 0]};
  E.lowPoke = {K: [[.06, E.lowW], [.11, E.lowS], [.16, reach], [.24, E.lowS], [.33, E.lowW], [.42, rest]]};
  // 下スマッシュ: 深くしゃがんで前の足元を薙ぎ払い、腰を切り返して後ろの足元まで払う（体は回さない）
  const sq = {legR: [-84, 0, -14], shinR: [118, 0, 0], legL: [-34, 0, 14], shinL: [108, 0, 0]};
  const swW = {...sq, hips: [22, -34, 0], chest: [20, -40, 0], head: [-26, 40, 0], armR: [10, 0, -84], foreR: [-34, 0, 0], handR: [80, 0, 0], armL: [-30, 0, 24], foreL: [-60, 0, 0]};
  const swF = {...sq, hips: [28, 24, 0], chest: [26, 30, 0], head: [-30, -26, 0], armR: [-54, 0, 26], foreR: [-6, 0, 0], handR: [86, 0, 0], armL: [24, 0, 40], foreL: [-46, 0, 0]};
  const swM = {...sq, hips: [26, -20, 0], chest: [22, -16, 0], head: [-26, 10, 0], armR: [-30, 0, -46], foreR: [-14, 0, 0], handR: [84, 0, 0], armL: [6, 0, 34], foreL: [-52, 0, 0]};
  const swB = {...sq, hips: [24, -66, 0], chest: [20, -48, 0], head: [-20, -30, 0], armR: [16, 0, -112], foreR: [-4, 0, 0], handR: [86, 0, 0], armL: [-44, 0, 20], foreL: [-40, 0, 0]};
  E.sweep2 = {K: [[.08, swM], [.165, swW], [.23, swF], [.30, swF], [.355, swM], [.41, swB], [.53, swB], [.74, swM], [.95, rest]]};
  // 通常空中攻撃: 体は回さず、後ろの頭上から前、足元、後ろへと武器で大きな輪を描く
  const nl = {legR: [-64, 0, -6], shinR: [88, 0, 0], legL: [-16, 0, 6], shinL: [52, 0, 0]};
  const n0 = {...nl, hips: [-6, -20, 0], chest: [-14, -26, 0], head: [4, 26, 0], armR: [-178, 0, -26], foreR: [-34, 0, 0], handR: [70, 0, 0], armL: [-60, 0, 18], foreL: [-50, 0, 0]};
  const n1 = {...nl, hips: [10, 10, 0], chest: [14, 14, 0], head: [-14, -12, 0], armR: [-104, 0, 0], foreR: [-8, 0, 0], handR: [84, 0, 0], armL: [-10, 0, 34], foreL: [-54, 0, 0]};
  const n2 = {...nl, hips: [22, 20, 0], chest: [28, 24, 0], head: [-26, -20, 0], armR: [-34, 0, 6], foreR: [-4, 0, 0], handR: [88, 0, 0], armL: [20, 0, 40], foreL: [-50, 0, 0]};
  const n3 = {...nl, hips: [16, -14, 0], chest: [18, -20, 0], head: [-20, 16, 0], armR: [44, 0, -34], foreR: [-6, 0, 0], handR: [86, 0, 0], armL: [-20, 0, 26], foreL: [-56, 0, 0]};
  E.airRing = {K: [[.07, n0], [.13, n1], [.20, n2], [.29, n3], [.40, n3], [.56, rest]]};
  // 空中下: 両ひざを引き上げ、体を起こしてためてから、真下へ突き下ろす
  const dl = {legR: [-96, 0, -10], shinR: [112, 0, 0], legL: [-70, 0, 10], shinL: [104, 0, 0]};
  const d0 = {...dl, hips: [-10, 0, 0], chest: [-16, 0, 0], head: [22, 0, 0], armR: [-150, 0, -10], foreR: [-40, 0, 0], handR: [60, 0, 0], armL: [-120, 0, 24], foreL: [-60, 0, 0]};
  const d1 = {...dl, legR: [-60, 0, -10], legL: [-24, 0, 10], hips: [26, 0, 0], chest: [30, 0, 0], head: [10, 0, 0], armR: [-40, 0, 0], foreR: [-6, 0, 0], handR: [80, 0, 0], armL: [20, 0, 40], foreL: [-40, 0, 0]};
  E.stabDown = {K: [[.09, d0], [.15, d0], [.215, d1], [.34, d1], [.52, rest]]};
  // 上必殺技: 沈んでためてから、左右に斬り返しながら昇り、最後に大きく斬り上げる（当たるフレームは 12・17・22・30）
  const ul = {legR: [-78, 0, -5], shinR: [96, 0, 0], legL: [10, 0, 5], shinL: [18, 0, 0]};
  const uW = {hips: [20, -26, 0], chest: [20, -26, 0], head: [-26, 24, 0], legR: [-70, 0, -8], shinR: [104, 0, 0], legL: [-30, 0, 8], shinL: [88, 0, 0], armR: [30, 0, -50], foreR: [-40, 0, 0], handR: [76, 0, 0], armL: [-40, 0, 20], foreL: [-70, 0, 0]};
  const uA = {...ul, hips: [6, 22, 0], chest: [2, 26, 0], head: [-20, -20, 0], armR: [-112, 0, 30], foreR: [-8, 0, 0], handR: [80, 0, 0], armL: [10, 0, 36], foreL: [-50, 0, 0]};
  const uB = {...ul, hips: [4, -18, 0], chest: [0, -24, 0], head: [-20, 20, 0], armR: [-92, 0, -64], foreR: [-10, 0, 0], handR: [80, 0, 0], armL: [-40, 0, 24], foreL: [-56, 0, 0]};
  const uC = {hips: [-10, 8, 0], chest: [-16, 8, 0], head: [-24, 0, 0], legR: [-30, 0, -5], shinR: [44, 0, 0], legL: [14, 0, 5], shinL: [10, 0, 0], armR: [-172, 0, 6], foreR: [-4, 0, 0], handR: [50, 0, 0], armL: [14, 0, 30], foreL: [-30, 0, 0]};
  E.risingK = {K: [[.10, uW], [.155, uW], [.215, uA], [.30, uB], [.383, uA], [.45, uB], [.52, uC], [.66, uC], [.85, rest]]};
  // ジャンプ・落下: 前へ傾き、わきをしめて、武器は体にそって後ろへ流す。上げる脚はひざが腰の高さ、もう片方はほぼまっすぐ
  const lean = staff ? .6 : 1;
  E.jump = {hips: [Math.round(26 * lean), 0, 0], chest: [Math.round(22 * lean), 0, 0], head: [Math.round(-38 * lean), 0, 0], armR: [40, 0, -14], foreR: [-22, 0, 0], handR: [40, 0, 0], armL: [-26, 0, 14], foreL: [-58, 0, 0], legR: [-92, 0, -3], shinR: [98, 0, 0], legL: [2, 0, 3], shinL: [12, 0, 0]};
  E.fall = {hips: [Math.round(18 * lean), 0, 0], chest: [Math.round(18 * lean), 0, 0], head: [Math.round(-30 * lean), 0, 0], armR: [34, 0, -20], foreR: [-30, 0, 0], handR: [40, 0, 0], armL: [-34, 0, 22], foreL: [-52, 0, 0], legR: [-54, 0, -4], shinR: [66, 0, 0], legL: [-10, 0, 4], shinL: [30, 0, 0]};
  // エルフィン: つかむのは空いた手。杖は体の横で立てたままにする（前へ突き出さない）
  if (staff) {
    const fix = p => p.B ? p : {...p, armR: [Math.max(-20, Math.min(30, (p.armR || [0])[0])), 0, -34], foreR: [-46, 0, 0], handR: [0, 0, 0]};
    for (const k of ['grabK', 'pummelK', 'throwF', 'throwB', 'throwU', 'throwD']) { const K = E[k].K.map(([t, p]) => [t, fix(p)]); E[k] = {...(E[k].hips ? fix(E[k]) : {}), K}; }
    for (const k of ['holdP', 'hang', 'jump', 'fall']) E[k] = fix(E[k]);
  }
  // ===== 必殺技 =====
  if (!staff) {
    // 小さな火球: 剣は後ろへ引いたまま、空いた手のひらを突き出して撃つ
    const eW = {hips: [2, 26, 0], chest: [4, 24, 0], head: [-6, -40, 0], legR: [6, 0, -7], shinR: [36, 0, 0], legL: [-26, 0, 7], shinL: [44, 0, 0], armL: [-6, 0, 14], foreL: [-126, 0, 0], armR: [22, 0, -30], foreR: [-46, 0, 0], handR: [40, 0, 0]};
    const eS = {hips: [12, -22, 0], chest: [10, -26, 0], head: [-16, 36, 0], legR: [26, 0, -7], shinR: [16, 0, 0], legL: [-50, 0, 7], shinL: [54, 0, 0], armL: [-94, 0, 2], foreL: [-4, 0, 0], armR: [44, 0, -30], foreR: [-34, 0, 0], handR: [50, 0, 0]};
    E.emberK = {K: [[.075, eW], [.15, eS], [.20, eS], [.42, rest]]};
    // トリプルスラッシュ（時刻は技のコマそのもの）: 低く構える → 切り抜け → 滑りながら振り向く → 返す刃 → 振り向く → 斬り上げて決め
    const f = n => n / 60, low = {legR: [-78, 0, -9], shinR: [88, 0, 0], legL: [26, 0, 9], shinL: [36, 0, 0]};
    const t0 = {hips: [30, -30, 0], chest: [30, -34, 0], head: [-44, 56, 0], legR: [-60, 0, -9], shinR: [98, 0, 0], legL: [4, 0, 9], shinL: [84, 0, 0], armR: [34, 0, -40], foreR: [-40, 0, 0], handR: [40, 0, 0], armL: [-34, 0, -10], foreL: [-90, 0, 0]};
    const t1 = {...low, hips: [40, 16, 0], chest: [28, 20, 0], head: [-46, -26, 0], armR: [-86, 0, 10], foreR: [-8, 0, 0], handR: [40, 0, 0], armL: [44, 0, 34], foreL: [-30, 0, 0]};
    const t1f = {...low, hips: [30, 34, 0], chest: [24, 36, 0], head: [-34, -56, 0], legR: [-92, 0, -10], shinR: [104, 0, 0], legL: [30, 0, 12], shinL: [22, 0, 0], armR: [-60, 0, 44], foreR: [-20, 0, 0], handR: [40, 0, 0], armL: [50, 0, 44], foreL: [-24, 0, 0]};
    const t2w = {hips: [24, 40, 0], chest: [24, 40, 0], head: [-30, -64, 0], legR: [-88, 0, -10], shinR: [96, 0, 0], legL: [10, 0, 12], shinL: [60, 0, 0], armR: [-70, 0, 50], foreR: [-60, 0, 0], handR: [40, 0, 0], armL: [20, 0, 30], foreL: [-60, 0, 0]};
    const t2 = {legL: [-78, 0, 9], shinL: [84, 0, 0], legR: [26, 0, -9], shinR: [34, 0, 0], hips: [38, -14, 0], chest: [26, -18, 0], head: [-44, 24, 0], armR: [-84, 0, -30], foreR: [-8, 0, 0], handR: [40, 0, 0], armL: [-20, 0, 20], foreL: [-70, 0, 0]};
    const t2f = {...t2, hips: [28, -34, 0], chest: [22, -36, 0], head: [-32, 56, 0], legL: [-92, 0, 10], shinL: [100, 0, 0], armR: [-30, 0, -78], foreR: [-14, 0, 0]};
    const t3w = {...t0, hips: [34, -38, 0], chest: [34, -38, 0], head: [-46, 64, 0], legR: [-84, 0, -9], shinR: [112, 0, 0]};
    const t3 = {...low, hips: [16, 20, 0], chest: [2, 24, 0], head: [-26, -34, 0], armR: [-130, 0, 4], foreR: [-6, 0, 0], handR: [40, 0, 0], armL: [30, 0, 50], foreL: [-30, 0, 0]};
    const t3f = {...low, hips: [8, 34, 0], chest: [-6, 34, 0], head: [-14, -54, 0], legR: [-70, 0, -12], shinR: [76, 0, 0], legL: [30, 0, 14], shinL: [14, 0, 0], armR: [-150, 0, 34], foreR: [-20, 0, 0], handR: [30, 0, 0], armL: [44, 0, 46], foreL: [-26, 0, 0]};
    E.tripleK = {sync: 1, K: [[f(6), t0], [f(12), {...t0, hips: [36, -36, 0], chest: [34, -38, 0], armR: [6, 0, -46]}], [f(15), t1], [f(18), t1f], [f(23), t1f], [f(26), t2w], [f(29), t2], [f(32), t2f], [f(37), t2f], [f(40), {...t3w, armR: [-20, 0, -40]}], [f(43), t3], [f(46), t3f], [f(56), t3f], [f(66), {...t3f, armR: [-90, 0, -10], chest: [6, 14, 0], hips: [10, 14, 0], head: [-10, -20, 0]}], [f(80), rest]]};
    // 外れた: 1 回目の切り抜けの姿勢のまま、滑って止まってから立つ（コマ 52 から）
    E.tripleMiss = {sync: 1, from: 52, K: [[f(3), t1f], [f(11), {...t1f, hips: [36, 30, 0], chest: [30, 30, 0]}], [f(19), {...t0, hips: [16, 10, 0], chest: [14, 8, 0], head: [-18, -10, 0]}], [f(28), rest]]};
    // ガードされた: 刃がはじかれて、のけぞって踏みとどまる（コマ 47 から）
    const tb = {hips: [-14, -20, 0], chest: [-20, -24, 0], head: [10, 34, 0], legR: [-30, 0, -8], shinR: [30, 0, 0], legL: [22, 0, 10], shinL: [50, 0, 0], armR: [-120, 0, -60], foreR: [-40, 0, 0], handR: [40, 0, 0], armL: [-20, 0, 50], foreL: [-50, 0, 0]};
    E.tripleStop = {sync: 1, from: 47, K: [[f(3), tb], [f(12), {...tb, hips: [-8, -14, 0], chest: [-12, -16, 0], armR: [-60, 0, -56]}], [f(21), {...t0, hips: [18, -8, 0], chest: [18, -8, 0], head: [-20, 14, 0]}], [f(32), rest]]};
    // 上必殺: 深く沈む → 左右に体をひねりながら連続で斬り上げて昇る → 頂点で反り返る → 全身を折って斜め下へたたき落とす
    const vW = {hips: [30, -20, 0], chest: [34, -22, 0], head: [-30, 34, 0], legR: [-96, 0, -9], shinR: [122, 0, 0], legL: [-50, 0, 9], shinL: [118, 0, 0], armR: [30, 0, -40], foreR: [-40, 0, 0], handR: [40, 0, 0], armL: [-10, 0, 30], foreL: [-70, 0, 0]};
    const vA = {hips: [0, 28, 0], chest: [-8, 30, 0], head: [-26, -30, 0], legR: [-70, 0, -5], shinR: [84, 0, 0], legL: [14, 0, 5], shinL: [24, 0, 0], armR: [-130, 0, 20], foreR: [-10, 0, 0], handR: [40, 0, 0], armL: [30, 0, 40], foreL: [-40, 0, 0]};
    const vB = {...vA, hips: [2, -26, 0], chest: [-2, -30, 0], head: [-28, 34, 0], legR: [10, 0, -5], shinR: [30, 0, 0], legL: [-64, 0, 5], shinL: [80, 0, 0], armR: [-60, 0, -40], armL: [-40, 0, 40]};
    const vT = {hips: [-14, -10, 0], chest: [-30, -10, 0], head: [-10, 14, 0], legR: [-10, 0, -8], shinR: [96, 0, 0], legL: [14, 0, 8], shinL: [84, 0, 0], armR: [-120, 0, -20], foreR: [-70, 0, 0], handR: [40, 0, 0], armL: [-70, 0, 34], foreL: [-60, 0, 0]};
    const vS = {hips: [34, 16, 0], chest: [46, 16, 0], head: [-40, -20, 0], legR: [-76, 0, -8], shinR: [70, 0, 0], legL: [20, 0, 8], shinL: [60, 0, 0], armR: [-60, 0, 10], foreR: [-6, 0, 0], handR: [40, 0, 0], armL: [10, 0, 40], foreL: [-40, 0, 0]};
    E.raveK = {sync: 1, K: [[f(5), vW], [f(9), {...vW, hips: [34, -26, 0], armR: [-20, 0, -36]}], [f(12), vA], [f(15), vB], [f(18), vA], [f(21), vB], [f(24), vA], [f(27), vB], [f(30), vA], [f(34), vT], [f(37), vS], [f(45), vS], [f(56), {...vS, hips: [16, 6, 0], chest: [16, 6, 0], head: [-20, -8, 0], armR: [-10, 0, -20], foreR: [-30, 0, 0]}], [f(68), rest]]};
    // 下必殺: 盾を体の前に構えて沈み、肩から押し込むように突進する → 当たったら足を開いて踏みとどまる
    const hW = {hips: [10, 30, 0], chest: [16, 24, 0], head: [-18, -44, 0], legR: [-20, 0, -9], shinR: [66, 0, 0], legL: [-56, 0, 9], shinL: [80, 0, 0], armL: [-60, 0, -10], foreL: [-90, 0, 0], armR: [30, 0, -34], foreR: [-50, 0, 0], handR: [50, 0, 0]};
    const hG = {hips: [34, -20, 0], chest: [28, -18, 0], head: [-46, 32, 0], legR: [28, 0, -8], shinR: [40, 0, 0], legL: [-86, 0, 8], shinL: [84, 0, 0], armL: [-82, 0, -4], foreL: [-60, 0, 0], armR: [52, 0, -28], foreR: [-30, 0, 0], handR: [50, 0, 0]};
    const hR = {...hG, legR: [-80, 0, -8], shinR: [84, 0, 0], legL: [24, 0, 8], shinL: [44, 0, 0]};
    const hE = {hips: [8, -12, 0], chest: [6, -10, 0], head: [-14, 18, 0], legR: [22, 0, -11], shinR: [30, 0, 0], legL: [-52, 0, 11], shinL: [50, 0, 0], armL: [-76, 0, 0], foreL: [-50, 0, 0], armR: [34, 0, -40], foreR: [-40, 0, 0], handR: [40, 0, 0]};
    E.bashK = {sync: 1, K: [[f(5), hW], [f(9), hG], [f(13), hR], [f(17), hG], [f(21), hR], [f(25), hG], [f(29), hE], [f(35), hE], [f(48), rest]]};
    // ガード: 腰を落とし、剣を体の前に立てて、空いた手で刃の腹を支える
    E.guardP = {hips: [10, -16, 0], chest: [12, -6, 0], head: [-16, 18, 0], legR: [22, 0, -10], shinR: [48, 0, 0], legL: [-46, 0, 10], shinL: [62, 0, 0], armR: [-60, 0, 6], foreR: [-70, 0, 0], handR: [0, 0, 0], armL: [-70, 0, -6], foreL: [-60, 0, 0]};
  } else {
    // 杖を腰へ引き、踏み込んで先端を突き出し、火の玉を放つ
    const fW = {hips: [0, -30, 0], chest: [2, -34, 0], head: [-4, 54, 0], legR: [12, 0, -7], shinR: [44, 0, 0], legL: [-26, 0, 6], shinL: [44, 0, 0], armR: [30, 0, -26], foreR: [-90, 0, 0], handR: [40, 0, 0], armL: [-80, 0, 4], foreL: [-24, 0, 0]};
    const fS = {hips: [14, 26, 0], chest: [12, 30, 0], head: [-20, -38, 0], legR: [-50, 0, -6], shinR: [56, 0, 0], legL: [26, 0, 6], shinL: [14, 0, 0], armR: [-88, 0, 0], foreR: [-6, 0, 0], handR: [60, 0, 0], armL: [20, 0, 24], foreL: [-70, 0, 0]};
    E.fireK = {K: [[.07, fW], [.13, {...fW, hips: [2, -34, 0]}], [.20, fS], [.33, fS], [.58, rest]]};
    // 雷: 杖を天へ掲げて雷を集め、踏み込みながらまっすぐ前へ振り下ろして止める
    const iW = {hips: [-10, -14, 0], chest: [-16, -14, 0], head: [-6, 20, 0], legR: [-34, 0, -6], shinR: [36, 0, 0], legL: [12, 0, 6], shinL: [30, 0, 0], armR: [-164, 0, -4], foreR: [-16, 0, 0], handR: [20, 0, 0], armL: [-60, 0, 26], foreL: [-60, 0, 0]};
    const iS = {hips: [20, 22, 0], chest: [16, 26, 0], head: [-28, -34, 0], legR: [-76, 0, -8], shinR: [80, 0, 0], legL: [26, 0, 8], shinL: [26, 0, 0], armR: [-86, 0, 2], foreR: [-4, 0, 0], handR: [40, 0, 0], armL: [30, 0, 40], foreL: [-50, 0, 0]};
    E.boltK = {K: [[.08, iW], [.16, iW], [.235, iS], [.40, iS], [.66, rest]]};
    // 杖を抱えて身を縮めて消え、現れた瞬間に杖を下から頭上へ振り上げて、まわりを弾く
    const wW = {hips: [24, 0, 0], chest: [26, 0, 0], head: [-10, 0, 0], legR: [-84, 0, -6], shinR: [116, 0, 0], legL: [-56, 0, 6], shinL: [108, 0, 0], armR: [-30, 0, -8], foreR: [-90, 0, 0], handR: [0, 0, 0], armL: [-40, 0, 4], foreL: [-100, 0, 0]};
    const wS = {hips: [-6, 0, 0], chest: [-12, 0, 0], head: [-10, 0, 0], legR: [-40, 0, -5], shinR: [60, 0, 0], legL: [10, 0, 5], shinL: [24, 0, 0], armR: [-140, 0, -4], foreR: [-8, 0, 0], handR: [40, 0, 0], armL: [-10, 0, 40], foreL: [-40, 0, 0]};
    E.warpK = {K: [[.08, wW], [.27, wW], [.35, wS], [.46, wS], [.70, rest]]};
    // 氷塊・竜巻: 体を大きくひねって杖を後ろに溜め、腰から振り抜いて横へ放つ
    const lW = {hips: [12, -40, 0], chest: [14, -40, 0], head: [-14, 66, 0], legR: [-30, 0, -9], shinR: [84, 0, 0], legL: [-44, 0, 9], shinL: [66, 0, 0], armR: [4, 0, -60], foreR: [-30, 0, 0], handR: [40, 0, 0], armL: [-64, 0, -16], foreL: [-60, 0, 0]};
    const lS = {hips: [14, 30, 0], chest: [10, 34, 0], head: [-20, -48, 0], legR: [-68, 0, -8], shinR: [70, 0, 0], legL: [26, 0, 9], shinL: [20, 0, 0], armR: [-90, 0, 12], foreR: [-6, 0, 0], handR: [50, 0, 0], armL: [24, 0, 46], foreL: [-40, 0, 0]};
    E.castK = {K: [[.07, lW], [.16, {...lW, hips: [16, -44, 0], chest: [18, -44, 0]}], [.25, lS], [.36, {...lS, hips: [12, 38, 0], chest: [8, 40, 0], head: [-18, -60, 0]}], [.60, rest]]};
    // ガード: ひざをゆるめ、杖を体の前に立てて両手で握る
    E.guardP = {hips: [6, -10, 0], chest: [8, -4, 0], head: [-10, 12, 0], legR: [16, 0, -8], shinR: [36, 0, 0], legL: [-34, 0, 8], shinL: [48, 0, 0], armR: [-60, 0, 6], foreR: [-60, 0, 0], handR: [0, 0, 0], armL: [-64, 0, -6], foreL: [-56, 0, 0]};
  }
  // ガードで受けた瞬間: 上体が押されてのけぞり、後ろ足で踏ん張る
  const G = E.guardP; E.guardHit = {...G, hips: [G.hips[0] - 12, G.hips[1], 0], chest: [G.chest[0] - 16, G.chest[1], 0], head: [G.head[0] + 16, G.head[1], 0], legR: [G.legR[0] + 10, 0, G.legR[2]], shinR: [G.shinR[0] + 10, 0, 0]};
  // 投げられている側: 力が抜けて、手足が体の動きに遅れる
  E.thrownP = {hips: [-10, 0, 0], chest: [-24, 0, 0], head: [-24, 0, 6], armL: [-120, 0, 40], foreL: [-30, 0, 0], armR: [-10, 0, -40], foreR: [-30, 0, 0], legR: [-34, 0, -8], shinR: [40, 0, 0], legL: [-14, 0, 8], shinL: [56, 0, 0]};
  // やられ: 後ろへのけぞる（F）・前へ折れる（B、背中から受けた）・突き上げ（U）・叩きつけ（D）。0.03 秒で折れ、頭と手足が遅れて振れる
  const hurtOf = (a, b) => ({K: [[.03, a], [.11, b], [.5, {...b, hips: b.hips.map(x => x * .7), chest: b.chest.map(x => x * .6), head: b.head.map(x => x * .5)}]]});
  const lg = {legR: [-34, 0, -8], shinR: [50, 0, 0], legL: [12, 0, 10], shinL: [40, 0, 0]};
  E.hurtF = hurtOf({...lg, hips: [-18, 10, 0], chest: [-26, 14, 6], head: [-34, 10, 8], armR: [-40, 0, -50], foreR: [-20, 0, 0], armL: [-60, 0, 46], foreL: [-24, 0, 0]}, {...lg, hips: [-24, 14, 0], chest: [-20, 18, 8], head: [22, 14, 10], armR: [-84, 0, -36], foreR: [-50, 0, 0], armL: [-96, 0, 34], foreL: [-56, 0, 0], legR: [-56, 0, -8], shinR: [40, 0, 0]});
  E.hurtB = hurtOf({...lg, hips: [22, -10, 0], chest: [34, -14, 0], head: [-30, 0, 0], armR: [30, 0, -44], foreR: [-20, 0, 0], armL: [30, 0, 40], foreL: [-20, 0, 0]}, {...lg, hips: [30, -8, 0], chest: [40, -10, 0], head: [24, 0, 0], armR: [-20, 0, -40], foreR: [-46, 0, 0], armL: [-30, 0, 36], foreL: [-50, 0, 0], legL: [28, 0, 10]});
  E.hurtU = hurtOf({...lg, hips: [-10, 0, 0], chest: [-32, 0, 0], head: [-46, 0, 0], armR: [10, 0, -30], foreR: [-16, 0, 0], armL: [6, 0, 30], foreL: [-16, 0, 0], legR: [4, 0, -8], shinR: [16, 0, 0]}, {...lg, hips: [-20, 0, 4], chest: [-28, 0, 6], head: [-20, 0, 12], armR: [44, 0, -40], foreR: [-30, 0, 0], armL: [36, 0, 44], foreL: [-30, 0, 0], legR: [-20, 0, -8], shinR: [60, 0, 0], legL: [18, 0, 8], shinL: [56, 0, 0]});
  E.hurtD = hurtOf({...lg, hips: [30, 0, 0], chest: [44, 0, 0], head: [40, 0, 0], armR: [-30, 0, -40], foreR: [-40, 0, 0], armL: [-30, 0, 40], foreL: [-40, 0, 0]}, {...lg, hips: [38, 0, 0], chest: [48, 0, 0], head: [10, 0, 0], armR: [-100, 0, -40], foreR: [-30, 0, 0], armL: [-100, 0, 40], foreL: [-30, 0, 0]});
  // 吹っ飛び中: 力が抜け、手足がばらばらに流れる
  E.tumbleP = {hips: [-14, 10, 0], chest: [-22, 12, 6], head: [-24, 14, 10], armR: [-120, 0, -34], foreR: [-24, 0, 0], armL: [-76, 0, 50], foreL: [-60, 0, 0], legR: [-50, 0, -10], shinR: [64, 0, 0], legL: [8, 0, 12], shinL: [22, 0, 0]};
  // 構え（待機）: 半身でひざをゆるめ、いつでも動ける姿勢。わきは閉じ、顔は相手へ向ける。bob: ひざで軽く弾む大きさ
  E.idle = staff
    ? {bob: 1, hips: [4, -20, 0], chest: [6, -10, 0], head: [-8, 26, 0], legR: [14, 0, -9], shinR: [28, 0, 0], legL: [-30, 0, 9], shinL: [36, 0, 0], armL: [-30, 0, 6], foreL: [-66, 0, 0]}
    : {bob: 1.3, hips: [9, -26, 0], chest: [11, -14, 0], head: [-16, 36, 0], legR: [20, 0, -11], shinR: [34, 0, 0], legL: [-42, 0, 11], shinL: [48, 0, 0], armR: [-16, 0, -14], foreR: [-58, 0, 0], handR: [44, 0, 0], armL: [-34, 0, 4], foreL: [-78, 0, 0]};
  // 歩き: 構えをほどいて、上体を少し前へ
  E.walkP = staff
    ? {hips: [5, 0, 0], chest: [6, 0, 0], head: [-9, 0, 0], legR: [-4, 0, -4], shinR: [8, 0, 0], legL: [-4, 0, 4], shinL: [8, 0, 0], armL: [2, 0, 12], foreL: [-36, 0, 0]}
    : {hips: [8, 0, 0], chest: [10, 0, 0], head: [-14, 0, 0], legR: [-4, 0, -4], shinR: [8, 0, 0], legL: [-4, 0, 4], shinL: [8, 0, 0], armR: [16, 0, -16], foreR: [-34, 0, 0], handR: [34, 0, 0], armL: [0, 0, 12], foreL: [-44, 0, 0]};
  // 止まる: 重心を後ろへ残し、前足を突っ張って踏ん張る
  E.brakeP = {hips: [-14, -24, 0], chest: [-4, -14, 0], head: [8, 34, 0], legL: [-54, 0, 8], shinL: [18, 0, 0], legR: [-14, 0, -8], shinR: [62, 0, 0], armR: [30, 0, -30], foreR: [-36, 0, 0], handR: [36, 0, 0], armL: [-44, 0, 26], foreL: [-30, 0, 0]};
  // 踏み切りのしゃがみ込み
  E.crouchJ = {hips: [28, 0, 0], chest: [26, 0, 0], head: [-28, 0, 0], legR: [-78, 0, -7], shinR: [106, 0, 0], legL: [-60, 0, 7], shinL: [98, 0, 0], armR: [44, 0, -18], foreR: [-30, 0, 0], handR: [40, 0, 0], armL: [40, 0, 18], foreL: [-30, 0, 0]};
  // 踏み切り直後: 後ろ足で床を押し切って、体が一直線にのびる
  E.jumpA = {hips: [14, 0, 0], chest: [4, 0, 0], head: [-24, 0, 0], legR: [-84, 0, -4], shinR: [92, 0, 0], legL: [18, 0, 4], shinL: [4, 0, 0], armR: [30, 0, -14], foreR: [-20, 0, 0], handR: [40, 0, 0], armL: [-92, 0, 10], foreL: [-40, 0, 0]};
  // 頂点: 両ひざを引きつけて体をたたむ
  E.apexP = {hips: [16, 0, 0], chest: [22, 0, 0], head: [-26, 0, 0], legR: [-88, 0, -5], shinR: [104, 0, 0], legL: [-46, 0, 5], shinL: [92, 0, 0], armR: [24, 0, -18], foreR: [-40, 0, 0], handR: [40, 0, 0], armL: [-40, 0, 14], foreL: [-66, 0, 0]};
  // 急降下: 足から突っ込む
  E.diveP = {hips: [2, 0, 0], chest: [10, 0, 0], head: [6, 0, 0], legR: [-10, 0, -3], shinR: [10, 0, 0], legL: [-38, 0, 3], shinL: [70, 0, 0], armR: [44, 0, -12], foreR: [-16, 0, 0], handR: [44, 0, 0], armL: [34, 0, 14], foreL: [-30, 0, 0]};
  // 起き上がり攻撃: 倒れたままひざを引きつけ、低く起き上がりながら足元を払う
  { const up = {hips: [22, -24, 0], chest: [34, -20, 0], head: [-6, 26, 0], legR: [-104, 0, -8], shinR: [126, 0, 0], legL: [-74, 0, 8], shinL: [122, 0, 0], armR: [10, 0, -34], foreR: [-60, 0, 0], handR: [40, 0, 0], armL: [-50, 0, 24], foreL: [-60, 0, 0]};
    E.riseAtk = {K: [[.08, up], [.20, {...E.lowW, hips: [26, -26, 0], chest: [28, -22, 0]}], [.30, {...E.lowW, hips: [28, -30, 0], chest: [30, -26, 0]}], [.38, E.lowS], [.50, E.lowS], [.62, E.lowW], [.78, rest]]}; }
  // 凍りつき: 身をすくめた姿勢のまま固まる
  E.frozenP = {hips: [6, 0, 0], chest: [12, 6, 0], head: [-16, 0, 8], armR: [-40, 0, -34], foreR: [-70, 0, 0], armL: [-60, 0, 30], foreL: [-60, 0, 0], legR: [-24, 0, -7], shinR: [44, 0, 0], legL: [6, 0, 7], shinL: [30, 0, 0]};
  Object.assign(E, bodyClips(staff));
  // 止めの間も体は流れ続ける: 同じ姿勢が続くコマは、振ってきた向きへ少し行き過ぎてから戻す（完全な静止をなくす）
  const LM = {fore: [-150, 5], shin: [-3, 140], leg: [-125, 35], hand: [-80, 110], head: [-50, 50], chest: [-35, 60]};
  for (const k in E) {
    const K = E[k].K; if (!K) continue;
    for (let i = 2; i < K.length; i++) {
      const a = K[i - 1][1], b = K[i][1], from = K[i - 2][1]; if (a !== b || b.B || from.B) continue; const o = {...b};
      for (const j in b) if (Array.isArray(b[j]) && Array.isArray(from[j])) o[j] = b[j].map((x, n) => { const y = x + Math.max(-9, Math.min(9, (x - from[j][n]) * .12)), L = n === 0 && LM[j.replace(/[RL]$/, '')]; return L ? Math.max(L[0], Math.min(L[1], y)) : j === 'head' || j === 'chest' ? Math.max(-48, Math.min(48, y)) : y; });
      K[i] = [K[i][0], o];
    }
  }
}

// ---- 技 → ポーズの並び ----
const clip = (until, pose, clipAt, extra) => [{until, pose, clipAt, rate: 99, ...extra}];
const three = (w, s, total, [pw, ps, pf], rates = [26, 44, 12]) => [{until: w, pose: pw, rate: rates[0]}, {until: s, pose: ps, rate: rates[1]}, {until: total, pose: pf, rate: rates[2]}];

export const POSE_OF = {
  astral: {
    jab1: clip(30, 'k1', .184), jab2: clip(28, 'k2', .130), jab3: clip(36, 'k3', .162),
    dash: three(12, 22, 49, ['rush0', 'rush', 'a1f']),
    ftilt: clip(38, 'k2', .130),
    utilt: clip(36, 'upSlash', .24),
    dtilt: clip(25, 'lowPoke', .13),
    getupatk: clip(46, 'riseAtk', .38),
    fsmash: clip(69, 'k4', .312),
    usmash: clip(60, 'upSlashBig', .32),
    dsmash: clip(62, 'sweep2', .22),
    nair: clip(46, 'airRing', .13),
    fair: clip(46, 'k3h', .16),
    bair: clip(38, 'k2h', .12, {back: true}),
    uair: clip(42, 'upSlashAir', .21),
    dair: clip(52, 'stabDown', .215),
    nspecial: clip(24, 'emberK', .15),
    sspecial: [{until: 78, pose: 'tripleK', rate: 99}],
    uspecial: [{until: 66, pose: 'raveK', rate: 99}],
    dspecial: [{until: 46, pose: 'bashK', rate: 99}],
  },
  elfin: {
    jab1: clip(26, 'e1', .172), jab2: clip(30, 'e2', .24), jab3: clip(30, 'e3', .165),
    dash: clip(34, 'e3', .165),
    ftilt: clip(27, 'e2', .24),
    utilt: clip(26, 'upSlash', .24),
    dtilt: clip(20, 'lowPoke', .13),
    getupatk: clip(46, 'riseAtk', .38),
    fsmash: clip(52, 'e4', .325),
    usmash: clip(44, 'upSlashBig', .32),
    dsmash: clip(46, 'sweep2', .22),
    nair: clip(34, 'airRing', .13),
    fair: clip(30, 'e1h', .09),
    bair: clip(32, 'e2h', .14, {back: true}),
    uair: clip(30, 'upSlashAir', .21),
    dair: clip(42, 'stabDown', .215),
    nspecial: clip(29, 'fireK', .20),
    sspecial: clip(40, 'boltK', .235),
    uspecial: clip(44, 'warpK', .35),
    dspecial: clip(36, 'castK', .25),
  },
};

// 経過フレーム t が入る区間の番号（最後を過ぎたら最後の区間）
export function segmentAt(segs, t) {
  for (let i = 0; i < segs.length; i++) if (t < segs[i].until) return i;
  return segs.length - 1;
}
