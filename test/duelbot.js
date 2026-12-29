// 矩陣對決的試打機器人，用同一套估分，差別在能用什麼。
// 只扣血：both 兩邊都乘，self 只乘自己，foe 只乘對手，casual 估分加上亂數（不細算的玩家），另外幾種只准出同一類牌
// 用技能：erase 能投影就投影，tame 專找特徵向量，alone 同 tame 但不叫隊友，mix 三種贏法看情況，easy 是 mix 加上亂數，blind 找特徵向量不仔細看
const { Duel, len, left, hit, opApply, CARDS, REWARDS, PRESS, SIDES, TAME, flat } = require('../duel.js'), SK = require('../duel-skill.js'), LA = require('../linalg.js');
const ALLOW = { both: ['M', 'B'], self: ['M'], foe: ['B'] }, SKILL = ['erase', 'tame', 'alone', 'mix', 'easy', 'blind'];
const sum = M => len(M, 0) + len(M, 1) + len(M, 2), top = (M, B) => Math.max(...[0, 1, 2].map(i => len(M, i) - len(B, i)));
const FAMILY = { 拉長: /^(s[xyz]|up|long)$/, 剪切: /^h/, 壓縮: /^(c|down)/, 轉動: /^r/, 投影: /^p/ };

function choose(g, kind, rnd) {
  const on = ALLOW[kind] || ALLOW.both, only = FAMILY[kind], skill = SKILL.includes(kind), noise = kind === 'casual' || kind === 'easy', kill = { erase: 40, mix: 14, easy: 14 }[kind] || 0, hunt = { tame: 34, alone: 34, blind: 34, mix: 20, easy: 20 }[kind] || 0;
  let best = null; const took = (B, v) => SK.eigenAt(B, v) !== null, sizes = g.foe / g.boss.hp;
  const rate = (s, seq) => {
    const ds = [0, 1, 2].map(i => hit(s.M, s.B, i)), i = ds.indexOf(Math.max(...ds)), ends = [{ act: ['attack', i], foe: g.foe - ds[i], B: s.B, n: ds[i] }];
    if (skill && kill) for (const is of [[0], [1], [2], [0, 1], [0, 2], [1, 2]]) if (is.length <= SIDES && is.every(j => len(s.B, j) > 1e-9 && len(s.M, j) + 1e-9 >= PRESS * len(s.B, j))) ends.push({ act: ['press', is], foe: g.foe, B: flat(s.B, is), n: 0 });
    let have = g.found;
    if (skill && hunt) { const live = g.found.filter(v => took(s.B, v)), more = SK.eigen(s.B, live); have = g.found; if (live.length + more.length >= 3) { if (more.length) ends.push({ act: ['look', more[0]], foe: g.foe, B: s.B, n: 0, add: more[0] }); } }
    for (const e of ends) {
      const erased = !SK.rank(e.B), win = e.foe <= 0 || erased, taken = win || s.safe ? 0 : hit(e.B, s.M, g.aim), a = opApply(g.op, { M: s.M, B: e.B }), all = e.add ? [...have, e.add] : have;
      let v = win ? 1e4 : (taken >= g.hp ? -1e4 : 0) + e.n * (kind === 'erase' ? 0.2 : 1) - 1.1 * taken + 6 * top(a.M, a.B) - 5 * top(a.B, a.M) + 1.5 * (sum(a.M) - sum(a.B)) + (noise ? 30 * rnd() : 0) - (s.call ? 3 : 0);
      if (kind === 'erase' && win && !erased) v -= 9.9e3;
      if (kill && !win) v += kill * (3 - SK.rank(a.B)) + kill / 2 * [0, 1, 2].filter(j => len(a.B, j) > 1e-9 && len(a.M, j) + 1e-9 >= PRESS * len(a.B, j)).length;
      if (hunt) { const live = SK.pick(all.filter(u => took(a.B, u))).length; v += hunt * live + hunt * 0.3 * (all.length - live) + (live === 3 && e.foe <= g.boss.hp * TAME ? 200 : 0) - (win && kind !== 'mix' && kind !== 'easy' && live ? 5e3 : 0); }
      if (hunt && !win && SK.eigen(a.B).length === 3) v += hunt * 0.8;
      if (!best || v > best.v) best = { v, seq, act: e.act };
    }
  };
  const go = (s, seq, n) => {
    rate(s, seq); if (!n) return;
    g.hand.forEach((c, k) => { if (!c || (only && !only.test(c)) || seq.some(q => q[0] === 'play' && q[1] === k)) return; for (const t of on) go({ ...s, [t]: left(CARDS[c].C, s[t]) }, [...seq, ['play', k, t]], n - 1); });
    if (!skill) return;
    if (!s.safe && SK.rank(s.B) < 3 && g.hid !== g.turn - 1) go({ ...s, safe: true }, [...seq, ['hide']], n - 1);
    if (!s.turned && !g.whyNot('turn')) { const t = g.last.on === 'b' ? 'B' : 'M'; go({ ...s, turned: true, [t]: left(SK.inverse(g.last.C), s[t]) }, [...seq, ['turnBack']], n - 1); }
    if (kind !== 'alone') g.allies.forEach((a, k) => { if (!a.used && !seq.some(q => q[0] === 'call' && q[1] === k)) go({ ...s, call: true, M: left(a.A, s.M) }, [...seq, ['call', k]], n - 1); });
  };
  go({ M: g.M, B: g.B, safe: g.safe, turned: g.turned }, [], g.plays); return best;
}
const LIKE = { self: ['sq', 'up', 'long', 'sx', 'sy', 'sz', 'hy'], foe: ['px', 'py', 'pz', 'down', 'cx', 'cy', 'cz'], both: ['pz', 'py', 'px', 'up', 'long', 'down', 'sq'], tame: ['up', 'long', 'sq', 'down', 'sx', 'sy', 'sz'] };
LIKE.blind = LIKE.alone = LIKE.tame;
// 不仔細看：隨便轉十個方向，挑看起來最接近的
function glance(g, rnd) {
  const have = g.known.filter(f => f.ok).map(f => f.v), off = v => { const w = LA.mul(g.B, ...v); return SK.len(w) < 1e-6 ? 0 : SK.angle(w, v); };
  return Array.from({ length: 10 }, () => SK.unit([0, 1, 2].map(() => rnd() * 2 - 1))).filter(v => have.every(u => SK.angle(u, v) > 20)).sort((a, b) => off(a) - off(b))[0] || [1, 0, 0];
}
function play(seed, kind, limit = 300) {
  const g = new Duel(seed), rnd = LA.rng(seed + 999), use = {}, power = []; let turns = 0;
  const count = n => { use[n] = (use[n] || 0) + 1; };
  while (!['win', 'lose'].includes(g.state) && turns < limit) {
    if (g.state === 'pick') { const w = LIKE[kind] || (FAMILY[kind] ? REWARDS.filter(c => FAMILY[kind].test(c)) : LIKE.both), r = c => (w.indexOf(c) + 1) || 99; g.pick(kind === 'random' ? Math.floor(rnd() * 3) : [0, 1, 2].sort((a, b) => r(g.choices[a]) - r(g.choices[b]))[0]); continue; }
    if (kind === 'random') { for (let n = 0; n < 2; n++) g.play(Math.floor(rnd() * 4), rnd() < 0.5 ? 'M' : 'B'); if (g.state === 'play') g.attack(Math.floor(rnd() * 3)); }
    else if (kind === 'none') g.attack([0, 1, 2].sort((a, b) => g.damage(b) - g.damage(a))[0]);
    else {
      if (SKILL.includes(kind) && kind !== 'erase' && g.tame()) continue;
      const c = choose(g, kind, rnd); for (const [f, ...a] of c.seq) { count(f === 'play' ? g.hand[a[0]] + a[1] : f); g[f](...a); if (g.state !== 'play') break; }
      if (g.state !== 'play') continue; if (g.stage && c.act[0] !== 'attack') count(c.act[0]);
      if (c.act[0] === 'look') { if (!g.look(kind === 'blind' ? glance(g, rnd) : c.act[1])) { if (kind !== 'blind') throw new Error('看不了'); g.attack(0); } }
      else if (!g[c.act[0]](c.act[1])) throw new Error('做不了 ' + c.act);
    }
    turns++; if (g.state === 'play' && g.turn === 3) power[g.stage] = sum(g.M);
    if (g.state === 'play' && !g.M.concat(g.B).every(Number.isFinite)) throw new Error('壞掉的數字');
  }
  return { state: g.state, stage: g.stage + 1, turns, hp: g.hp, use, wins: g.wins, power };
}
module.exports = { play };
if (require.main === module) {
  const N = +process.argv[2] || 300, kinds = process.argv[3]?.split(',') || ['both', 'erase', 'tame', 'alone', 'mix', 'easy', 'blind', 'casual', 'self', 'foe', 'random', 'none', ...Object.keys(FAMILY)];
  for (const kind of kinds) {
    const r = Array.from({ length: N }, (_, i) => play(i + 1, kind)), by = [1, 2, 3, 4, 5].map(s => r.filter(x => x.state === 'lose' && x.stage === s).length), use = {}, how = { hit: 0, erase: 0, tame: 0 }, per = [0, 1, 2, 3, 4].map(() => ({ hit: 0, erase: 0, tame: 0 }));
    for (const x of r) { for (const k in x.use) use[k] = (use[k] || 0) + x.use[k]; x.wins.forEach((w, i) => { how[w]++; per[i][w]++; }); }
    console.log(kind.padEnd(7), '勝率', (r.filter(x => x.state === 'win').length / N).toFixed(2), '輸在各關', by.join(' '), '回合', (r.reduce((s, x) => s + x.turns, 0) / N).toFixed(1), '贏法 扣血/消滅/收服', per.map(p => `${p.hit}/${p.erase}/${p.tame}`).join('  '), '第 3 回合 M 三列長度的和', per.map((_, i) => { const a = r.map(x => x.power[i]).filter(Boolean); return (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1); }).join(' '), '沒打完', r.filter(x => x.turns >= 300).length);
    if (process.argv[4]) console.log('   ', Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, n]) => k + ':' + n).join(' '));
  }
}
