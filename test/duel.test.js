const test = require('node:test'), assert = require('node:assert/strict');
const D = require('../duel.js'), LA = require('../linalg.js'), F = require('../formula.js'), { runAll } = require('./duelbot.js');
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('列的長度就是橢球在那個方向伸出多遠', () => {
  const rnd = LA.rng(5);
  for (let n = 0; n < 40; n++) {
    const M = Array.from({ length: 9 }, () => rnd() * 4 - 2), far = [0, 0, 0];
    for (let k = 0; k < 4000; k++) { const z = rnd() * 2 - 1, t = rnd() * 7, w = Math.sqrt(1 - z * z); LA.mul(M, w * Math.cos(t), w * Math.sin(t), z).forEach((x, i) => { far[i] = Math.max(far[i], x); }); }
    far.forEach((x, i) => { assert.ok(x <= D.len(M, i) + 1e-9); assert.ok(x > D.len(M, i) * 0.97); });
  }
});
test('任意方向：|Mᵀu| 是外框伸出多遠，壓扁了也算得出來', () => {
  const rnd = LA.rng(6), any = () => SK.unit([0, 1, 2].map(() => rnd() * 2 - 1));
  for (let n = 0; n < 40; n++) {
    const M = Array.from({ length: 9 }, () => rnd() * 4 - 2); if (n % 4 === 0) M.fill(0, 3, 6); const u = any(); let far = 0;
    for (let k = 0; k < 4000; k++) { const p = LA.mul(M, ...any()); far = Math.max(far, p[0] * u[0] + p[1] * u[1] + p[2] * u[2]); }
    assert.ok(far <= D.reach(M, u) + 1e-9 && far > D.reach(M, u) * .97); [0, 1, 2].forEach(i => near(D.reach(M, i), D.len(M, i))); near(D.reach(M, u.map(x => -x * 3)), D.reach(M, u));
    // best 找到的要跟亂撒兩千個方向裡最好的一樣好
    const B = Array.from({ length: 9 }, () => rnd() * 2 - 1), b = D.best(M, B); let top = 1; for (let k = 0; k < 2000; k++) top = Math.max(top, D.hit(M, B, any())); assert.ok(b.n >= top - 1, `${b.n} ${top}`); near(D.hit(M, B, b.u), b.n);
  }
});
test('排成一串：順序不同結果不同，換順序、換對象、拿掉、收回', () => {
  const g = new D.Duel(1, { deck: ['sx', 'rz', 'cx', 'hx'] }), at = c => g.cards.indexOf(c), sx = D.CARDS.sx.C, rz = D.spin(2, 45);
  g.play(at('rz'), 'M', 2); g.play(at('sx'), 'M'); const a = LA.times(sx, rz); g.M.forEach((x, i) => near(x, a[i]));
  assert.ok(g.move(1, 0)); const b = LA.times(rz, sx); g.M.forEach((x, i) => near(x, b[i])); assert.ok(D.reach(b, [1, 1, 0]) > D.reach(a, [1, 1, 0]) + .1); assert.equal(g.move(0, 0), false);
  assert.ok(g.move(0, 0, 'B')); g.M.forEach((x, i) => near(x, rz[i])); near(D.len(g.B, 0), 1.5 * D.len(g.from.B, 0)); assert.ok(g.back()); g.M.forEach((x, i) => near(x, b[i]));
  assert.ok(g.drop(0)); assert.equal(g.plays, 2); assert.ok(g.hand[at('sx')]); while (g.back()); assert.deepEqual(g.M, D.I); assert.equal(g.plays, D.PLAYS); assert.ok(g.hand.every(Boolean));
  // 長度上限等整串乘完才算：先超過再縮回來，不會被砍
  const h = new D.Duel(1, { deck: ['sx', 'cx'] }); h.from.M = h.raw.M = h.M = d3(3.5, 1, 1); h.play(h.cards.indexOf('sx'), 'M'); near(D.len(h.M, 0), D.CAP); h.play(h.cards.indexOf('cx'), 'M'); near(D.len(h.M, 0), 2.625);
  // 零空間靠投影牌才有，牌拿掉就退回來
  const z = new D.Duel(1, { deck: ['pz', 'sx', 'sy', 'cx'] }); z.play(z.cards.indexOf('pz'), 'B'); assert.ok(z.hide()); assert.equal(z.plays, 1); z.drop(0); assert.equal(z.safe, false); assert.equal(z.plays, 3); assert.ok(z.threat() > 0);
});
test('BOSS 挑它伸得最遠的方向，拖太久會放大', () => {
  const g = duel(D.BOSSES[4].B, [none], 999); assert.deepEqual(g.aim, [1, 1, 0]); g.maxHp = g.hp = 9999; for (let n = 1; n < D.RAGE; n++) { assert.ok(!g.op.grow); g.attack(0); } assert.match(g.op.say, /放大 2 倍/); const w = g.B; g.attack(0); near(D.len(g.B, 0), Math.min(D.CAP, 2 * D.len(w, 0)));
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
  assert.equal(g.damage(2), 5); assert.deepEqual(g.aim, [1, 0, 0]); assert.equal(g.threat(), 5);
  assert.ok(g.play(z, 'B')); assert.equal(g.damage(2), 10); assert.ok(g.back()); assert.deepEqual(g.hand, hand); assert.equal(g.damage(2), 5); assert.equal(g.plays, 3);
  g.play(z, 'B'); g.play(hand.indexOf('sx'), 'M'); g.play(hand.indexOf('sy'), 'M'); assert.equal(g.play(hand.indexOf('cx'), 'M'), false);
  assert.equal(g.threat(), 1); const r = g.attack(2); assert.equal(r.dealt, 10); assert.equal(g.hp, D.HP - 1); assert.ok(!g.hand.includes('pz')); assert.equal(g.turn, 2);
});
const SK = require('../duel-skill.js'), d3 = (a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c];
// 指定 BOSS，從頭開始
const duel = (B, ops, hp = 100, deck) => new D.Duel(1, { bosses: [{ name: 'A', hp, B, ops }, D.BOSSES[0]], deck });
const none = { on: 'b', C: D.I, say: '' }, plus = k => ({ on: 'add', k, say: '' }), turnZ = { on: 'b', C: D.CARDS.rz.C, say: '' };
const see = (g, v) => g.look(v), H = require('../duel-hand.js');
const found = g => SK.unit(SK.eigen(g.B, g.known.filter(f => f.ok).map(f => f.v))[0]);
const doStep = g => {
  const w = g.tip.want; if (!w) { g.ok(); return true; }
  const [a, b] = w; return a === '打' ? g.attack(b === 'free' ? g.best.u : b) : a === 'swap' ? g.move(1, 0) : a === 'press' ? g.press(b) : a === 'look' ? g.look(found(g)) : a === 'view' ? g.view() : a === 'hide' ? g.hide() : a === 'turn' ? g.turnBack() : a === 'tame' ? g.tame() : g.play(g.hand.indexOf(a), b, w[2]);
};
test('教學照做走得完，做別的不會動，說的數字是真的', () => {
  const g = new D.Lesson(); let n = 0;
  while (g.tip && n++ < 40) {
    if (g.state === 'pick') { assert.equal(g.step, D.FROM[g.stage + 1]); g.next(); }
    const w = g.tip.want, step = g.step, said = /^(?!.*變成 0).*會扣 (\d+)/.exec(g.tip.say); if (said) assert.equal(g.threat(), +said[1]);
    if (!w || w[0] !== '打') assert.equal(g.attack(0), null); else assert.equal(g.attack(w[1] === 'free' ? [1, 1, 0] : (w[1] + 1) % 3), null); assert.equal(g.drop(0), false); if (!w || w[0] !== 'swap') assert.equal(g.move(1, 0), false);
    if (!w || w[0] !== 'press') assert.equal(g.press([0]), null); if (!w || w[0] !== 'hide') assert.equal(g.hide(), false); if (!w || w[0] !== 'turn') assert.equal(g.turnBack(), false); if (!w || w[0] !== 'tame') assert.equal(g.tame(), false);
    if (step === 3) assert.equal(g.damage(0), 8); if (step === 7) assert.ok(D.reach(g.M, [1, -1, 0]) < 2); if (step === 8) { near(D.reach(g.M, [1, -1, 0]), 2.25); assert.ok(SK.angle(g.best.u, [1, -1, 0]) < 15); assert.ok(g.foe - Math.ceil(g.best.n * .8) <= 10, '方向抓得差一點，下一擊也要打得死'); } if (step === 10) { assert.equal(g.threat(), 1); assert.ok(g.damage(2) >= g.foe); }
    if (step === 12) assert.ok(D.len(g.B, 0) * D.PRESS <= D.len(g.M, 0)); if (step === 14) near(D.len(g.B, 1), .6); if (step === 15) assert.equal(g.threat(), 0); if (step === 17) near(D.len(g.B, 1), .3);
    if (step === 20) assert.equal(g.damage(2), 3); if (step === 24) { assert.match(g.whyNot('look'), /看不穿/); assert.ok(g.foe <= g.boss.hp * D.TAME); } if (step === 25) assert.equal(g.known.filter(f => f.ok).length, 1); if (step === 26) assert.equal(g.damage(0), 1);
    assert.ok(doStep(g), '第 ' + step + ' 步'); assert.equal(g.step, step + 1);
  }
  assert.equal(g.state, 'win'); assert.deepEqual(g.wins, ['hit', 'erase', 'tame']); assert.ok(g.hp > 0);
  assert.equal(D.STEPS.length, 29); for (const p of [1, 2]) { const h = new D.Lesson(p); assert.ok(!h.tip.want); while (h.state === 'play') assert.ok(doStep(h)); }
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
test('特徵向量：認得出來，指得夠近才算', () => {
  const rnd = LA.rng(4), any = () => Array.from({ length: 3 }, () => rnd() * 2 - 1);
  for (let n = 0; n < 300; n++) {
    const S = [...any(), ...any(), ...any()]; if (Math.abs(SK.det(S)) < 0.15) continue;
    const l = [rnd() * 3 + .3, -rnd() * 3 - .3, n % 3 ? rnd() * .2 : 0], B = LA.times(LA.times(S, d3(...l)), SK.inverse(S)), E = SK.eigen(B); assert.equal(E.length, 3);
    for (const v of E) { const k = SK.eigenAt(B, v), w = LA.mul(B, ...v); w.forEach((x, i) => near(x, k * v[i], 2e-3)); assert.ok(l.some(x => Math.abs(x - k) < 1e-3)); }
    // 指得夠近就吸到準確的方向，指遠了就沒有
    for (const v of E) { const u = SK.unit(v), w = SK.unit(any()), t = Math.tan(4 * Math.PI / 180), side = SK.unit(u.map((x, i) => w[i] - x * (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))), close = SK.unit(u.map((x, i) => x + side[i] * t)); near(SK.angle(close, u), 4, 1e-6); const got = SK.near(B, close, 6); assert.ok(got && SK.eigenAt(B, got) !== null && SK.angle(got, close) <= 6.001); }
    const p = SK.unit(any()), best = Math.min(...E.map(v => SK.angle(v, p))); if (best > 6.1) assert.equal(SK.near(B, p, 6), null);
  }
  assert.equal(SK.eigen(D.CARDS.rz.C).length, 1); assert.equal(SK.eigen([2, 1, 0, 0, 2, 0, 0, 0, 1]).length, 2); assert.equal(SK.eigen([2, 1, 0, 0, 2, 1, 0, 0, 2]).length, 1);
  assert.equal(SK.eigen(d3(2, 1, 1)).length, 3); assert.equal(SK.eigen(d3(1, 1, 1), [[1, 1, 1]]).length, 2); assert.equal(SK.eigenAt(d3(1, 0, 2), [0, 1, 0]), 0); assert.equal(SK.eigenAt(d3(1, 0, 2), [1, 1, 0]), null);
});
test('消滅：壓得動才壓，一次最多兩個，加 kI 會長回來，秩 0 就贏', () => {
  let g = duel(d3(.33, 2, .33), [none]); assert.match(g.whyNot('press', 1), /3 倍/); for (const bad of [[1], [0, 1], [], [0, 0]]) assert.equal(g.press(bad), null); assert.ok(g.press([0])); assert.equal(g.rank, 2); assert.match(g.whyNot('press', 0), /已經/);
  g = duel(d3(.33, .33, .33), [none, plus(.5)]); assert.equal(g.press([0, 1, 2]), null); g.press([0, 2]); assert.equal(g.rank, 1); const r = g.press([1]); assert.equal(r.taken, 0); assert.equal(g.state, 'pick'); assert.deepEqual(g.wins, ['erase']); assert.equal(g.choices.length, 3); assert.equal(g.foe, 100);
  g = duel(d3(.33, .33, .33), [plus(.5), none]); g.press([0, 1]); assert.equal(g.rank, 3); assert.equal(g.state, 'play');
  // 牌壓掉最後一個方向也算
  g = duel(d3(0, 0, 1), [none], 100, ['pz']); g.hp = 50; assert.ok(g.play(0, 'B')); assert.equal(g.how, 'erase'); assert.equal(g.hp, 55);
});
test('看不穿的時候，畫面說的辦法真的有用', () => {
  const shear = D.BOSSES[3]; let g = duel(shear.B, shear.ops, 100, ['sx', 'cz', 'rz', 'up']); assert.match(g.whyNot('look'), /看不穿.*2 個.*拉長 x.*看得穿/); assert.deepEqual(g.cure.cards, ['sx']);
  g.play(g.hand.indexOf('up'), 'B'); assert.match(g.whyNot('look'), /看不穿/); g.back(); g.play(g.hand.indexOf('sx'), 'B'); assert.equal(g.whyNot('look'), ''); assert.equal(SK.eigen(g.B).length, 3);
  g = duel(D.BOSSES[1].B, D.BOSSES[1].ops); assert.equal(g.whyNot('look'), ''); g.attack(0); assert.match(g.whyNot('look'), /反矩陣/); assert.ok(g.turnBack()); assert.equal(g.whyNot('look'), '');
  // 開場的十張牌任抽四張，剪切 BOSS 第一回合幾乎都有辦法；每個說得出的辦法都驗一次
  let ok = 0; for (let s = 1; s <= 200; s++) { const h = new D.Duel(s, { bosses: [shear] }), c = h.cure; ok += c.ok; for (const k of c.cards || []) { h.play(h.hand.indexOf(k), 'B'); assert.equal(SK.eigen(h.B).length, 3); h.back(); } if (!c.ok) assert.match(c.say, /下回合/); } assert.ok(ok > 160, ok);
});
test('零空間：秩不到 3 才能站，擋一回合，不能連用', () => {
  const g = duel(d3(3, 1, .3), [none]); assert.match(g.whyNot('hide'), /秩是 3/); assert.ok(g.press([2])); const hp = g.hp; assert.ok(g.threat() > 1);
  assert.ok(g.hide()); assert.equal(g.threat(), 0); assert.ok(g.back()); assert.ok(g.threat() > 1); g.hide(); g.attack(0); assert.equal(g.hp, hp); assert.match(g.whyNot('hide'), /隔一回合/); g.attack(0); assert.ok(g.hp < hp); assert.equal(g.whyNot('hide'), '');
});
test('反矩陣：剛好抵消它做的乘法，加法不行，一次操作只抵消一次', () => {
  const B = [1, .5, 0, 0, 1.5, 0, .25, 0, 1]; let g = duel(B, [turnZ, plus(.5), { on: 'm', C: d3(.75, 1, 1), say: '' }, { on: 'b', C: d3(0, 1, 1), say: '' }]);
  assert.match(g.whyNot('turn'), /還沒/); g.attack(0); assert.notDeepEqual(g.B, B); assert.ok(g.turnBack()); g.B.forEach((x, i) => near(x, B[i])); assert.match(g.whyNot('turn'), /已經/); assert.ok(g.back()); assert.ok(g.turnBack());
  g.attack(0); assert.match(g.whyNot('turn'), /加法/); g.attack(0); near(D.len(g.M, 0), .75); g.turnBack(); near(D.len(g.M, 0), 1); g.attack(0); assert.match(g.whyNot('turn'), /沒有反矩陣/); assert.equal(g.turnBack(), false);
});
test('收服：找到的方向在 B 改變後重新檢查，隊友是收服時的矩陣', () => {
  const B = [1.5, .5, 0, .5, 1.5, 0, 0, 0, 1.25]; let g = duel(B, [plus(.5), turnZ, none, none], 40);
  let r = see(g, [1, 1, 0]); assert.ok(r.ok); near(r.l, 2); assert.equal(g.ready, 1); assert.equal(g.turn, 1); assert.match(g.whyNot('look'), /找過了/); assert.equal(g.look([1, -1, 0]), null); r = g.attack(0); assert.equal(g.turn, 2); near(g.known[0].l, 2.5); assert.deepEqual(r.lost, []);
  see(g, [1, -1, 0]); assert.equal(g.ready, 2); r = g.attack(0); assert.equal(r.lost.length, 2); assert.equal(g.ready, 0); assert.match(g.whyNot('look'), /看不穿/); assert.equal(g.look(0), null);
  g.turnBack(); assert.equal(g.ready, 2); assert.ok(see(g, [0, 0, 1]).ok); assert.equal(g.ready, 3); assert.match(g.whyNot('tame'), /12 以下/); assert.equal(g.tame(), false);
  g.foe = 12; const at = g.B.map(x => x * D.ALLY); assert.ok(g.tame()); assert.equal(g.state, 'pick'); assert.equal(g.choices.length, 0); assert.ok(g.pick(0)); assert.equal(g.deck.length, D.START.length);
  assert.deepEqual(g.allies[0].A, at); assert.ok(g.call(0)); assert.deepEqual(g.M, D.left(at, D.I)); assert.equal(g.call(0), false); assert.ok(g.back()); assert.deepEqual(g.M, D.I); assert.equal(g.allies[0].used, false);
  // 投影會弄歪 (1, 1, 0)，等比例縮放不會
  g = duel(B, [none], 40, ['px', 'down', 'up', 'sx']); see(g, [1, 1, 0]); g.play(g.hand.indexOf('down'), 'B'); assert.equal(g.ready, 1); g.play(g.hand.indexOf('px'), 'B'); assert.equal(g.ready, 0); g.back(); assert.equal(g.ready, 1);
  // 看錯扣血；找過的方向不算一次，也不扣
  g = duel(B, [none], 40); const hp = g.hp; r = g.look([1, 0, 0]); assert.equal(r.ok, false); assert.equal(g.hp, hp - D.MISS - r.taken); assert.equal(g.turn, 2); see(g, [1, 1, 0]); g.attack(0); const at2 = g.hp; assert.ok(g.seen([1, .98, .02])); assert.equal(g.look([1, .98, .02]), null); assert.equal(g.hp, at2);
  g = duel(B, [none], 40); g.hp = 5; g.look([1, 0, 0]); assert.equal(g.state, 'lose');
  // 箭頭每回合只能轉那麼多
  g = duel(B, [none], 40); let v = [1, 0, 0], sum = 0; for (let n = 0; n < 60; n++) { const a = n * .2, u = g.aim_(v, [Math.cos(a), Math.sin(a), 0]); sum += Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * 180 / Math.PI; v = u; } near(sum, D.SWEEP, 1); near(g.sweep, 0); g.attack(0); assert.equal(g.sweep, D.SWEEP);
});
test('把手：拖到哪一格就是哪個矩陣，畫面上的樣子跟出牌的結果一樣', () => {
  let n = 0; const names = new Set();
  for (let s = 1; s <= 40; s++) {
    const g = new D.Duel(s, { deck: [...D.START, 'up', 'down', 'long', 'px', 'py', 'pz', 'hy'] }); if (s % 2) g.attack(0); if (g.state !== 'play') continue;
    for (const on of ['M', 'B']) for (const h of H.handles(g, on)) {
      assert.deepEqual(H.pull(h, 0).X, g[on]); assert.equal(H.pull(h, 0).stop, null); assert.equal(H.pull(h, 3).stop, null);
      for (const p of h.stops) {
        const r = H.pull(h, p.d + (p.d > 0 ? 4 : -4)); assert.equal(r.stop, p); const a = p.act, was = g[on]; n++;
        if (a.press != null) { assert.deepEqual(r.X, D.flat(g.B, [a.press])); assert.equal(g.whyNot('press', a.press), ''); continue; }
        if (a.back) { assert.ok(g.turnBack()); } else { names.add(g.hand[a.card]); assert.ok(g.play(a.card, a.on, a.s)); }
        if (g.state === 'play') { r.X.forEach((x, i) => near(x, g[on][i])); g.back(); assert.deepEqual(g[on], was); } else return;
      }
      // 拖到一半也是合理的矩陣，轉動時長度不會縮水
      if (h.kind === 'turn') { const half = H.pull({ ...h, base: D.I }, h.stops.at(-1).d * .5).X; D.lens(half).forEach(x => near(x, 1)); }
    }
  }
  assert.ok(n > 200 && names.size > 12, n + ' ' + names.size);
  const g = new D.Duel(1, { deck: ['sq', 'sq', 'sq', 'sq'] }); assert.equal(H.handles(g, 'M').length, 0);
});
test('教學的每一步，圖上只有該拖的東西', () => {
  const g = new D.Lesson();
  while (g.tip) {
    if (g.state === 'pick') g.next();
    const [a, b] = g.tip.want || [], hs = ['M', 'B'].flatMap(on => H.handles(g, on));
    if (D.CARDS[a]) { assert.equal(hs.length, 1); assert.equal(hs[0].on, b); assert.equal(hs[0].stops.length, 1); assert.equal(g.hand[hs[0].stops[0].act.card], a); }
    else if (a === 'press') assert.deepEqual(hs.map(h => h.stops[0].act.press), b); else if (a === 'turn') assert.ok(hs.length === 1 && hs[0].stops[0].act.back); else assert.equal(hs.length, 0, a);
    assert.ok(doStep(g));
  }
});
test('平衡：任意方向和排順序都有用，三種贏法都走得通', async () => {
  const big = ['both', 'axis', 'drawn', 'old', 'erase', 'tame'], small = ['alone', 'casual', 'blind', 'self', 'foe', 'random', '拉長', '剪切', '壓縮', '投影', '轉動'];
  const all = { ...await runAll(big, 100), ...await runAll(small, 40) }, r = Object.fromEntries(Object.entries(all).map(([k, a]) => [k, a.filter(x => x.state === 'win').length / a.length])), msg = JSON.stringify(r);
  for (const a of Object.values(all)) assert.ok(a.every(x => x.turns < 300), '打不完');
  // 不用新的打法，勝率要明顯掉下來
  assert.ok(r.both > r.axis + .2 && r.both > r.drawn + .05 && r.old < r.axis && r.old < .45, msg);
  for (const k of ['both', 'erase', 'tame']) assert.ok(r[k] > .7 && r[k] < 1, msg); assert.ok(r.casual > .45 && r.blind < .3 && r.tame > r.alone + .1, msg);
  const turns = k => all[k].reduce((t, x) => t + x.turns, 0) / all[k].length; assert.ok(turns('erase') < turns('both') * 1.3, `${turns('erase')} ${turns('both')}`);
  const fourth = all.tame.filter(x => x.wins[3]); assert.ok(fourth.filter(x => x.wins[3] === 'tame').length > fourth.length / 2);
  const share = k => { const w = all[k].flatMap(x => x.wins); return w.filter(x => x === k).length / w.length; }; assert.ok(share('erase') > .6 && share('tame') > .5, share('erase') + ' ' + share('tame'));
  for (const k of ['self', 'foe', 'random', '拉長', '剪切', '壓縮', '投影', '轉動']) assert.ok(r[k] < .15, msg);
});
