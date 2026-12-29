const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../labmath.js');
const Q = s => { const p = L.parse(s); assert.ok(p.ok, s); return p.value; };
const M = rows => rows.map(r => r.map(v => Q(String(v))));
const str = v => v.map(L.show).join(' ');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % (2 * n + 1) - n; };

test('parse：各種寫法', () => {
  for (const [s, v] of [['', 0], ['  ', 0], ['-3', -3], ['−3', -3], ['0.25', 0.25], ['.5', 0.5], ['5.', 5], ['1/4', 0.25], ['-1/-2', 0.5], ['1e3', 1000], ['２．５', 2.5], ['+7', 7], ['-0', 0], ['1000000', 1e6], ['0.000001', 1e-6]]) assert.equal(L.num(Q(s)), v, s);
  for (const s of ['-', '.', 'abc', '1/0', '1/2/3', '1,5', '1e', '1e99', '1e-99', '10000001', '0.0000001', 'NaN', 'Infinity', '<b>', '--1', '9'.repeat(30)]) { const p = L.parse(s); assert.ok(!p.ok && p.why, s); }
  assert.ok(L.same(L.add(Q('0.1'), Q('0.2')), Q('0.3')));
});

test('顯示：分數、小數、負號', () => {
  assert.equal(L.show(Q('1/3')), '1/3'); assert.equal(L.show(Q('-6/4')), '−3/2'); assert.equal(L.show(Q('-0')), '0');
  assert.equal(L.dec(-0.0001, 3), '−1.00×10^−4'); assert.equal(L.dec(2.5), '2.5'); assert.equal(L.dec(100), '100'); assert.equal(L.dec(0), '0'); assert.equal(L.dec(12345678), '1.23×10^7');
});

test('eig2：四種情況', () => {
  const e = a => L.eig2(a.map(v => Q(String(v))));
  let r = e([2, 1, 1, 2]); assert.equal(r.kind, 'two'); assert.deepEqual(r.values, [3, 1]);
  assert.equal(e([0, -1, 1, 0]).kind, 'complex'); near(e([0, -1, 1, 0]).angle, 90); near(e([3, -4, 4, 3]).size, 5);
  assert.equal(e([2, 1, 0, 2]).kind, 'one'); assert.deepEqual(e([2, 1, 0, 2]).vectors[0], [1, 0]);
  assert.equal(e([0, 0, 0, 0]).kind, 'all'); assert.equal(e([5, 0, 0, 5]).kind, 'all');
  r = e([1, 2, 2, 4]); assert.deepEqual(r.values, [5, 0]);
  assert.equal(e(['0.1', '0.3', 0, '0.1']).kind, 'one');           // 小數也不會因誤差誤判
  assert.equal(e([1, '1000000', '-0.000001', 1]).kind, 'complex');
  r = e([0, 1, 1, 0]); assert.equal(r.values[0] + r.values[1], 0);
});

test('eig2：隨機矩陣 Av = λv', () => {
  for (let i = 0; i < 2000; i++) {
    const a = [rnd(9), rnd(9), rnd(9), rnd(9)], r = L.eig2(a.map(v => L.q(v)));
    if (r.kind === 'complex') { near(r.size ** 2, a[0] * a[3] - a[1] * a[2]); continue; }
    r.vectors.forEach(([x, y], k) => { near(Math.hypot(x, y), 1); near(a[0] * x + a[1] * y, r.values[k] * x); near(a[2] * x + a[3] * y, r.values[k] * y); });
  }
});

test('消去：唯一解、無解、無限多解、換列', () => {
  let e = L.eliminate(M([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]]), M([[8, -11, -3]])[0]);
  assert.equal(e.result, 'one'); assert.equal(str(e.x), '2 3 −1');
  e = L.eliminate(M([[0, 1, 1], [1, 0, 1], [1, 1, 0]]), M([[2, 2, 2]])[0]);
  assert.equal(e.steps[1].kind, 'swap'); assert.equal(str(e.x), '1 1 1');
  assert.equal(L.eliminate(M([[1, 2, 3], [2, 4, 6], [1, 1, 1]]), M([[1, 3, 1]])[0]).result, 'none');
  assert.equal(L.eliminate(M([[1, 2, 3], [2, 4, 6], [1, 1, 1]]), M([[1, 2, 1]])[0]).result, 'many');
  assert.equal(L.eliminate(M([[0, 0, 0], [0, 0, 0], [0, 0, 0]]), M([[0, 0, 0]])[0]).rank, 0);
  // 大小差很多也精確
  e = L.eliminate(M([['0.000001', 1, 0], [1, 1, 0], [0, 0, '1000000']]), M([[1, 2, 3]])[0]);
  assert.equal(e.result, 'one'); near(L.num(e.x[0]), 1.000001, 1e-9);
});

