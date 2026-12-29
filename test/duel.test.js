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
const SK = require('../duel-skill.js'), d3 = (a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c];
// 指定 BOSS，從頭開始
const duel = (B, ops, hp = 100, deck) => new D.Duel(1, { bosses: [{ name: 'A', hp, B, ops }, D.BOSSES[0]], deck });
const none = { on: 'b', C: D.I, say: '' }, plus = k => ({ on: 'add', k, say: '' }), turnZ = { on: 'b', C: D.CARDS.rz.C, say: '' };
const see = (g, v) => g.look(g.cands.findIndex(c => c.v.join() === v.join()));
const doStep = g => {
  const w = g.tip.want; if (!w) { g.ok(); return true; }
  const [a, b] = w; return a === '打' ? g.attack(b) : a === 'press' ? g.press(b) : a === 'look' ? see(g, b) : a === 'hide' ? g.hide() : a === 'turn' ? g.turnBack() : a === 'tame' ? g.tame() : g.play(g.hand.indexOf(a), b);
};
test('教學照做走得完，做別的不會動，說的數字是真的', () => {
  const g = new D.Lesson(); let n = 0;
  while (g.tip && n++ < 40) {
    if (g.state === 'pick') { assert.equal(g.step, D.FROM[g.stage + 1]); g.next(); }
    const w = g.tip.want, step = g.step, said = /^(?!.*變成 0).*會扣 (\d+)/.exec(g.tip.say); if (said) assert.equal(g.threat(), +said[1]);
    if (!w || w[0] !== '打') assert.equal(g.attack(0), null); else assert.equal(g.attack((w[1] + 1) % 3), null);
    if (!w || w[0] !== 'press') assert.equal(g.press([0]), null); if (!w || w[0] !== 'hide') assert.equal(g.hide(), false); if (!w || w[0] !== 'turn') assert.equal(g.turnBack(), false); if (!w || w[0] !== 'tame') assert.equal(g.tame(), false);
    if (step === 3) assert.equal(g.damage(0), 8); if (step === 9) assert.equal(g.threat(), 1); if (step === 11) near(D.len(g.B, 0) * D.PRESS, D.len(g.M, 0)); if (step === 13) near(D.len(g.B, 1), .8); if (step === 16) near(D.len(g.B, 1), .4); if (step === 14) assert.equal(g.threat(), 0); if (step === 19) assert.equal(g.damage(2), 3); if (step === 21) assert.equal(g.ready, 0); if (step === 22) assert.equal(g.ready, 1);
    assert.ok(doStep(g), '第 ' + step + ' 步'); assert.equal(g.step, step + 1);
  }
  assert.equal(g.state, 'win'); assert.deepEqual(g.wins, ['hit', 'erase', 'tame']); assert.ok(g.hp > 0);
  for (const p of [1, 2]) { const h = new D.Lesson(p); assert.ok(!h.tip.want); while (h.state === 'play') assert.ok(doStep(h)); }
});
test('秩、零空間、反矩陣', () => {
  const rnd = LA.rng(8), any = () => Array.from({ length: 9 }, () => rnd() * 4 - 2);
  for (let n = 0; n < 200; n++) {
    const M = any(), v = any().slice(0, 3), u = any().slice(0, 3), one = v.flatMap(a => u.map(b => a * b)), two = one.map((x, i) => x + v[(Math.floor(i / 3) + 1) % 3] * v[i % 3]);
    assert.equal(SK.rank(M), 3); LA.times(SK.inverse(M), M).forEach((x, i) => near(x, D.I[i], 1e-8));
    for (const [A, r] of [[one, 1], [two, 2]]) { assert.equal(SK.rank(A), r); assert.equal(SK.inverse(A), null); const N = SK.nul(A); assert.equal(N.length, 3 - r); N.forEach(x => LA.mul(A, ...x).forEach(y => near(y, 0, 1e-6))); }
  }
  assert.equal(SK.rank(d3(0, 0, 0)), 0); assert.equal(SK.rank(d3(3, 0, .01)), 2); assert.deepEqual(SK.nul(d3(1, 0, 2)), [[0, 1, 0]]);
});
test('特徵向量：認得出來，候選裡有真的也有假的', () => {
  const rnd = LA.rng(4), any = () => Array.from({ length: 3 }, () => rnd() * 2 - 1);
  for (let n = 0; n < 300; n++) {
    const S = [...any(), ...any(), ...any()]; if (Math.abs(SK.det(S)) < 0.15) continue;
    const l = [rnd() * 3 + .3, -rnd() * 3 - .3, n % 3 ? rnd() * .2 : 0], B = LA.times(LA.times(S, d3(...l)), SK.inverse(S)), E = SK.eigen(B); assert.equal(E.length, 3);
    for (const v of E) { const k = SK.eigenAt(B, v), w = LA.mul(B, ...v); w.forEach((x, i) => near(x, k * v[i], 2e-3)); assert.ok(l.some(x => Math.abs(x - k) < 1e-3)); }
    const c = SK.guess(B, [], rnd), good = c.filter(v => SK.eigenAt(B, v) !== null); assert.equal(good.length, 3); assert.equal(c.length, 5);
    assert.ok(c.filter(v => !good.includes(v)).every(v => SK.apart(LA.mul(B, ...v), v) > 0.25));
  }
  assert.equal(SK.eigen(D.CARDS.rz.C).length, 1); assert.equal(SK.eigen([2, 1, 0, 0, 2, 0, 0, 0, 1]).length, 2); assert.equal(SK.eigen([2, 1, 0, 0, 2, 1, 0, 0, 2]).length, 1);
  assert.equal(SK.eigen(d3(2, 1, 1)).length, 3); assert.equal(SK.eigen(d3(1, 1, 1), [[1, 1, 1]]).length, 2); assert.equal(SK.eigenAt(d3(1, 0, 2), [0, 1, 0]), 0); assert.equal(SK.eigenAt(d3(1, 0, 2), [1, 1, 0]), null);
});
test('消滅：壓得動才壓，一次最多兩個，加 kI 會長回來，秩 0 就贏', () => {
  let g = duel(d3(.4, 2, .4), [none]); assert.match(g.whyNot('press', 1), /2\.5 倍/); for (const bad of [[1], [0, 1], [], [0, 0]]) assert.equal(g.press(bad), null); assert.ok(g.press([0])); assert.equal(g.rank, 2); assert.match(g.whyNot('press', 0), /已經/);
  g = duel(d3(.4, .4, .4), [none, plus(.5)]); assert.equal(g.press([0, 1, 2]), null); g.press([0, 2]); assert.equal(g.rank, 1); const r = g.press([1]); assert.equal(r.taken, 0); assert.equal(g.state, 'pick'); assert.deepEqual(g.wins, ['erase']); assert.equal(g.choices.length, 3); assert.equal(g.foe, 100);
  g = duel(d3(.4, .4, .4), [plus(.5), none]); g.press([0, 1]); assert.equal(g.rank, 3); assert.equal(g.state, 'play');
  // 牌壓掉最後一個方向也算
  g = duel(d3(0, 0, 1), [none], 100, ['pz']); g.hp = 50; assert.ok(g.play(0, 'B')); assert.equal(g.how, 'erase'); assert.equal(g.hp, 60);
});
test('看不穿的時候，畫面說的辦法真的有用', () => {
  const shear = D.BOSSES[3]; let g = duel(shear.B, shear.ops, 100, ['sx', 'cz', 'rz', 'up']); assert.match(g.whyNot('look'), /看不穿.*2 個.*拉長 x.*看得穿/); assert.deepEqual(g.cure.cards, ['sx']);
  g.play(g.hand.indexOf('up'), 'B'); assert.match(g.whyNot('look'), /看不穿/); g.back(); g.play(g.hand.indexOf('sx'), 'B'); assert.equal(g.whyNot('look'), ''); assert.equal(g.cands.filter(c => SK.eigenAt(g.B, c.v) !== null).length, 3);
  g = duel(D.BOSSES[1].B, D.BOSSES[1].ops); assert.equal(g.whyNot('look'), ''); g.attack(0); assert.match(g.whyNot('look'), /反矩陣/); assert.ok(g.turnBack()); assert.equal(g.whyNot('look'), '');
  // 開場的十張牌任抽四張，剪切 BOSS 第一回合幾乎都有辦法；每個說得出的辦法都驗一次
  let ok = 0; for (let s = 1; s <= 200; s++) { const h = new D.Duel(s, { bosses: [shear] }), c = h.cure; ok += c.ok; for (const k of c.cards || []) { h.play(h.hand.indexOf(k), 'B'); assert.equal(SK.eigen(h.B).length, 3); h.back(); } if (!c.ok) assert.match(c.say, /下回合/); } assert.ok(ok > 160, ok);
});
test('零空間：秩不到 3 才能站，擋一回合，不能連用', () => {
  const g = duel(d3(3, 1, .4), [none]); assert.match(g.whyNot('hide'), /秩是 3/); assert.ok(g.press([2])); const hp = g.hp; assert.ok(g.threat() > 1);
  assert.ok(g.hide()); assert.equal(g.threat(), 0); assert.ok(g.back()); assert.ok(g.threat() > 1); g.hide(); g.attack(0); assert.equal(g.hp, hp); assert.match(g.whyNot('hide'), /隔一回合/); g.attack(0); assert.ok(g.hp < hp); assert.equal(g.whyNot('hide'), '');
});
test('反矩陣：剛好抵消它做的乘法，加法不行，一次操作只抵消一次', () => {
  const B = [1, .5, 0, 0, 1.5, 0, .25, 0, 1]; let g = duel(B, [turnZ, plus(.5), { on: 'm', C: d3(.75, 1, 1), say: '' }, { on: 'b', C: d3(0, 1, 1), say: '' }]);
  assert.match(g.whyNot('turn'), /還沒/); g.attack(0); assert.notDeepEqual(g.B, B); assert.ok(g.turnBack()); g.B.forEach((x, i) => near(x, B[i])); assert.match(g.whyNot('turn'), /已經/); assert.ok(g.back()); assert.ok(g.turnBack());
  g.attack(0); assert.match(g.whyNot('turn'), /加法/); g.attack(0); near(D.len(g.M, 0), .75); g.turnBack(); near(D.len(g.M, 0), 1); g.attack(0); assert.match(g.whyNot('turn'), /沒有反矩陣/); assert.equal(g.turnBack(), false);
});
test('收服：找到的方向在 B 改變後重新檢查，隊友是收服時的矩陣', () => {
  const B = [1.5, .5, 0, .5, 1.5, 0, 0, 0, 1.25]; let g = duel(B, [plus(.5), turnZ, none, none], 40);
  let r = see(g, [1, 1, 0]); assert.ok(r.ok); near(r.l, 2); assert.equal(g.ready, 1); near(g.known[0].l, 2.5); assert.deepEqual(r.lost, []);
  r = see(g, [1, -1, 0]); assert.equal(r.lost.length, 2); assert.equal(g.ready, 0); assert.match(g.whyNot('look'), /看不穿/); assert.equal(g.look(0), null);
  g.turnBack(); assert.equal(g.ready, 2); assert.ok(see(g, [0, 0, 1]).ok); assert.equal(g.ready, 3); assert.match(g.whyNot('tame'), /20 以下/); assert.equal(g.tame(), false);
  g.foe = 20; const at = g.B.slice(); assert.ok(g.tame()); assert.equal(g.state, 'pick'); assert.equal(g.choices.length, 0); assert.ok(g.pick(0)); assert.equal(g.deck.length, D.START.length);
  assert.deepEqual(g.allies[0].A, at); assert.ok(g.call(0)); assert.deepEqual(g.M, D.left(at, D.I)); assert.equal(g.call(0), false); assert.ok(g.back()); assert.deepEqual(g.M, D.I); assert.equal(g.allies[0].used, false);
  // 投影會弄歪 (1, 1, 0)，等比例縮放不會
  g = duel(B, [none], 40, ['px', 'down', 'up', 'sx']); see(g, [1, 1, 0]); g.play(g.hand.indexOf('down'), 'B'); assert.equal(g.ready, 1); g.play(g.hand.indexOf('px'), 'B'); assert.equal(g.ready, 0); g.back(); assert.equal(g.ready, 1);
  // 看錯扣血，那個方向不能再選
  g = duel(B, [none], 40); const k = g.cands.findIndex(c => SK.eigenAt(g.B, c.v) === null), hp = g.hp; r = g.look(k); assert.equal(r.ok, false); assert.equal(g.hp, hp - D.MISS - r.taken); assert.ok(g.cands[k].out); assert.equal(g.look(k), null); assert.equal(g.turn, 2);
  g = duel(B, [none], 40); g.hp = 5; g.look(g.cands.findIndex(c => SK.eigenAt(g.B, c.v) === null)); assert.equal(g.state, 'lose');
});
test('平衡：三種贏法都走得通，沒有一種每次都贏', () => {
  const run = (k, N = 40) => { const a = []; for (let i = 1; i <= N; i++) { const r = play(i, k); assert.ok(r.turns < 300, k + ' 打不完'); a.push(r); } return a; }, rate = a => a.filter(r => r.state === 'win').length / a.length;
  const all = Object.fromEntries(['both', 'erase', 'tame', 'alone', 'easy', 'blind', 'casual', 'self', 'foe', 'random', '拉長', '剪切', '壓縮', '投影', '轉動'].map(k => [k, run(k, ['both', 'erase', 'tame'].includes(k) ? 100 : 40)])), r = Object.fromEntries(Object.entries(all).map(([k, a]) => [k, rate(a)])), msg = JSON.stringify(r);
  for (const k of ['both', 'erase', 'tame', 'easy']) assert.ok(r[k] > 0.7, msg); assert.ok(r.casual > 0.5 && r.blind < 0.55, msg); assert.ok(r.tame > r.alone + 0.1, msg);
  // 不能有哪一種每局都贏；消滅的回合數要跟扣血差不多；剪切 BOSS 收服得了
  for (const k of ['both', 'erase', 'tame']) assert.ok(r[k] < 1, msg); const turns = k => all[k].reduce((t, x) => t + x.turns, 0) / all[k].length; assert.ok(turns('erase') < turns('both') * 1.3, `${turns('erase')} ${turns('both')}`);
  const fourth = all.tame.filter(x => x.wins[3]); assert.ok(fourth.filter(x => x.wins[3] === 'tame').length > fourth.length / 2);
  const share = k => { const w = all[k].flatMap(x => x.wins); return w.filter(x => x === k).length / w.length; }; assert.ok(share('erase') > 0.6 && share('tame') > 0.5, share('erase') + ' ' + share('tame'));
  for (const k of ['self', 'foe', 'random', '拉長', '剪切', '壓縮', '投影', '轉動']) assert.ok(r[k] < 0.15, msg);
});
