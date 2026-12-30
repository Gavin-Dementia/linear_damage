// 顏色：黑底白底都看得清楚；算式只替 x、y、z 座標的列上色
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const FM = require('../formula.js'), css = fs.readFileSync(path.join(__dirname, '../style.css'), 'utf8');
const lum = h => { const c = (h.length === 4 ? [...h.slice(1)].map(x => x + x) : h.slice(1).match(/../g)).map(x => parseInt(x, 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
test('每支彩色鉛筆跟紙的對比至少 4.5', () => {
  const sets = [...css.matchAll(/\{([^{}]*--paper:[^{}]*)\}/g)].map(m => Object.fromEntries([...m[1].matchAll(/--(\w+): (#\w+)/g)].map(x => [x[1], x[2]]))); assert.equal(sets.length, 3); assert.deepEqual(sets[1], sets[2]);
  for (const s of sets) for (const k of ['x', 'y', 'z', 'v', 'w']) { const [a, b] = [lum(s[k]), lum(s.paper)].sort((p, q) => q - p); assert.ok((a + 0.05) / (b + 0.05) >= 4.5, k + s[k]); }
});
test('算式上色', () => {
  const n = (eq, h) => ['x', 'y', 'z'].map(a => FM.render(eq, h).split(`class="ax-${a}"`).length - 1).join(), M = [[1, 2, 3], [4, 5, 6], [7, 8, 9]], v = [[1], [2], [3]];
  assert.equal(n([M, v], 0), '0,0,0'); assert.equal(n([M, v], 1), '1,1,1'); assert.equal(n([M, v], 2), '4,4,4'); assert.equal(n([[[1, 2, 3]], '=', { det: M }], 2), '0,0,0');
  assert.equal(FM.render([M, v], 2).replace(/ class="ax-."/g, ''), FM.render([M, v]));
});
