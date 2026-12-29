const test = require('node:test');
const assert = require('node:assert/strict');
const { play } = require('./bot.js');

test('平衡：看懂線的機器人勝率明顯較高，站著不動一定輸', () => {
  const win = k => Array.from({ length: 12 }, (_, i) => play(i + 1, k)).filter(r => r.state === 'win').length;
  assert.equal(win('idle'), 0);
  const a = win('knows'), b = win('ignorant');
  assert.ok(a >= b + 4, `knows ${a}, ignorant ${b}`);
});