test('消去：隨機，解代回去完全相等，零空間乘出 0', () => {
  for (let i = 0; i < 500; i++) {
    const A = [0, 1, 2].map(() => [0, 1, 2].map(() => L.q(rnd(3)))), b = [0, 1, 2].map(() => L.q(rnd(5))), e = L.eliminate(A, b), s = L.space(A);
    if (e.x) A.forEach((r, k) => assert.ok(L.same(L.dot(r, e.x), b[k])));
    for (const st of e.steps) for (const [r, c] of st.pivots) assert.ok(!L.isZero(st.M[r][c]));
    assert.equal(s.rank, e.rank); assert.equal(s.nullspace.length, 3 - s.rank);
    for (const x of s.nullspace) A.forEach(r => assert.ok(L.isZero(L.dot(r, x))));
  }
});

test('最小平方：課本例子、垂直、t 全相同', () => {
  const f = L.fitLine(M([[0, 6], [1, 0], [2, 0]]));
  assert.equal(L.show(f.C), '5'); assert.equal(L.show(f.D), '−3'); assert.equal(str(f.e), '1 −2 1'); assert.ok(f.check.every(L.isZero));
  assert.ok(!L.fitLine(M([[2, 1], [2, 5], [2, 0]])).ok); assert.ok(!L.fitLine(M([[1, 1]])).ok);
  for (let i = 0; i < 200; i++) { const r = L.fitLine([0, 1, 2, 3].map(() => [L.q(rnd(5)), L.q(rnd(5))])); if (r.ok) assert.ok(r.check.every(L.isZero)); }
});

test('eig3：根代回特徵多項式', () => {
  const det = ([a, b, c, d, e, f, g, h, i]) => a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  for (let k = 0; k < 2000; k++) {
    const A = Array.from({ length: 9 }, () => rnd(4)), ev = L.eig3(A);
    near(ev.reduce((s, e) => s + e.re, 0), A[0] + A[4] + A[8], 1e-5);
    for (const e of ev) if (e.im === 0) assert.ok(Math.abs(det(A.map((v, i) => i % 4 ? v : v - e.re))) < 1e-3, `${A} → ${e.re}`);
  }
  assert.deepEqual(L.eig3([5, 0, 0, 0, 5, 0, 0, 0, 5]).map(e => e.re), [5, 5, 5]);
  assert.deepEqual(L.eig3([1e6, 0, 0, 0, 1, 0, 0, 0, 0]).map(e => Math.round(e.re)), [1000000, 1, 0]);
});

test('冪法的判斷', () => {
  const v = a => L.powerVerdict(L.eig3(a)).kind;
  assert.equal(v([2, 0, 0, 0, 1, 0, 0, 0, 0.5]), 'ok'); assert.equal(v([0, -1, 0, 1, 0, 0, 0, 0, 0.5]), 'complex');
  assert.equal(v([1, 0, 0, 0, -1, 0, 0, 0, 0.5]), 'tie'); assert.equal(v([0, 0, 0, 0, 0, 0, 0, 0, 0]), 'zero');
  assert.equal(v([0, 1, 0, 0, 0, 1, 0, 0, 0]), 'zero'); assert.equal(v([2, 1, 0, 0, 2, 0, 0, 0, 1]), 'repeat'); assert.equal(v([0, 1, 0, 0, 0, 1, 1, 0, 0]), 'tie');
});

test('平面切方塊：頂點都在平面上，切不到就是空的', () => {
  assert.equal(L.planePolygon([0, 0, 1], 0, 2).length, 4); assert.equal(L.planePolygon([1, 1, 1], 0, 1).length, 6);
  assert.equal(L.planePolygon([1, 0, 0], 5, 1).length, 0); assert.equal(L.planePolygon([0, 0, 0], 1, 1).length, 0);
  for (const p of L.planePolygon([1, 2, -3], 1.5, 3)) near(p[0] + 2 * p[1] - 3 * p[2], 1.5);
});
