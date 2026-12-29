// 試打機器人，用來驗證「看懂線」真的有用，也用來調難度。
// knows = 會躲主特徵向量那條線；否則只躲眼前的子彈。
const { Game } = require('../engine.js');
const LA = require('../linalg.js');
const { mul, lineDist } = LA;
const DT = 1 / 60;
const DIRS = [[0, 0]];
for (let i = 0; i < 16; i++) DIRS.push([Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);

function play(seed, kind, maxTime = 600) {
  const g = new Game(seed), rand = LA.rng(seed + 99);
  let prev = new Map(), dir = [0, 0], f = 0, home = rand() * 6.28;
  const hits = {};
  while (g.time < maxTime && g.state !== 'win' && g.state !== 'lose') {
    if (g.state === 'pick') { g.choose(Math.floor(rand() * 3)); prev = new Map(); continue; }
    if (kind !== 'idle' && f++ % 5 === 0) {               // 每 5 格才反應一次，約 83 毫秒
      const { x, y } = g.player;
      if (kind === 'knows') {                             // 站在垂直方向，取近的一側
        const n = [-g.line[1], g.line[0]], s = n[0] * x + n[1] * y >= 0 ? 1 : -1;
        home = Math.atan2(n[1] * s, n[0] * s);
      } else if (rand() < 0.02) home = rand() * 6.28;
      const goal = [0.5 * Math.cos(home), 0.5 * Math.sin(home)];
      let best = Infinity;
      for (const d of DIRS) {
        let cost = 0;
        for (const T of [0.08, 0.2, 0.35]) {
          const px = Math.max(-0.98, Math.min(0.98, x + d[0] * 0.95 * T)), py = Math.max(-0.98, Math.min(0.98, y + d[1] * 0.95 * T));
          for (const b of g.bullets) {
            if (b.arm > 0.3) continue;
            const o = prev.get(b) || [b.x, b.y, b.z];
            if (b.z + (b.z - o[2]) / (5 * DT) * T > 0.16) continue;   // 還在空中，碰不到
            const bx = b.x + (b.x - o[0]) / (5 * DT) * T, by = b.y + (b.y - o[1]) / (5 * DT) * T;
            const r = Math.hypot(bx - px, by - py);
            if (r < 0.14) cost += (0.14 - r) * 60 * (r < 0.05 ? 4 : 1);
          }
          if (Math.hypot(px, py) < 0.2) cost += 40;
          if (kind === 'knows' && (g.step_ === 'aim' || g.step_ === 'beam')) cost += Math.max(0, g.cfg.beam + 0.05 - lineDist(px, py, g.line)) * 300;
        }
        cost += Math.hypot(x + d[0] * 0.3 - goal[0], y + d[1] * 0.3 - goal[1]) * 1.5;
        if (cost < best) { best = cost; dir = d; }
      }
      prev = new Map(g.bullets.map(b => [b, [b.x, b.y, b.z]]));
    }
    g.update(DT, { mx: dir[0], my: dir[1] });
    for (const e of g.events) if (e.type === 'hit') hits[e.by] = (hits[e.by] || 0) + 1;
    g.events.length = 0;
  }
  return { state: g.state, phase: g.phase + 1, time: g.time, hits, signs: g.signs.join() };
}
module.exports = { play };

if (require.main === module) {
  const N = +process.argv[2] || 60;
  for (const kind of process.argv[3] ? [process.argv[3]] : ['idle', 'ignorant', 'knows']) {
    const r = Array.from({ length: N }, (_, i) => play(i + 1, kind)), hits = {};
    for (const x of r) for (const k in x.hits) hits[k] = (hits[k] || 0) + x.hits[k];
    const avg = k => (r.reduce((s, x) => s + x[k], 0) / N).toFixed(1);
    console.log(kind.padEnd(9), '勝率', (r.filter(x => x.state === 'win').length / N).toFixed(2), '平均階段', avg('phase'), '平均秒數', avg('time'), hits);
    const by = {};
    for (const x of r) { const b = by[x.signs] ??= [0, 0]; b[1]++; if (x.state === 'win') b[0]++; }
    console.log('  按特徵值正負', JSON.stringify(by));
  }
}
