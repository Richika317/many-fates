// 技データ。total: 全体フレーム。hits: 攻撃判定の円（f0〜f1 フレーム目に出る）
// x, y, r はキャラ基準（前が +x、足元が y=0、1000 = 1 ワールド単位）。dmg は 0.1％ 単位
// angle は飛ばす向き（度）。0 が前、90 が真上、180 が後ろ、270 が真下
// kb: 基本の吹っ飛ばし（相手の％に関係なく足される値）、kbg: 相手の％による伸び（100 で等倍）。landLag: 空中攻撃中に着地したときの硬直
// charge: スマッシュのため（from フレーム目で止まり、最大 max フレームためられる）
// cancel: f フレーム目以降に攻撃を押すと to の技へつながる
const h = (f0, f1, x, y, r, dmg, angle, kb, kbg) => ({f0, f1, x, y, r, dmg, angle, kb, kbg});

export const MOVES = {
  // 剣と杖を振る技（弱・横スマッシュ・前後下の空中攻撃など）の発生と長さは、10の試練の振りの動きをそのままの速さで再生したときに合うようにしてある
  // アストラル（大剣）: 重くて判定が長く、一撃が重い。弱攻撃だけは出が速く、空中攻撃は着地の隙が短い
  astral: {
    jab1: {total: 18, hits: [h(4, 6, 1100, 1000, 650, 30, 80, 30, 15)], cancel: {f: 9, to: 'jab2'}},
    jab2: {total: 18, hits: [h(3, 5, 1200, 1000, 700, 30, 76, 30, 15)], cancel: {f: 9, to: 'jab3'}},
    jab3: {total: 30, hits: [h(5, 8, 1400, 1000, 800, 60, 45, 50, 93)]},
    dash: {total: 45, hits: [h(15, 20, 1400, 800, 850, 140, 50, 50, 73)]},
    ftilt: {total: 34, hits: [h(12, 15, 1550, 1000, 900, 135, 38, 40, 70)]},
    utilt: {total: 27, hits: [h(11, 16, 300, 2100, 1000, 125, 86, 56, 42)]},
    dtilt: {total: 20, hits: [h(7, 9, 1400, 300, 650, 80, 76, 52, 28)]},
    getupatk: {total: 54, hits: [h(22, 25, 1300, 500, 800, 90, 45, 60, 40)]},   // 崖上がり攻撃
    fsmash: {total: 64, hits: [h(21, 25, 1700, 1000, 1050, 220, 40, 30, 70)], charge: {from: 9, max: 60}},
    usmash: {total: 56, hits: [h(18, 25, 200, 2300, 1200, 175, 86, 34, 115)], charge: {from: 7, max: 60}},
    dsmash: {total: 56, hits: [h(13, 16, 1450, 300, 780, 140, 32, 36, 74), h(24, 27, -1450, 300, 780, 160, 148, 36, 76)], charge: {from: 6, max: 60}},
    nair: {total: 42, hits: [h(10, 14, 0, 900, 1250, 80, 62, 46, 34), h(15, 22, 0, 900, 1150, 65, 62, 44, 34)], landLag: 6},   // 剣を体の周りに大きく振り回す。出始めの方が強い
    fair: {total: 44, hits: [h(14, 18, 1500, 1000, 1000, 130, 42, 38, 79)], landLag: 10},
    bair: {total: 38, hits: [h(10, 13, -1450, 1000, 900, 140, 145, 38, 88)], landLag: 10},
    uair: {total: 40, hits: [h(13, 22, 0, 2200, 950, 120, 82, 44, 103)], landLag: 7},
    dair: {total: 52, hits: [h(16, 20, 200, -700, 480, 150, 270, 25, 100), h(16, 20, 200, 200, 620, 120, 45, 25, 100)], landLag: 14},   // 先端（下）は真下へ叩き落とし、根元は斜め上へ
    // 必殺技。multi: 判定ごとに別々に当たる（多段）。drag: 当たった相手を自分と同じ速さで連れていく。armor: f0〜f1 の間はひるまない。
    // shoot: f フレーム目に飛び道具を出す。move: f0〜f1 の間、決まった速さで進む（その間は落ちない）。
    // up: 上必殺技（着地するまで 1 回だけ、使うと空中ジャンプも使い切る）。counter: f0〜f1 の間に攻撃されると反撃する
    nspecial: {total: 41, hits: [], shoot: {f: 13, kind: 'grav'}},      // グラビティ・スラッシュ: ゆっくり進む重力波。当たった相手を少し引き寄せる
    sspecial: {total: 47, hits: [], shoot: {f: 15, kind: 'anchor'}, move: {f0: 1, f1: 15, vx: 0, vy: 0}, landLag: 8},    // チェイン・アンカー: 鎖つきの剣を斜め上へ投げる。相手は引き寄せ、台の縁に刺されば巻き取って飛ぶ
    uspecial: {total: 52, multi: true, hits: [{...h(12, 15, 300, 1200, 900, 30, 80, 20, 0), drag: true}, {...h(17, 20, 300, 1200, 900, 30, 80, 20, 0), drag: true}, {...h(22, 25, 300, 1200, 900, 30, 80, 20, 0), drag: true}, h(30, 33, 500, 1300, 1050, 70, 50, 44, 106)],
      move: {f0: 12, f1: 30, vx: 110, vy: 270}, armor: {f0: 12, f1: 19}, up: true, landLag: 18},   // ライジング・ボルテックス: 回りながら斜め上へ。何度も当たり、最後に吹き飛ばす。上がり始めはひるまない
    dspecial: {total: 46, hits: [], armor: {f0: 6, f1: 25}, guard: true},   // アース・ガード: 構えている間は吹き飛ばされず、受けたダメージのぶん次の斬撃が 1 回だけ強くなる
  },
  // エルフィン（杖）: 判定が短く、出が速く、一撃は軽い
  elfin: {
    jab1: {total: 26, hits: [h(10, 11, 900, 1000, 550, 25, 72, 24, 20)], cancel: {f: 16, to: 'jab2'}},
    jab2: {total: 30, hits: [h(14, 15, 950, 1000, 580, 25, 66, 25, 20)], cancel: {f: 20, to: 'jab3'}},
    jab3: {total: 30, hits: [h(10, 12, 1100, 1000, 700, 40, 45, 58, 98)]},
    dash: {total: 34, hits: [h(10, 14, 1000, 800, 700, 75, 60, 48, 65)]},
    ftilt: {total: 25, hits: [h(6, 9, 1200, 1000, 700, 80, 40, 44, 60)]},
    utilt: {total: 22, hits: [h(5, 10, 200, 2000, 800, 65, 88, 50, 32)]},
    dtilt: {total: 17, hits: [h(5, 6, 1100, 300, 550, 55, 80, 46, 24)]},
    getupatk: {total: 54, hits: [h(22, 25, 1200, 500, 750, 80, 45, 58, 40)]},   // 崖上がり攻撃
    fsmash: {total: 50, hits: [h(18, 21, 1350, 1000, 850, 150, 42, 46, 93)], charge: {from: 7, max: 60}},
    usmash: {total: 42, hits: [h(12, 17, 100, 2150, 950, 135, 87, 46, 156)], charge: {from: 6, max: 60}},
    dsmash: {total: 44, hits: [h(12, 14, 1150, 300, 650, 120, 32, 44, 86), h(17, 19, -1150, 300, 650, 120, 148, 44, 98)], charge: {from: 5, max: 60}},
    nair: {total: 32, hits: [h(5, 20, 0, 900, 950, 65, 60, 44, 34)], landLag: 6},
    fair: {total: 30, hits: [h(5, 8, 1150, 1000, 750, 90, 50, 42, 55)], landLag: 7},
    bair: {total: 32, hits: [h(8, 10, -1150, 1000, 750, 100, 140, 42, 121)], landLag: 8},
    uair: {total: 28, hits: [h(5, 9, 0, 2050, 800, 75, 85, 46, 45)], landLag: 6},
    dair: {total: 42, hits: [h(9, 12, 150, -150, 700, 110, 275, 36, 82)], landLag: 13},
    nspecial: {total: 36, hits: [], shoot: {f: 12, kind: 'fire'}},                                             // 小さな火の玉
    sspecial: {total: 44, hits: [], shoot: {f: 16, kind: 'ice'}},                                              // 氷を走らせる
    uspecial: {total: 40, hits: [h(4, 10, 0, 900, 800, 30, 90, 30, 40)], move: {f0: 4, f1: 26, vx: 0, vy: 250}, up: true, landLag: 12},   // 光に包まれて浮上
    dspecial: {total: 42, hits: [], shoot: {f: 14, kind: 'wall'}},                                             // 光の壁を立てる
  },
};

