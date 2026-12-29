// 每個實驗的「作用」：用填的數字說這個結果做了什麼。
// does(r, v, x) 回傳文字和算式，算式的寫法見 formula.js。r 是 calc 的結果，v 是填的數字，x 是按鈕的狀態
(function (root) {
  'use strict';
  const { q, ZERO, ONE, add, sub, mul, div, num, val, show, dec, isZero, dot, col, mm, T } = LM;
  const neg = x => sub(ZERO, x), abs = x => typeof x === 'number' ? Math.abs(x) : x.n < 0n ? neg(x) : x, sub1 = i => '₁₂₃'[i];
  const plain = x => typeof x === 'number' ? dec(x) : show(x);
  // 顯示的數字有捨入就加「約」
  const say = x => (FM.rounded(x) ? '約 ' : '') + plain(x), vec = v => `(${v.map(plain).join(', ')})`;
  const times = x => `變成 ${say(x)} 倍`, ones = [ONE, ONE, ONE];
  const list = (cs, vs) => cs.flatMap((c, i) => [...(i ? ['+'] : []), c, col(vs[i])]);

  // x 的 n 次方，太大或太小時用對數算，寫成 a×10^e
  function big(x, n) {
    const a = Math.abs(val(x)); if (a === 0 || a === 1) return String(a && (val(x) < 0 && n % 2 ? '−1' : 1));
    const l = n * Math.log10(a), s = val(x) < 0 && n % 2 ? '−' : ''; let e = Math.floor(l), m = (10 ** (l - e)).toFixed(2); if (m === '10.00') { m = '1.00'; e++; }
    return Math.abs(l) < 6 ? say(val(x) ** n) : `約 ${s}${m}×10${String(e).replace(/./g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d] || '⁻')}`;
  }
  // 差距每次乘 ratio，幾次之後剩不到 1%
  const until = ratio => ratio < 1e-9 ? 1 : Math.max(1, Math.ceil(Math.log(0.01) / Math.log(ratio) - 1e-9));
  // 3×3 的 A 對特徵值 l 的方向：跟 A − lI 的每一列垂直。算不準就不給
  function axis(A, l) {
    const B = A.map((x, i) => i % 4 ? x : x - l), r = [0, 3, 6].map(i => B.slice(i, i + 3)), size = Math.max(...A.map(Math.abs));
    const c = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => { const [a, b] = [r[i], r[j]]; return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0];
    const n = Math.hypot(...c); if (!(n > 0)) return null;
    const s = c.find(x => Math.abs(x) > 1e-9 * n) < 0 ? -n : n, v = c.map(x => Math.abs(x / n) < 1e-6 ? 0 : x / s);
    return Math.hypot(...r.map(w => w[0] * v[0] + w[1] * v[1] + w[2] * v[2])) < 1e-5 * size ? v : null;
  }

  const USE = {
    elim: {
      tell: '三條方程式一起成立的答案在哪裡？把每條方程式畫成一塊平板，看它們碰在哪一點。',
      good: '把三個互相牽扯的條件，一步一步化成一次只要算一個數。',
      use: '算電路每個點的電壓、結構每根桿子受的力，都是解一組這樣的方程式。',
      does({ e }) {
        const n = e.steps.length - 2, free = 3 - e.rank;
        return [e.result === 'one' ? `x = ${vec(e.x)} 讓三條方程式同時成立，別的 x 都不行。` : e.result === 'none' ? '三條方程式互相衝突，沒有 x 能讓它們同時成立。'
          : `${free} 個變數可以自己選，其他變數跟著決定。條件不夠，定不出一個答案。`,
        e.rank === 3 ? '三個軸元都不是 0，所以換任何 b 都剛好有一個解。' : `軸元只有 ${e.rank} 個，所以有的 b 無解，有的 b 有無限多解。`,
        n ? `消去 A 用了 ${n} 步。換一個 b，左邊這 ${n} 步都一樣，只有右邊要重算。` : '這個 A 不用消去，換哪個 b 都直接代回。'];
      },
    },
    lu: {
      tell: '把一個斜的盒子一步一步推正，每推一次就記下推了多少。',
      good: '記下來之後，同樣的 A 再遇到新的題目，不用從頭推。',
      use: '同一個 A 要解很多個 b 時用。例如 NumPy 的 solve 就是先做 LU 分解。',
      does({ A, f, inv }) {
        const D = abs(f.det), out = [isZero(D) ? `體積 1 的立方體壓成${['一點', '一條線', '一個平面'][LM.four(A).rank]}，體積是 0，回不去。` : `體積 1 的立方體，乘 A 之後體積是 ${say(D)}。任何形狀的體積都${times(D)}${f.sign && f.det.n < 0n ? '，而且翻面' : ''}。`];
        if (!inv) return [...out, 'U 的對角線有 0，代回時要除以它，所以不是每個 b 都有解。'];
        const b = mm(f.P, col(ones)), c = mm(LM.inverse(f.L), b), x = mm(inv, col(ones)), p = f.log.some(s => s.swap) ? '（先照 P 換列）' : '';
        return [...out, `有了 L 和 U，解 Ax = b 只要代兩次。拿 b = (1, 1, 1) 來試${p}，先解 Lc = b：`, [f.L, c, '=', b], '再解 Ux = c，x 就是答案：', [f.U, x, '=', c],
          '矩陣大的時候差很多。1000×1000 的 A，分解一次約 3.3 億次乘法，之後每個 b 只要約 100 萬次。'];
      },
    },
    vs: {
      tell: '有些範圍，在裡面怎麼加、怎麼伸縮都出不去。這裡試試看哪些範圍是這樣。',
      good: '確定一個範圍裡的東西，加起來和伸縮之後還是同一類東西。',
      use: '兩段聲音可以相加，也可以調大聲小聲，結果還是一段聲音。聲音、圖片都能當成向量來算。',
      does(r) {
        if (r.empty) return ['沒有東西符合這個條件。'];
        if (r.s === 'quad') return ['可以相加，可以乘正數，不能乘負數。重量、人數這種不能是負的量就像這樣。'];
        if (r.s === 'axes') return ['留在同一條軸上，加和乘都沒問題。兩條軸各拿一個來加，就跑到軸外面。'];
        if (r.flat) return ['整個平面。兩個不同方向的向量，就能組合出每一點。'];
        const d = LM.tidy([r.b, neg(r.a)]);
        if (isZero(r.c)) return [`只要記一個方向 ${vec(d)}，就能寫出整條線：每一點都是它的倍數。`, 'u 和 w 不管怎麼加、怎麼乘，結果都在這條線上。'];
        const g = r.u.map((x, i) => sub(x, r.w[i]));
        return [`這條線是過原點、方向 ${vec(d)} 的線，平移之後得到的。`, ...(r.has(r.u) && r.has(r.w) ? ['線上兩點相減，平移的量消掉，差落在過原點的那條線上：', [r.a, '·', g[0], '+', r.b, '·', g[1], '=', ZERO]] : [])];
      },
    },
    space: {
      tell: '有三支箭頭，只能拉長、縮短、反過來、接起來走。走得到哪些地方？',
      good: '知道哪些目標做得到，哪些怎麼調都做不到。',
      use: '整理資料時，秩比行數少，代表有的欄位能由別的欄位算出來，不用另外量。',
      does({ s, e }, v) {
        const A = LabMath.rows(v.A, 3), c = T(A), k = s.rank, out = [`x 有三個數可以調，Ax ${k < 3 ? '只' : ''}到得了 ${k} 維${['，永遠是 0', '：一條線上的點', '：一個平面上的點', '：空間裡每一點'][k]}。`];
        const free = [0, 1, 2].filter(j => !s.pivotCols.includes(j));
        if (free.length && k) out.push(`${free.map(j => 'a' + sub1(j)).join('、')} 沒有帶來新的方向，用前面的行就組得出來：`, ...free.map((j, i) => ['a' + sub1(j), '=', col(c[j]), '=', ...list(s.pivotCols.map(p => neg(s.nullspace[i][p])), s.pivotCols.map(p => c[p]))]));
        out.push(e.result === 'none' ? 'b 不在到得了的範圍裡，怎麼調 x 都得不到它。' : `要得到 b，三行各拿 ${e.x.map(show).join('、')} 份。`);
        return out;
      },
    },
    null: {
      tell: '矩陣會把點搬到新的位置。這裡找出哪些點會被搬到正中央，看不出原來在哪裡。',
      good: '知道哪些改變，從結果上完全看不出來。',
      use: '人眼把光變成三個數。兩種不同的光，差別剛好在零空間裡的話，看起來就是同一個顏色。',
      does({ A, f, x, y }) {
        if (!f.nul.length) return ['不同的 x 一定得到不同的 Ax，沒有資訊不見。知道 Ax 就能倒推出 x：', ['x', '=', LM.inverse(A), col(y), '=', col(x)]];
        return [`x 沿著 ${f.nul.map((_, i) => 's' + sub1(i)).join('、')} 的方向改，Ax 都不變。所以只知道 Ax，倒推不出原來的 x。`,
          ...f.nul.flatMap((s, i) => { const z = x.map((t, j) => add(t, s[j])); return [`x + s${sub1(i)} = ${vec(z)}，結果跟 x 一樣：`, [A, col(z), '=', col(y), '=', A, col(x)]]; })];
      },
    },
    four: {
      tell: '左邊放進一個點，右邊出來一個點。看左邊哪些會被丟掉，右邊哪些地方到得了。',
      good: '把「被丟掉的」和「有用的」分開來看。',
      use: '電路裡，流進每一點的電流要等於流出的。把線路怎麼接寫成矩陣，符合這個條件的電流就是左零空間。',
      does({ A, f }, v, x) {
        if (x.left) return f.left.length ? [`Ax = b 要有解，b 要跟左零空間垂直，也就是符合 ${f.left.length} 個條件：`, ...f.left.map(y => `${LabMath.poly(y.map((c, i) => [c, 'b' + sub1(i)]))} = 0`)] : ['左零空間只有 0，對 b 沒有條件。每個 b 都有解。'];
        if (!f.nul.length) return ['零空間只有 0，x 的每一份都會影響 Ax，一點都不會丟掉。'];
        if (!f.rank) return ['A 是 0，x 全部被丟掉，Ax 永遠是 0。'];
        // 先扣掉在零空間上的投影，剩下的就在列空間
        const w = LM.gram(f.nul).w, n = w.reduce((s, u) => { const k = div(dot(u, ones), dot(u, u)); return s.map((t, i) => add(t, mul(k, u[i]))); }, [ZERO, ZERO, ZERO]), r = ones.map((t, i) => sub(t, n[i]));
        return ['每個 x 都能拆成兩份：一份在列空間，一份在零空間。拿 x = (1, 1, 1) 來試：', [col(ones), '=', col(r), '+', col(n)], '乘 A 之後，零空間那一份變成 0，只有列空間那一份有作用：', [A, col(r), '=', A, col(ones), '=', mm(A, col(ones))]];
      },
    },
    fit: {
      tell: '一堆點沒有排成一直線。找一條離它們最近的線。',
      good: '把有誤差的資料變成一條線，再拿來猜還沒量的地方。',
      use: '從量到的點畫趨勢線。試算表的線性趨勢線就是這樣算的。',
      // 往後一格的預測。圖上也畫這一點
      next(r) { if (!r.f.ok) return null; const t = add(r.Q.reduce((m, p) => sub(p[0], m).n > 0n ? p[0] : m, r.Q[0][0]), ONE); return { t, b: add(r.f.C, mul(r.f.D, t)) }; },
      does(r) {
        const f = r.f; if (!f.ok) return ['每個點的 t 都一樣，看不出 t 變了之後 b 會怎樣，所以不能預測。'];
        const n = this.next(r), rms = Math.sqrt(num(f.E) / r.Q.length);
        return [isZero(f.D) ? 'b 不隨 t 上升或下降，每個 t 都預測同一個數。' : `t 每加 1，線上的 b ${f.D.n > 0n ? '加' : '減'} ${say(abs(f.D))}。`, `拿來預測，t = ${show(n.t)} 時的 b（圖上的虛線圈）：`, [f.C, '+', f.D, '·', n.t, '=', n.b],
          isZero(f.E) ? '每個點都在線上，沒有誤差。' : `點離線的鉛直距離，平方平均再開根號是 ${say(rms)}。離這些點越遠，預測越不可靠。`];
      },
    },
    gs: {
      tell: '拿第一支箭頭當一條軸，再找出另外兩條，三條互相垂直。',
      good: '得到一組互相垂直的軸。要知道一個東西在每條軸上有多長，看影子就好。',
      use: '電腦算趨勢線時，常先把資料換到互相垂直的軸上（叫 QR 分解），這樣捨入的誤差比較小。',
      does({ g }) {
        if (g.rank < 3) return [`三個向量只有 ${g.rank} 個不同的方向，組合不出整個空間。多出來的扣完就是 0。`];
        const c = g.w.map(w => div(dot(w, ones), dot(w, w)));
        return ['三個方向互相垂直，要知道一個向量在每個方向有多少，各做一次內積就好，不用解方程組。拿 x = (1, 1, 1) 來試：', ...g.w.map((w, i) => [`${'ABC'[i]} 的份數`, '=', { over: [[[w], col(ones)], [[w], col(w)]] }, '=', c[i]]), '三份加起來就是 x：', [...list(c, g.w), '=', col(ones)]];
      },
    },
    det: {
      tell: '矩陣會把方格拉開、推斜。這裡數一數，面積變成幾倍。',
      good: '一個數字就說出面積（立體是體積）變成幾倍、有沒有翻面、有沒有壓扁。',
      use: '3D 遊戲用行列式的正負，判斷三角形是正面還是背面。背面看不到，不用畫。',
      does({ d }, v) {
        const D = abs(d), [a, b, c, e] = v.A, len = (x, y) => Math.sqrt(num(add(mul(x, x), mul(y, y)))), out = [];
        if (isZero(d)) out.push(v.A.every(isZero) ? '壓成一點，回不去。每個圖形的面積都變成 0。' : '壓扁，回不去。每個圖形都壓到同一條線上，面積變成 0。');
        else out.push(d.n < 0n ? `翻面，面積${times(D)}。面積 1 的方格變成面積 ${say(D)}，圖上的 F 變成鏡像。` : `面積${times(D)}。面積 1 的方格變成面積 ${say(D)}。`, '換成別的圖形也一樣，圓、三角形的面積都乘這個數。');
        out.push(`${isZero(d) ? '' : LM.same(D, ONE) ? '1 倍就是面積沒變，長度和形狀還是可能會變。' : `變的是面積，不是每個長度都乘 ${plain(D)}。`}這裡橫邊的長度從 1 變成 ${say(len(a, c))}，直邊從 1 變成 ${say(len(b, e))}。`);
        const k = D.d === 1n && D.n > 1n && D.n < 10n ? D : q(2), K = v.A.map(x => mul(k, x));
        return [...out, `把 A 的每個數都乘 ${show(k)} 是另一件事。那樣長和寬都乘 ${show(k)}，面積要乘兩次：`, [`det(${show(k)}A)`, '=', { det: LabMath.rows(K, 2) }, '=', { M: k, sup: 2 }, '·', d, '=', LM.det2(K)], '3×3 的矩陣，行列式是體積的倍數。'];
      },
    },
    eigen: {
      tell: '矩陣會讓箭頭轉向。這裡找出哪些方向的箭頭不會轉，只會變長或變短。',
      good: '找到不轉的方向，矩陣在那裡就只是乘一個倍數。',
      use: '橋和房子會以哪些頻率搖晃，是從特徵值算出來的。',
      does(r, v) {
        const D = LM.diag2(LabMath.rows(v.A, 2)), one = l => { const a = val(l); return a === 0 ? '變成 0' : a === 1 ? '不變' : a === -1 ? '長度不變，方向相反' : `長度${times(abs(l))}，方向${a > 0 ? '不變' : '相反'}`; }, out = [];
        if (D.kind === 'complex') out.push(`沒有哪個方向留在原來的線上，每個向量都會轉。轉很多次平均下來，每次長度乘 ${say(D.size)}。`);
        else if (D.kind === 'all') out.push(`每個向量乘 A 都${one(D.values[0]).replace(/^長度/, '是長度')}。`);
        else D.vectors.forEach((u, i) => out.push(`${vec(u)} 方向的向量，乘 A 之後${one(D.values[i])}：`, [LabMath.rows(v.A, 2), col(u), '=', D.values[i], col(u)]));
        if (D.kind === 'one') out.push('只有這條線上的向量不轉向，其他方向都會轉。');
        if (D.kind === 'two') out.push('其他方向的向量，拆成這兩個方向的組合，各乘各的倍數，再加起來。');
        const s = D.kind === 'complex' ? D.size : Math.max(...D.values.map(l => Math.abs(val(l))));
        if (s < 1 - 1e-9) out.push('倍數都小於 1，所以一直乘下去，每個向量都會縮到 0。'); else if (s > 1 + 1e-9) out.push(D.kind === 'two' ? `最大的倍數${FM.rounded(s) ? '約' : '是'} ${dec(s)}，所以一直乘下去，幾乎每個向量都會越來越長。` : '倍數大於 1，所以一直乘下去，向量會越來越長。');
        return out;
      },
    },
    diag: {
      tell: '把一支箭頭拆成兩支。矩陣對這兩支各自只做伸縮，做完再接起來。',
      good: '同一個動作要重複很多次時，只要算兩個倍數重複很多次。',
      use: '估計動物數量時，每年乘同一個矩陣。過了很多年，每年的倍數就接近最大的 λ。',
      does({ D }) {
        const l = D.values;
        if (D.kind === 'complex') return [`每乘一次都在轉。乘 100 次，不用真的乘 100 個矩陣：大小看 ${say(D.size)} 的 100 次方，也就是 ${big(D.size, 100)}。`];
        if (D.kind === 'one') return [isZero(l[0]) ? 'λ = 0，乘兩次就全部變成 0。' : `只有一個方向，拆不成兩份各自乘。A 的 100 次方除了 λ¹⁰⁰（${big(l[0], 100)}），還多一項 100·λ⁹⁹。`];
        if (D.kind === 'all') return [`A 的 100 次方，只要算一個數的 100 次方：${plain(l[0])} 的 100 次方是 ${big(l[0], 100)}。`];
        return ['算 A 的 100 次方，不用真的乘 100 個矩陣，只要算兩個數的 100 次方：', ...l.map((x, i) => `λ${sub1(i)} = ${plain(x)}${FM.rounded(x) ? '…' : ''}，100 次方是 ${big(x, 100)}。`), ...(D.kind === 'two' && Math.abs(val(l[0])) !== Math.abs(val(l[1])) ? [`乘很多次之後，λ₁ 那一份比另一份大得多。所以 x 只要有 v₁ 的份，最後就會靠到 v₁ = ${vec(D.vectors[0])} 的那條線。`] : [])];
      },
    },
    power: {
      tell: '同一個矩陣一直乘，看一大群箭頭最後指向哪裡。',
      good: '不用解方程式，一直乘就能找到最主要的方向。',
      use: 'Google 早期的網頁排名（PageRank）就是用冪法算的。矩陣是網頁之間的連結，最後的方向是每一頁的分數。',
      does({ A, ev, w }) {
        if (w.kind === 'zero') return ['乘幾次之後，每個 x 都變成 0。'];
        if (w.kind === 'complex') return ['x 會一直轉，不會停在一個方向，所以用這個方法找不到特徵向量。'];
        if (w.kind === 'tie') return ['有兩份的大小一樣，誰也不會消失，x 不會停在一個方向。'];
        if (w.kind === 'repeat') return ['最大的特徵值是重根。最後停在哪裡，可能跟一開始的 x 有關。'];
        const v = axis(A, ev[0].re), n = until(w.ratio);
        return [`x 只要有一點 v₁ 的份，最後都會靠到${v ? ` v₁ = ${vec(v)} ` : ' v₁ '}的那條線。從哪裡開始都一樣。`, `這時每乘一次 A，長度大約乘 ${dec(Math.abs(ev[0].re))}${ev[0].re < 0 ? '，方向來回翻' : ''}。`,
          w.ratio < 1e-9 ? '另外兩份乘一兩次就變成 0，很快就到。' : `其他方向每次剩 ${say(w.ratio)} 倍。大約乘 ${n} 次，就剩不到 1%。`];
      },
    },
    markov: {
      tell: '一百個人在兩格之間搬家，每次照同樣的比例。看人數最後怎麼變。',
      good: '從每一次怎麼變，知道長期下來會停在什麼比例。',
      use: '知道「今天晴，明天下雨」這類機率，就能估計長期下來有幾成的日子下雨。',
      does({ A, m }) {
        if (!m.ok) return m.negative ? ['比例不能是負的，這個矩陣說不出人怎麼移動。'] : m.sums.map((s, j) => LM.same(s, ONE) ? '' : `第 ${j + 1} 格的人，走一步變成 ${say(num(s))} 倍，總數會變。`).filter(Boolean);
        if (m.still) return ['沒有人搬走，每一格的人數一直一樣。'];
        const [b, c] = [A[0][1], A[1][0]], p = [b, c].map(x => div(x, add(b, c))), l = Math.abs(num(m.l2)), pc = p.map(x => { const y = num(x) * 100, z = +y.toFixed(1); return `${Math.abs(z - y) > 1e-9 ? '約 ' : ''}${z}%`; });
        if (l === 1) return ['兩格的人每一步互換，不會停。長期平均，兩格各一半。'];
        return [`走很久之後，第一格有全部的 ${pc[0]}，第二格有 ${pc[1]}。一開始怎麼分都一樣。`, isZero(m.l2) ? '走一步就到。' : `每一步，離終點的差距剩 ${say(l)} 倍。走 ${until(l)} 步，差距就剩不到 1%。`];
      },
    },
    pd: {
      tell: '矩陣決定一片地形的高低。放一顆球，看它停在哪裡。',
      good: '知道一個位置是最低點、最高點，還是兩邊都不是。',
      use: '找成本最低的設定時，用它判斷找到的位置是谷底、山頂，還是馬鞍。',
      does({ D, d }) {
        const s = D.values.map((l, i) => ({ l, v: D.vectors[i] })).sort((x, y) => val(x.l) - val(y.l)), [lo, hi] = s, k = d.kind;
        if (k === 'zero') return ['高度到處是 0，沒有最低點可找。'];
        const same = D.kind === 'all', to = o => `沿 ${vec(o.v)} 的方向`;
        if (k === 'pos') return ['往哪個方向走都上升，所以原點是唯一的最低點。', same ? `往任何方向走 1 步，高度都是 ${say(lo.l)}。` : `離原點 1 步的地方，${to(lo)}最平，高度 ${say(lo.l)}；${to(hi)}最陡，高度 ${say(hi.l)}。`];
        if (k === 'neg') return ['往哪個方向走都下降，所以原點是唯一的最高點。', same ? `往任何方向走 1 步，高度都是 ${say(lo.l)}。` : `離原點 1 步的地方，${to(hi)}最平，高度 ${say(hi.l)}；${to(lo)}最陡，高度 ${say(lo.l)}。`];
        if (k === 'mixed') return [`${to(hi)}走 1 步，高度是 ${say(hi.l)}；${to(lo)}走 1 步，高度是 ${say(lo.l)}。`, '有上有下，所以原點不是最低點，也不是最高點。曲面沒有最低點，一直往下走沒有底。'];
        const [flat, up] = k === 'semipos' ? [lo, hi] : [hi, lo];
        return [`${to(flat)}走，高度一直是 0。整條線都是最${k === 'semipos' ? '低' : '高'}點，不是只有原點。`, `${to(up)}走 1 步，高度是 ${say(up.l)}。`];
      },
    },
    svd: {
      tell: '把矩陣的動作拆成三個：轉、拉長、再轉。用一個圓來看。',
      good: '知道矩陣在哪個方向拉得最長。拉得很短的方向，可以丟掉省空間。',
      use: '壓縮圖片。圖片是一個大矩陣，只存前幾個大的奇異值和它們的 u、v，就能畫出接近的圖。',
      does({ A, s }) {
        const [a, b] = s.s; if (!s.rank) return ['每個向量都變成 0。'];
        const f = a * a / (a * a + b * b) * 100, out = [Math.abs(a - b) < 1e-9 * a ? `每個方向的長度都${times(a)}，形狀不變。` : `長度 1 的向量乘 A，最長變成 ${say(a)}，最短變成 ${say(b)}。其他方向在中間。`];
        const keep = s.u[0].map(x => s.v[0].map(y => a * x * y));
        if (s.rank === 1) return [...out, 'σ₂ = 0，只要存 σ₁、u₁、v₁，就能算回整個 A。'];
        return [...out, '只留 σ₁ 那一項，丟掉 σ₂ 那一項：', [A, '→', keep], `留下的部分占數字平方和的 ${f > 99.95 ? '99.9% 以上' : (FM.rounded(+f.toFixed(1)) || Math.abs(f - +f.toFixed(1)) > 1e-9 ? '約 ' : '') + dec(f, 1) + '%'}。${a - b < 1e-9 * a ? '兩項一樣大，丟掉哪一項都差很多。' : 'σ₂ 比 σ₁ 小越多，丟掉之後差得越少。'}`];
      },
    },
  };

  root.LabUse = Object.assign((id, r, v, x) => USE[id].does(r, v, x).map(e => typeof e === 'string' ? e.replace(/([\u4e00-\u9fff]) 約 /g, '$1約 ') : e), { USE, big, until, axis, say, vec });
})(this);
