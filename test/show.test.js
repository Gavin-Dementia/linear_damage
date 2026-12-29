// 動畫：每一步畫出來的位置，用另一種算法核對
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const el = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : el(), apply: () => el(), set: () => true });
const ctx = { LM: require('../labmath.js'), LA: require('../linalg.js'), FM: require('../formula.js'), Pencil: {}, document: el(), matchMedia: el(), addEventListener() {}, ResizeObserver: class { observe() {} }, localStorage: {} };
vm.createContext(ctx); for (const f of ['lab-more.js', 'lab-use.js', 'lab-pen.js', 'lab-show3.js', 'lab-show.js', 'lab.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
const { LABS } = ctx.Lab, { parse, show, num } = ctx.LM;

// 只記錄、不畫的筆
let log = [], R = 1; const K = { get R() { return R; }, room(i, fn) { fn(); }, cube() {} };
const rec = (kind, pick) => { K[kind] = (...a) => { log.push({ kind, ...pick(a) }); }; };
rec('seg', ([a, b, o = {}]) => ({ p: [a, b], ...o })); rec('path', ([p, o = {}]) => ({ p, ...o })); rec('dot', ([a, label = '', o = {}]) => ({ p: [a], label, ...o })); rec('arr', ([a, label = '', o = {}]) => ({ p: [a], label, ...o, from: o.from }));
rec('poly', ([p, o = {}]) => ({ p, ...o })); rec('sheet', ([m, o = {}]) => ({ p: [m], m, ...o })); rec('txt', ([label, a]) => ({ p: [a], label })); rec('note', ([label]) => ({ p: [], label })); rec('cross', ([a]) => ({ p: [a] })); rec('fly', ([a, b, e, o = {}]) => ({ p: [a, b], e, ...o }));
const SHOW = ctx.LabShow(K);
const values = (lab, get) => Object.fromEntries(lab.fields.map(f => [f.id, get(f)]));
function make(lab, v, x = {}) { ctx.Lab.state.x = { ...x }; const r = lab.calc(v), s = SHOW[lab.id](r, v, ctx.Lab.state.x, lab.fit(r)); return { r, v, s, at(i, e) { if (i < 0) i += s.steps.length; log = []; R = ctx.LabRange(s, i, e); s.steps[i].draw(e); return log; } }; }
const load = (id, name) => { const lab = LABS.find(l => l.id === id), t = lab.tries.find(t => t.name === name); assert.ok(t, name); return make(lab, values(lab, f => t[f.id].split(' ').map(s => parse(s).value)), t.x); };
const fill = (id, o, x) => { const lab = LABS.find(l => l.id === id); return make(lab, values(lab, f => o[f.id].split(' ').map(s => parse(s).value)), x); };
const near = (a, b, e = 1e-6, why = '') => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${why} ${a} ≠ ${b}`), same = (p, q, e) => { assert.equal(p.length, q.length); p.forEach((x, i) => near(x, q[i], e, `${p} / ${q}`)); };
const dot = (p, q) => p.reduce((s, x, i) => s + x * q[i], 0), len = p => Math.hypot(...p), area = P => Math.abs(P.reduce((s, [x, y], i) => { const [u, w] = P[(i + 1) % P.length]; return s + x * w - u * y; }, 0) / 2), named = (l, n) => l.filter(o => o.name === n), labelled = (l, n) => l.find(o => o.label === n);
const step = (o, re) => { const i = o.s.steps.findIndex(s => re.test(s.say)); assert.ok(i >= 0, String(re)); return i; };

function sound(o, where, wide = 60) {
  assert.ok(o.s.R > 0 && Number.isFinite(o.s.R), where + ' R'); assert.ok(o.s.steps.length);
  o.s.steps.forEach((s, i) => {
    assert.doesNotMatch(s.say, /NaN|undefined|Infinity|null|\[object/, where); assert.ok(s.say.length <= 95, `${where} 第 ${i + 1} 步太長（${s.say.length}）：${s.say}`);
    for (const e of [0, 0.37, 0.8, 1]) for (const d of o.at(i, e)) {
      assert.ok(d.p.flat().every(Number.isFinite), `${where} 第 ${i + 1} 步 ${d.kind} ${JSON.stringify(d.p)}`); assert.doesNotMatch(String(d.label ?? ''), /NaN|undefined|Infinity|null/, where);
      if (d.kind === 'arr' || d.kind === 'dot') assert.ok(Math.max(...d.p.flat().map(Math.abs)) <= R * 1.25 + 1e-9, `${where} 第 ${i + 1} 步 e=${e} ${d.kind}${d.label || ''} 跑到畫面外 ${d.p} R=${R}`);
    }
  });
}
test('十五個實驗都有動畫，現成的數字每一步都畫得出來，不會跑出畫面', () => {
  for (const l of LABS) { assert.ok(SHOW[l.id], l.id); for (const t of l.tries) sound(load(l.id, t.name), `${l.id}／${t.name}`); }
});
test('怪數字也畫得出來', () => {
  let seed = 5; const rnd = n => (seed = seed * 48271 % 2147483647) % n, pool = ['', '0', '0', '1', '-1', '2', '-3', '1/3', '0.1', '1000000', '-1000000', '0.000001', '123.456'], small = ['0', '0', '1', '1', '-1', '2', '-2', '3', '1/2'];
  for (const l of LABS) for (let i = 0; i < 70; i++) {
    const from = i < 4 ? [['0'], ['1'], ['-1000000'], ['0.000001']][i] : i % 2 ? pool : small, v = values(l, f => Array.from({ length: l.points ? 8 : f.rows * f.cols }, () => parse(from[rnd(from.length)]).value));
    if (l.id === 'markov' && i % 2 === 0) { const a = ['0', '1/3', '0.25', '1', '0.999999'], x = parse(a[rnd(5)]).value, y = parse(a[rnd(5)]).value; v.A = [x, y, ctx.LM.sub(ctx.LM.ONE, x), ctx.LM.sub(ctx.LM.ONE, y)]; }
    sound(make(l, v, l.id === 'vs' ? { set: [undefined, 'quad', 'axes'][i % 3] } : {}), `${l.id} ${JSON.stringify(Object.values(v).map(a => a.map(show).join(' ')))}`);
  }
});
test('Gram-Schmidt：第一軸是 a，三條互相垂直，第二軸在 a、b 的平面裡，最後長度 1', () => {
  for (const A of ['1 1 0 1 0 1 0 1 1', '2 1 -1 0 3 1 1 1 4']) {
    const o = fill('gs', { A }), g = o.r.V.map(p => p.map(ctx.LM.val)), l = o.at(-1, 0), w = [1, 2, 3].map(i => labelled(l, `第${'一二三'[i - 1]}軸`).p[0]);
    same(w[0], g[0]); near(dot(w[0], w[1]), 0); near(dot(w[0], w[2]), 0); near(dot(w[1], w[2]), 0);
    const [a, b] = g, n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; near(dot(n, w[1]), 0);
    const u = o.at(-1, 1).filter(d => d.kind === 'arr'); assert.equal(u.length, 3); u.forEach((d, i) => { near(len(d.p[0]), 1); near(dot(d.p[0], w[i]), len(w[i])); });
  }
  const d = load('gs', '相依'); assert.equal(d.at(-1, 1).filter(x => x.kind === 'arr').length, 2); assert.ok(d.s.steps.some(s => /少一條軸/.test(s.say)));
});
test('行列式：畫出來的面積、排的方格數、翻面', () => {
  for (const A of ['2 1 1 3', '0 1 1 0', '0.5 0 0 0.5', '1.5 0 0 1.5', '-1 2 1 1']) {
    const o = fill('det', { A }), D = Math.abs(num(o.r.d)); near(area(o.at(1, 1).find(d => d.kind === 'poly').p), D);
    near(named(o.at(2, 1), 'unit').reduce((s, d) => s + area(d.p), 0), D); const c = o.at(3, 1).filter(d => d.kind === 'poly'); near(area(c[1].p) / area(o.at(3, 0).filter(d => d.kind === 'poly')[1].p), D);
    assert.equal(/翻/.test(o.s.steps[1].say), num(o.r.d) < 0);
  }
  const f = named(load('det', '壓扁').at(2, 1), 'fold'); same(f[0].p[0], f[1].p[0], 1e-9); const g = named(load('det', '壓扁').at(2, 0), 'fold'); assert.ok(Math.hypot(g[0].p[0][0] - g[1].p[0][0], g[0].p[0][1] - g[1].p[0][1]) > 0.5);
});
test('特徵向量：標出來的箭頭整段動畫都在原來的線上，倍數對', () => {
  for (const A of ['2 1 1 2', '1 2 2 4', '1.1 0.3 0.3 0.5', '-2 0 1 3', '1 1 0 1']) {
    const o = fill('eigen', { A, x: '1 0' }), i = step(o, /沒有離開這條線/), at = e => named(o.at(i, e), 'keep').map(d => d.p[0]), s = at(0);
    for (const e of [0.3, 1]) at(e).forEach((p, k) => near(p[0] * s[k][1] - p[1] * s[k][0], 0)); at(1).forEach((p, k) => near(Math.abs(dot(p, s[k])), Math.abs(ctx.LM.val(ctx.LM.diag2(ctx.LabMath.rows(o.v.A, 2)).values[k]))));
  }
  const t = named(load('eigen', '旋轉 90 度').at(1, 0.5), 'fan'); t.forEach((d, i) => { near(len(d.p[0]), 1); near(d.p[0][0] * Math.cos(i * Math.PI / 12) + d.p[0][1] * Math.sin(i * Math.PI / 12), Math.SQRT1_2); });
  assert.match(load('diag', '複數').s.steps.at(-1).say, /大約轉 90 度/);
  assert.ok(load('eigen', '旋轉 90 度').s.steps.some(s => /找不到/.test(s.say)));
});
test('對角化：兩支接起來等於直接乘', () => {
  for (const [A, x] of [['1 2 2 1', '1 0'], ['1 1 1 0', '2 1'], ['2 1 0 -1', '1 3']]) {
    const o = fill('diag', { A, x }), [a, b, c, d] = A.split(' ').map(Number), [p, q] = x.split(' ').map(Number), y = [a * p + b * q, c * p + d * q];
    same(labelled(o.at(3, 1), 'Ax').p[0], y); same(labelled(o.at(4, 1), 'A²x').p[0], [a * y[0] + b * y[1], c * y[0] + d * y[1]]);
  }
  assert.match(load('diag', '不能對角化').s.steps[0].say, /拆不了/); assert.match(load('diag', '複數').s.steps[0].say, /轉動每一支/);
  assert.equal(ctx.LM.dec(90, 0), '90');
});
test('奇異值：三個動作合起來等於直接乘，兩支箭頭每一步都垂直', () => {
  for (const A of ['3 0 4 5', '1 1 0 1', '1 2 2 4', '0 1 1 0', '-2 1 1 3']) {
    const o = fill('svd', { A }), [a, b, c, d] = A.split(' ').map(Number), v = o.r.s.v;
    named(o.at(3, 1), 'v0').concat(named(o.at(3, 1), 'v1')).forEach((z, i) => same(z.p[0], [a * v[i][0] + b * v[i][1], c * v[i][0] + d * v[i][1]]));
    for (let i = 0; i < 4; i++) near(dot(named(o.at(i, 1), 'v0')[0].p[0], named(o.at(i, 1), 'v1')[0].p[0]), 0);
    for (let i = 0; i < 4; i++) { const p = o.at(i, 1).map(d => d.p.flat()).flat(), q = o.at(i + 1, 0).map(d => d.p.flat()).flat(); same(p, q); }
  }
});
test('消去：答案那一點，每塊平板轉動時都碰得到', () => {
  for (const n of ['一個解', '要換列']) { const o = load('elim', n), x = o.r.e.x.map(num); o.s.steps.forEach((_, i) => { for (const e of [0.4, 1]) { const l = o.at(i, e); named(l, 'slab').forEach(d => near(dot(d.m.slice(0, 3), x), d.m[3])); } }); assert.equal(named(o.at(-1, 1), 'slab').length, 3); }
  const none = load('elim', '無解'), many = load('elim', '無限多解'); assert.match(none.s.steps.at(-1).say, /沒有答案/); assert.equal(named(none.at(-2, 1), 'slab').filter(d => d.a > 0).length, 2); assert.equal(named(none.at(-1, 1), 'slab').length, 3);
  const seam = named(none.at(-1, 1), 'seam').map(s => s.p), M = none.r.e.steps[0].M.map(r => r.map(num)); assert.equal(seam.length, 3);
  seam.forEach(([a, b]) => { const on = M.filter(r => Math.abs(dot(r.slice(0, 3), a) - r[3]) < 1e-6 && Math.abs(dot(r.slice(0, 3), b) - r[3]) < 1e-6); assert.equal(on.length, 2); });
  const [p, q] = named(many.at(-1, 1), 'answers')[0].p; for (const z of [p, q]) named(many.at(0, 1), 'slab').forEach(d => near(dot(d.m.slice(0, 3), z), d.m[3]));
});
test('LU：推的過程體積不變，推回去是原來的盒子', () => {
  const vol = l => { const f = named(l, 'side'), o = f[0].p[0], e = [f[0].p[1], f[0].p[3], f[1].p[0]].map(p => p.map((x, i) => x - o[i])); const [a, b, c] = e; return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); };
  for (const A of ['2 1 1 4 3 3 0 1 3', '0 1 1 1 0 1 1 1 0', '1 2 3 4 5 6 7 8 10']) { const o = fill('lu', { A }), v = vol(o.at(0, 1)); near(Math.abs(v), Math.abs(num(o.r.f.det))); o.s.steps.slice(1).forEach((_, i) => { for (const e of [0.3, 1]) near(vol(o.at(i + 1, e)), v, 1e-6); }); same(named(o.at(-1, 1), 'side').flatMap(d => d.p.flat()), named(o.at(0, 1), 'side').flatMap(d => d.p.flat())); }
});
test('行空間：接起來走到 b。走到的點都在範圍裡', () => {
  for (const n of ['一個平面', '整個空間']) { const o = load('space', n), c = named(o.at(-2, 1), 'chain'); same(c.at(-1).p[0], o.r.b); }
  assert.ok(load('space', '一條線').at(-2, 1).some(d => d.kind === 'cross')); assert.match(load('space', '一條線').s.steps.at(-2).say, /無解/);
  const o = load('space', '一個平面'), [a, b] = o.r.a, n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (const e of [0.2, 0.6]) near(dot(n, named(o.at(3, e), 'walk')[0].p[0]), 0);
});
test('零空間：塗黑的點掉到原點，別的不會，三個點疊在一起', () => {
  for (const n of ['一條線', '一個平面']) { const o = load('null', n), l = o.at(1, 1); assert.ok(named(l, 'null').length >= 4); named(l, 'null').forEach(d => near(len(d.p[0]), 0)); named(l, 'rest').forEach(d => assert.ok(len(d.p[0]) > 1e-6)); const s = named(o.at(3, 1), 'same').map(d => d.p[0]); same(s[0], s[1]); same(s[1], s[2]); const t = named(o.at(3, 0), 'same').map(d => d.p[0]); assert.ok(len(t[0].map((x, i) => x - t[1][i])) > 0.1); }
  assert.equal(named(load('null', '只有 0').at(1, 1), 'null').length, 0);
});
test('四個子空間：丟掉的到原點，其他的不重疊，都不會到左零空間', () => {
  for (const n of ['秩 2', '秩 1', '秩 3']) { const o = load('four', n); named(o.at(1, 1), 'nul').forEach(d => near(len(d.p[1]), 0)); const p = named(o.at(2, 1), 'row').map(d => d.p[1]); for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert.ok(len(p[i].map((x, k) => x - p[j][k])) > 1e-6); for (const y of o.r.f.left) p.forEach(q => near(dot(q, y.map(num)), 0)); }
});
test('最小平方：方塊總面積在最後的線最小，等於誤差平方和', () => {
  for (const n of ['四個點', '一個點很遠', '全在線上']) { const o = load('fit', n), sum = (i, e) => named(o.at(i, e), 'box').reduce((s, d) => s + area(d.p), 0), E = num(o.r.f.E); near(sum(2, 1), E); let last = Infinity; for (const e of [0, 0.25, 0.5, 0.75, 1]) { const s = sum(2, e); assert.ok(s < last); last = s; } assert.ok(sum(3, 0.5) > E); near(num(o.r.f.C) + num(o.r.f.D) * named(o.at(4, 1), 'next')[0].p[0][0], named(o.at(4, 1), 'next')[0].p[0][1]); }
  assert.match(load('fit', 't 都一樣').s.steps.at(-1).say, /選不出/);
});
test('馬可夫：一直是 100 個人，停下來的人數跟比例一樣', () => {
  for (const n of ['搬家', '很快', '來回跳']) { const o = load('markov', n); o.s.steps.forEach((_, i) => { for (const e of [0, 0.5, 1]) assert.equal(named(o.at(i, e), 'man').length, 100); }); }
  const o = load('markov', '搬家'), left = named(o.at(-1, 1), 'man').filter(d => d.p[0][0] < 0).length; assert.ok(Math.abs(left - 66.7) < 1); assert.match(o.s.steps.at(-1).say, /停在 67 和 33/); assert.match(load('markov', '不是馬可夫').s.steps.at(-1).say, /人不會憑空/);
});
test('冪法：最後都在同一條線上，或說明為什麼不會', () => {
  for (const n of ['壓到地面', '很慢', '運氣不好']) { const o = load('power', n), v = ctx.LabUse.axis(o.r.A, o.r.ev[0].re); named(o.at(-1, 1), 'dir').forEach(d => assert.ok(Math.abs(dot(d.p[0], v)) > 0.98, n + dot(d.p[0], v))); }
  assert.match(load('power', '不會停').s.steps.at(-1).say, /一直轉/); assert.match(load('power', '來回翻').s.steps.at(-1).say, /跳/);
});
test('正定：球一直在曲面上，停的地方對', () => {
  const ball = (n, e) => { const o = load('pd', n), z = named(o.at(2, e), 'ball')[0].p[0], [a, b, c] = [o.r.a, o.r.b, o.r.c].map(num); near(z[2] - 0.04, 0.95 * (a * z[0] ** 2 + 2 * b * z[0] * z[1] + c * z[1] ** 2) / o.r.max); return z; };
  for (const n of ['碗', '馬鞍', '山谷', '倒過來的碗']) for (const e of [0, 0.3, 0.7, 1]) ball(n, e);
  near(len(ball('碗', 1).slice(0, 2)), 0); assert.ok(Math.hypot(...ball('馬鞍', 1).slice(0, 2)) > 0.9 && ball('馬鞍', 1)[2] < 0); assert.ok(Math.hypot(...ball('山谷', 1).slice(0, 2)) > 0.3); near(ball('山谷', 1)[2], 0.04); assert.ok(ball('倒過來的碗', 1)[2] < ball('倒過來的碗', 0)[2]);
});
test('向量空間：會不會跑出去，跟計算一致', () => {
  for (const n of ['過原點的線', '不過原點的線', '第一象限', '兩條座標軸']) { const o = load('vs', n), { ok } = o.r; assert.equal(o.at(1, 1).some(d => d.kind === 'cross'), !o.r.has(o.r.S)); assert.equal(o.at(2, 1).some(d => d.kind === 'cross'), !o.r.has(o.r.K)); assert.equal(/叫做子空間/.test(o.s.steps.at(-1).say), Object.values(ok).every(Boolean)); if (!Object.values(ok).every(Boolean)) assert.ok(!/：。/.test(o.s.steps.at(-1).say)); }
});
test('時間軸：步驟接得起來，每一步都留時間把字讀完', () => {
  const t = ctx.LabTime([{ say: '一'.repeat(40) }, { say: '短', m: 4 }]); assert.equal(t.at(0).i, 0); assert.equal(t.at(0).e, 0); assert.equal(t.at(t.end(0)).e, 1); assert.equal(t.at(t.end(0)).i, 0); assert.equal(t.at(t.from(1)).i, 1); assert.equal(t.at(t.from(1)).e, 0); assert.equal(t.at(t.total).e, 1); assert.ok(t.from(1) >= 40 * 0.15);
});
