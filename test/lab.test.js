// 實驗裡現成的數字：格數要對、算得出來，題目的答案要跟計算一致
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const el = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : el(), apply: () => el(), set: () => true });
const ctx = { LM: require('../labmath.js'), LA: require('../linalg.js'), Pencil: {}, document: el(), matchMedia: el(), addEventListener() {}, ResizeObserver: class { observe() {} }, localStorage: {} };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '../lab.js'), 'utf8'), ctx);
const { LABS } = ctx.Lab, { parse, show } = ctx.LM;
const run = (id, name) => {
  const lab = LABS.find(l => l.id === id), t = lab.tries.find(x => x.name === name), v = {};
  for (const f of lab.fields) v[f.id] = t[f.id].split(' ').map(s => parse(s).value);
  ctx.Lab.state.x = {}; const r = lab.calc(v); return { r, v, lab, text: lab.read(r, v) };
};
test('每組數字格數正確，算得出來', () => {
  assert.equal(LABS.length, 6);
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
  assert.deepEqual(['遊戲的矩陣', '不會停', '來回翻'].map(n => run('power', n).r.w.kind), ['ok', 'complex', 'tie']);
});
