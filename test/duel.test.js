const test = require('node:test'), assert = require('node:assert/strict');
const D = require('../duel.js'), LA = require('../linalg.js'), F = require('../formula.js'), { play } = require('./duelbot.js');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('列的長度就是橢球在那個方向伸出多遠', () => {
  const rnd = LA.rng(5);
  for (let n = 0; n < 40; n++) {
    const M = Array.from({ length: 9 }, () => rnd() * 4 - 2), far = [0, 0, 0];
    for (let k = 0; k < 4000; k++) { const z = rnd() * 2 - 1, t = rnd() * 7, w = Math.sqrt(1 - z * z); LA.mul(M, w * Math.cos(t), w * Math.sin(t), z).forEach((x, i) => { far[i] = Math.max(far[i], x); }); }
    far.forEach((x, i) => { assert.ok(x <= D.len(M, i) + 1e-9); assert.ok(x > D.len(M, i) * 0.97); });
  }
});
test('每張牌做的事跟說明一致', () => {
  const B = [1, 2, 0, 0, 1, 1, .5, 0, 1], L = D.lens(B), after = c => D.lens(D.left(D.CARDS[c].C, B));
  near(after('sx')[0], L[0] * 1.5); near(after('cy')[1], L[1] / 2); near(after('rz')[0], L[1]); near(after('rz')[1], L[0]); near(after('rx')[2], L[1]); near(after('pz')[2], 0);
  near(after('hx')[0], Math.hypot(1, 3, 1)); const H = B.map(x => x / 2); assert.deepEqual(D.left(null, H), LA.times(H, H));
  const a = D.left(D.CARDS.sy.C, D.left(D.CARDS.rz.C, D.I)), b = D.left(D.CARDS.rz.C, D.left(D.CARDS.sy.C, D.I)); assert.notDeepEqual(D.lens(a), D.lens(b));
  assert.ok(D.lens(D.left([9, 0, 0, 0, 1, 0, 0, 0, 1], D.I)).every(x => x <= D.CAP + 1e-9));
  for (const c of [...D.START, ...D.REWARDS]) assert.ok(D.CARDS[c], c);
});
test('一回合：傷害、預告、收回、只用一次的牌', () => {
  const g = new D.Duel(3, { deck: ['pz', 'sx', 'sy', 'cx'] }), hand = g.hand.slice(), z = hand.indexOf('pz');
  assert.equal(g.damage(2), 5); assert.equal(g.aim, 0); assert.equal(g.threat(), 5);
  assert.ok(g.play(z, 'B')); assert.equal(g.damage(2), 10); assert.ok(g.back()); assert.deepEqual(g.hand, hand); assert.equal(g.damage(2), 5); assert.equal(g.plays, 2);
  g.play(z, 'B'); g.play(hand.indexOf('sx'), 'M'); assert.equal(g.play(hand.indexOf('sy'), 'M'), false);
  assert.equal(g.threat(), 1); const r = g.attack(2); assert.equal(r.dealt, 10); assert.equal(g.hp, D.HP - 1); assert.ok(!g.hand.includes('pz')); assert.equal(g.turn, 2);
});
test('教學照做走得完，做別的不會動', () => {
  const g = new D.Lesson(); let n = 0;
  while (g.tip && n++ < 30) {
    const w = g.tip.want, step = g.step;
    for (const m of [...g.tip.say.matchAll(/扣 (\d+)(?=。)/g)]) if (/會扣/.test(g.tip.say)) assert.equal(g.threat(), +m[1]);
    if (!w) { assert.equal(g.attack(0), null); g.ok(); }
    else if (w[0] === '打') { assert.equal(g.attack((w[1] + 1) % 3), null); if (step === 3) assert.equal(g.damage(0), 8); if (step === 9) assert.equal(g.threat(), 1); assert.ok(g.attack(w[1])); }
    else { const k = g.hand.indexOf(w[0]); assert.ok(k >= 0); assert.ok(!g.play(k, w[1] === 'M' ? 'B' : 'M')); assert.ok(g.play(k, w[1])); }
    assert.equal(g.step, step + 1);
  }
  assert.equal(g.state, 'win'); assert.ok(g.hp > 0);
});
test('平衡：兩種都用才打得贏', () => {
  const rate = k => { let n = 0; for (let i = 1; i <= 60; i++) { const r = play(i, k); assert.ok(r.turns < 400, k + ' 打不完'); n += r.state === 'win'; } return n / 60; };
  const r = Object.fromEntries(['both', 'casual', 'self', 'foe', 'random', '拉長', '剪切', '壓縮', '投影', '轉動'].map(k => [k, rate(k)]));
  assert.ok(r.both > 0.85 && r.casual > 0.6, JSON.stringify(r));
  for (const k of Object.keys(r)) if (k !== 'both' && k !== 'casual') assert.ok(r[k] < 0.15, JSON.stringify(r));
});
