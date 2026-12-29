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

  // 視角矩陣 V：先繞 z 軸轉 yaw，再繞畫面的橫軸仰起 tilt。
  // V 的三列是畫面的右、上、朝向觀眾，寫成空間座標。tilt = 90° 是正上方往下看。
  function view(yaw, tilt) {
    const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(tilt), S = Math.sin(tilt);
    return times([1, 0, 0, 0, S, C, 0, -C, S], [c, -s, 0, s, c, 0, 0, 0, 1]);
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

  const LA = { I, mul, times, lerp, view, rng };
  if (typeof module !== 'undefined') module.exports = LA; else root.LA = LA;
})(this);
