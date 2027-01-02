import {hingeAll} from './spine.js';
import {SETS} from '../../ra/motion.js';
import {LAUNCH_POSE} from './launch.js';
import {GRAPPLE_POSE} from './grapple.js';
import {bodyClips} from './body.js';
import {MOVES} from '../sim/moves.js';
import {ENTER} from './enter.js';
import {HEAVY, SWEEP, RISE, chain, snapOf} from './heavy.js';
import {WIN} from './winpose.js';
import {CUT, KSP, winClip} from '../../ra/cut2.js';
import {STAFF4} from '../../ra/staff4.js';
import {LEDGE_POSE} from './ledge.js';
import {EDGE_POSE, CROUCH_POSE} from './edge.js';
import {JUMP_POSE} from './jump.js';
import {STAND, FIDGET_POSE, WALK_POSE} from './stand.js';
// 技ごとのポーズの並び。対戦の計算が出した「どの技の何フレーム目か」から、見た目のポーズを選ぶ
// 書式は 10の試練 と同じ: 関節ごとに [x, y, z]（度）。x: + で前へ倒れる / 腕と脚は - で前へ上がる、
// fore は - で曲がる、shin は + で曲がる、z は横へ開く。Y: 体の上下、T: 武器を回す速さ
//
// 区間: {until: このフレームの手前まで, pose: ポーズ名, rate: 追従の速さ, clipAt: クリップの当たる時刻(秒), back: 後ろ向きで出す, spin: 体を回す速さ(度/秒)}
// clipAt を書いた区間は 10の試練の剣・杖の振りクリップを使い、技の発生フレームに当たる瞬間が合うよう再生速度を変える

