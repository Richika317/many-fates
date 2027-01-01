// 体ごと回る動き: 前転・後転・受け身・ダウン・起き上がり・空中回避
// 関節の動きは K（秒, ポーズ）、体全体の前後の回転は P（コマ, 度。+ = 前へ倒れる向き）、浮く高さは H（コマ, m）、奥への移動は Z（コマ, m）、横回転は W（コマ, 度）
// N は作ったときの全体コマ数。実際の全体フレームに合わせて伸び縮みさせる
import * as THREE from 'three';
const s = f => f / 60, clamp = THREE.MathUtils.clamp;
const rest = {B: 1};
export function bodyClips(staff) {
  const g = staff ? 6 : 0;   // 杖は長いので、武器の腕を少し多めにたたむ
  const tuck = {hips: [6, 0, 0], chest: [54, 0, 0], head: [44, 0, 0], legR: [-120, 0, -5], shinR: [134, 0, 0], legL: [-112, 0, 5], shinL: [128, 0, 0], armR: [-50, 0, -8], foreR: [-96 - g, 0, 0], handR: [10, 0, 0], armL: [-66, 0, 8], foreL: [-110, 0, 0]};
  const crouch = {hips: [24, 0, 0], chest: [28, 0, 0], head: [-26, 0, 0], legR: [-98, 0, -8], shinR: [118, 0, 0], legL: [-44, 0, 8], shinL: [112, 0, 0], armR: [10, 0, -26], foreR: [-50, 0, 0], handR: [30, 0, 0], armL: [-46, 0, 18], foreL: [-34, 0, 0]};
  const rise = {hips: [12, 0, 0], chest: [12, 0, 0], head: [-14, 0, 0], legR: [-44, 0, -6], shinR: [60, 0, 0], legL: [-10, 0, 6], shinL: [42, 0, 0], armR: [12, 0, -18], foreR: [-36, 0, 0], handR: [26, 0, 0], armL: [-8, 0, 16], foreL: [-36, 0, 0]};
  // 前転: 踏み込んで手をつく → 頭を入れて丸まる → 背中で転がる → しゃがんで立つ
  const fDip = {hips: [22, 14, 0], chest: [34, 10, 0], head: [6, 0, 0], legR: [-88, 0, -7], shinR: [100, 0, 0], legL: [-6, 0, 7], shinL: [66, 0, 0], armR: [-60, 0, -22], foreR: [-40, 0, 0], handR: [20, 0, 0], armL: [-104, 0, 8], foreL: [-14, 0, 0]};
  const fDive = {hips: [20, 6, 0], chest: [54, 4, 0], head: [46, 0, 0], legR: [-64, 0, -6], shinR: [58, 0, 0], legL: [10, 0, 6], shinL: [34, 0, 0], armR: [-96, 0, -18], foreR: [-64, 0, 0], handR: [10, 0, 0], armL: [-134, 0, 10], foreL: [-56, 0, 0]};
  const fOver = {...tuck, legR: [-96, 0, -6], shinR: [96, 0, 0], legL: [-84, 0, 6], shinL: [110, 0, 0]};
  const rollF = {N: 30, K: [[s(3), fDip], [s(7), fDive], [s(11), tuck], [s(15), tuck], [s(18), fOver], [s(22), crouch], [s(26), rise], [s(32), rest]], P: [[0, 0], [3, 18], [7, 84], [11, 178], [15, 262], [19, 330], [22, 356], [24, 360]]};
  // 後転: 腰を落として後ろへ座る → 丸まる → 手を耳の横について押す → 足から着く
  const bSit = {hips: [-4, 0, 0], chest: [34, 0, 0], head: [26, 0, 0], legR: [-92, 0, -6], shinR: [104, 0, 0], legL: [-70, 0, 6], shinL: [110, 0, 0], armR: [-20, 0, -22], foreR: [-60, 0, 0], handR: [20, 0, 0], armL: [-70, 0, 14], foreL: [-30, 0, 0]};
  const bPush = {hips: [0, 0, 0], chest: [46, 0, 0], head: [46, 0, 0], legR: [-108, 0, -6], shinR: [70, 0, 0], legL: [-94, 0, 6], shinL: [86, 0, 0], armR: [-128, 0, -16], foreR: [-92, 0, 0], handR: [10, 0, 0], armL: [-152, 0, 14], foreL: [-104, 0, 0]};
  const bLand = {hips: [20, 0, 0], chest: [40, 0, 0], head: [-6, 0, 0], legR: [-94, 0, -7], shinR: [90, 0, 0], legL: [-58, 0, 7], shinL: [84, 0, 0], armR: [-70, 0, -18], foreR: [-20, 0, 0], handR: [20, 0, 0], armL: [-100, 0, 14], foreL: [-10, 0, 0]};
  const rollB = {N: 30, K: [[s(3), bSit], [s(7), tuck], [s(11), bPush], [s(15), bPush], [s(19), bLand], [s(23), crouch], [s(27), rise], [s(33), rest]], P: [[0, 0], [3, -34], [7, -104], [11, -190], [15, -276], [19, -340], [22, -358], [24, -360]]};
  const slow = (c, k, N) => ({...c, N, K: c.K.map(([t, p]) => [t * k, p]), P: c.P.map(([t, p]) => [t * k, p])});
  // はね起き: 床をたたく → ひざを胸へ引きつけて肩に乗る → 脚を振り出して体を反らせて跳ぶ → 足から着く
  const kSlap = {hips: [0, 0, 0], chest: [26, 0, 0], head: [34, 0, 0], legR: [-96, 0, -6], shinR: [80, 0, 0], legL: [-80, 0, 6], shinL: [92, 0, 0], armR: [-6, 0, -52], foreR: [-10, 0, 0], handR: [20, 0, 0], armL: [-6, 0, 52], foreL: [-10, 0, 0]};
  const kLoad = {hips: [6, 0, 0], chest: [50, 0, 0], head: [44, 0, 0], legR: [-122, 0, -5], shinR: [66, 0, 0], legL: [-122, 0, 5], shinL: [72, 0, 0], armR: [-110, 0, -26], foreR: [-96, 0, 0], handR: [10, 0, 0], armL: [-140, 0, 22], foreL: [-110, 0, 0]};
  const kWhip = {hips: [-10, 0, 0], chest: [-28, 0, 0], head: [-10, 0, 0], legR: [6, 0, -7], shinR: [48, 0, 0], legL: [18, 0, 7], shinL: [58, 0, 0], armR: [-120, 0, -24], foreR: [-20, 0, 0], handR: [20, 0, 0], armL: [-140, 0, 30], foreL: [-16, 0, 0]};
  const kLand = {...crouch, hips: [14, 0, 0], chest: [22, 0, 0], legR: [-70, 0, -10], shinR: [98, 0, 0], legL: [-52, 0, 10], shinL: [94, 0, 0], armR: [-20, 0, -40], armL: [-34, 0, 40]};
  const kip = {N: 28, K: [[s(3), kSlap], [s(9), kLoad], [s(14), kWhip], [s(19), kLand], [s(23), rise], [s(30), rest]], P: [[0, -90], [4, -98], [9, -128], [13, -72], [16, -24], [19, 2], [22, 0]], H: [[0, 0], [10, 0], [14, .2], [19, 0], [28, 0]]};
  // 受け身（その場）= マルス（YouTube 43Sq5jbMw4Q 97.3〜99.4 秒、1/4 のスロー）: 片手を床について逆さに受け止め、腕で押して脚を振り上げ、宙返りして足から着く
  const hPlant = {hips: [10, 0, 0], chest: [22, 0, 0], head: [30, 0, 0], legR: [-78, 0, -8], shinR: [96, 0, 0], legL: [-54, 0, 10], shinL: [84, 0, 0], armL: [-150, 0, 14], foreL: [-34, 0, 0], armR: [-40, 0, -44], foreR: [-40, 0, 0], handR: [20, 0, 0]};
  const hPush = {hips: [-4, 0, 0], chest: [-10, 0, 0], head: [-16, 0, 0], legR: [-2, 0, -6], shinR: [10, 0, 0], legL: [-20, 0, 8], shinL: [30, 0, 0], armL: [-166, 0, 8], foreL: [-6, 0, 0], armR: [-30, 0, -58], foreR: [-24, 0, 0], handR: [20, 0, 0]};
  const hTuck = {hips: [16, 0, 0], chest: [26, 0, 0], head: [0, 0, 0], legR: [-92, 0, -8], shinR: [96, 0, 0], legL: [-58, 0, 10], shinL: [100, 0, 0], armL: [-60, 0, 24], foreL: [-50, 0, 0], armR: [16, 0, -48], foreR: [-30, 0, 0], handR: [30, 0, 0]};
  const spring = {N: 30, K: [[s(2), hPlant], [s(6), hPlant], [s(10), hPush], [s(12.5), hPush], [s(17), hTuck], [s(20), {...kLand, legR: [-84, 0, -10], shinR: [104, 0, 0]}], [s(24), {...kLand, hips: [20, -10, 0]}], [s(27), rise], [s(32), rest]], P: [[0, 164], [4, 176], [8, 184], [12, 208], [16, 276], [20, 346], [22, 360]], H: [[0, 0], [10, 0], [13, .42], [16, .74], [18.5, .58], [21, .14], [22.5, 0], [30, 0]]};
  // うつぶせからの起き上がり: 両手で床を押す → 片ひざを引き込む → 立つ
  const pFlat = {hips: [0, 0, 0], chest: [-10, 0, 0], head: [-24, 34, 0], legR: [4, 0, -12], shinR: [10, 0, 0], legL: [-14, 0, 12], shinL: [26, 0, 0], armR: [-112, 0, -34], foreR: [-84, 0, 0], handR: [0, 0, 0], armL: [-96, 0, 40], foreL: [-104, 0, 0]};
  const pPush = {hips: [-4, 0, 0], chest: [-16, 0, 0], head: [-34, 0, 0], legR: [2, 0, -8], shinR: [6, 0, 0], legL: [-4, 0, 8], shinL: [8, 0, 0], armR: [-84, 0, -14], foreR: [-22, 0, 0], handR: [0, 0, 0], armL: [-86, 0, 14], foreL: [-12, 0, 0]};
  const pKnee = {hips: [20, 0, 0], chest: [24, 0, 0], head: [-36, 0, 0], legR: [-108, 0, -8], shinR: [96, 0, 0], legL: [-18, 0, 8], shinL: [58, 0, 0], armR: [-40, 0, -20], foreR: [-40, 0, 0], handR: [20, 0, 0], armL: [-74, 0, 12], foreL: [-8, 0, 0]};
  const push = {N: 30, K: [[s(4), pFlat], [s(10), pPush], [s(16), pKnee], [s(21), crouch], [s(26), rise], [s(32), rest]], P: [[0, 90], [4, 90], [10, 68], [15, 34], [20, 4], [23, 0]]};
  // 転がり起き上がり: 立ち上がらずに、寝たところからそのまま転がる。前（足の側）は、体を起こして丸まり前転。後ろ（頭の側）は、ひざを頭の上へ引きつけて後転
  const lie = {hips: [4, 0, 0], chest: [22, 0, 0], head: [30, 0, 0], legR: [-64, 0, -8], shinR: [84, 0, 0], legL: [-48, 0, 10], shinL: [92, 0, 0], armR: [-20, 0, -46], foreR: [-30, 0, 0], handR: [20, 0, 0], armL: [-30, 0, 44], foreL: [-40, 0, 0]};
  const out = t => [[s(t), crouch], [s(t + 5), rise], [s(37), rest]];
  const riseF = {N: 35, K: [[s(2.5), lie], [s(6), tuck], [s(10), fDive], [s(14), tuck], [s(21), tuck], [s(24), fOver], ...out(28)], P: [[0, -90], [3, -62], [7, 8], [11, 92], [15, 182], [20, 276], [24, 336], [27, 360]]};
  const riseB = {N: 35, K: [[s(2.5), lie], [s(6), tuck], [s(11), tuck], [s(14), bPush], [s(18), bPush], [s(23), bLand], ...out(27)], P: [[0, -90], [3, -104], [8, -168], [13, -232], [18, -296], [23, -346], [26, -360]]};
  const riseFO = {N: 35, K: [[s(3), pPush], [s(7), fDive], [s(11), tuck], [s(18), tuck], [s(22), fOver], ...out(27)], P: [[0, 90], [4, 78], [8, 110], [12, 190], [17, 276], [22, 338], [26, 360]]};
  const riseBO = {N: 35, K: [[s(3), pPush], [s(7), crouch], [s(10), bSit], [s(13), tuck], [s(17), bPush], [s(20), bPush], [s(24), bLand], ...out(28)], P: [[0, 90], [3, 70], [7, 10], [10, -40], [14, -130], [18, -230], [22, -318], [26, -360]]};
  // ダウン: 背中（または胸）から落ちて一度はずみ、手足が遅れて床を打つ。そのあとは力が抜けたまま、片ひざだけ少し立つ
  const uHit = {hips: [6, 0, 0], chest: [16, 0, 0], head: [30, 0, 4], legR: [-52, 0, -8], shinR: [34, 0, 0], legL: [-36, 0, 10], shinL: [52, 0, 0], armR: [-62, 0, -44], foreR: [-30, 0, 0], handR: [10, 0, 0], armL: [-74, 0, 46], foreL: [-36, 0, 0]};
  const uAir = {hips: [-10, 0, 0], chest: [-26, 0, 4], head: [-34, 0, 8], legR: [-8, 0, -10], shinR: [44, 0, 0], legL: [10, 0, 12], shinL: [30, 0, 0], armR: [-34, 0, -58], foreR: [-46, 0, 0], handR: [20, 0, 0], armL: [-46, 0, 62], foreL: [-50, 0, 0]};
  const uSet = {hips: [0, 0, 0], chest: [4, 0, 0], head: [8, 26, 6], legR: [-2, 0, -12], shinR: [4, 0, 0], legL: [-44, 0, 12], shinL: [74, 0, 0], armR: [-4, 0, -62], foreR: [-16, 0, 0], handR: [20, 0, 0], armL: [-14, 0, 52], foreL: [-46, 0, 0]};
  const downU = {N: 26, K: [[s(2), uHit], [s(8), uAir], [s(13), {...uSet, legL: [-20, 0, 12], shinL: [36, 0, 0], armL: [-40, 0, 56], chest: [12, 0, 0]}], [s(18), {...uSet, legL: [-50, 0, 12]}], [s(26), uSet]], P: [[0, -90], [5, -84], [10, -94], [14, -89], [18, -90]], H: [[0, 0], [2, 0], [7, .2], [12, 0], [15, .035], [18, 0]]};
  const oHit = {hips: [0, 0, 0], chest: [-20, 0, 0], head: [-36, 0, 0], legR: [22, 0, -8], shinR: [50, 0, 0], legL: [16, 0, 8], shinL: [66, 0, 0], armR: [-120, 0, -36], foreR: [-40, 0, 0], handR: [0, 0, 0], armL: [-110, 0, 40], foreL: [-50, 0, 0]};
  const downO = {N: 26, K: [[s(2), oHit], [s(8), {...oHit, chest: [22, 0, 0], head: [10, 0, 6], legR: [-24, 0, -8], shinR: [20, 0, 0], legL: [-30, 0, 8], shinL: [34, 0, 0]}], [s(13), {...pFlat, shinR: [34, 0, 0], shinL: [48, 0, 0]}], [s(26), pFlat]], P: [[0, 90], [5, 82], [10, 93], [14, 90]], H: [[0, 0], [2, 0], [7, .18], [12, 0], [15, .03], [18, 0]]};
  // その場回避。アストラル = マルス: 剣を頭の上へ引き上げながら、前足をのばして体を後ろへそらす。そらしたまま少しずつ揺れ、すっと戻る
  //             エルフィン = ルフレ: 前かがみにひょいと跳ね、深くしゃがんで杖を横に構える
  const sq = (hx, hy, cx, cy, nx, ny, l, sl, r, sr, armL, foreL) => ({hips: [hx, hy, 0], chest: [cx, cy, 0], head: [nx, ny, 0], legL: [l, 0, 7], shinL: [sl, 0, 0], legR: [r, 0, -8], shinR: [sr, 0, 0], armL, foreL: [foreL, 0, 0], armR: [-50, 0, -10], foreR: [-50, 0, 0], handR: [30, 0, 0]});
  const spot = staff
    ? {N: 26, K: [[s(3.5), sq(20, -26, 16, -12, -22, 28, -16, 24, 22, 78, [-52, 0, 8], -62)], [s(8), sq(16, -30, 14, -14, -16, 32, -82, 104, -22, 104, [-66, 0, 2], -66)], [s(12), sq(20, -34, 14, -14, -18, 34, -114, 124, -52, 128, [-70, 0, 0], -66)], [s(16), sq(21, -32, 15, -14, -20, 34, -112, 122, -50, 126, [-68, 0, 0], -64)], [s(21), sq(10, -30, 8, -12, -10, 34, -54, 70, -14, 66, [-34, 0, 10], -44)], [s(27), rest]], Z: [[0, 0], [2, 0], [7, -.26], [15, -.3], [21, -.04], [24, 0]], H: [[0, 0], [1.5, 0], [4, .16], [7.5, 0], [26, 0]]}
    : {N: 26, K: [[s(2.6), sq(8, -26, 6, -14, -8, 34, -26, 38, -2, 34, [-24, 0, 14], -44)], [s(5), sq(-6, -28, -10, -12, 6, 36, -40, 20, 8, 44, [-36, 0, 12], -60)], [s(8), sq(-15, -30, -18, -10, 14, 36, -46, 12, 16, 56, [-34, 0, 14], -72)], [s(12), sq(-17, -32, -21, -8, 17, 34, -50, 14, 18, 62, [-28, 0, 16], -76)], [s(16), sq(-14, -30, -17, -10, 13, 36, -44, 14, 14, 54, [-24, 0, 16], -68)], [s(20), sq(2, -30, -2, -12, 0, 38, -26, 26, 4, 34, [-14, 0, 18], -46)], [s(27), rest]], Z: [[0, 0], [2, 0], [7, -.26], [15, -.3], [21, -.04], [24, 0]], H: [[0, 0], [26, 0]]};
  // 空中回避（その場）: ひざを引きつけて横に 1 回転し、ほどいて落ちる
  const aCurl = {hips: [10, 0, 0], chest: [28, 0, 0], head: [16, 0, 0], legR: [-104, 0, -4], shinR: [118, 0, 0], legL: [-62, 0, 4], shinL: [108, 0, 0], armR: [-20, 0, 8], foreR: [-80 - g, 0, 0], handR: [30, 0, 0], armL: [-50, 0, -14], foreL: [-104, 0, 0]};
  const aOpen = {hips: [8, 0, 0], chest: [6, 0, 0], head: [-12, 0, 0], legR: [-52, 0, -6], shinR: [70, 0, 0], legL: [-6, 0, 6], shinL: [36, 0, 0], armR: [20, 0, -34], foreR: [-34, 0, 0], handR: [36, 0, 0], armL: [-14, 0, 38], foreL: [-40, 0, 0]};
  const airN = {N: 45, K: [[s(3), {...aOpen, chest: [16, 0, 0], hips: [12, -14, 0]}], [s(8), aCurl], [s(20), {...aCurl, legL: [-74, 0, 4], chest: [32, 0, 0]}], [s(28), aOpen], [s(44), {...aOpen, legR: [-40, 0, -5], shinR: [54, 0, 0]}]], W: [[0, 0], [3, -14], [8, 80], [14, 220], [20, 326], [26, 360]], P: [[0, 0], [8, 14], [20, 10], [28, 0]]};
  // 空中回避（方向つき）: 進む向きへ体を一直線にのばして、ひねりながら抜ける
  const dGo = {hips: [4, 0, 0], chest: [4, 0, 0], head: [-26, 0, 0], legR: [8, 0, -3], shinR: [12, 0, 0], legL: [-20, 0, 3], shinL: [46, 0, 0], armR: [36, 0, -10], foreR: [-14, 0, 0], handR: [50, 0, 0], armL: [-60, 0, 10], foreL: [-84, 0, 0]};
  const airD = {N: 56, K: [[s(2.5), aCurl], [s(6), dGo], [s(17), {...dGo, legR: [14, 0, -3], legL: [-8, 0, 3], shinL: [34, 0, 0]}], [s(26), aOpen], [s(55), {...aOpen, legR: [-40, 0, -5], shinR: [54, 0, 0]}]], W: [[0, 0], [3, 0], [9, 170], [16, 330], [20, 360]], D: [[0, 0], [2, .3], [6, 1], [16, 1], [26, 0]]};
  // 崖の回避上がり: 引き上げて、そのまま前転で中へ入る
  const cl1 = {hips: [10, 0, 0], chest: [-4, 0, 0], head: [-26, 0, 0], armL: [-120, 0, 24], foreL: [-110, 0, 0], armR: [-104, 0, -28], foreR: [-108, 0, 0], legR: [-60, 0, -6], shinR: [90, 0, 0], legL: [-30, 0, 6], shinL: [60, 0, 0]};
  const cl2 = {hips: [30, 0, 0], chest: [34, 0, 0], head: [-10, 0, 0], armL: [-40, 0, 20], foreL: [-14, 0, 0], armR: [-26, 0, -24], foreR: [-24, 0, 0], legR: [-108, 0, -8], shinR: [120, 0, 0], legL: [-20, 0, 6], shinL: [60, 0, 0]};
  const ledgeR = {N: 46, from: 23, K: [[s(10), cl1], [s(21), cl2], [s(26), fDive], [s(30), tuck], [s(34), tuck], [s(39), crouch], [s(43), rise], [s(49), rest]], P: [[0, 0], [21, 0], [26, 84], [30, 180], [34, 280], [38, 346], [41, 360]]};
  // 崖のその場上がり・攻撃上がり（アストラル）= マルス（YouTube 2TqOM1A-cYU 359.9〜367 秒、1/8 のスロー）: 台に手をついて頭を入れ、逆立ちから脚を前へ振り出し、体を反らせて足から着く
  const lDip = {hips: [44, 0, 0], chest: [30, 0, 0], head: [-6, 0, 0], legR: [-70, 0, -6], shinR: [112, 0, 0], legL: [-36, 0, 6], shinL: [96, 0, 0], armL: [-110, 0, 12], foreL: [-24, 0, 0], armR: [-104, 0, -14], foreR: [-34, 0, 0], handR: [10, 0, 0]};
  const lStand = {hips: [6, 0, 0], chest: [8, 0, 0], head: [-14, 0, 0], legR: [18, 0, -5], shinR: [36, 0, 0], legL: [-44, 0, 6], shinL: [58, 0, 0], armL: [-166, 0, 10], foreL: [-8, 0, 0], armR: [-160, 0, -12], foreR: [-14, 0, 0], handR: [10, 0, 0]};
  const lWhip = {hips: [-10, 0, 0], chest: [-28, 0, 0], head: [-12, 0, 0], legR: [2, 0, -6], shinR: [26, 0, 0], legL: [22, 0, 7], shinL: [44, 0, 0], armL: [-150, 0, 26], foreL: [-12, 0, 0], armR: [-130, 0, -26], foreR: [-18, 0, 0], handR: [20, 0, 0]};
  const ledgeS = {N: 32, K: [[s(10), lDip], [s(13), lDip], [s(17), lStand], [s(20), lStand], [s(23), lWhip], [s(26.5), kLand], [s(29), {...crouch, hips: [20, 0, 0]}], [s(31), rise], [s(36), rest]], P: [[0, 0], [12, 8], [14, 60], [17, 158], [19.5, 196], [22, 258], [24.5, 322], [27, 358], [28, 360]], H: [[0, 0], [18, 0], [21, .16], [23.5, .20], [26.5, 0], [32, 0]]};
  // 崖の回避上がり: 台に手をつく → そのまま頭を入れて低く前転 → 片ひざの低い姿勢で止まる → 立つ
  const vLow = {...crouch, hips: [30, 0, 0], chest: [30, 0, 0], head: [-34, 0, 0], legR: [-112, 0, -8], shinR: [126, 0, 0], legL: [-48, 0, 8], shinL: [122, 0, 0], armL: [-62, 0, 14], foreL: [-20, 0, 0]};
  const ledgeV = {N: 46, K: [[s(9), lDip], [s(13), lDip], [s(17), fDive], [s(21), tuck], [s(26), tuck], [s(29.5), fOver], [s(33), vLow], [s(39), vLow], [s(43.5), rise], [s(48), rest]], P: [[0, 0], [12, 8], [15, 40], [18, 100], [22, 190], [26, 282], [30, 340], [33, 360]]};
  return {ledgeS, ledgeV, rollF, rollB, techF: slow(rollF, 1.3, 40), techB: slow(rollB, 1.3, 40), riseF, riseB, riseFO, riseBO, spring, kipK: kip, pushK: push, downU, downO, spotK: spot, airN, airD, ledgeR};
}
// コマ t での値。角ばらないように、前後 1.5 コマでならす
export function track(L, t) {
  if (!L) return 0;
  const at = x => { if (x <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) { const [a, p] = L[i - 1], [b, q] = L[i]; return p + (q - p) * (x - a) / (b - a); } return L[L.length - 1][1]; };
  return t <= 0 ? at(0) : (at(t - 1.5) + at(t - .75) + at(t) * 2 + at(t + .75) + at(t + 1.5)) / 6;
}
// 状態 → どの動きを使うか。prone: うつぶせに落ちているか
export function bodyMove(f, prone) {
  if (f.st === 'dodge') return {rollF: 'rollF', rollB: 'rollB', spot: 'spotK', air: 'airN', airDir: 'airD'}[f.dk] || '';
  if (f.st === 'down') return prone ? 'downO' : 'downU';
  if (f.st === 'tech') { const side = f.ddx === f.face ? 'F' : 'B'; return f.dk === 'techR' ? 'tech' + side : f.dk === 'riseR' ? 'rise' + side + (prone ? 'O' : '') : f.dk === 'techS' ? 'spring' : prone ? 'pushK' : 'kipK'; }
  if (f.st === 'getup' && f.dk === 'roll') return 'ledgeR';
  if (f.st === 'getup' && f.dk === 'spring') return 'ledgeS';
  if (f.st === 'getup' && f.dk === 'vault') return 'ledgeV';
  return '';
}
// 床に触れる所: [関節, 太さ]
const TOUCH = [['head', .10], ['neck', .07], ['up', .10], ['chest', .10], ['hips', .12], ['shinR', .055], ['shinL', .055], ['footR', .05], ['footL', .05], ['handR', .04], ['handL', .04], ['foreR', .045], ['foreL', .045]];
const V = new THREE.Vector3();
// 体のいちばん低い所の高さ
export function lowest(n, scale = 1) { let m = 99; for (const [k, r] of TOUCH) if (n[k]) { n[k].getWorldPosition(V); m = Math.min(m, V.y - r * scale); } for (const k of ['footR', 'footL']) if (n[k]) { n[k].localToWorld(V.set(0, -.04, .11)); m = Math.min(m, V.y - .01); } return m; }
// 腰と胸のまん中（体の中心）
export function center(n, out) { n.hips.getWorldPosition(out); const t = n.up || n.chest; if (t) { t.getWorldPosition(V); out.lerp(V, .5); } return out; }
