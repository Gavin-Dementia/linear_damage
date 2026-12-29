// 三維線性代數。矩陣用九個數，一列一列寫：[a11, a12, a13, a21, ...]。
(function (root) {
  'use strict';
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mul = (A, x, y, z) => [
    A[0] * x + A[1] * y + A[2] * z,
    A[3] * x + A[4] * y + A[5] * z,
    A[6] * x + A[7] * y + A[8] * z,
  ];
  // 矩陣乘矩陣：先做 B 再做 A
  const times = (A, B) => {
    const c = [0, 1, 2].map(j => mul(A, B[j], B[j + 3], B[j + 6]));
    return [0, 1, 2].flatMap(i => c.map(v => v[i]));
  };
  const lerp = (A, B, s) => A.map((a, i) => a + (B[i] - a) * s);
  const cross = (p, q) => p[0] * q[1] - p[1] * q[0];

  // 地面上的點，到「過原點、方向為單位向量 u 的直線」的水平距離
  const lineDist = (x, y, u) => Math.abs(x * u[1] - y * u[0]);

  // 2×2 矩陣 | a b ; c d | 的特徵值與單位特徵向量，按 |λ| 由大到小。
  // 沒有兩個相異實根時回傳 null。
  function eig2([a, b, c, d]) {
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

  // 第三列是 (0, 0, g) 的矩陣：地面 z = 0 乘完還是地面。
  // 前兩個特徵向量躺在地面上，由左上 2×2 決定；第三個指向空中，特徵值是 g。
  function eig(A) {
    const [a, b, e, c, d, f, , , g] = A, flat = eig2([a, b, c, d]);
    if (!flat) return null;
    const det = (a - g) * (d - g) - b * c;
    if (Math.abs(det) < 1e-9) return null;                 // g 跟地面的特徵值重複
    // 解 (B - gI)p = -(e, f)，v₃ = (p, 1)
    const px = (-e * (d - g) + f * b) / det, py = (-f * (a - g) + e * c) / det, n = Math.hypot(px, py, 1);
    return [...flat.map(k => ({ value: k.value, vector: [...k.vector, 0] })), { value: g, vector: [px / n, py / n, 1 / n] }];
  }

  // 視角矩陣 V：先繞 z 軸轉 yaw，再繞畫面的橫軸仰起 tilt。
  // V 的三列是畫面的右、上、朝向觀眾，寫成場地座標。tilt = 90° 是正上方往下看。
  function view(yaw, tilt) {
    const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(tilt), S = Math.sin(tilt);
    return times([1, 0, 0, 0, S, C, 0, -C, S], [c, -s, 0, s, c, 0, 0, 0, 1]);
  }
  // 反過來：畫面上往右 x、往上 y，在地面上是往哪走。不管怎麼轉，按上就是往畫面上方
  const toGround = (V, x, y) => [x * V[0] - y * V[1], x * V[1] + y * V[0]];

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
  // signs = [λ₁ 的正負, λ₂ 的正負]。λ₃ 一定是正的，子彈才不會鑽到地下。
  function bossMatrix(rand, signs) {
    const pick = n => (Math.floor(rand() * (2 * n + 1)) - n) / 10;
    for (;;) {
      const [a, b, c, d] = [pick(15), pick(15), pick(15), pick(15)];
      if (Math.abs(b) + Math.abs(c) < 0.3) continue;       // 太接近對角，線就是座標軸
      const k = eig2([a, b, c, d]);
      if (!k) continue;
      const [p, q] = k, big = Math.abs(p.value), small = Math.abs(q.value);
      if (Math.sign(p.value) !== signs[0] || Math.sign(q.value) !== signs[1]) continue;
      if (big < 1.12 || big > 1.3 || small < 0.25 || small > 0.5) continue;
      if (Math.abs(cross(p.vector, q.vector)) < 0.75) continue; // 兩方向太近，剪切過猛
      const e = pick(4), f = pick(4), g = 0.3 + Math.floor(rand() * 3) / 10;
      if (Math.abs(e) + Math.abs(f) < 0.2) continue;       // 子彈要斜著落，不要垂直落
      if (Math.abs(q.value - g) < 0.05) continue;          // 三個特徵值都不同
      const A = [a, b, e, c, d, f, 0, 0, g];
      if (eig(A)[2].vector[2] < 0.6) continue;             // v₃ 太貼近地面，子彈要乘很多次才擠得攏
      return A;
    }
  }

  const LA = { I, mul, times, lerp, cross, lineDist, eig, view, toGround, rng, bossMatrix };
  if (typeof module !== 'undefined') module.exports = LA; else root.LA = LA;
})(this);