// ---- 追加ポーズ ----
const crouch = {legR: [-80, 0, -8], shinR: [120, 0, 0], legL: [-24, 0, 8], shinL: [108, 0, 0], Y: -.34};
const GRAB_POSES = {
  // 画面に張りつく: 両手を画面について、脚は曲がって左右に開く
  splatP: {hips: [-12, 8, 0], chest: [-8, -6, 4], head: [-6, 16, 10], armR: [-104, 0, -58], foreR: [-34, 0, 0], handR: [-20, 0, 0], armL: [-88, 0, 66], foreL: [-62, 0, 0], legR: [-74, 0, -34], shinR: [96, 0, 0], legL: [-38, 0, 30], shinL: [84, 0, 0]},
  downP: {hips: [-82, 0, 0], chest: [4, 0, 0], head: [16, 0, 0], armL: [-20, 0, 70], foreL: [-10, 0, 0], armR: [-20, 0, -70], foreR: [-10, 0, 0], legR: [6, 0, -8], shinR: [6, 0, 0], legL: [10, 0, 8], shinL: [10, 0, 0], Y: -.72},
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
    for (const k of ['hang', 'jump', 'fall']) E[k] = fix(E[k]);
  }
  // ===== 必殺技 =====
  if (!staff) {
    // 小さな火球（原作のルフレのサンダーと勇者のメラを見て作った形）: 背を向けるほどひねって手を腰へ引く → 深く踏みこみ、空いた手のひらを前へ突き出す → 低い姿勢のまま止まる。剣は後ろへ引いて伸ばす
    const eg = (h, c, n, R, L, fr) => ({hips: h, chest: c, head: n, legR: [R[0], 0, -9], shinR: [R[1], 0, 0], legL: [L[0], 0, 9], shinL: [L[1], 0, 0], foreR: [-20, 0, 0], handR: [60, 0, 0], ...fr});
    const e0 = eg([14, 40, 0], [10, 34, 0], [-20, -62, 0], [-22, 78], [-54, 76], {armL: [20, 0, 6], foreL: [-128, 0, 0], armR: [-34, 0, -20], M: [0, -.12]}), e1 = eg([18, 48, 0], [14, 40, 0], [-26, -72, 0], [-26, 92], [-66, 92], {armL: [34, 0, 4], foreL: [-134, 0, 0], armR: [-46, 0, -20], M: [0, -.18]});
    const eS = eg([12, -42, 0], [6, -38, 0], [-14, 66, 0], [32, 10], [-98, 84], {armL: [-94, 0, 2], foreL: [-2, 0, 0], armR: [52, 0, -44], M: [0, .30]}), eH = {...eS, hips: [14, -44, 0], chest: [8, -40, 0], M: [0, .32]};
    E.emberK = {sync: 1, K: chain([[3 / 60, e0], [6.5 / 60, e1], [9 / 60, eS], [13 / 60, eH], [20 / 60, eH], [33 / 60, rest]], .7, 11, 1, {f0: 9, T: 32})};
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
    // 居合の抜き打ち → 肩口からの袈裟斬り → 伸び上がる逆袈裟。1 回ごとに構えの高さと向きを変える
    { const P = (hx, hy, cx, cy, nx, ny, R, L, fr) => ({armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0], ...fr, hips: [hx, hy, 0], chest: [cx, cy, 0], head: [nx, ny, 0], legR: [R[0], 0, -8], shinR: [R[1], 0, 0], legL: [L[0], 0, 8], shinL: [L[1], 0, 0]});
      const back = {armL: [30, 0, 36], foreL: [-40, 0, 0]}, front = {armL: [-58, 0, 6], foreL: [-70, 0, 0]}, wide = {armL: [-30, 0, 44], foreL: [-30, 0, 0]};
      Object.assign(t0, P(30, 32, 28, 34, -38, -60, [2, 74], [-92, 92], front)); Object.assign(t1, P(22, -4, 12, -6, -28, 10, [-104, 84], [24, 14], back)); Object.assign(t1f, P(16, -40, 4, -42, -16, 72, [-108, 90], [30, 6], wide));
      Object.assign(t2w, P(14, -36, -4, -36, -8, 62, [10, 62], [-60, 72], front)); Object.assign(t2, P(24, 4, 18, 6, -36, -8, [22, 24], [-86, 74], back)); Object.assign(t2f, P(34, 30, 36, 30, -48, -46, [26, 12], [-110, 90], back));
      Object.assign(t3w, P(36, -46, 26, -42, -44, 68, [-26, 104], [-94, 94], front)); Object.assign(t3, P(8, -4, -6, -4, -18, 6, [-60, 56], [22, 16], back)); Object.assign(t3f, P(-8, 22, -26, 24, -14, -40, [-30, 30], [18, 12], back)); }
    // 横必殺: 身を沈めて溜め → 走り抜けて薙ぐ → 背後から斬り下ろす → 低く構えて、伸び上がる大きな斬り上げ
    { const P = (hx, hy, cx, cy, nx, ny, R, L, fr) => ({armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0], ...fr, hips: [hx, hy, 0], chest: [cx, cy, 0], head: [nx, ny, 0], legR: [R[0], 0, -8], shinR: [R[1], 0, 0], legL: [L[0], 0, 8], shinL: [L[1], 0, 0]});
      const back = {armL: [30, 0, 36], foreL: [-40, 0, 0]}, front = {armL: [-58, 0, 6], foreL: [-70, 0, 0]}, wide = {armL: [-30, 0, 44], foreL: [-30, 0, 0]};
      const up = P(-4, -28, -18, -30, 6, 46, [4, 56], [-54, 64], front), dn = P(30, 26, 32, 28, -46, -42, [26, 18], [-106, 88], back), lo = P(34, -36, 26, -36, -44, 58, [-88, 92], [-22, 84], front), hi = P(-6, 22, -24, 24, -18, -38, [-34, 34], [20, 14], wide), sw = P(24, 34, 20, 34, -34, -56, [26, 16], [-96, 82], back), sf = P(18, -38, 10, -40, -20, 66, [-100, 86], [26, 14], wide), low = P(42, -44, 34, -42, -48, 70, [-34, 118], [-112, 112], front);
      E.tripleK = {sync: 1, K: [[f(5), t0], [f(11), {...t0, hips: [36, 36, 0], chest: [34, 38, 0], head: [-46, -68, 0]}], [f(15), t1], [f(18), t1f], [f(21), up], [f(24), {...dn, hips: [20, 6, 0], chest: [16, 6, 0], head: [-30, -10, 0], armL: [-14, 0, 20], foreL: [-54, 0, 0]}], [f(26), dn], [f(31), low], [f(35), {...hi, hips: [10, 4, 0], chest: [0, 4, 0], head: [-22, -8, 0], legR: [-70, 0, -10], shinR: [62, 0, 0], legL: [-12, 0, 10], shinL: [52, 0, 0]}], [f(39), {...hi, hips: [-12, 30, 0], chest: [-30, 30, 0], head: [-8, -48, 0], legR: [-52, 0, -10], shinR: [44, 0, 0], legL: [28, 0, 12], shinL: [10, 0, 0]}], [f(47), {...hi, hips: [-12, 32, 0], chest: [-30, 31, 0], head: [-8, -50, 0], legR: [-54, 0, -10], shinR: [48, 0, 0], legL: [28, 0, 12], shinL: [12, 0, 0]}], [f(54), P(14, 14, 10, 14, -18, -22, [-40, 54], [16, 34], back)], [f(63), rest]]}; }
    // 上必殺（10の試練 のアストインパクトの形）: 両手で低く構えて沈む → 1 回大きく切り上げ、その姿勢のまま昇る（足はそろえてばたつかせない）
    // → 頂点で両手を頭上に掲げて反る → 全身を折って叩き切りながら降りる → 片ひざで着地
    // 尻もち落下（原作のアイク）: 力が抜けて前へ垂れ、腕と剣は上へ流れ、足は後ろへ残る
    const helpOf = () => ({hips: [58, 0, 0], chest: [26, 0, 0], head: [10, 0, 0], armR: [66, 0, -22], foreR: [-20, 0, 0], handR: [66, 0, 0], armL: [58, 0, 26], foreL: [-34, 0, 0], legR: [-30, 0, -8], shinR: [34, 0, 0], legL: [-6, 0, 8], shinL: [58, 0, 0]}); E.helpP = helpOf();
    const two = {foreR: [-24, 0, 0], handR: [40, 0, 0]}, vW = {...two, hips: [26, -26, 0], chest: [30, -26, 0], head: [-34, 44, 0], legR: [-60, 0, -10], shinR: [112, 0, 0], legL: [-76, 0, 10], shinL: [104, 0, 0], armR: [4, 0, -20], armL: [-10, 0, -30], foreL: [-40, 0, 0]};
    const vU = {...two, hips: [-6, 10, 0], chest: [-14, 10, 0], head: [-26, -10, 0], legR: [-34, 0, -4], shinR: [58, 0, 0], legL: [10, 0, 4], shinL: [20, 0, 0], armR: [-150, 0, 0], armL: [-60, 0, 20], foreL: [-60, 0, 0]};
    const vH = {...vU, hips: [-9, 14, 0], chest: [-18, 12, 0], legR: [-40, 0, -4], shinR: [66, 0, 0], legL: [14, 0, 4], shinL: [28, 0, 0]};
    const vT = {...two, hips: [-12, 0, 0], chest: [-30, 0, 0], head: [-6, 0, 0], legR: [-46, 0, -5], shinR: [96, 0, 0], legL: [-20, 0, 5], shinL: [88, 0, 0], armR: [-172, 0, -4], foreR: [-50, 0, 0], armL: [-120, 0, 10], foreL: [-60, 0, 0]};
    const vS = {...two, hips: [26, 0, 0], chest: [44, 0, 0], head: [-34, 0, 0], legR: [-66, 0, -6], shinR: [80, 0, 0], legL: [-30, 0, 6], shinL: [86, 0, 0], armR: [-70, 0, 6], foreR: [-8, 0, 0], armL: [-80, 0, -6], foreL: [-10, 0, 0]};
    const vL = {...two, hips: [22, 0, 0], chest: [32, 0, 0], head: [-34, 0, 0], legR: [-112, 0, -10], shinR: [90, 0, 0], legL: [-20, 0, 10], shinL: [100, 0, 0], armR: [-60, 0, 6], foreR: [-10, 0, 0], armL: [-70, 0, -6], foreL: [-12, 0, 0]};
    E.raveK = {sync: 1, K: [[f(5), vW], [f(9), {...vW, hips: [30, -30, 0], chest: [34, -30, 0]}], [f(13), vU], [f(20), vH], [f(28), vH], [f(33), vT], [f(35), {...vT, chest: [-33, 0, 0]}], [f(38.4), vS], [f(41), vS], [f(48), {...vS, hips: [34, 0, 0], chest: [50, 0, 0], legR: [-84, 0, -6], shinR: [104, 0, 0], legL: [-8, 0, 6], shinL: [96, 0, 0]}], [f(55), helpOf()]]};
    // 下必殺: 盾を体の前に構えて沈み、肩から押し込むように突進する → 当たったら足を開いて踏みとどまる
    const hW = {hips: [10, 30, 0], chest: [16, 24, 0], head: [-18, -44, 0], legR: [-20, 0, -9], shinR: [66, 0, 0], legL: [-56, 0, 9], shinL: [80, 0, 0], armL: [-60, 0, -10], foreL: [-90, 0, 0], armR: [30, 0, -34], foreR: [-50, 0, 0], handR: [50, 0, 0]};
    const hG = {hips: [34, -20, 0], chest: [28, -18, 0], head: [-46, 32, 0], legR: [28, 0, -8], shinR: [40, 0, 0], legL: [-86, 0, 8], shinL: [84, 0, 0], armL: [-82, 0, -4], foreL: [-60, 0, 0], armR: [52, 0, -28], foreR: [-30, 0, 0], handR: [50, 0, 0]};
    const hR = {...hG, legR: [-80, 0, -8], shinR: [84, 0, 0], legL: [24, 0, 8], shinL: [44, 0, 0]};
    const hE = {hips: [8, -12, 0], chest: [6, -10, 0], head: [-14, 18, 0], legR: [22, 0, -11], shinR: [30, 0, 0], legL: [-52, 0, 11], shinL: [50, 0, 0], armL: [-76, 0, 0], foreL: [-50, 0, 0], armR: [34, 0, -40], foreR: [-40, 0, 0], handR: [40, 0, 0]};
    E.bashK = {sync: 1, K: [[f(5), hW], [f(9), hG], [f(13), hR], [f(17), hG], [f(21), hR], [f(25), hG], [f(29), hE], [f(33), hE], [f(41), rest]]};
    // ガード: 腰を落とし、剣を体の前に立てて、空いた手で刃の腹を支える
    // ジャストガード（原作のマルス）: 前足を大きく出して腰を落とし、剣をまっすぐ立てて胸の前へ。空いた腕は顔の前に上げて押さえる
    E.parryP = {hips: [6, -26, 0], chest: [2, -20, 0], head: [-6, 42, 0], legR: [34, 0, -12], shinR: [34, 0, 0], legL: [-62, 0, 12], shinL: [48, 0, 0], armR: [-14, 0, -10], foreR: [-92, 0, 0], handR: [0, 0, 0], armL: [-64, 0, -50], foreL: [-88, 0, 0]};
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
    // ジャストガード（原作のパルテナ）: 前足を踏み出して半身になり、空いた手を前へ突き出して受ける。杖は後ろに立てて引く
    E.parryP = {hips: [6, -30, 0], chest: [4, -24, 0], head: [-8, 48, 0], legR: [30, 0, -10], shinR: [30, 0, 0], legL: [-52, 0, 10], shinL: [34, 0, 0], armR: [22, 0, -34], foreR: [-62, 0, 0], handR: [0, 0, 0], armL: [-88, 0, 4], foreL: [-28, 0, 0]};
    E.guardP = {hips: [6, -10, 0], chest: [8, -4, 0], head: [-10, 12, 0], legR: [16, 0, -8], shinR: [36, 0, 0], legL: [-34, 0, 8], shinL: [48, 0, 0], armR: [-60, 0, 6], foreR: [-60, 0, 0], handR: [0, 0, 0], armL: [-64, 0, -6], foreL: [-56, 0, 0]};
  }
  // ガードで受けた瞬間: 上体が押されてのけぞり、後ろ足で踏ん張る
  const G = E.guardP; E.guardHit = {...G, hips: [G.hips[0] - 12, G.hips[1], 0], chest: [G.chest[0] - 16, G.chest[1], 0], head: [G.head[0] + 16, G.head[1], 0], legR: [G.legR[0] + 10, 0, G.legR[2]], shinR: [G.shinR[0] + 10, 0, 0]};
  // やられ: 後ろへのけぞる（F）・前へ折れる（B、背中から受けた）・突き上げ（U）・叩きつけ（D）。0.03 秒で折れ、頭と手足が遅れて振れる
  const hurtOf = (a, b) => ({K: [[.03, a], [.11, b], [.5, {...b, hips: b.hips.map(x => x * .7), chest: b.chest.map(x => x * .6), head: b.head.map(x => x * .5)}]]});
  const lg = {legR: [-34, 0, -8], shinR: [50, 0, 0], legL: [12, 0, 10], shinL: [40, 0, 0]};
  E.hurtF = hurtOf({...lg, hips: [-18, 10, 0], chest: [-26, 14, 6], head: [-34, 10, 8], armR: [-40, 0, -50], foreR: [-20, 0, 0], armL: [-60, 0, 46], foreL: [-24, 0, 0]}, {...lg, hips: [-24, 14, 0], chest: [-20, 18, 8], head: [22, 14, 10], armR: [-84, 0, -36], foreR: [-50, 0, 0], armL: [-96, 0, 34], foreL: [-56, 0, 0], legR: [-56, 0, -8], shinR: [40, 0, 0]});
  E.hurtB = hurtOf({...lg, hips: [22, -10, 0], chest: [34, -14, 0], head: [-30, 0, 0], armR: [30, 0, -44], foreR: [-20, 0, 0], armL: [30, 0, 40], foreL: [-20, 0, 0]}, {...lg, hips: [30, -8, 0], chest: [40, -10, 0], head: [24, 0, 0], armR: [-20, 0, -40], foreR: [-46, 0, 0], armL: [-30, 0, 36], foreL: [-50, 0, 0], legL: [28, 0, 10]});
  E.hurtU = hurtOf({...lg, hips: [-10, 0, 0], chest: [-32, 0, 0], head: [-46, 0, 0], armR: [10, 0, -30], foreR: [-16, 0, 0], armL: [6, 0, 30], foreL: [-16, 0, 0], legR: [4, 0, -8], shinR: [16, 0, 0]}, {...lg, hips: [-20, 0, 4], chest: [-28, 0, 6], head: [-20, 0, 12], armR: [44, 0, -40], foreR: [-30, 0, 0], armL: [36, 0, 44], foreL: [-30, 0, 0], legR: [-20, 0, -8], shinR: [60, 0, 0], legL: [18, 0, 8], shinL: [56, 0, 0]});
  E.hurtD = hurtOf({...lg, hips: [30, 0, 0], chest: [44, 0, 0], head: [40, 0, 0], armR: [-30, 0, -40], foreR: [-40, 0, 0], armL: [-30, 0, 40], foreL: [-40, 0, 0]}, {...lg, hips: [38, 0, 0], chest: [48, 0, 0], head: [10, 0, 0], armR: [-100, 0, -40], foreR: [-30, 0, 0], armL: [-100, 0, 40], foreL: [-30, 0, 0]});
  // 吹っ飛び中: 力が抜け、手足がばらばらに流れる
  E.tumbleP = {hips: [-14, 10, 0], chest: [-22, 12, 6], head: [-24, 14, 10], armR: [-120, 0, -34], foreR: [-24, 0, 0], armL: [-76, 0, 50], foreL: [-60, 0, 0], legR: [-50, 0, -10], shinR: [64, 0, 0], legL: [8, 0, 12], shinL: [22, 0, 0]};
  // 待機は stand.js（本家のマルスとパルテナ）
  E.idle = STAND[c];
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
  // ===== 移動（スマブラSP のアイク・マルス・ルフレ・ファルコンの映像をコマ送りで見て合わせたもの）=====
  { const q = staff ? .86 : 1, w = (h, c, n, r, sr, l, sl, x) => ({hips: [h * q, 0, 0], chest: [c * q, 0, 0], head: [n * q, 0, 0], legR: [r, 0, -5], shinR: [sr, 0, 0], legL: [l, 0, 5], shinL: [sl, 0, 0], ...x}), arm = (ar, fr, hr, al, fl) => ({armR: [ar, 0, -14], foreR: [fr, 0, 0], handR: [hr, 0, 0], armL: [al, 0, 14], foreL: [fl, 0, 0]});
    // 踏み切り前: 胸がひざに付くほど深く沈む
    E.crouchJ = w(50, 30, -48, -112, 132, -74, 134, arm(34, -34, 40, 34, -44));
    // 上昇: 地面を離れた瞬間に背すじが一気に伸び、片ひざだけ胸の高さまで上がる。後ろ足はつま先まで真下へ。この形のまま昇る
    E.riseP = w(9, -4, -10, -104, 88, 14, 5, arm(16, -14, 44, 18, -104));
    // 頂点: 片ひざを残したまま、体がゆっくり前へかぶさる
    E.crestP = w(27, 12, -34, -92, 78, 6, 34, arm(14, -20, 44, 36, -84));
    // 落下: 前かがみで足元を見る。片足を下へ伸ばして着地に備え、もう片方は後ろへ流す
    E.fallP = w(33, 17, -34, -42, 26, 0, 72, arm(-10, -22, 48, 52, -46));
    // 空中ジャンプ: ひざを抱えて小さくなって回る
    E.twirlP = w(16, 18, -22, -92, 112, -74, 116, arm(-6, -56, 44, -30, -96));
    // 着地: 足が着く → しりが落ちるまで深く沈む → 胸が遅れてかぶさる → 起きる
    const l0 = w(16, 8, -18, -52, 52, -26, 48, arm(-4, -28, 44, 30, -40)), l1 = w(38, 18, -42, -104, 122, -62, 120, arm(10, -30, 40, 34, -40)), l2 = w(40, 28, -50, -98, 116, -58, 114, arm(18, -28, 40, 26, -34));
    E.landK = {K: [[.03, l0], [.075, l1], [.13, l2], [.32, rest]]};
    const m1 = w(24, 14, -30, -70, 88, -38, 84, arm(8, -30, 40, 26, -40)); E.landSoft = {K: [[.03, l0], [.07, m1], [.12, m1], [.26, rest]]};
    // 走り出し（10F）: 低く沈む → 後ろ足で床を蹴り切り、体を伸ばして前へ飛び出す → 前足を遠くへ着く
    const F = n => n / 60;
    const run = {armR: [-34, 25, -21], foreR: [-70, 45, -12], handR: [14, 6, 26], R: -27}, sa = staff ? run : null, H = staff ? 12 : 0;   // エルフィンは上体を少し起こし、杖は走りと同じ持ち方
    const sp = (h, c, n, qr, sr, ql, sl, a) => ({...w((h - H) / q, c / q, n / q, -qr - h + H, sr, -ql - h + H, sl, a), ...sa});   // qr, ql: 床から見たももの向き（前 +）
    E.stepK = {sync: 1, K: [[F(2), {...sp(48, 22, -48, 2, 100, 50, 92, arm(26, -30, 60, 40, -60)), M: [0, -.06]}], [F(4.5), {...sp(50, 12, -44, -44, 6, 74, 92, arm(44, -18, 66, 62, -30)), M: [0, .10]}], [F(7.5), {...sp(51, 10, -44, -46, 40, 70, 48, arm(44, -18, 66, 66, -26)), M: [0, .14]}], [F(10.5), {...sp(52, 14, -46, -30, 84, 46, 32, arm(34, -24, 66, 40, -50)), M: [0, .02]}]]};
    // 止まる: 腰を落とし、前足のかかとを突っ張って滑る。腕は体の近くで釣り合いを取る
    E.brakeP = {...w(-4, 14, -8, -46, 104, -76, 34, arm(28, -36, 40, -10, -62)), hips: [-4, -22, 0], chest: [14 * q, -14, 0], head: [-8, 32, 0], armL: [-10, 0, 26], ...sa}; }
  // 起き上がり攻撃: 倒れたままひざを引きつけ、低く起き上がりながら足元を払う
  { const up = {hips: [22, -24, 0], chest: [34, -20, 0], head: [-6, 26, 0], legR: [-104, 0, -8], shinR: [126, 0, 0], legL: [-74, 0, 8], shinL: [122, 0, 0], armR: [10, 0, -34], foreR: [-60, 0, 0], handR: [40, 0, 0], armL: [-50, 0, 24], foreL: [-60, 0, 0]};
    E.sweepK = SWEEP; E.enterK = ENTER[staff ? 'elfin' : 'astral']; E.riseAtk = RISE[staff ? 'elfin' : 'astral']; }
  // ===== 弱・強・ダッシュ攻撃 =====（横から見て「ため → 踏み込み → 振り抜き」が読めるように、背中を丸めず、顔は相手へ向ける）
  { const M = MOVES[staff ? 'elfin' : 'astral'], q = staff ? .85 : 1, F = n => n / 60, y = p => { const o = {...p}; for (const k of ['hips', 'chest', 'head']) o[k] = [p[k][0], Math.round(p[k][1] * q), 0]; return o; };
    const legsL = (a, b, c, d) => ({legL: [a, 0, 8], shinL: [b, 0, 0], legR: [c, 0, -8], shinR: [d, 0, 0]}), legsR = (a, b, c, d) => ({legR: [a, 0, -8], shinR: [b, 0, 0], legL: [c, 0, 8], shinL: [d, 0, 0]});
    const arm = {armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0]}, back = {armL: [26, 0, 30], foreL: [-56, 0, 0]}, front = {armL: [-50, 0, 8], foreL: [-66, 0, 0]};
    // 技の発生と全体に合わせて、ため・当たり・振り抜き・戻りを置く
    const atk = (id, w, s, f) => { const m = M[id], h = m.hits[0], a = h.f0, b = h.f1, T = m.total, K = []; if (a >= 9) K.push([F(a * .45), y(w)], [F(a - 3), {...y(w), chest: [w.chest[0], Math.round(w.chest[1] * 1.15 * q), 0]}]); else K.push([F(Math.max(1.6, a * .45)), y(w)]);
      K.push([F(a + .6), y(s)], [F(Math.max(b, a + 2) + 1), y(f)], [F(b + 1 + (T - b) * .35), {...y(f), hips: [f.hips[0] * .8, Math.round(f.hips[1] * q * 1.08), 0]}], [F(T + 1), rest]); return {sync: 1, K}; };
    const w1 = {...arm, ...front, hips: [0, -22, 0], chest: [-6, -22, 0], head: [-4, 40, 0], ...legsL(-34, 50, 16, 46)}, s1 = {...arm, ...back, hips: [12, 10, 0], chest: [10, 12, 0], head: [-16, -18, 0], ...legsL(-60, 58, 24, 22)}, f1 = {...s1, hips: [14, 22, 0], chest: [14, 24, 0], head: [-20, -40, 0]};
    const s2 = {...arm, ...front, hips: [6, -10, 0], chest: [0, -14, 0], head: [-10, 22, 0], ...legsL(-54, 56, 26, 18)}, f2 = {...s2, hips: [0, -22, 0], chest: [-8, -24, 0], head: [-4, 42, 0]};
    const w3 = {...arm, ...front, hips: [6, -34, 0], chest: [4, -32, 0], head: [-10, 60, 0], ...legsL(-22, 60, 6, 70)}, s3 = {...arm, ...back, hips: [16, 22, 0], chest: [10, 24, 0], head: [-22, -36, 0], ...legsR(-78, 74, 32, 16)}, f3 = {...s3, hips: [18, 26, 0], chest: [13, 28, 0], head: [-26, -44, 0]};
    const ws = {...arm, ...front, hips: [4, -38, 0], chest: [2, -36, 0], head: [-6, 64, 0], ...legsL(-26, 48, 10, 60)}, ss = {...arm, ...back, hips: [12, 12, 0], chest: [8, 14, 0], head: [-18, -24, 0], ...legsR(-70, 66, 30, 16)}, fs = {...ss, hips: [12, 30, 0], chest: [10, 32, 0], head: [-18, -54, 0]};
    const wd = {...arm, ...front, hips: [28, -26, 0], chest: [18, -24, 0], head: [-38, 42, 0], ...legsL(-74, 92, 22, 66)}, sd = {...arm, ...back, hips: [20, 14, 0], chest: [4, 16, 0], head: [-24, -26, 0], ...legsR(-80, 72, 34, 20)}, fd = {...sd, hips: [10, 26, 0], chest: [-6, 28, 0], head: [-10, -46, 0]};
    E.jab1K = atk('jab1', w1, s1, f1); E.jab2K = staff ? atk('jab2', f1, {...s2, hips: [14, -8, 0], chest: [12, -10, 0], head: [-20, 16, 0], ...legsL(-70, 60, 28, 16)}, {...s2, hips: [15, -14, 0], chest: [12, -16, 0], head: [-20, 26, 0], ...legsL(-74, 64, 28, 18)}) : atk('jab2', f1, s2, f2); E.jab3K = staff ? atk('jab3', f2, s1, f1) : atk('jab3', w3, s3, f3); if (staff) E.jab4K = atk('jab4', w3, {...s3, hips: [20, 26, 0], chest: [8, 28, 0], ...legsR(-98, 82, 34, 12)}, {...f3, hips: [18, 30, 0], chest: [6, 32, 0], ...legsR(-100, 88, 34, 14)}); E.ftiltK = atk('ftilt', ws, ss, fs); E.dashK = atk('dash', wd, staff ? {...sd, hips: [26, 14, 0], chest: [10, 16, 0], ...legsR(-102, 86, 32, 14)} : sd, staff ? {...fd, hips: [24, 26, 0], chest: [6, 28, 0], head: [-26, -46, 0], ...legsR(-104, 92, 33, 16)} : fd); }
  // ===== アストラルの空中技と強攻撃 =====
  if (!staff) { const F = n => n / 60, L = (a, b, c, d) => ({legR: [a, 0, -7], shinR: [b, 0, 0], legL: [c, 0, 7], shinL: [d, 0, 0]}), arm = {armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0]}, back = {armL: [30, 0, 34], foreL: [-50, 0, 0]}, front = {armL: [-54, 0, 10], foreL: [-70, 0, 0]}, spread = {armL: [44, 0, 62], foreL: [-14, 0, 0]}, near = {armL: [-8, 0, 16], foreL: [-88, 0, 0]};   // near: 左手を腰の近くへたたむ
    const p = (hx, hy, cx, cy, nx, ny, legs, fr) => ({...arm, ...fr, hips: [hx, hy, 0], chest: [cx, cy, 0], head: [nx, ny, 0], ...legs}), C = L => ({sync: 1, K: L.map(([n, q]) => [F(n), q])});
    // 空N: ひざを抱えて剣を背負う → 体を折りながら前から下、後ろへ一周 → のけぞって片足を前へ伸ばす（原作アイクの空N）
    E.nairK = C([[3, p(20, -26, 24, -26, -32, 40, L(-84, 104, -96, 116), front)], [5.6, p(-4, -28, -12, -30, -4, 46, L(-50, 88, -84, 104), front)], [8.5, p(28, 8, 28, 10, -42, -12, L(12, 62, -92, 96), back)], [12, p(34, 28, 28, 28, -46, -42, L(16, 72, -96, 104), back)], [16, p(8, 38, 0, 36, -10, -58, L(-44, 58, -58, 112), back)], [20, p(-10, 40, -14, 36, 4, -60, L(-76, 22, -26, 112), back)], [24, p(-8, 34, -10, 32, 2, -52, L(-74, 30, -26, 110), back)], [30, rest]]);
    // 空前: 剣を肩ごしに背中まで引き、ひざを後ろへたたむ → 前足を下ろしながら体ごと斬り下ろす
    E.fairK = C([[3, p(4, -24, -4, -28, -8, 50, L(-16, 78, -50, 98), front)], [6, p(0, -30, -12, -32, -2, 60, L(-8, 84, -58, 104), front)], [8.6, p(14, 6, 14, 8, -26, -10, L(-30, 62, -50, 64), back)], [11, p(20, 24, 24, 28, -34, -40, L(-22, 84, -58, 68), back)], [15, p(23, 32, 30, 34, -40, -56, L(-30, 104, -66, 90), near)], [21, p(21, 28, 28, 30, -38, -48, L(-36, 108, -68, 98), near)], [27, rest]]);
    // 空後: 前かがみで剣を立てて構え、体ごと後ろへ振り向きながら、足元をくぐらせて後ろへ斬り上げる
    // （原作のマルスを 1 コマずつ見て写した。MarthBAir: 前のひざを高く抱え、もう片方の足はまっすぐ斜め下へ流す。振りきった剣は頭上で止めず、ゆっくり下ろして構える）
    E.bairK = C([[3, p(8, 22, 8, 20, -14, -26, L(-58, 92, 8, 58), front)], [6, p(16, -18, 18, -22, -26, 34, L(-74, 104, -4, 66), front)], [9.5, p(12, -8, 8, -12, -18, 14, L(-62, 92, 2, 22), back)], [13, p(3, 14, -11, 18, -10, -26, L(-56, 88, 7, 10), back)], [18, p(0, 18, -14, 20, -8, -30, L(-50, 86, 9, 10), back)], [27, p(5, 14, -5, 14, -12, -22, L(-48, 88, 4, 30), back)], [36, p(14, 4, 9, 4, -18, -6, L(-58, 98, -4, 66), front)], [41, rest]]);
    // 空上: 体を丸めて剣を足元へ下ろす → 伸び上がりながら、前から頭上、後ろまで片腕で大きな弧を描く
    E.uairK = C([[3, p(22, -14, 30, -16, -34, 20, L(-80, 108, -54, 100), front)], [7, p(20, -16, 32, -18, -34, 22, L(-78, 108, -48, 96), front)], [10, p(4, 2, 4, 4, -26, -4, L(-50, 84, -8, 56), front)], [14, p(-8, -4, -20, -4, -26, 4, L(-60, 88, 8, 26), front)], [18, p(-12, -30, -18, -32, -6, 24, L(-88, 84, 14, 40), near)], [22, p(14, -26, 20, -24, -18, 20, L(-74, 98, -42, 90), near)], [27, p(24, -16, 24, -14, -26, 14, L(-82, 108, -58, 100), near)], [32, p(2, -10, -2, -10, -8, 10, L(-62, 46, 16, 30), back)], [37, p(14, -6, 8, -6, -18, 6, L(-52, 68, -6, 60), near)], [43, rest]]);
    // 空下: のけぞって剣を立てる → ひざを胸まで抱えて丸まる → 後ろから足の下を通って前まで斬り払い、片足を下へ伸ばす
    E.dairK = C([[4, p(-8, 8, -4, 10, 0, -12, L(-40, 70, -66, 96), front)], [9, p(12, -18, 20, -20, -8, 18, L(-56, 88, -78, 112), front)], [13, p(22, -14, 30, -14, -20, 12, L(-46, 66, -84, 112), spread)], [16, p(20, 22, 28, 24, -24, -30, L(-18, 20, -78, 102), spread)], [20, p(15, 28, 20, 30, -18, -38, L(-6, 8, -68, 96), spread)], [31, p(12, 28, 17, 30, -15, -38, L(-2, 10, -60, 90), spread)], [38, p(13, 8, 13, 8, -14, -8, L(-24, 48, -42, 78), near)], [45, rest]]);
    // 上強: 背中を見せるほど腰を回して深く沈む → 前から頭上、後ろまで大きく回す。足は大きく開いたまま
    E.utiltK = C([[4, p(14, -38, 12, -34, -12, 66, L(-14, 72, -60, 74), front)], [8, p(18, -46, 14, -40, -14, 78, L(-10, 78, -66, 84), front)], [11, p(12, -8, 12, -10, -28, 12, L(8, 40, -50, 58), back)], [14, p(-4, 12, -14, 14, -24, -16, L(18, 16, -34, 34), back)], [17, p(-8, 20, -20, 22, -14, -32, L(20, 16, -34, 34), back)], [20, p(-6, 18, -16, 20, -12, -30, L(16, 22, -34, 38), back)], [25, rest]]);
    // 下強: 片ひざをつき、床すれすれを外から内へ薙ぐ
    E.dtiltK = C([[3, p(32, -36, 26, -34, -44, 60, L(-46, 124, -112, 108), front)], [5, p(34, -40, 28, -36, -46, 66, L(-44, 126, -116, 108), front)], [8, p(38, 8, 32, 8, -48, -8, L(-40, 124, -120, 104), back)], [10.5, p(38, 28, 34, 26, -48, -42, L(-38, 122, -120, 102), back)], [13, p(34, 28, 30, 26, -46, -42, L(-40, 122, -112, 104), back)], [19, rest]]); }
  // ===== エルフィンの強攻撃と空中技 =====（長い杖を、体をしならせて回す・突く。空いた手と裾で優雅に見せる）
  if (staff) { const F = n => n / 60, L = (a, b, c, d) => ({legR: [a, 0, -7], shinR: [b, 0, 0], legL: [c, 0, 7], shinL: [d, 0, 0]}), arm = {armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0]}, back = {armL: [24, 0, 40], foreL: [-34, 0, 0]}, front = {armL: [-50, 0, 14], foreL: [-60, 0, 0]}, open = {armL: [-46, 0, 52], foreL: [-26, 0, 0]}, up = {armL: [-110, 0, 20], foreL: [-30, 0, 0]}, tuck = {armL: [-60, 0, 8], foreL: [-100, 0, 0]};
    const p = (hx, hy, cx, cy, nx, ny, legs, fr) => ({...arm, ...fr, hips: [hx, hy, 0], chest: [cx, cy, 0], head: [nx, ny, 0], ...legs}), C = L => ({sync: 1, K: L.map(([n, q]) => [F(n), q])});
    // 上強: 原作のルフレを 1 コマずつ見て写した（ultimateframedata の RobinUTilt）。軽く沈み、つま先立ちまで真っすぐ伸び上がりながら、前から頭の上、背中側まで杖を回す。足は開かない
    E.utiltK = C([[1.6, p(18, -10, 14, -12, -26, 18, L(-46, 84, -52, 84), front)], [3.4, p(16, -2, 10, -4, -26, 4, L(-36, 66, -40, 62), front)], [5.4, p(4, 8, -4, 8, -18, -12, L(0, 14, -14, 24), open)], [7.5, p(-5, 12, -11, 12, -16, -16, L(9, 2, -3, 6), open)], [10.5, p(-5, -6, -9, -6, -12, 10, L(7, 6, -8, 14), open)], [14, p(2, -20, -2, -18, -10, 30, L(-2, 22, -20, 34), front)], [19, p(12, -18, 10, -16, -20, 28, L(-30, 66, -44, 64), front)], [25, rest]]);
    // 下強: RobinDTilt。片ひざ立ちで腕を振り上げ、前の低い所を外へ払う → そのまま杖を背中側の上まで振り抜いて止まる
    E.ftiltK = C([[2.6, p(6, 20, 4, 20, -8, -28, L(-20, 40, -28, 46), tuck)], [5, p(10, 26, 8, 24, -14, -38, L(-4, 60, -66, 68), tuck)], [7, p(22, 14, 18, 10, -32, -18, L(18, 42, -96, 84), front)], [9, p(27, -4, 20, -6, -36, 8, L(20, 62, -106, 98), front)], [11.5, p(24, -24, 15, -22, -28, 36, L(14, 78, -106, 102), front)], [22, p(21, -24, 13, -22, -24, 36, L(10, 82, -102, 100), front)], [31, rest]]);   // 横強: RobinFTilt。両腕を前で交わして背中を見せる → 低く踏みこみ、杖を外へ払う → 体が開き、杖を背中側へ伸ばしたまま止まる
    E.dtiltK = C([[1.6, p(18, 14, 14, 16, -24, -20, L(4, 92, -98, 98), front)], [3.4, p(22, 20, 16, 20, -28, -30, L(8, 94, -108, 104), front)], [5, p(34, 10, 28, 8, -46, -14, L(16, 80, -118, 112), front)], [6.6, p(34, -8, 24, -8, -42, 12, L(18, 74, -118, 112), front)], [9, p(26, -24, 15, -22, -30, 36, L(18, 72, -112, 110), front)], [11.5, p(24, -24, 14, -22, -28, 36, L(16, 74, -108, 108), front)], [15, rest]]);
    // 空N: ひざを寄せて宙に浮き、体の前で杖を 1 回転半まわす
    E.nairK = C([[3, p(26, -18, 30, -18, -32, 28, L(-108, 122, -84, 118), tuck)], [8, p(-12, 16, -18, 18, 2, -26, L(-96, 104, 24, 30), open)], [13.5, p(18, -16, 14, -18, -18, 26, L(-34, 96, -82, 74), open)], [19, p(-14, 18, -20, 20, 2, -30, L(-92, 96, 26, 34), open)], [28, rest]]);
    // 空前: RobinFAir。片足をはね上げて杖を後ろ下まで引き、下から前へすくい上げる → 背すじを伸ばし、杖を前の斜め上へ突き出したまま止まる
    E.fairK = C([[2, p(6, -16, 4, -18, -8, 26, L(-16, 64, -46, 58), front)], [4.6, p(18, -24, 16, -22, -22, 34, L(14, 88, -34, 34), front)], [7, p(18, 4, 14, 4, -22, -6, L(16, 62, -28, 34), up)], [9.5, p(6, 24, 3, 24, -6, -34, L(14, 34, -18, 30), up)], [14, p(1, 30, -2, 28, 0, -42, L(18, 26, -10, 34), up)], [24, p(3, 26, 0, 24, -2, -36, L(14, 32, -14, 36), up)], [34, rest]]);
    // 空後: 前を向いたまま肩ごしに振り返り、後ろへまっすぐ突く
    // （原作のルフレを 1 コマずつ見て写した。RobinBAir: 後ろへ向き直って体を反らし、杖を頭上へ → 体を丸めて → 後ろへ体ごと突き出す。そのあと前へ向き直る）
    E.bairK = C([[2.4, p(-4, -14, -14, -16, 4, 22, L(18, 64, -12, 74), front)], [5, p(-8, -22, -20, -22, 8, 34, L(26, 62, -8, 84), front)], [7.2, p(16, -18, 14, -20, -18, 30, L(6, 74, -46, 92), front)], [9, p(17, 14, 9, 16, -20, -22, L(8, 30, -34, 70), open)], [13, p(18, 18, 9, 18, -21, -28, L(9, 26, -32, 68), open)], [20, p(14, 16, 6, 16, -16, -24, L(7, 30, -28, 64), open)], [27, p(12, 4, 6, 4, -14, -6, L(-10, 54, -20, 60), front)], [33, rest]]);
    // ダッシュ攻撃: 走りこんで片ひざを床すれすれまで落とし、杖を前へまっすぐ突く。上体は起こしたまま。止まったら、杖を出したままゆっくり立つ（RobinDashAttack）
    E.dashK = C([[2.4, p(32, -12, 22, -10, -40, 18, L(-58, 104, -6, 96), front)], [6.5, p(28, -26, 16, -22, -32, 40, L(-96, 122, 4, 104), front)], [10, p(14, 14, 4, 14, -12, -22, L(-104, 98, 24, 62), back)], [15, p(12, 20, 2, 18, -10, -30, L(-106, 102, 26, 58), back)], [21, p(9, 18, 0, 16, -6, -28, L(-88, 88, 25, 44), back)], [28, p(4, 12, -2, 12, -2, -20, L(-56, 58, 18, 36), back)], [33, rest]]);
    // 空上: RobinUAir。丸まって杖を足元へ → 伸び上がりながら前から真上へ → 背中側まで振り抜き、ひざを上げたまま止まる
    E.uairK = C([[3, p(16, -12, 20, -12, -30, 16, L(-66, 98, -40, 88), front)], [8, p(20, -14, 27, -16, -34, 20, L(-74, 108, -54, 102), front)], [10, p(8, -2, 8, -2, -32, 2, L(-54, 88, -28, 62), front)], [12, p(-6, 2, -14, 0, -28, 0, L(-66, 92, 4, 28), back)], [14.6, p(4, -22, 0, -22, -14, 32, L(-70, 90, -6, 40), front)], [22, p(11, -26, 7, -24, -18, 36, L(-72, 92, -18, 54), front)], [31, p(12, -12, 10, -12, -22, 16, L(-50, 76, -18, 62), front)], [42, rest]]);
    // 空下: RobinDAir。体を起こしてのばし、杖を頭の上まで振りかぶる → 体を折りながら真下へ突き立てる → 脚を開いて突いたまま落ちる → ゆっくり起きる
    E.dairK = C([[3, p(2, 8, -2, 8, -6, -8, L(-20, 40, -30, 50), up)], [7, p(-4, 14, -8, 14, 2, -18, L(4, 34, -22, 46), up)], [9.6, p(-5, 14, -10, 14, 4, -18, L(8, 40, -26, 54), up)], [13, p(24, 2, 32, 0, -16, 0, L(-62, 84, -34, 58), back)], [16, p(28, 0, 36, 0, -18, 0, L(-70, 88, -28, 40), back)], [32, p(26, 0, 34, 0, -18, 0, L(-64, 82, -24, 36), back)], [44, p(12, -6, 12, -6, -18, 8, L(-46, 66, -14, 48), front)], [54, rest]]); }
  // ===== スマッシュ =====（溜め: from のコマの姿勢で止まる。深く沈み、武器は体の後ろ、顔だけ相手を見る。放すと全身で振り抜いて、低く大きく止まる）
  { const M = MOVES[staff ? 'elfin' : 'astral'], q = staff ? .85 : 1, F = n => n / 60, L = (a, b, c, d) => ({legR: [a, 0, -8], shinR: [b, 0, 0], legL: [c, 0, 8], shinL: [d, 0, 0]}), arm = {armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0]};
    const reach = {armL: [-76, 0, -6], foreL: [-24, 0, 0]}, back = {armL: [34, 0, 38], foreL: [-34, 0, 0]}, tuck = {armL: [-50, 0, 10], foreL: [-80, 0, 0]};
    const p = (hx, hy, cx, cy, nx, ny, legs, fr) => ({...arm, ...fr, hips: [hx, Math.round(hy * q), 0], chest: [cx, Math.round(cy * q), 0], head: [nx, Math.round(ny * q), 0], ...legs}), C = L => ({sync: 1, K: L.map(([n, x]) => [F(n), x])});
    { const m = M.fsmash, c = m.charge.from, a = m.hits[0].f0, b = m.hits[0].f1, T = m.total;
      E.fsmashK = C([[c * .55, p(8, -34, 4, -30, -4, 56, L(-10, 66, -42, 52), reach)], [c, staff ? p(-14, -52, -8, -44, 10, 80, L(-34, 104, -66, 14), reach) : p(12, -52, 10, -44, -10, 80, L(-46, 98, -84, 80), reach)], [c + (a - c) * .55, p(8, -20, -16, -20, 4, 34, L(14, 46, -36, 40), reach)], [a, p(20, 6, 14, 8, -30, -10, L(-72, 72, 22, 22), back)], [b, p(30, 22, 36, 24, -48, -40, L(-116, 88, 28, 10), back)], [b + (T - b) * .45, p(30, 24, 38, 25, -48, -42, L(-116, 90, 27, 12), back)], [b + (T - b) * .75, p(18, 14, 22, 14, -32, -24, L(-78, 78, 14, 30), back)], [T + 1, rest]]); }
    { const m = M.usmash, c = m.charge.from, a = m.hits[0].f0, b = m.hits[0].f1, T = m.total;
      E.usmashK = C([[c * .55, p(24, -26, 18, -26, -28, 44, L(-10, 60, -74, 84), tuck)], [c, p(40, -34, 26, -34, -48, 58, L(4, 40, -118, 104), tuck)], [c + (a - c) * .6, p(32, -10, 20, -10, -44, 16, L(4, 44, -104, 92), tuck)], [a, p(8, 6, -4, 8, -30, -8, L(16, 24, -50, 48), back)], [(a + b) / 2, p(-8, 14, -24, 16, -30, -22, L(20, 6, -18, 14), back)], [b + 1, p(-8, 24, -26, 26, -20, -38, L(20, 6, -18, 16), back)], [b + 1 + (T - b) * .45, p(-4, 22, -18, 24, -18, -34, L(16, 16, -26, 28), back)], [T + 1, rest]]); }
    if (M.dsmash.hits.length > 1) { const m = M.dsmash, c = m.charge.from, [h1, h2] = m.hits, T = m.total, mid = (h1.f1 + h2.f0) / 2;
      const d1 = p(28, 16, 26, 18, -44, -28, L(8, 78, -110, 96), back), d2 = p(staff ? 20 : 24, staff ? -58 : -104, staff ? 8 : 18, -46, staff ? -2 : -20, -40, staff ? L(-34, 104, -84, 88) : L(-108, 96, 6, 80), {armL: [-46, 0, 34], foreL: [-34, 0, 0]});
      E.dsmashK = C([[c * .55, p(14, -30, 12, -28, -18, 52, L(-12, 70, -60, 72), tuck)], [c, p(22, -46, 18, -40, -26, 76, L(-20, 96, -92, 92), tuck)], [h1.f0, p(28, 2, 24, 2, -44, 2, L(6, 76, -108, 96), back)], [h1.f1 + 1, d1], [mid + 1, p(28, -14, 20, -14, -36, 8, L(-14, 90, -100, 94), {armL: [0, 0, 26], foreL: [-46, 0, 0]})], [h2.f0 + 1, d2], [h2.f1 + 2, {...d2, hips: [d2.hips[0], d2.hips[1] - 7, 0]}], [h2.f1 + 2 + (T - h2.f1) * .5, p(16, staff ? -28 : -44, 10, -24, -12, 0, L(-26, 84, -64, 74), tuck)], [T + 1, rest]]); } }
  // 小走り（速い歩き）: 足の運びは 10の試練 の走りの表を使い、上体は起こしたまま
  E.jogP = {...E.walkP, jog: 2, legR: [0, 0, -4], shinR: [0, 0, 0], legL: [0, 0, 4], shinL: [0, 0, 0]};
  // 凍りつき: 身をすくめた姿勢のまま固まる
  E.frozenP = {hips: [6, 0, 0], chest: [12, 6, 0], head: [-16, 0, 8], armR: [-40, 0, -34], foreR: [-70, 0, 0], armL: [-60, 0, 30], foreL: [-60, 0, 0], legR: [-24, 0, -7], shinR: [44, 0, 0], legL: [6, 0, 7], shinL: [30, 0, 0]};
  // 大げさに: 攻撃は、引くときはもっと引き、振り抜くときはもっと振り抜く。関節の限界と、カクつかない速さの中でいちばん大きくする
  { const M = MOVES[staff ? 'elfin' : 'astral'], c = (x, a, b) => Math.max(a, Math.min(b, x)), R = Math.round;
    const big = (q, k) => { const o = {...q}, u = 1 + (k - 1) * .6; o.hips = [c(q.hips[0] * u, -30, 44), R(q.hips[1] * (Math.abs(q.hips[1]) > 70 ? 1 : k)), 0]; o.chest = [c(q.chest[0] * k, -34, 58), c(R(q.chest[1] * k), -49, 49), 0]; const dy = o.hips[1] + o.chest[1] - q.hips[1] - q.chest[1], dx = o.hips[0] + o.chest[0] - q.hips[0] - q.chest[0]; o.head = [c(q.head[0] - dx * .7, -49, 48), c(R(q.head[1] - dy * .8), -79, 79), 0];
      if (q.armL) o.armL = [q.armL[0] * u, q.armL[1] || 0, c((q.armL[2] || 0) * k, -60, 60)]; for (const S of 'RL') { const l = q['leg' + S], n = q['shin' + S]; o['leg' + S] = [c(l[0] * u, -122, 34), l[1], l[2] * u]; o['shin' + S] = [c(n[0] * (1 + (u - 1) * .5), 0, 138), 0, 0]; } return o; };
    const fast = K => { let v = 0; for (let i = 1; i < K.length; i++) { const [a, p] = K[i - 1], [b, q] = K[i], n = (b - a) * 60; if (p.B || q.B) continue; for (const j in q) if (Array.isArray(q[j]) && Array.isArray(p[j]) && j !== 'M') for (let e = 0; e < 3; e++) v = Math.max(v, Math.abs((q[j][e] || 0) - (p[j][e] || 0)) / n); } return v; };
    for (const id of ['jab1', 'jab2', 'jab3', ...(staff ? ['jab4'] : []), 'dash', 'ftilt', 'utilt', 'dtilt', 'nair', 'fair', 'bair', 'uair', 'dair', 'fsmash', 'usmash', 'dsmash']) {
      const E0 = E[id + 'K']; if (!E0) continue; const m = M[id], f0 = m.hits[0].f0, sm = /smash/.test(id), g = {jab1: .5, jab2: .5, jab3: 1, dash: .6, ftilt: 1.2, fsmash: 1.7, dtilt: .6, fair: .7}[id] || 0;
      let K = E0.K; for (let k = 1.65; k > 1.01; k -= .05) { const N = E0.K.map(([t, q]) => [t, q.B ? q : big(q, k)]); if (fast(N) <= 62) { K = N; break; } }
      // 体ごと後ろへ引いてから、前へ踏みこむ
      E0.K = K.map(([t, q]) => q.B || !g ? [t, q] : [t, {...q, M: [0, t * 60 < f0 - 1 ? -.11 * g : .15 * g]}]); } }
  // 地上の剣技は重さを作りこんだもの（heavy.js）に差しかえ、残りの振りも 脚・腰 → 胸 → 腕 の順にずらす
  const M0 = MOVES[staff ? 'elfin' : 'astral']; for (const id of ['ftilt', 'utilt', 'dtilt', 'dash', 'jab1', 'jab2', 'jab3', ...(staff ? ['jab4'] : []), 'nair', 'fair', 'bair', 'uair', 'dair', 'fsmash', 'usmash', 'dsmash']) { const e = E[id + 'K']; if (e && e.sync) e.K = chain(e.K, M0[id].hits[0].f0 < 6 ? .6 : .9, Math.max(...M0[id].hits.filter(h => !h.late).map(h => h.f1)), staff ? 1 : 1.15, {...snapOf(staff ? 'elfin' : 'astral', id), flat: id === 'nair'}); }
  if (!staff) Object.assign(E, HEAVY);
  // アストラルの弱 4 段は、10の試練 の通常攻撃の新しい振り（ra/cut2.js）をそのまま使う。当たる瞬間を技の発生に合わせて、時間だけ詰める
  if (!staff) for (const [id, src, hit, from] of [['jab1', 'k1', .188, .096], ['jab2', 'k2', .130, 0], ['jab3', 'k3', .212, 0], ['jab4', 'k4', .312, 0]]) {
    const m = MOVES.astral[id], a = (m.hits[0].f0 + .5) / 60, T = (m.total + 1) / 60, K = CUT[src].filter(k => k[0] > from).map(([t, q]) => [t - from, q]), h = hit - from, end = K[K.length - 1][0], out = Math.min(.12, T * .3);
    const at = t => t <= h ? t / h * a : a + (t - h) / (end - h) * (T - out - a), L = K.map(([t, q]) => [at(t), q]).filter(([t], i, all) => i === 0 || t - all[i - 1][0] > .55 / 60 || Math.abs(t - a) < 1e-6); for (let i = L.length - 2; i > 0; i--) if (L[i + 1][0] - L[i][0] < .55 / 60) L.splice(i, 1); L.push([T, {B: 1}]);
    const c = E[id + 'K'] = {sync: 1, raw: 1, plant: !K.some(k => k[1].F2), K: L}; if (id === 'jab3') c.turn = KSP.map((v, i) => [at(.235 * i / (KSP.length - 1)), -2 * Math.PI * v]);
    if (id === 'jab4') c.hop = Array.from({length: 13}, (_, i) => [at((h - .072) * i / 12), Math.sin(i / 12 * Math.PI) * .5]); }
  // エルフィンの弱 4 段も 10の試練 の 4 つの振り（すくい上げ・回転払い・突き・跳んで突き立て）
  if (staff) for (const [id, src, hit, from] of [['jab1', 'e1', .174, .05], ['jab2', 'e2', .256, 0], ['jab3', 'e3', .18, 0], ['jab4', 'e4', .35, 0]]) {
    const m = MOVES.elfin[id], a = m.hits[0].f0 / 60, T = (m.total + 1) / 60, K = STAFF4[src].filter(k => k[0] > from).map(([t, q]) => [t - from, q]), h = hit - from, end = K[K.length - 1][0], out = Math.min(.12, T * .3), at = t => t <= h ? t / h * a : a + (t - h) / (end - h) * (T - out - a);
    const c = E[id + 'K'] = {sync: 1, raw: 1, plant: id !== 'jab4', K: [...K.map(([t, q]) => [at(t), q]), [T, {B: 1}]]};
    if (id === 'jab2') c.turn = Array.from({length: 25}, (_, i) => { const e = i / 24; return [at(.331 * e), -2 * Math.PI * e * e * (3 - 2 * e)]; });
    if (id === 'jab4') c.hop = Array.from({length: 13}, (_, i) => [at((h - .072) * i / 12), Math.sin(i / 12 * Math.PI) * .5]); }
  // エルフィンの下スマッシュ: つま先立ちで杖を高く掲げ（ここで溜める）、ひざを落としながら両手で石突きを床へ突き立てる
  if (staff) { const F = n => n / 60, m = M0.dsmash, a = m.hits[0].f0, c = m.charge.from, T = m.total, L = (r, sr, l, sl) => ({legR: [r, 0, -10], shinR: [sr, 0, 0], legL: [l, 0, 10], shinL: [sl, 0, 0]}), two = {armR: [-60, 0, -10], foreR: [-30, 0, 0], handR: [40, 0, 0], armL: [-60, 0, 0], foreL: [-40, 0, 0]}, p = (hx, cx, nx, legs) => ({...two, hips: [hx, -8, 0], chest: [cx, -8, 0], head: [nx, 14, 0], ...legs});
    const hold = p(-10, -20, -14, L(8, 12, -18, 26)), hit = p(38, 34, -42, L(-34, 112, -98, 104)); E.dsmashK = {sync: 1, K: [[F(c * .5), p(10, 8, -16, L(-10, 40, -36, 52))], [F(c), hold], [F(a - 5), p(-12, -24, -18, L(12, 8, -22, 30))], [F(a), hit], [F(a + 4), {...hit, hips: [42, -8, 0], chest: [36, -8, 0]}], [F(a + 18), hit], [F(T - 5), p(14, 12, -20, L(-14, 54, -44, 58))], [F(T + 1), rest]]}; }
  // 剣の先に刺さって運ばれる体: 腹で「く」の字に折れ、手足は下へ垂れる
  E.tipP = {hips: [26, 0, 0], chest: [40, 6, 4], head: [24, 6, 8], armR: [-36, 0, -22], foreR: [-20, 0, 0], armL: [-46, 0, 18], foreL: [-16, 0, 0], legR: [-16, 0, -7], shinR: [34, 0, 0], legL: [4, 0, 9], shinL: [44, 0, 0]};
  Object.assign(E, bodyClips(staff), LEDGE_POSE, EDGE_POSE(c), CROUCH_POSE(c), FIDGET_POSE(c), WALK_POSE(c), JUMP_POSE(c), GRAPPLE_POSE(c), LAUNCH_POSE);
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
    jab1: [{until: 60, pose: 'jab1K', rate: 99}], jab2: [{until: 60, pose: 'jab2K', rate: 99}], jab3: [{until: 60, pose: 'jab3K', rate: 99}], jab4: [{until: 60, pose: 'jab4K', rate: 99}],
    dash: [{until: 60, pose: 'dashK', rate: 99}],
    ftilt: [{until: 60, pose: 'ftiltK', rate: 99}],
    utilt: [{until: 60, pose: 'utiltK', rate: 99}],
    dtilt: [{until: 60, pose: 'dtiltK', rate: 99}],
    getupatk: [{until: 60, pose: 'riseAtk', rate: 99}], downatk: [{until: 60, pose: 'sweepK', rate: 99}],
    fsmash: [{until: 80, pose: 'fsmashK', rate: 99}],
    usmash: [{until: 80, pose: 'usmashK', rate: 99}],
    dsmash: [{until: 80, pose: 'dsmashK', rate: 99}],
    nair: [{until: 60, pose: 'nairK', rate: 99}],
    fair: [{until: 60, pose: 'fairK', rate: 99}],
    bair: [{until: 60, pose: 'bairK', rate: 99, back: true}],
    uair: [{until: 60, pose: 'uairK', rate: 99}],
    dair: [{until: 60, pose: 'dairK', rate: 99}],
    nspecial: [{until: 60, pose: 'emberK', rate: 99}],
    sspecial: [{until: 62, pose: 'tripleK', rate: 99}],
    uspecial: [{until: 70, pose: 'raveK', rate: 99}],
    dspecial: [{until: 46, pose: 'bashK', rate: 99}],
  },
  elfin: {
    jab1: [{until: 60, pose: 'jab1K', rate: 99}], jab2: [{until: 60, pose: 'jab2K', rate: 99}], jab3: [{until: 60, pose: 'jab3K', rate: 99}], jab4: [{until: 60, pose: 'jab4K', rate: 99}],
    dash: [{until: 60, pose: 'dashK', rate: 99}],
    ftilt: [{until: 60, pose: 'ftiltK', rate: 99}],
    utilt: [{until: 60, pose: 'utiltK', rate: 99}],
    dtilt: [{until: 60, pose: 'dtiltK', rate: 99}],
    getupatk: [{until: 60, pose: 'riseAtk', rate: 99}], downatk: [{until: 60, pose: 'sweepK', rate: 99}],
    fsmash: [{until: 80, pose: 'fsmashK', rate: 99}],
    usmash: [{until: 80, pose: 'usmashK', rate: 99}],
    dsmash: [{until: 80, pose: 'dsmashK', rate: 99}],
    nair: [{until: 60, pose: 'nairK', rate: 99}],
    fair: [{until: 60, pose: 'fairK', rate: 99}],
    bair: [{until: 25, pose: 'bairK', rate: 99, back: true}, {until: 60, pose: 'bairK', rate: 99}],
    uair: [{until: 60, pose: 'uairK', rate: 99}],
    dair: [{until: 60, pose: 'dairK', rate: 99}],
    nspecial: clip(36, 'fireK', .20),
    sspecial: clip(44, 'boltK', .235),
    uspecial: clip(44, 'warpK', .35),
    dspecial: clip(42, 'castK', .25),
  },
};

