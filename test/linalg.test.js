const test = require('node:test');
const assert = require('node:assert/strict');
const LA = require('../linalg.js');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('times：(AB)x = A(Bx)', () => {
  const A = [1, 2, 3, 4, 5, 6, 7, 8, 10], B = [0, 1, 0, -1, 0, 2, 0.5, 0, 1], x = [0.3, -0.7, 0.2];
  LA.mul(LA.times(A, B), ...x).forEach((v, i) => near(v, LA.mul(A, ...LA.mul(B, ...x))[i]));
});

test('view：V 是旋轉矩陣，長度不變；正上方往下看時看不到高度', () => {
  for (const [yaw, tilt] of [[0, 0.87], [1.3, 0.5], [-4, 1.5]]) {
    const V = LA.view(yaw, tilt), T = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => V[i]);
    LA.times(V, T).forEach((v, i) => near(v, LA.I[i]));
    near(Math.hypot(...LA.mul(V, 0.3, -0.8, 0.5)), Math.hypot(0.3, -0.8, 0.5));
  }
  const top = LA.mul(LA.view(0, Math.PI / 2), 0.2, 0.4, 0.9);
  near(top[0], 0.2); near(top[1], 0.4); near(top[2], 0.9);
});
