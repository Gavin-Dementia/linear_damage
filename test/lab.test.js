// 實驗裡現成的數字：格數要對、算得出來，題目的答案要跟計算一致
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const el = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : el(), apply: () => el(), set: () => true });
const ctx = { LM: require('../labmath.js'), LA: require('../linalg.js'), FM: require('../formula.js'), Pencil: {}, document: el(), matchMedia: el(), addEventListener() {}, ResizeObserver: class { observe() {} }, localStorage: {} };
vm.createContext(ctx); for (const f of ['lab-more.js', 'lab.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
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
  assert.deepEqual(['遊戲的矩陣', '不會停', '來回翻'].map(n => run('power', n).r.w.kind), ['ok', 'complex', 'tie']);
});

/* ---------- 算式：畫面上每個等號，兩邊都算出來比 ---------- */
const FM = ctx.FM, all = [...LABS];
function verify(lab, v, where) {
  const r = lab.calc(v), fit = lab.fit(r); assert.ok(Number.isFinite(fit) && fit > 0, where + ' 的比例');
  assert.doesNotMatch(lab.read(r, v), /NaN|undefined|Infinity|null|\[object/, where);
  let n = 0;
  for (const e of lab.math(r, v)) {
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