// 拍手をする人の立ち方
for (const c of ['astral', 'elfin']) EXTRA[c].clapP = {hips: [0, 0, 0], chest: [3, 0, 0], head: [2, 0, 3], armR: [-30, 0, -12], foreR: [-80, 0, 0], armL: [-30, 0, 12], foreL: [-80, 0, 0], legR: [-1, 0, -4], shinR: [3, 0, 0], legL: [1, 0, 4], shinL: [3, 0, 0]};
// 勝ちポーズ（振り付けは winpose.js）
for (const c of ['astral', 'elfin']) { const K = WIN[c].body; const {M, ...end} = K[K.length - 1][1]; EXTRA[c].win = {...end, K: chain(K, 1)}; }
// アストラルのもう 1 つの勝ち: 切り払い → クルッ → 下に刺す（10の試練 から。ra/cut2.js）
EXTRA.astral.winB = winClip(SETS.astral.winS);

// 深くかがむ形は腰から折る（spine.js）。10の試練 から写した弱 4 段と勝ち、丸まって転がる動きはそのまま
for (const c of ['astral', 'elfin']) hingeAll(EXTRA[c], /^(jab|win|clap|roll|tech|rise|spring|kip|push|help)/);

// 経過フレーム t が入る区間の番号（最後を過ぎたら最後の区間）
export function segmentAt(segs, t) {
  for (let i = 0; i < segs.length; i++) if (t < segs[i].until) return i;
  return segs.length - 1;
}
