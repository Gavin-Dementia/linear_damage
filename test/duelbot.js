// 矩陣對決的試打機器人，用同一套估分，差別在能用什麼。
// 打法：both 任意方向打、牌挑最好的順序；axis 只打 x、y、z；drawn 牌照抽到的順序乘；old 兩種限制都有；rough 方向抓得不準，差 10 度左右
// 只扣血：self 只乘自己，foe 只乘對手，casual 估分加上亂數（不細算的玩家），另外幾種只准出同一類牌
// 用技能：erase 能投影就投影，tame 專找特徵向量，alone 同 tame 但不叫隊友，mix 三種贏法看情況，easy 是 mix 加上亂數，blind 找特徵向量不仔細看
const { Duel, len, cap, top, best, opApply, CARDS, REWARDS, PRESS, SIDES, TAME, flat, UNITS, AXES, GRID, reach, POWER } = require('../duel.js'), SK = require('../duel-skill.js'), LA = require('../linalg.js');
const ALLOW = { self: ['M'], foe: ['B'] }, SKILL = ['erase', 'tame', 'alone', 'mix', 'easy', 'blind'];
const sum = M => len(M, 0) + len(M, 1) + len(M, 2), pts = n => Math.max(1, Math.round(POWER * n));
const FAMILY = { 拉長: /^(s[xyz]|up|long)$/, 剪切: /^h/, 壓縮: /^(c|down)/, 轉動: /^r/, 投影: /^p/ };
// 每張牌試哪幾格：拉長壓縮用最強的，剪切試兩邊，轉動試 45 度和 90 度
const STEPS = c => c[0] === 'h' ? [0, 3] : c[0] === 'r' ? [1, 2, 3] : [CARDS[c].steps.length - 1];
const LOOK = GRID.filter((_, i) => i < 13 || i % 2);

