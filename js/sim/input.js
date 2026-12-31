// 1 フレーム分の入力を 1 つの整数に詰める。通信でもこの整数だけを送る
export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8, ATTACK = 16, SPECIAL = 32, JUMP = 64, SHIELD = 128, GRAB = 256;
export const C_LEFT = 512, C_RIGHT = 1024, C_UP = 2048, C_DOWN = 4096;   // スマッシュ方向
export const CTILT = 16384;   // スマッシュ方向の入力を、スマッシュではなく強攻撃として扱う（操作設定で選ぶ）
export const LV1 = 32768, LV2 = 65536;   // 横の倒し具合: どちらも無ければいっぱい(3)、LV2 で中(2)、LV1 で小(1)
export const RUN = 8192;   // 方向をはじいた/二度押しした（地上ならダッシュ）。判定は操作側が行う
export const SOFT = 131072;   // スティックをはじかずに、ゆっくり倒している（ガード中は回避にならず、盾が傾く）。判定は操作側が行う
export const QUIT = 262144;   // 試合から抜けた（通信対戦で、部屋を出た人・通信が切れた人）
const axis = (i, neg, pos) => (i & pos ? 1 : 0) - (i & neg ? 1 : 0);    // 両方押すと打ち消して 0
export function pack(o) {
  return (o.x < 0 ? LEFT : 0) | (o.x > 0 ? RIGHT : 0) | (o.y > 0 ? UP : 0) | (o.y < 0 ? DOWN : 0)
    | (o.attack ? ATTACK : 0) | (o.special ? SPECIAL : 0) | (o.jump ? JUMP : 0) | (o.shield ? SHIELD : 0) | (o.grab ? GRAB : 0)
    | (o.cx < 0 ? C_LEFT : 0) | (o.cx > 0 ? C_RIGHT : 0) | (o.cy > 0 ? C_UP : 0) | (o.cy < 0 ? C_DOWN : 0) | (o.run ? RUN : 0) | (o.ctilt ? CTILT : 0) | (o.lv === 1 ? LV1 : o.lv === 2 ? LV2 : 0) | (o.soft ? SOFT : 0);
}
export function unpack(i) {
  return {x: axis(i, LEFT, RIGHT), y: axis(i, DOWN, UP), attack: !!(i & ATTACK), special: !!(i & SPECIAL), jump: !!(i & JUMP),
    shield: !!(i & SHIELD), grab: !!(i & GRAB), cx: axis(i, C_LEFT, C_RIGHT), cy: axis(i, C_DOWN, C_UP), run: !!(i & RUN), ctilt: !!(i & CTILT), lv: i & LV1 ? 1 : i & LV2 ? 2 : 3, soft: !!(i & SOFT)};
}
// 今のフレームで押された瞬間か
export const pressed = (now, prev, bit) => (now & bit) !== 0 && (prev & bit) === 0;
