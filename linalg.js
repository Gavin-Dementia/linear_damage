// 二維線性代數。矩陣寫成 [a, b, c, d]，代表 | a b |
//                                          | c d |
(function (root) {
  'use strict';
  const I = [1, 0, 0, 1];
  const mul = (A, x, y) => [A[0] * x + A[1] * y, A[2] * x + A[3] * y];
  const lerp = (A, B, s) => A.map((a, i) => a + (B[i] - a) * s);
  const cross = (p, q) => p[0] * q[1] - p[1] * q[0];

  // 點到「過原點、方向為單位向量 u 的直線」的距離
  const lineDist = (x, y, u) => Math.abs(x * u[1] - y * u[0]);

  // 解特徵值與單位特徵向量，按 |λ| 由大到小。沒有兩個相異實根時回傳 null。
  function eig(A) {
    const [a, b, c, d] = A;
    const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
    if (disc < 1e-9) return null;
    const r = Math.sqrt(disc);
    return [(tr + r) / 2, (tr - r) / 2]
      .sort((p, q) => Math.abs(q) - Math.abs(p))
      .map(value => {
        // (A - λI)v = 0 的兩列都能給出 v，取較長的那個，避免除以接近 0 的數
        const p = [b, value - a], q = [value - d, c];
        const v = Math.hypot(...p) > Math.hypot(...q) ? p : q;
        const n = Math.hypot(...v) * (v[0] < 0 || (v[0] === 0 && v[1] < 0) ? -1 : 1);
        return { value, vector: [v[0] / n, v[1] / n] };
      });
  }

  // 可重現的亂數（mulberry32）
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 抽一個 BOSS 用的矩陣。元素都是一位小數，所以畫面上寫的就是實際用的。
  // signs = [λ₁ 的正負, λ₂ 的正負]
  function bossMatrix(rand, signs) {
    for (;;) {
      const A = [0, 0, 0, 0].map(() => (Math.floor(rand() * 31) - 15) / 10);
      if (Math.abs(A[1]) + Math.abs(A[2]) < 0.3) continue;   // 太接近對角，線就是座標軸
      const e = eig(A);
      if (!e) continue;
      const [p, q] = e, big = Math.abs(p.value), small = Math.abs(q.value);
      if (Math.sign(p.value) !== signs[0] || Math.sign(q.value) !== signs[1]) continue;
      if (big < 1.12 || big > 1.3 || small < 0.25 || small > 0.5) continue;
      if (Math.abs(cross(p.vector, q.vector)) < 0.75) continue; // 兩方向太近，剪切過猛
      return A;
    }
  }

  const LA = { I, mul, lerp, cross, lineDist, eig, rng, bossMatrix };
  if (typeof module !== 'undefined') module.exports = LA; else root.LA = LA;
})(this);