function choose(g, kind, rnd) {
  const on = ALLOW[kind] || ['M', 'B'], only = FAMILY[kind], skill = SKILL.includes(kind), noise = kind === 'casual' || kind === 'easy', kill = { erase: 40, mix: 14, easy: 14 }[kind] || 0, hunt = { tame: 50, alone: 50, blind: 50, mix: 20, easy: 20 }[kind] || 0;
  // 專心收服的，血打到一半就夠了
  const pure = ['tame', 'alone', 'blind'].includes(kind), mine = kind === 'axis' || kind === 'old' ? AXES : LOOK, sorted = kind === 'drawn' || kind === 'old', seen = new Set();
  let win = null; const took = (B, v) => SK.eigenAt(B, v) !== null;
  const rate = (s, seq) => {
    const M = cap(s.M), B = cap(s.B), h = top(M, B, mine), n = pts(h.n), ends = [{ act: ['attack', h.u], foe: g.foe - n, B, n }];
    if (skill && kill) for (const is of [[0], [1], [2], [0, 1], [0, 2], [1, 2]]) if (is.length <= SIDES && is.every(j => len(B, j) > 1e-9 && len(M, j) + 1e-9 >= PRESS * len(B, j))) ends.push({ act: ['press', is], foe: g.foe, B: flat(B, is), n: 0 });
    let have = g.found;
    if (skill && hunt && !g.looked) { const live = g.found.filter(v => took(B, v)), more = SK.eigen(B, live); if (live.length + more.length >= 3 && more.length) ends.push({ act: ['look', more[0]], foe: g.foe - n, B, n, add: more[0] }); }
    for (const e of ends) {
      const erased = !SK.rank(e.B), won = e.foe <= 0 || erased, taken = won || s.safe ? 0 : pts(reach(e.B, g.aim) - reach(M, g.aim)), a = opApply(g.op, { M, B: e.B }), all = e.add ? [...have, e.add] : have;
      let v = won ? 1e4 : (taken >= g.hp ? -1e4 : 0) + (pure ? Math.min(e.n, Math.max(0, g.foe - g.boss.hp * TAME)) : e.n * (kind === 'erase' ? 0.2 : 1)) - 1.1 * taken + 6 * top(a.M, a.B, mine).n - 5 * top(a.B, a.M, UNITS).n + 1.5 * (sum(a.M) - sum(a.B)) + (noise ? 30 * rnd() : 0) - (s.call ? 3 : 0);
      if (kind === 'erase' && won && !erased) v -= 9.9e3;
      if (kill && !won) v += kill * (3 - SK.rank(a.B)) + kill / 2 * [0, 1, 2].filter(j => len(a.B, j) > 1e-9 && len(a.M, j) + 1e-9 >= PRESS * len(a.B, j)).length;
      if (hunt) { const live = SK.pick(all.filter(u => took(a.B, u))).length; v += hunt * live + hunt * 0.3 * (all.length - live) + (live === 3 && e.foe <= g.boss.hp * TAME ? 200 : 0) - (won && pure ? 9.95e3 : 0); }
      if (hunt && !won && SK.eigen(a.B).length === 3) v += hunt * 0.8;
      if (!win || v > win.v) win = { v, seq, act: e.act };
    }
  };
  // 乘完一樣的只估一次
  const put = (s, t, C) => ({ ...s, [t]: LA.times(C || s[t], s[t]) });
  const go = (s, seq, n) => {
    const key = [...s.M, ...s.B].map(x => Math.round(x * 1e4)).join() + [!!s.safe, !!s.turned, !!s.call, seq.filter(q => q[0] === 'play').map(q => q[1]).sort()] + (sorted ? s.at : ''); if (seen.has(key)) return; seen.add(key);
    rate(s, seq); if (!n) return;
    g.hand.forEach((c, k) => { if (!c || (sorted && k < s.at) || (only && !only.test(c)) || seq.some(q => q[0] === 'play' && q[1] === k)) return; for (const t of on) for (const p of STEPS(c)) go({ ...put(s, t, CARDS[c].steps[p].C), at: k + 1 }, [...seq, ['play', k, t, p]], n - 1); });
    if (!skill) return;
    if (!s.safe && g.hid !== g.turn - 1 && SK.rank(s.B) < 3) go({ ...s, safe: true }, [...seq, ['hide']], n - 1);
    if (!s.turned && !g.whyNot('turn')) go({ ...put(s, g.last.on === 'b' ? 'B' : 'M', SK.inverse(g.last.C)), turned: true }, [...seq, ['turnBack']], n - 1);
    if (kind !== 'alone') g.allies.forEach((a, k) => { if (!a.used && !seq.some(q => q[0] === 'call' && q[1] === k)) go({ ...put(s, 'M', a.A), call: true }, [...seq, ['call', k]], n - 1); });
  };
  go({ M: g.M, B: g.B, safe: g.safe, turned: g.turned, at: 0 }, [], g.plays); return win;
}
const LIKE = { self: ['sq', 'up', 'long', 'sx', 'sy', 'sz', 'hy'], foe: ['px', 'py', 'pz', 'down', 'cx', 'cy', 'cz'], both: ['pz', 'py', 'px', 'up', 'long', 'down', 'sq'], tame: ['up', 'long', 'sq', 'down', 'sx', 'sy', 'sz'] };
LIKE.blind = LIKE.alone = LIKE.tame;
// 不仔細看：隨便轉十個方向，挑看起來最接近的
const any = rnd => SK.unit([0, 1, 2].map(() => rnd() * 2 - 1));
function glance(g, rnd) {
  const have = g.known.filter(f => f.ok).map(f => f.v), off = v => { const w = LA.mul(g.B, ...v); return SK.len(w) < 1e-6 ? 0 : SK.angle(w, v); };
  return Array.from({ length: 10 }, () => any(rnd)).filter(v => have.every(u => SK.angle(u, v) > 20)).sort((a, b) => off(a) - off(b))[0] || [1, 0, 0];
}
function play(seed, kind, limit = 300, opt = {}) {
  const g = new Duel(seed, opt), rnd = LA.rng(seed + 999), use = {}, power = []; let turns = 0;
  const count = n => { use[n] = (use[n] || 0) + 1; }, axis = kind === 'axis' || kind === 'old';
  while (!['win', 'lose'].includes(g.state) && turns < limit) {
    if (g.state === 'pick') { const w = LIKE[kind] || (FAMILY[kind] ? REWARDS.filter(c => FAMILY[kind].test(c)) : LIKE.both), r = c => (w.indexOf(c) + 1) || 99; g.pick(kind === 'random' ? Math.floor(rnd() * 3) : [0, 1, 2].sort((a, b) => r(g.choices[a]) - r(g.choices[b]))[0]); continue; }
    if (kind === 'random') { for (let n = 0; n < 3; n++) g.play(Math.floor(rnd() * 5), rnd() < 0.5 ? 'M' : 'B'); if (g.state === 'play') g.attack(any(rnd)); }
    else if (kind === 'none') g.attack(g.best.u);
    else {
      if (SKILL.includes(kind) && kind !== 'erase' && g.tame()) continue;
      const c = choose(g, kind, rnd); for (const [f, ...a] of c.seq) { count(f === 'play' ? g.hand[a[0]] + a[1] : f); g[f](...a); if (g.state !== 'play') break; }
      if (g.state !== 'play') continue; if (g.stage && c.act[0] !== 'attack') count(c.act[0]);
      if (c.act[0] === 'look') { if (!g.look(kind === 'blind' ? glance(g, rnd) : c.act[1])) { if (kind !== 'blind') throw new Error('看不了'); g.attack(0); } if (g.looked && g.state === 'play') continue; }
      else if (c.act[0] === 'attack') { let u = axis ? c.act[1] : g.best.u; if (kind === 'rough') { const e = any(rnd); u = u.map((x, i) => x + e[i] * .22); } count(AXES.some(a => SK.angle(a, u) < 2) ? '軸' : '斜'); g.attack(u); }
      else if (!g[c.act[0]](c.act[1])) throw new Error('做不了 ' + c.act);
    }
    turns++; if (g.state === 'play' && g.turn === 3) power[g.stage] = sum(g.M);
    if (g.state === 'play' && !g.M.concat(g.B).every(Number.isFinite)) throw new Error('壞掉的數字');
  }
  return { state: g.state, stage: g.stage + 1, turns, hp: g.hp, use, wins: g.wins, power };
}
const KINDS = ['both', 'axis', 'drawn', 'old', 'rough', 'erase', 'tame', 'alone', 'mix', 'easy', 'blind', 'casual', 'self', 'foe', 'random', 'none', ...Object.keys(FAMILY)];
// 好幾種打法同時跑，用滿每個核心
function runAll(kinds, N) {
  const { Worker } = require('node:worker_threads'), jobs = []; for (const k of kinds) for (let i = 0; i < N; i += 20) jobs.push([k, i + 1, Math.min(N, i + 20)]);
  const out = Object.fromEntries(kinds.map(k => [k, []])), n = Math.min(jobs.length, require('node:os').availableParallelism());
  return Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => {
    const w = new Worker(__filename), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(ok); };
    w.on('message', ([k, a, r]) => { r.forEach((x, i) => { out[k][a - 1 + i] = x; }); next(); }); w.on('error', no); next();
  }))).then(() => out);
}
module.exports = { play, runAll };
const W = require('node:worker_threads');
if (!W.isMainThread && W.parentPort && require.main === module) W.parentPort.on('message', ([k, a, b]) => W.parentPort.postMessage([k, a, Array.from({ length: b - a + 1 }, (_, i) => play(a + i, k))]));
else if (require.main === module) {
  const N = +process.argv[2] || 300, kinds = process.argv[3]?.split(',') || KINDS;
  runAll(kinds, N).then(all => { for (const kind of kinds) {
    const r = all[kind], by = [1, 2, 3, 4, 5].map(s => r.filter(x => x.state === 'lose' && x.stage === s).length), use = {}, how = { hit: 0, erase: 0, tame: 0 }, per = [0, 1, 2, 3, 4].map(() => ({ hit: 0, erase: 0, tame: 0 }));
    for (const x of r) { for (const k in x.use) use[k] = (use[k] || 0) + x.use[k]; x.wins.forEach((w, i) => { how[w]++; per[i][w]++; }); }
    console.log(kind.padEnd(7), '勝率', (r.filter(x => x.state === 'win').length / N).toFixed(2), '輸在各關', by.join(' '), '回合', (r.reduce((s, x) => s + x.turns, 0) / N).toFixed(1), '贏法 扣血/消滅/收服', per.map(p => `${p.hit}/${p.erase}/${p.tame}`).join('  '), '第 3 回合 M 三列長度的和', per.map((_, i) => { const a = r.map(x => x.power[i]).filter(Boolean); return (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1); }).join(' '), '沒打完', r.filter(x => x.turns >= 300).length);
    if (process.argv[4]) console.log('   ', Object.entries(use).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, n]) => k + ':' + n).join(' '));
  } });
}
