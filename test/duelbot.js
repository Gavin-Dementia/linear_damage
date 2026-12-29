// 矩陣對決的試打機器人，用同一套估分，差別在能用什麼：
// both 兩邊都乘，self 只乘自己，foe 只乘對手，casual 估分加上亂數（不細算的玩家），其餘只准出同一類牌
const { Duel, len, left, hit, opApply, CARDS } = require('../duel.js');
const ALLOW = { both: ['M', 'B'], self: ['M'], foe: ['B'] };
const sum = M => len(M, 0) + len(M, 1) + len(M, 2), top = (M, B) => Math.max(...[0, 1, 2].map(i => len(M, i) - len(B, i)));

// 只准用某一類牌
const FAMILY = { 拉長: /^(s[xyz]|up|long)$/, 剪切: /^h/, 壓縮: /^(c|down)/, 轉動: /^r/, 投影: /^p/ };
function choose(g, on, only, rnd) {
  let best = null;
  const rate = (M, B, seq) => {
    const ds = [0, 1, 2].map(i => hit(M, B, i)), i = ds.indexOf(Math.max(...ds)), win = ds[i] >= g.foe, taken = win ? 0 : hit(B, M, g.aim);
    const s = opApply(g.op, { M, B });
    const v = win ? 1e4 : (taken >= g.hp ? -1e4 : 0) + ds[i] - 1.1 * taken + 6 * top(s.M, s.B) - 5 * top(s.B, s.M) + 1.5 * (sum(s.M) - sum(s.B)) + (rnd ? 30 * rnd() : 0);
    if (!best || v > best.v) best = { v, seq, i };
  };
  const go = (M, B, seq, left_) => {
    rate(M, B, seq); if (!left_) return;
    g.hand.forEach((c, k) => { if (!c || (only && !only.test(c)) || seq.some(s => s[0] === k)) return; for (const t of on) { const C = CARDS[c].C; go(t === 'M' ? left(C, M) : M, t === 'B' ? left(C, B) : B, [...seq, [k, t]], left_ - 1); } });
  };
  go(g.M, g.B, [], g.plays); return best;
}
const LIKE = { self: ['sq', 'up', 'long', 'sx', 'sy', 'sz', 'hy'], foe: ['px', 'py', 'pz', 'down', 'cx', 'cy', 'cz'], both: ['pz', 'py', 'px', 'up', 'long', 'down', 'sq'] };
function play(seed, kind, limit = 400) {
  const g = new Duel(seed), rnd = require('../linalg.js').rng(seed + 999), use = {}; let turns = 0, plain = 0;
  while (!['win', 'lose'].includes(g.state) && turns < limit) {
    if (g.state === 'pick') { const w = LIKE[kind] || (kind === 'casual' ? LIKE.both : FAMILY[kind] ? require('../duel.js').REWARDS.filter(c => FAMILY[kind].test(c)) : []), r = c => (w.indexOf(c) + 1) || 99; g.pick(kind === 'random' ? Math.floor(rnd() * 3) : [0, 1, 2].sort((a, b) => r(g.choices[a]) - r(g.choices[b]))[0]); continue; }
    if (kind === 'random') { for (let n = 0; n < 2; n++) g.play(Math.floor(rnd() * 4), rnd() < 0.5 ? 'M' : 'B'); g.attack(Math.floor(rnd() * 3)); }
    else if (kind === 'none') g.attack([0, 1, 2].sort((a, b) => g.damage(b) - g.damage(a))[0]);
    else { const c = choose(g, ALLOW[kind] || ALLOW.both, FAMILY[kind], kind === 'casual' ? rnd : null); for (const [k, t] of c.seq) { const n = g.hand[k] + t; use[n] = (use[n] || 0) + 1; g.play(k, t); } g.attack(c.i); }
    turns++; if (g.state === 'play' && !g.M.concat(g.B).every(Number.isFinite)) throw new Error('壞掉的數字');
  }
  return { state: g.state, stage: g.stage + 1, turns, hp: g.hp, use };
}
module.exports = { play };
if (require.main === module) {
  const N = +process.argv[2] || 300;
  for (const kind of ['both', 'casual', 'self', 'foe', 'random', 'none', ...Object.keys(FAMILY)]) {
    const r = Array.from({ length: N }, (_, i) => play(i + 1, kind)), by = [1, 2, 3, 4, 5].map(s => r.filter(x => x.state === 'lose' && x.stage === s).length), use = {};
    for (const x of r) for (const k in x.use) use[k] = (use[k] || 0) + x.use[k];
    console.log(kind.padEnd(7), '勝率', (r.filter(x => x.state === 'win').length / N).toFixed(2), '輸在各關', by.join(' '), '回合', (r.reduce((s, x) => s + x.turns, 0) / N).toFixed(1), '沒打完', r.filter(x => x.turns >= 400).length);
    if (kind === 'both') console.log('   ', Object.entries(use).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ':' + n).join(' '));
  }
}
