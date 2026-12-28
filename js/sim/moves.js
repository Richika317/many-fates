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
    jab1: {total: 22, hits: [h(4, 6, 1100, 1000, 650, 30, 70, 25, 20)], cancel: {f: 9, to: 'jab2'}},
    jab2: {total: 22, hits: [h(3, 5, 1200, 1000, 700, 30, 65, 26, 20)], cancel: {f: 9, to: 'jab3'}},
    jab3: {total: 32, hits: [h(5, 8, 1400, 1000, 800, 60, 42, 62, 100)]},
    dash: {total: 38, hits: [h(8, 14, 1300, 800, 800, 90, 55, 52, 70)]},
    ftilt: {total: 32, hits: [h(8, 11, 1500, 1000, 850, 95, 38, 42, 85)]},
    utilt: {total: 30, hits: [h(7, 12, 300, 2100, 900, 80, 88, 48, 80)]},
    dtilt: {total: 24, hits: [h(6, 8, 1400, 300, 650, 70, 75, 38, 60)]},
    fsmash: {total: 54, hits: [h(19, 23, 1700, 1000, 1000, 170, 40, 48, 108)], charge: {from: 8, max: 60}},
    usmash: {total: 48, hits: [h(14, 20, 200, 2300, 1100, 150, 88, 50, 102)], charge: {from: 6, max: 60}},
    dsmash: {total: 52, hits: [h(14, 17, 1400, 300, 750, 140, 30, 46, 95), h(20, 23, -1400, 300, 750, 140, 150, 46, 95)], charge: {from: 6, max: 60}},
    nair: {total: 46, hits: [h(10, 14, 0, 900, 1250, 75, 50, 40, 78), h(15, 22, 0, 900, 1150, 60, 50, 32, 70)], landLag: 8},   // 大剣を体の周りに大きく振り回す。出始めの方が強い
    fair: {total: 46, hits: [h(14, 18, 1500, 1000, 1000, 115, 42, 44, 94)], landLag: 14},
    bair: {total: 38, hits: [h(10, 13, -1450, 1000, 900, 130, 138, 46, 98)], landLag: 11},
    uair: {total: 40, hits: [h(8, 20, 0, 2200, 950, 95, 85, 44, 88)], landLag: 9},
    dair: {total: 48, hits: [h(12, 16, 200, -300, 800, 140, 280, 40, 88)], landLag: 14},
    // 必殺技。shoot: f フレーム目に飛び道具を出す。move: f0〜f1 の間、決まった速さで進む（その間は落ちない）。
    // up: 上必殺技（着地するまで 1 回だけ、使うと空中ジャンプも使い切る）。counter: f0〜f1 の間に攻撃されると反撃する
    nspecial: {total: 40, hits: [], shoot: {f: 14, kind: 'beam'}},                                             // 剣気を飛ばす
    sspecial: {total: 46, hits: [h(12, 22, 900, 900, 800, 90, 40, 45, 80)], move: {f0: 10, f1: 22, vx: 230, vy: 0}},   // 突進斬り
    uspecial: {total: 44, hits: [h(6, 20, 400, 1400, 900, 70, 80, 50, 70)], move: {f0: 5, f1: 20, vx: 40, vy: 300}, up: true, landLag: 14},   // 斬り上げて上昇
    dspecial: {total: 56, hits: [], counter: {f0: 9, f1: 30}},                                                 // 盾を構えて反撃
  },
  // エルフィン（杖）: 判定が短く、出が速く、一撃は軽い
  elfin: {
    jab1: {total: 26, hits: [h(10, 11, 900, 1000, 550, 25, 72, 24, 20)], cancel: {f: 16, to: 'jab2'}},
    jab2: {total: 30, hits: [h(14, 15, 950, 1000, 580, 25, 66, 25, 20)], cancel: {f: 20, to: 'jab3'}},
    jab3: {total: 30, hits: [h(10, 12, 1100, 1000, 700, 40, 45, 58, 98)]},
    dash: {total: 34, hits: [h(10, 14, 1000, 800, 700, 75, 60, 48, 65)]},
    ftilt: {total: 27, hits: [h(6, 9, 1200, 1000, 700, 80, 36, 40, 84)]},
    utilt: {total: 26, hits: [h(5, 10, 200, 2000, 800, 65, 86, 44, 78)]},
    dtilt: {total: 20, hits: [h(5, 6, 1100, 300, 550, 55, 78, 34, 55)]},
    fsmash: {total: 52, hits: [h(18, 21, 1350, 1000, 850, 150, 42, 46, 104)], charge: {from: 7, max: 60}},
    usmash: {total: 44, hits: [h(12, 17, 100, 2150, 950, 135, 87, 48, 100)], charge: {from: 6, max: 60}},
    dsmash: {total: 46, hits: [h(12, 14, 1150, 300, 650, 120, 32, 44, 92), h(17, 19, -1150, 300, 650, 120, 148, 44, 92)], charge: {from: 5, max: 60}},
    nair: {total: 34, hits: [h(5, 20, 0, 900, 950, 65, 52, 36, 66)], landLag: 7},
    fair: {total: 30, hits: [h(5, 8, 1150, 1000, 750, 90, 44, 40, 88)], landLag: 9},
    bair: {total: 32, hits: [h(8, 10, -1150, 1000, 750, 100, 140, 41, 92)], landLag: 9},
    uair: {total: 30, hits: [h(5, 9, 0, 2050, 800, 75, 84, 40, 82)], landLag: 7},
    dair: {total: 42, hits: [h(9, 12, 150, -150, 700, 110, 275, 36, 82)], landLag: 13},
    nspecial: {total: 36, hits: [], shoot: {f: 12, kind: 'fire'}},                                             // 小さな火の玉
    sspecial: {total: 44, hits: [], shoot: {f: 16, kind: 'ice'}},                                              // 氷を走らせる
    uspecial: {total: 40, hits: [h(4, 10, 0, 900, 800, 30, 90, 30, 40)], move: {f0: 4, f1: 26, vx: 0, vy: 250}, up: true, landLag: 12},   // 光に包まれて浮上
    dspecial: {total: 42, hits: [], shoot: {f: 14, kind: 'wall'}},                                             // 光の壁を立てる
  },
};

// 飛び道具。vx: 進む速さ、life: 消えるまでのフレーム、r: 大きさ、y: 出る高さ、off: 出る位置（前方）、
// stay: 当たっても消えず、同じ相手には 1 回だけ当たる
export const PROJ = {
  beam: {vx: 240, life: 22, r: 450, y: 1000, off: 900, dmg: 60, angle: 50, kb: 30, kbg: 60},
  fire: {vx: 150, life: 70, r: 380, y: 1000, off: 800, dmg: 55, angle: 55, kb: 28, kbg: 55},
  ice: {vx: 130, life: 55, r: 420, y: 350, off: 800, dmg: 70, angle: 80, kb: 40, kbg: 60},
  wall: {vx: 0, life: 90, r: 750, y: 900, off: 1500, dmg: 60, angle: 60, kb: 45, kbg: 50, stay: true},
};
