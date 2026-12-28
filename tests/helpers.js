// テスト用の補助。製品コードからは使わない
import {newFighter, stepMovement} from '../js/sim/fighter.js';
import {STAGES} from '../js/sim/stage.js';
export const altar = STAGES.altar;
export const spawn = (char = 'astral', x = 0, y = 0) => newFighter(0, char, {x, y}, 3);
// inp を n フレーム押し続ける。prev は直前の入力
export function run(f, n, inp, stage = altar) { for (let i = 0; i < n; i++) { stepMovement(f, inp, f.lastInp, stage); f.lastInp = inp; } return f; }
// 種つきの擬似乱数（テストの入力列を毎回同じにする）
export function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s; }; }
