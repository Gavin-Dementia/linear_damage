// 三條軸的顏色在黑底白底都看得清楚
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '../style.css'), 'utf8');
const lum = h => { const c = (h.length === 4 ? [...h.slice(1)].map(x => x + x) : h.slice(1).match(/../g)).map(x => parseInt(x, 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
test('軸的顏色跟紙的對比至少 4.5', () => {
  const sets = [...css.matchAll(/\{([^{}]*--paper:[^{}]*)\}/g)].map(m => Object.fromEntries([...m[1].matchAll(/--(\w+): (#\w+)/g)].map(x => [x[1], x[2]]))); assert.equal(sets.length, 3); assert.deepEqual(sets[1], sets[2]);
  for (const s of sets) for (const k of ['x', 'y', 'z']) { const [a, b] = [lum(s[k]), lum(s.paper)].sort((p, q) => q - p); assert.ok((a + 0.05) / (b + 0.05) >= 4.5, k + s[k]); }
});
