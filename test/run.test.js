const test = require('node:test');
const assert = require('node:assert/strict');
const LA = require('../linalg.js');
const { Game, PHASES, UPGRADES } = require('../engine.js');
const { Tutorial } = require('../tutorial.js');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('eig：Av = λv，前兩個按絕對值排序且躺在地面，解不出來時回傳 null', () => {
  for (const A of [[2, 1, 0.3, 1, 2, -0.2, 0, 0, 0.4], [1, 0, 1, 0, -3, 1, 0, 0, 0.5], [0.5, 0, 0, 1, 1.2, 0.4, 0, 0, 0.3]]) {
    const e = LA.eig(A);
    assert.ok(Math.abs(e[0].value) > Math.abs(e[1].value));
    assert.equal(e[0].vector[2], 0); assert.equal(e[1].vector[2], 0); assert.ok(e[2].vector[2] > 0);
    for (const { value, vector: v } of e) {
      LA.mul(A, ...v).forEach((p, i) => near(p, value * v[i])); near(Math.hypot(...v), 1);
    }
  }
  assert.equal(LA.eig([0, -1, 0, 1, 0, 0, 0, 0, 0.5]), null);
  assert.equal(LA.eig([2, 0, 0, 0, 0.5, 0, 0, 0, 0.5]), null);
});

test('times：(AB)x = A(Bx)', () => {
  const A = [1, 2, 3, 4, 5, 6, 7, 8, 10], B = [0, 1, 0, -1, 0, 2, 0.5, 0, 1], x = [0.3, -0.7, 0.2];
  LA.mul(LA.times(A, B), ...x).forEach((v, i) => near(v, LA.mul(A, ...LA.mul(B, ...x))[i]));
});

test('view：V 是旋轉矩陣，長度不變；正上方往下看時看不到高度', () => {
  for (const [yaw, tilt] of [[0, 0.87], [1.3, 0.5], [-4, 1.5]]) {
    const V = LA.view(yaw, tilt), T = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => V[i]);
    LA.times(V, T).forEach((v, i) => near(v, LA.I[i]));
    near(Math.hypot(...LA.mul(V, 0.3, -0.8, 0.5)), Math.hypot(0.3, -0.8, 0.5));
    // 畫面上往右、往上走，投影回畫面還是往右、往上
    const [gx, gy] = LA.toGround(V, 1, 0), [ux, uy] = LA.toGround(V, 0, 1);
    const right = LA.mul(V, gx, gy, 0), up = LA.mul(V, ux, uy, 0);
    near(right[0], 1); near(right[1], 0); near(up[0], 0); assert.ok(up[1] > 0);
  }
  const top = LA.mul(LA.view(0, Math.PI / 2), 0.2, 0.4, 0.9);
  near(top[0], 0.2); near(top[1], 0.4); near(top[2], 0.9);
});

test('bossMatrix：四種正負都抽得到，地面留在地面，連乘後擠到主特徵向量', () => {
  for (const signs of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let s = 0; s < 100; s++) {
    const A = LA.bossMatrix(LA.rng(s), signs), [p, q, r] = LA.eig(A);
    assert.deepEqual([Math.sign(p.value), Math.sign(q.value)], signs);
    assert.ok(A.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9));
    assert.ok(Math.abs(p.value) >= 1.12 && Math.abs(q.value) <= 0.5 && r.value > 0 && r.value <= 0.5 + 1e-9);
    assert.equal(LA.mul(A, 0.4, -0.9, 0)[2], 0);
    let v = p.vector.map((c, i) => c + q.vector[i] + r.vector[i]); // 三個方向都有分量
    for (let i = 0; i < 40; i++) { v = LA.mul(A, ...v); const n = Math.hypot(...v); v = v.map(c => c / n); }
    assert.ok(LA.lineDist(v[0], v[1], p.vector) < 1e-6 && Math.abs(v[2]) < 1e-6);
  }
});

const until = (g, kind) => { for (let i = 0; g.step_ !== kind && i < 5000; i++) { g.inv = 9; g.update(1 / 120); } };

test('BOSS 出招：子彈正好落在 Ax', () => {
  const g = new Game(5); g.bossHp = 1e9;
  until(g, 'cast');
  const b = g.bullets.map(b => [b, LA.mul(g.A, b.qx, b.qy, b.qz)]);
  until(g, 'gap');
  assert.ok(b.length > 10);
  for (const [o, [x, y, z]] of b) { near(o.x, x, 0.01); near(o.y, y, 0.01); near(o.z, z, 0.01); }
});

