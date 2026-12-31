// 固定刻みのループ。描画の速さに関係なく、対戦の計算を毎秒 60 回進める
export const FRAME_MS = 1000 / 60;
const BEHIND = 60;   // 裏に回っている間は、ブラウザが 1 秒に 1 回しか動かしてくれないことがある。1 回で 1 秒ぶんまで取り戻す
const MAX_STEPS = 5;   // 1 回の描画で進める上限（タブを裏から戻したときに何百フレームも進めない）

// 経過時間と持ち越しから、今回進めるフレーム数と次への持ち越しを決める
export function framesToRun(elapsedMs, carryMs, max = MAX_STEPS) {
  const total = elapsedMs + carryMs, n = Math.floor(total / FRAME_MS);
  if (n > max) return {n: max, carry: 0};
  return {n, carry: total - n * FRAME_MS};
}

export function makeLoop({stepFn, renderFn, now}) {
  let last = null, carry = 0;
  return {
    tick() {
      const t = now(), elapsed = last === null ? 0 : t - last; last = t;
      const r = framesToRun(elapsed, carry); carry = r.carry;
      for (let i = 0; i < r.n; i++) stepFn();
      renderFn(elapsed / 1000, carry / FRAME_MS);
    },
    // 描かずに計算だけ進める（通信対戦で、タブが裏に回っている間）
    run() { const t = now(), elapsed = last === null ? 0 : t - last; last = t; const r = framesToRun(elapsed, carry, BEHIND); carry = r.carry; for (let i = 0; i < r.n; i++) stepFn(); },
    reset() { last = null; carry = 0; },
  };
}
