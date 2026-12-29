const test = require('node:test');
const assert = require('node:assert/strict');
const LA = require('../linalg.js');
const { Game, PHASES, UPGRADES } = require('../engine.js');
const { play } = require('./bot.js');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('eig：Av = λv，按絕對值排序，無實根時回傳 null', () => {
  for (const A of [[2, 1, 1, 2], [1, 0, 0, -3], [0.5, 1, 0, 1.2], [0.5, 0, 1, 1.2]]) {
    const e = LA.eig(A);
    assert.ok(Math.abs(e[0].value) > Math.abs(e[1].value));
    for (const { value, vector: [x, y] } of e) {
      const [p, q] = LA.mul(A, x, y);
      near(p, value * x); near(q, value * y); near(Math.hypot(x, y), 1);
    }
  }
  assert.equal(LA.eig([0, -1, 1, 0]), null);
});

test('bossMatrix：四種正負都抽得到，特徵值在範圍內，連乘後擠到主特徵向量', () => {
  for (const signs of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let s = 0; s < 100; s++) {
    const A = LA.bossMatrix(LA.rng(s), signs), [p, q] = LA.eig(A);
    assert.deepEqual([Math.sign(p.value), Math.sign(q.value)], signs);
    assert.ok(A.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9));
    assert.ok(Math.abs(q.value) <= 0.5 && Math.abs(p.value) >= 1.12);
    let v = [p.vector[0] + q.vector[0], p.vector[1] + q.vector[1]]; // 兩個方向都有分量
    for (let i = 0; i < 40; i++) { v = LA.mul(A, ...v); const n = Math.hypot(...v); v = v.map(c => c / n); }
    assert.ok(LA.lineDist(...v, p.vector) < 1e-6);
  }
});

const until = (g, kind) => { for (let i = 0; g.step_ !== kind && i < 5000; i++) { g.inv = 9; g.update(1 / 120); } };

test('BOSS 出招：子彈正好落在 Ax', () => {
  const g = new Game(5); g.bossHp = 1e9;
  until(g, 'cast');
  const b = g.bullets.map(b => [b, LA.mul(g.A, b.qx, b.qy)]);
  until(g, 'gap');
  assert.ok(b.length > 10);
  for (const [o, [x, y]] of b) { near(o.x, x, 0.01); near(o.y, y, 0.01); }
});

test('放光束前，子彈已經擠到線附近', () => {
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  for (let s = 0; s < 200; s++) {
    const g = new Game(s); g.bossHp = 1e9;
    until(g, 'aim');
    const d = g.bullets.map(b => LA.lineDist(b.x, b.y, g.line));
    assert.ok(d.length >= 10, `seed ${s} 剩 ${d.length} 顆`);
    assert.ok(med(d) < 0.1, `seed ${s} 中位距離 ${med(d)}`);
  }
});

test('光束只打線附近的人', () => {
  for (const [d, hurt] of [[0.05, true], [0.3, false]]) {
    const g = new Game(5); g.bossHp = 1e9;
    until(g, 'beam');
    const [ux, uy] = g.line;
    g.player = { x: ux * 0.5 - uy * d, y: uy * 0.5 + ux * d }; g.inv = 0;
    g.update(1 / 120);
    assert.equal(g.hp < g.maxHp, hurt);
  }
});

test('零矩陣清掉子彈並扣一次，沒有次數就不動作', () => {
  const g = new Game(5);
  assert.ok(g.bullets.length);
  g.zero(); assert.equal(g.bullets.length, 0); assert.equal(g.bombs, 1);
  g.bombs = 0; g.collapse = null; g.addBullet(0.5, 0.5, 0, 0, 0); g.zero(); assert.equal(g.bullets.length, 1);
});

test('打完階段選強化，最後一階段獲勝；零矩陣也能收尾', () => {
  const g = new Game(8);
  for (let p = 0; p < PHASES.length - 1; p++) {
    g.hurtBoss(1e9); assert.equal(g.state, 'pick'); assert.equal(g.choices.length, 3);
    g.choose(9); assert.equal(g.state, 'pick');
    g.choose(0); assert.equal(g.state, 'play'); assert.equal(g.phase, p + 1);
  }
  g.bossHp = 0.1; if (!g.bullets.length) g.addBullet(0.5, 0.5, 0, 0, 0);
  g.bombs = 1; g.zero(); assert.equal(g.state, 'win');
});

test('每個強化都能套用而且有效果', () => {
  for (const u of UPGRADES) {
    const g = new Game(1), snap = () => JSON.stringify([g.mods, g.bombs, g.maxHp]), a = snap();
    u.apply(g); assert.notEqual(snap(), a, u.id);
  }
});

test('拖曳：走到定點就停，不會衝過頭', () => {
  const g = new Game(1); let dx = 0.1;
  for (let i = 0; i < 60; i++) dx -= g.update(1 / 60, { dx, dy: 0 })[0];
  near(g.player.x, 0.1, 1e-6);
});

test('平衡：看懂線的機器人勝率明顯較高，站著不動一定輸', () => {
  const win = k => Array.from({ length: 12 }, (_, i) => play(i + 1, k)).filter(r => r.state === 'win').length;
  assert.equal(win('idle'), 0);
  const a = win('knows'), b = win('ignorant');
  assert.ok(a >= b + 4, `knows ${a}, ignorant ${b}`);
});