test('放光束前，子彈已經擠到線附近', () => {
  const med = a => a.sort((x, y) => x - y)[a.length >> 1];
  for (let s = 0; s < 200; s++) {
    const g = new Game(s); g.bossHp = 1e9;
    until(g, 'aim');
    const d = g.bullets.map(b => LA.lineDist(b.x, b.y, g.line));
    assert.ok(d.length >= 10, `seed ${s} 剩 ${d.length} 顆`);
    assert.ok(med(d) < 0.1, `seed ${s} 中位距離 ${med(d)}`);
    assert.ok(g.bullets.every(b => b.z < 0.15), `seed ${s} 還有子彈在空中`);
  }
});

test('空中的子彈碰不到人，落到低處才會', () => {
  for (const [z, hurt] of [[0.3, false], [0.05, true]]) {
    const g = new Game(5); g.bullets = []; g.inv = 0;
    g.addBullet(g.player.x, g.player.y, z, 0, 0, 0);
    g.update(1 / 120);
    assert.equal(g.hp < g.maxHp, hurt);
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
  g.bombs = 0; g.collapse = null; g.addBullet(0.5, 0.5, 0.03, 0, 0, 0); g.zero(); assert.equal(g.bullets.length, 1);
});

test('打完階段選強化，最後一階段獲勝；零矩陣也能收尾', () => {
  const g = new Game(8);
  for (let p = 0; p < PHASES.length - 1; p++) {
    g.hurtBoss(1e9); assert.equal(g.state, 'pick'); assert.equal(g.choices.length, 3);
    g.choose(9); assert.equal(g.state, 'pick');
    g.choose(0); assert.equal(g.state, 'play'); assert.equal(g.phase, p + 1);
  }
  g.bossHp = 0.1; if (!g.bullets.length) g.addBullet(0.5, 0.5, 0.03, 0, 0, 0);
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

/* ---------- 教學 ---------- */
const DT = 1 / 60;
const run = (t, secs, input = () => ({})) => { for (let i = 0; i < secs / DT; i++) t.update(DT, input()); };
const goto = (t, x, y, secs = 6) => run(t, secs, () => ({ dx: x - t.player.x, dy: y - t.player.y }));

test('教學：照著做可以走完七步，最後進到 done', () => {
  const t = new Tutorial();
  const at = id => assert.equal(t.lesson.id, id);
  at('move'); while (t.lesson.id === 'move') goto(t, ...t.target, 0.1);
  at('view'); t.press(); at('view'); run(t, 5); at('view'); t.turned = 2; t.press();
  at('height'); goto(t, 0.2, -0.45); goto(t, 0.85, -0.45); run(t, 3);
  at('multiply'); assert.ok(t.button);
  for (let i = 0; i < 4; i++) { t.press(); t.press(); run(t, 2.5); }   // 連按不會多乘
  assert.equal(t.casts, 4); assert.ok(t.bullets.every(b => LA.lineDist(b.x, b.y, t.line) < 0.12));
  t.press();
  at('line'); const n = [-t.line[1], t.line[0]];
  for (let i = 0; i < 60 && t.lesson.id === 'line'; i++) goto(t, n[0] * 0.6, n[1] * 0.6, 0.5);
  at('zero'); run(t, 1.5); t.update(DT, { bomb: true }); run(t, 3);
  at('attack'); goto(t, 0, -0.25, 10);
  assert.equal(t.state, 'done');
});

test('教學：失敗會重來，不會死，也不會卡住', () => {
  const t = new Tutorial();
  while (t.lesson.id === 'move') goto(t, ...t.target, 0.1);
  t.turned = 2; t.press(); goto(t, 0.85, -0.1, 3); assert.equal(t.lesson.id, 'height'); assert.equal(t.hp, t.maxHp); assert.ok(t.retries > 0);
  t.go('line');
  for (let i = 0; i < 40; i++) goto(t, t.line[0] * 0.5, t.line[1] * 0.5, 0.5);
  assert.equal(t.lesson.id, 'line'); assert.ok(t.retries > 0); assert.equal(t.state, 'play');
  t.go('zero'); run(t, 40); assert.equal(t.lesson.id, 'zero'); assert.ok(t.bombs > 0 && t.bullets.length > 0);
  for (const id of ['multiply', 'line', 'zero', 'attack']) { t.go(id); t.press(); run(t, 1); }
});