// 飛び道具。vx: 進む速さ、life: 消えるまでのフレーム、r: 大きさ、y: 出る高さ、off: 出る位置（前方）、
// stay: 当たっても消えず、同じ相手には 1 回だけ当たる
// つかみ: 出し方ごとに、f0〜f1 フレーム目に前方 reach までの相手をつかむ。total 空振りの全体フレーム。offset つかんだ相手を置く距離、
// hold つかんでいられる基本フレーム（相手の％ 1％ ごとに +1F）、pummel つかみ攻撃のダメージ、pummelGap その間隔、throwLag 投げたあとの隙
export const GRABS = {stand: {f0: 6, f1: 8, total: 33}, dash: {f0: 9, f1: 11, total: 40}, pivot: {f0: 10, f1: 12, total: 40}, shield: {f0: 10, f1: 12, total: 37}, reach: 1150, offset: 800, hold: 90, pummel: 13, pummelGap: 14, throwLag: 22, releaseLag: 29, immune: 60, clashDmg: 10, mashStick: 8, mashButton: 14};
// 投げ（前・後ろ・上・下）。角度は投げる向きを基準にする。at: 相手が手を離れるフレーム、total: 投げの動き全体
export const THROWS = {
  f: {dmg: 80, angle: 42, kb: 62, kbg: 74, at: 10, total: 34},    // 前: 外へ押し出す
  b: {dmg: 100, angle: 40, kb: 66, kbg: 76, at: 13, total: 40},   // 後ろ: 撃墜用
  u: {dmg: 70, angle: 90, kb: 68, kbg: 50, at: 11, total: 28},    // 上: 真上へ浮かせて追いかける
  d: {dmg: 60, angle: 80, kb: 66, kbg: 28, at: 14, total: 28},    // 下: 近くに浮かせるコンボ用
};
export const PROJ = {
  // angle が 90 を超えるものは、撃った人の方へ引き寄せる向き。tether: 台の縁に届くと、撃った人をそこへ引っぱる
  grav: {vx: 70, vy: 0, life: 80, r: 500, y: 1000, off: 900, dmg: 75, angle: 150, kb: 28, kbg: 50},
  anchor: {vx: 230, vy: 60, life: 18, r: 380, y: 1100, off: 700, dmg: 100, angle: 45, kb: 40, kbg: 88, tether: true},
  fire: {vx: 150, life: 70, r: 380, y: 1000, off: 800, dmg: 55, angle: 55, kb: 28, kbg: 55},
  ice: {vx: 130, life: 55, r: 420, y: 350, off: 800, dmg: 70, angle: 80, kb: 40, kbg: 60},
  wall: {vx: 0, life: 90, r: 750, y: 900, off: 1500, dmg: 60, angle: 60, kb: 45, kbg: 50, stay: true},
};
