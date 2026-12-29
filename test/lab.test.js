// 實驗裡現成的數字：格數要對、算得出來，題目的答案要跟計算一致
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const el = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : el(), apply: () => el(), set: () => true });
const ctx = { LM: require('../labmath.js'), LA: require('../linalg.js'), FM: require('../formula.js'), Pencil: {}, document: el(), matchMedia: el(), addEventListener() {}, ResizeObserver: class { observe() {} }, localStorage: {} };
vm.createContext(ctx); for (const f of ['lab-more.js', 'lab-use.js', 'lab-pen.js', 'lab-show3.js', 'lab-show.js', 'lab.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
const { LABS } = ctx.Lab, { parse, show } = ctx.LM;
const run = (id, name) => {
  const lab = LABS.find(l => l.id === id), t = lab.tries.find(x => x.name === name), v = {};
  for (const f of lab.fields) v[f.id] = t[f.id].split(' ').map(s => parse(s).value);
  ctx.Lab.state.x = { ...t.x }; const r = lab.calc(v); return { r, v, lab, text: lab.read(r, v) };
};
test('每組數字格數正確，算得出來', () => {
  assert.equal(LABS.length, 15);
  for (const l of LABS) for (const t of l.tries) {
    for (const f of l.fields) { const n = t[f.id].split(' ').length; assert.ok(l.points ? n % 2 === 0 : n === f.rows * f.cols, l.id + t.name); }
    const o = run(l.id, t.name); assert.ok(Number.isFinite(l.fit(o.r)) && l.fit(o.r) > 0); assert.doesNotMatch(o.text, /NaN|undefined|Infinity/);
  }
});
test('答案跟計算一致', () => {
  assert.deepEqual([...run('elim', '一個解').r.e.x].map(show), ['2', '0', '1']);
  assert.deepEqual([...run('elim', '要換列').r.e.x].map(show), ['1', '1', '1']);
  assert.equal(run('elim', '無解').r.e.result, 'none'); assert.equal(run('elim', '無限多解').r.e.result, 'many');
  assert.deepEqual(['一個平面', '一條線', '整個空間'].map(n => run('space', n).r.s.rank), [2, 1, 3]);
  assert.equal(run('space', '一個平面').r.e.result, 'many');
  assert.deepEqual(['一般', '翻面', '壓扁', '旋轉'].map(n => show(run('det', n).r.d)), ['5', '−1', '0', '1']);
  assert.deepEqual(['對稱', '旋轉 90 度', '剪切', '奇異'].map(n => run('eigen', n).r.e.kind), ['two', 'complex', 'one', 'two']);
  const f = run('fit', '一個點很遠').r.f; assert.deepEqual([show(f.C), show(f.D)], ['−8/5', '13/5']); assert.equal(run('fit', 't 都一樣').r.f.ok, false);
  assert.deepEqual(['一般', '費氏數列', '不能對角化', '重根但可以', '複數'].map(n => run('diag', n).r.D.kind), ['two', 'two', 'one', 'all', 'complex']);
  assert.deepEqual(['一條線', '一個平面', '只有 0'].map(n => run('null', n).r.f.nul.length), [1, 2, 0]);
  assert.deepEqual([...run('null', '一條線').r.f.nul[0]].map(show), ['1', '−2', '1']);
  assert.deepEqual(['過原點的線', '不過原點的線', '第一象限', '兩條座標軸'].map(n => Object.values(run('vs', n).r.ok).map(Number).join('')), ['111', '000', '110', '101']);
  assert.deepEqual(['碗', '馬鞍', '山谷', '倒過來的碗'].map(n => run('pd', n).r.d.kind), ['pos', 'mixed', 'semipos', 'neg']);
  assert.deepEqual([...run('markov', '搬家').r.m.limit].map(show), ['6', '3']); assert.equal(run('markov', '不是馬可夫').r.m.ok, false);
  assert.deepEqual([...run('gs', '一般').r.g.w[1]].map(show), ['1/2', '−1/2', '1']); assert.equal(run('gs', '相依').r.g.rank, 2);
  assert.deepEqual(['一般', '不能對角化的', '秩 1', '翻面'].map(n => run('svd', n).r.s.rank), [2, 2, 1, 2]);
  assert.deepEqual(['一般', '要換列', '奇異'].map(n => show(run('lu', n).r.f.det)), ['2', '2', '0']);
  assert.deepEqual(['秩 2', '秩 1', '秩 3'].map(n => run('four', n).r.f.rank), [2, 1, 3]);
  assert.deepEqual(['壓到地面', '不會停', '來回翻'].map(n => run('power', n).r.w.kind), ['ok', 'complex', 'tie']);
});

/* ---------- 算式：畫面上每個等號，兩邊都算出來比 ---------- */
const FM = ctx.FM, all = [...LABS];
function verify(lab, v, where) {
  const r = lab.calc(v), fit = lab.fit(r); assert.ok(Number.isFinite(fit) && fit > 0, where + ' 的比例');
  assert.doesNotMatch(lab.read(r, v), /NaN|undefined|Infinity|null|\[object/, where);
  let n = 0; const use = ctx.LabUse(lab.id, r, v, ctx.Lab.state.x); assert.ok(use.length, where);
  for (const e of [...lab.math(r, v), ...use]) {
    if (typeof e === 'string') { assert.doesNotMatch(e, /NaN|undefined|Infinity|null|\[object|太大/, where); continue; }
    assert.doesNotMatch(FM.render(e), /NaN|undefined|Infinity|null|\[object|太大/, `${where}：${FM.text(e)}`);
    const c = FM.check(e); assert.deepEqual([...c.bad], [], where); n += c.n;
  }
  return { r, n };
}
// 每個實驗的每一步都走一遍：把按鈕當使用者按
function walk(lab, v, where) {
  let n = verify(lab, v, where).n;
  const go = lab.id === 'elim' ? 1 : lab.id === 'gs' ? 1 : ['lu', 'diag', 'markov', 'svd', 'power'].includes(lab.id) ? 0 : -1;
  for (let i = 0; go >= 0 && i < 12; i++) { const r = lab.calc(v); if (lab.acts[go].off?.(r)) break; lab.acts[go].go(r); n += verify(lab, v, `${where} 第 ${i + 1} 步`).n; }
  return n;
}
const parts = (lab, get) => Object.fromEntries(lab.fields.map(f => [f.id, Array.from({ length: lab.points ? 8 : f.rows * f.cols }, (_, i) => parse(get(f.id, i)).value)]));

test('檢查器本身：錯的式子會被抓到', () => {
  const q = ctx.LM.q, m = [[q(1), q(1)], [q(1), q(0)]];
  assert.equal(FM.check([m, [[q(1)], [q(2)]], '=', [[q(3)], [q(1)]]]).bad.length, 0);
  assert.equal(FM.check([m, [[q(1)], [q(2)]], '=', [[q(3)], [q(2)]]]).bad.length, 1);
  assert.equal(FM.check([q(2), '+', q(-3), '=', q(1)]).bad.length, 1); assert.equal(FM.check([q(2), '≠', q(2)]).bad.length, 1);
  assert.equal(FM.text([{ sq: q(2) }, '=', Math.SQRT2]), '√2 ≈ 1.414'); assert.equal(FM.text([q(1, 2), '=', 0.5]), '1/2 = 0.5');
});
test('現成的數字，每一步的算式都成立', () => {
  for (const l of all) for (const t of l.tries) {
    ctx.Lab.state.x = { ...t.x }; const v = {}; for (const f of l.fields) v[f.id] = t[f.id].split(' ').map(s => parse(s).value);
    assert.ok(walk(l, v, `${l.id}／${t.name}`) > 0, `${l.id}／${t.name} 沒有可以比對的等號`);
  }
});
test('怪數字：0、負數、分數、很大、很小、混在一起', () => {
  let seed = 11; const rnd = n => (seed = seed * 48271 % 2147483647) % n;
  const pool = ['', '0', '0', '1', '-1', '2', '-3', '1/3', '-2/7', '0.1', '2.5', '1000000', '-1000000', '0.000001', '-0.000001', '123.456'];
  const small = ['0', '0', '1', '1', '-1', '2', '-2', '3', '1/2'];
  for (const l of all) for (let i = 0; i < 160; i++) {
    const from = i < 4 ? [['0'], ['1'], ['-1000000'], ['0.000001']][i] : i % 2 ? pool : small;
    const v = parts(l, () => from[rnd(from.length)]); if (l.id === 'markov' && i % 2 === 0) { const a = ['0', '1/3', '0.25', '1', '0.999999'], x = parse(a[rnd(5)]).value, y = parse(a[rnd(5)]).value; v.A = [x, y, ctx.LM.sub(ctx.LM.ONE, x), ctx.LM.sub(ctx.LM.ONE, y)]; }
    ctx.Lab.state.x = l.id === 'vs' ? { set: [undefined, 'quad', 'axes'][i % 3] } : {};
    walk(l, v, `${l.id} ${JSON.stringify(Object.values(v).map(a => a.map(show).join(' ')))}`);
  }
});

/* ---------- 作用：文字裡的數字用另一種算法核對 ---------- */
const nums = s => [...s.matchAll(/−?\d+(\.\d+)?(\/\d+)?/g)].map(m => { const [a, b] = m[0].replace('−', '-').split('/'); return a / (b || 1); });
const use = (id, name) => { const o = run(id, name); return { ...o, say: ctx.LabUse(id, o.r, o.v, ctx.Lab.state.x).map(e => typeof e === 'string' ? e : FM.text(e)).join('\n') }; };
const fill = (id, o) => { const lab = LABS.find(l => l.id === id), v = {}; for (const k in o) v[k] = o[k].split(' ').map(s => parse(s).value); ctx.Lab.state.x = {}; const r = lab.calc(v); return { r, v, say: ctx.LabUse(id, r, v, {}).map(e => typeof e === 'string' ? e : FM.text(e)).join('\n') }; };
const near = (a, b, e = 6e-4) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('作用：行列式是面積的倍數，用頂點算出來的面積核對', () => {
  for (const A of ['2 1 1 3', '0 1 1 0', '0.5 0 0 0.5', '1/3 2 -4 0.7', '-3 1 2 2']) {
    const [a, b, c, d] = A.split(' ').map(s => ctx.LM.num(parse(s).value)), P = [[0, 0], [a, c], [a + b, c + d], [b, d]];
    const area = P.reduce((s, [x, y], i) => { const [u, w] = P[(i + 1) % 4]; return s + x * w - u * y; }, 0) / 2, { say } = fill('det', { A });
    near(nums(say)[0], Math.abs(area)); assert.equal(say.startsWith('翻面'), area < 0); near(nums(say.split('\n')[2]).at(-1), Math.hypot(b, d));
  }
  const s = use('det', '一般').say; assert.match(s, /面積變成 5 倍/); assert.match(s, /不是每個長度都乘 5/); assert.match(s, /= 125$/m); assert.match(s, /體積/);
  assert.match(use('det', '翻面').say, /^翻面，面積變成 1 倍/); assert.match(use('det', '壓扁').say, /^壓扁，回不去/); assert.match(fill('det', { A: '0 0 0 0' }).say, /^壓成一點，回不去/);
});
test('作用：特徵值的倍數和正負', () => {
  const s = use('eigen', '對稱').say; assert.match(s, /\(1, 1\) 方向的向量，乘 A 之後長度變成 3 倍，方向不變/); assert.match(s, /\(1, −1\) 方向的向量，乘 A 之後不變/);
  assert.match(use('eigen', '奇異').say, /\(2, −1\) 方向的向量，乘 A 之後變成 0/); assert.match(use('eigen', '旋轉 90 度').say, /每個向量都會轉/); assert.match(use('eigen', '剪切').say, /只有這條線/);
  assert.match(fill('eigen', { A: '-2 0 0 0.5', x: '1 0' }).say, /長度變成 2 倍，方向相反/); assert.match(fill('eigen', { A: '0.5 0 0 0.2', x: '1 0' }).say, /每個向量都會縮到 0/);
});
test('作用：預測、比例、次方、步數', () => {
  const f = use('fit', '一個點很遠'); assert.match(f.say, /t 每加 1，線上的 b 加 13\/5/); assert.match(f.say, /= 57\/5$/m); near(Math.sqrt([1.6, 0, -1.6, -3.2, 3.2].reduce((s, x) => s + x * x, 0) / 5), nums(f.say.split('\n').at(-1))[0]);
  assert.match(use('fit', 't 都一樣').say, /不能預測/);
  // 真的走很多步，看停在哪、第幾步差距小於 1%
  for (const A of [[0.9, 0.2, 0.1, 0.8], [0.3, 0.5, 0.7, 0.5]]) { let p = 1, n = 0, q = 1; for (let i = 0; i < 500; i++) p = A[0] * p + A[1] * (1 - p); while (Math.abs(q - p) >= 0.01 * (1 - p)) { q = A[0] * q + A[1] * (1 - q); n++; } const s = fill('markov', { A: A.join(' '), u: '1 0' }).say; near(nums(s)[0], p * 100, 1e-3); assert.match(s, new RegExp(`走 ${n} 步`)); }
  assert.match(use('markov', '來回跳').say, /不會停/); assert.match(use('markov', '不是馬可夫').say, /第 1 格的人，走一步變成 1.2 倍/);
  const { big } = ctx.LabUse; assert.equal(big(3, 100), '約 5.15×10⁴⁷'); assert.equal(big(-1, 100), '1'); assert.equal(big(0, 100), '0'); assert.equal(big(1e6, 100), '約 1.00×10⁶⁰⁰'); assert.equal(big(0.5, 100), '約 7.89×10⁻³¹');
});
test('作用：冪法的方向和次數，跟真的乘出來的一樣', () => {
  for (const name of ['壓到地面', '很慢', '運氣不好']) {
    const { r, say } = use('power', name), A = r.A; let x = [0.3, 0.5, 0.7]; for (let i = 0; i < 400; i++) { x = ctx.LA.mul(A, ...x); const L = Math.hypot(...x); x = x.map(a => a / L); }
    const v = nums(say).slice(0, 0).concat([...ctx.LabUse.axis(A, r.ev[0].re)]); near(Math.abs(v[0] * x[0] + v[1] * x[1] + v[2] * x[2]), 1, 1e-9); assert.match(say, new RegExp(`乘 ${Math.ceil(Math.log(0.01) / Math.log(r.w.ratio))} 次`));
  }
});
test('作用：奇異值和正定的最大最小，用一圈方向核對', () => {
  const ring = [...Array(7200)].map((_, i) => [Math.cos(i * Math.PI / 3600), Math.sin(i * Math.PI / 3600)]);
  for (const A of ['3 0 4 5', '1 1 0 1', '1 2 2 4', '-2 0.5 1 3']) { const [a, b, c, d] = A.split(' ').map(Number), L = ring.map(([x, y]) => Math.hypot(a * x + b * y, c * x + d * y)), n = nums(fill('svd', { A }).say.split('\n')[0]); near(n[1], Math.max(...L), 1e-3); near(n[2], Math.min(...L), 2e-3); }
  assert.match(use('svd', '一般').say, /平方和的 90%/);
  for (const S of ['2 1 2', '3 1 1', '-2 0 -1', '1 2 1']) { const [a, b, c] = S.split(' ').map(Number), H = ring.map(([x, y]) => a * x * x + 2 * b * x * y + c * y * y), t = fill('pd', { S, x: '1 1' }).say, h = [...t.matchAll(/高度是? ?(?:約 )?(−?[\d./]+)/g)].map(m => nums(m[1])[0]).sort((p, q) => p - q); near(h[0], Math.min(...H), 1e-3); near(h.at(-1), Math.max(...H), 1e-3); }
  assert.match(use('pd', '山谷').say, /沿 \(1, −1\) 的方向走，高度一直是 0/);
});
