/* Wallpaper groups lab: page logic and drawing. Symmetry algebra in physics.js (window.WP), crystals in crystals.js. */
(function () {
  'use strict';
  const G = window.WP, CRYSTALS = window.WP_CRYSTALS, { add, sub, scl, norm, mv, mm, inv } = G;
  const $ = id => document.getElementById(id), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#14232c', GREY = '#5f7382', FAINT = '#dbe4e9', SLATE = '#4d6475', GOLD = '#c98a1e', ORANGE = '#b35900', BLUE = '#1f6fb4', GREEN = '#2e7d32', TEAL = '#0c8375', CORAL = '#cf4436', BRAND = '#557214';
  const FONT = (px, w = 600) => `${w} ${px}px Inter, system-ui, sans-serif`;

  // ---------- state ----------
  const PRESETS = [
    { name: 'Square lattice', sub: 'p4mm', n: 11, x: [0, 0] }, { name: 'Honeycomb', sub: 'p6mm, as graphene', n: 17, x: [1 / 3, 2 / 3] },
    { name: 'Triangular', sub: 'p6mm', n: 17, x: [0, 0] }, { name: 'Kagome', sub: 'p6mm', n: 17, x: [0.5, 0] }
  ];
  const gen = n => (n === 12 ? [0.08, 0.24] : n > 12 ? [0.4, 0.11] : [0.33, 0.14]);   // a general position, well clear of the symmetry elements
  const ORDER = [['Oblique', [1, 2]], ['Rectangular', [3, 4, 6, 7, 8]], ['Centred', [5, 9]], ['Square', [10, 11, 12]], ['Hexagonal', [13, 14, 15, 16, 17]]];
  const fresh = () => ({ n: 11, x: [0, 0], op: 1, any: null, draw: 'atoms', crystal: 'square', v: { square: { stretch: 12, lean: 0 }, honeycomb: { diff: 0, stretch: 0, dir: 0 }, rotating: { turn: 0, stretch: 0 }, polar: { shift: 0, dir: 0 } }, bop: 1, cell: [1, 4], pick: [0, 2, 4, 5], view: 'groups', conj: [1, 4], chi: [2, 1], rep: 0, shell: 2, k: [0.27, 0.11], kop: 1 });
  let S = fresh(), mode = 'ops', p = 0, raf = 0, show = 'main';   // show: which symmetry elements to draw

  // ---------- words ----------
  const UNI = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/6': '⅙', '5/6': '⅚' };
  const nice = t => t.replace(/\d\/\d/g, m => UNI[m] || m).replace(/-/g, '−').replace(/,/g, ', ');
  const num = x => { for (const q of [1, 2, 3, 4, 6]) { const a = Math.round(x * q); if (Math.abs(x * q - a) < 1e-4) { const s = q === 1 ? String(a) : (Math.abs(a) > q ? x.toFixed(2) : (a < 0 ? '−' : '') + (UNI[Math.abs(a) + '/' + q] || Math.abs(a) + '/' + q)); return s.replace('-', '−'); } } return x.toFixed(2).replace('-', '−'); };
  const pt = v => `(${num(v[0])}, ${num(v[1])})`;
  const text = o => [0, 1].map(i => { let s = ''; [['x', o.W[i][0]], ['y', o.W[i][1]]].forEach(([c, v]) => { if (v) s += (v < 0 ? '−' : s ? '+' : '') + c; }); const w = o.w[i]; return s + (Math.abs(w) > 1e-6 ? (w < 0 ? '' : '+') + num(w) : ''); }).join(', ');
  const TURN = { 1: { 2: 'half-turn', 3: 'third of a turn', 4: 'quarter-turn', 6: 'sixth of a turn' }, 2: { 3: 'two thirds of a turn' }, 3: { 4: 'three quarter-turns' }, 5: { 6: 'five sixths of a turn' } };
  // the lecture name of a move; {R|t} when it carries a shift t. lat and six say which crystal's mirrors are meant.
  const ctx = () => (mode === 'break' ? { lat: S.crystal === 'honeycomb' ? 'hex' : 'square', six: S.crystal === 'honeycomb' } : { lat: G.group(S.n).lat, six: S.n === 17 });
  const nameOf = (o, c = ctx()) => G.opName(o.R0 || o.el.R, c.lat, c.six);
  const seitz = (html, w) => (norm(w) < 1e-6 ? html : `{${html}|(${num(w[0])},${num(w[1])})}`);
  const symbol = o => (o.el.kind === 't' ? seitz('E', o.op.w) : seitz(nameOf(o).html, mode === 'k' ? [0, 0] : o.op.w));
  const IT = e => ({ 1: '1', t: 't', m: 'm', g: 'g' }[e.kind] || (e.n === 2 ? '2' : e.n + (e.ang > 0 ? '⁺' : '⁻')));
  function heading(u) { const a = Math.round(Math.atan2(u[1], u[0]) * 180 / Math.PI); return a === 0 ? 'horizontal' : Math.abs(a) === 90 ? 'vertical' : a > 0 ? `rising ${a}°` : `falling ${-a}°`; }
  function short(o) {
    const e = o.el, n = nameOf(o);
    if (e.kind === '1') return 'leave it alone'; if (e.kind === 't') return 'slide'; if (e.kind === 'r') return TURN[n.j][n.n];
    return `${e.kind === 'm' ? 'mirror' : 'glide'}, ${heading(e.u)}`;
  }
  function sentence(e) {
    if (e.kind === '1') return 'Leave the crystal alone. Every group contains this move, called the identity.';
    if (e.kind === 't') return 'Slide the whole crystal, without turning it.';
    if (e.kind === 'r') { const d = Math.round(Math.abs(e.ang) * 180 / Math.PI); return e.n === 2 ? 'Turn the whole crystal by 180° about the marked point.' : e.ang > 0 ? `Turn the whole crystal by ${d}° anticlockwise about the marked point.` : `Turn the whole crystal by ${360 - d}° anticlockwise about the marked point. The picture takes the short way round, ${d}° clockwise.`; }
    if (e.kind === 'm') return 'Reflect the whole crystal in the marked line.';
    return 'Reflect the whole crystal in the marked line, then slide it along that line.';
  }
  // C₄ᵥ and σᵥ′ are written with plain characters in the data and typeset here, so that every symbol looks the same
  const PLAIN = { '¹': 1, '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, 'ᵥ': 'v', 'ₛ': 's', '²': 2, '³': 3, '⁵': 5 }, plain = t => t.replace(/./g, c => PLAIN[c]);
  const typeset = h => h.replace(/<[^>]*>|[₀-₆ᵥₛ]+|[¹²³⁵]+/g, m => (m[0] === '<' ? m : /[¹²³⁵]/.test(m) ? `<sup>${plain(m)}</sup>` : `<sub>${plain(m)}</sub>`));
  const svgset = t => { let up = 0; const go = (to, h, small) => { const d = to - up; up = to; return `<tspan${d ? ` dy="${d}"` : ''}${small ? ' font-size="11"' : ''}>${h}</tspan>`; }; return t.replace(/_d/, 'ₔ').replace(/([₀-₆ᵥₛₔ]+)|([²³⁵]+)|([^₀-₆ᵥₛₔ²³⁵]+)/g, (m, a, b) => (a ? go(4, a === 'ₔ' ? 'd' : plain(a), true) : b ? go(-5, plain(b), true) : go(0, m))); };
  function setHTML(el, h) {
    if (el._h === h) return; el._h = h;
    const f = el.contains(document.activeElement) && document.activeElement !== el ? document.activeElement : null, key = f && Object.keys(f.dataset)[0], sel = key && `[data-${key}="${f.dataset[key]}"]`;
    el.innerHTML = el instanceof SVGElement ? h : typeset(h);
    if (sel) { const n = el.querySelector(sel); if (n) n.focus({ preventScroll: true }); }
  }
  const stats = items => setHTML($('stats'), items.map(([a, b, c]) => `<div class="stat"><div class="stat__label">${a}</div><div class="stat__value">${b}</div><div class="stat__sub">${c}</div></div>`).join(''));
  const legend = items => setHTML($('st-legend'), items.map(([c, k, l]) => `<li><span class="swatch ${k}" style="color:${c}"></span><span>${l}</span></li>`).join(''));

  // ---------- canvas ----------
  function size(c) {
    const r = c.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3), w = Math.max(200, Math.round(r.width)), h = Math.max(160, Math.round(r.height));
    if (c._w !== w || c._h !== h || c._d !== d) { c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; c._w = w; c._h = h; c._d = d; }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return { x, w, h };
  }
  const cv = $('stage'), view = { w: 0, h: 0, sc: 100, o: [0, 0] };
  const px = r => [view.o[0] + r[0] * view.sc, view.o[1] - r[1] * view.sc], un = q => [(q[0] - view.o[0]) / view.sc, (view.o[1] - q[1]) / view.sc];
  function path(x, pts, close) { x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); if (close) x.closePath(); }
  function dot(x, q, r, fill, line, lw = 1.5) { x.beginPath(); x.arc(q[0], q[1], r, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (line) { x.strokeStyle = line; x.lineWidth = lw; x.stroke(); } }
  // the shapes the International Tables use for rotation centres
  function centre(x, q, n, r, col, ang = 0) {
    x.save(); x.translate(q[0], q[1]); x.rotate(ang); x.beginPath();
    if (n === 2) { x.ellipse(0, 0, r * 0.55, r, 0, 0, 7); } else for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n - Math.PI / 2 + (n === 4 ? Math.PI / 4 : 0); x[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
    x.closePath(); x.fillStyle = col; x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.fill(); x.restore();
  }
  // a shape with no symmetry of its own: a bent leaf
  const LEAF = (() => { const o = []; for (let i = 0; i <= 20; i++) { const t = i / 20; o.push([t, 0.55 * t * t + 0.36 * Math.sin(Math.PI * Math.pow(t, 0.8))]); } for (let i = 20; i >= 0; i--) { const t = i / 20; o.push([t, 0.55 * t * t - 0.12 * Math.sin(Math.PI * t)]); } return o; })();

  // ---------- what the stage shows ----------
  const cache = new Map();
  function memo(k, f) { if (!cache.has(k)) { if (cache.size > 200) cache.clear(); cache.set(k, f()); } return cache.get(k); }
  function sceneOps() {
    const g = G.group(S.n), r = 0.13 * (g.lat === 'crect' ? 1.1 : 1), list = [];
    g.ops.forEach(o => g.cv.forEach(c => { const x = G.mod1(add(add(mv(o.W, S.x), o.w), c)); const R = G.classify(o, g.M).R, flip = G.det(o.W) < 0; const same = list.find(a => G.isInt(sub(a.x, x), 1e-4)); if (!same) list.push({ x, kind: 'A', col: SLATE, r: r * 0.92, R: [R], flip: [flip] }); else { same.R.push(R); same.flip.push(flip); } }));
    const M = g.M, bonds = [];
    let gap = 9; list.forEach((a, i) => list.forEach((b, j) => { for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (i !== j || u || v) gap = Math.min(gap, norm(mv(M, sub(add(b.x, [u, v]), a.x)))); }));
    list.forEach(a => { a.r = Math.max(0.045, Math.min(a.r, 0.44 * gap)); });
    if (list.length <= 3 && S.draw === 'atoms') {   // join nearest neighbours when there are few atoms
      const pairs = []; list.forEach((a, i) => list.forEach((b, j) => { for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { if (i === j && !u && !v) continue; pairs.push([norm(mv(M, sub(add(b.x, [u, v]), a.x))), i, j, [u, v]]); } }));
      const d = Math.min(...pairs.map(q => q[0])); if (d > 0.3) pairs.filter(q => q[0] < d * 1.01).forEach(q => bonds.push(q.slice(1)));
    }
    return { M, atoms: list, bonds, els: memo('g' + S.n, () => G.elements(g.ops, g.cv, M, [3.2, 2.6])) };
  }
  const crystal = () => CRYSTALS.find(c => c.id === S.crystal);
  // the crystal of the breaking tab: its own symmetry, and what became of each operation of the undistorted one
  function broken() {
    const c = crystal(), v = S.v[c.id];
    return memo(c.id + JSON.stringify(v), () => {
      const zero = Object.fromEntries(Object.keys(v).map(k => [k, k === 'dir' ? v.dir : 0])), b0 = c.build(zero), b = c.build(v), d0 = G.detect(b0.M, b0.atoms), d = G.detect(b.M, b.atoms);
      const cx = ctx();
      const conv = D => D.ops.map(o => ({ W: mm(mm(D.C, o.W), inv(D.C)).map(r => r.map(Math.round)), w: mv(D.C, o.w) }));
      const parent = conv(d0), child = conv(d), C0i = inv(d0.C);
      // of the copies of an operation, animate the one with the shortest slide, nearest the middle of the picture
      const pick = (o, C, M) => { let best = null; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const op = { W: o.W, w: add(o.w, mv(C, [i, j])) }, e = G.classify(op, M), s = 10 * norm(e.slide || [0, 0]) + norm(e.c || [0, 0]) + 1e-3 * ((op.w[0] < -1e-6) + (op.w[1] < -1e-6)) + 1e-5 * (i + 2 * j); if (!best || s < best.s) best = { s, op, e }; } return best; };
      const list = parent.map(o => {
        const R0 = G.classify({ W: o.W, w: [0, 0] }, b0.M).R, base = pick(o, d0.C, b0.M), mates = child.filter(q => G.sameM(q.W, o.W) && G.isInt(mv(C0i, sub(q.w, o.w)), 1e-4)).map(q => pick(q, d.C, b.M)).sort((x, y) => x.s - y.s);
        if (mates.length) { const m = mates[0], was = base.e.kind; return { op: m.op, el: m.e, R0, was, state: m.e.kind === was ? 'kept' : 'changed' }; }
        const e = Object.assign({}, base.e, { c: base.e.x0 && mv(b.M, base.e.x0), slide: base.e.glide && mv(b.M, base.e.glide) });
        return { op: base.op, el: e, R0, was: e.kind, state: 'lost' };
      });
      if (d.area > d0.area + 1e-6) { const t = scl(add([0, 0], [1, 1]), 0.5); list.push({ op: { W: [[1, 0], [0, 1]], w: t }, el: { kind: 't', slide: mv(b.M, t), glide: t, R: [[1, 0], [0, 1]] }, was: 't', state: 'lost' }); }
      list.sort((a, c2) => rank(a, cx) - rank(c2, cx));
      const g = G.bySym(d.sym);
      return { M: b.M, atoms: b.atoms.map(a => Object.assign({}, a)), bonds: b.bonds || [], polys: b.polys, sym: d.sym, from: d0.sym, grew: d.area / d0.area, list, g, els: G.elements(child, [[0, 0]].concat(subcell(d.C)), b.M, [3.6, 3]) };
    });
  }
  // lattice points of the smallest cell that sit inside the drawn one
  function subcell(C) { const out = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const v = G.mod1(mv(C, [i, j])); if (norm(v) > 1e-6 && !out.some(q => G.isInt(sub(q, v)))) out.push(v); } return out; }
  const rank = (o, c) => (o.el.kind === 't' ? 5000 : nameOf(o, c).key);   // the order of the lectures: E, turns anticlockwise, mirrors

  // the list of operations in tab 1: one of each, then the slides by a cell
  const opsList = () => memo('list' + S.n, () => {
    const g = G.group(S.n), l = g.ops.map(o => ({ op: o, el: G.classify(o, g.M) })).sort((a, b) => rank(a) - rank(b));
    const T = w => ({ op: { W: [[1, 0], [0, 1]], w }, el: G.classify({ W: [[1, 0], [0, 1]], w }, g.M) });
    return l.concat(g.cv.slice(1).map(T), [T([1, 0]), T([0, 1])]);
  });
  function current() {
    if (mode === 'break') { const b = broken(); return b.list[Math.min(S.bop, b.list.length - 1)]; }
    if (mode === 'mult') return product().stage;
    return S.any || opsList()[Math.min(S.op, opsList().length - 1)];
  }

  // ---------- the multiplication table ----------
  const tab = () => memo('t' + S.n, () => G.table(G.group(S.n)));
  function product() {   // the two moves of the chosen cell, and the one that does both
    const t = tab(), g = G.group(S.n), [i, j] = S.cell.map(q => Math.min(q, t.els.length - 1)), c = t.cells[i][j], mk = e => ({ op: e.op, el: G.classify(e.op, g.M), name: e.name });
    const a = mk(t.els[i]), b = mk(t.els[j]), ab = mk(t.els[c.i]);
    return { a, b, ab, c, stage: S.step === 1 ? { op: a.op, el: Object.assign({}, a.el, { pre: b.el }) } : b };
  }
  const startCell = () => { const t = tab(), m = t.els.findIndex(e => G.det(e.op.W) < 0), n = t.els.length; S.cell = [Math.min(1, n - 1), m < 0 || n === 2 ? Math.min(1, n - 1) : m]; S.step = 0; };
  function drawTable() {
    const t = tab(), [r, c] = S.cell, gl = e => (norm(e.op.w) > 1e-6 ? ' class="has-t"' : ''), N = t.els.length;
    setHTML($('oplist'), `<p class="mult-cap">Do the column's move first, then the row's.</p><table class="mult${N > 8 ? ' mult--big' : ''}"><tr><th></th>${t.els.map((e, j) => `<th scope="col"${j === c ? ' data-on' : ''}><span${gl(e)}>${e.name.html}</span></th>`).join('')}</tr>${t.els.map((e, i) => `<tr><th scope="row"${i === r ? ' data-on' : ''}><span${gl(e)}>${e.name.html}</span></th>${t.cells[i].map((q, j) => { const m = t.els[q.i]; return `<td><button type="button" data-cell="${i},${j}" class="${G.det(m.op.W) < 0 ? 'flip' : ''}" aria-pressed="${i === r && j === c}" aria-label="${e.name.text} after ${t.els[j].name.text} is ${m.name.text}${norm(q.extra) ? ', with a whole-cell slide' : ''}">${m.name.html}${norm(q.extra) ? '<i>•</i>' : ''}</button></td>`; }).join('')}</tr>`).join('')}</table>`);
  }
  // three flagged shapes: the start, after the first move, after both
  function drawSteps() {
    const { x, w, h } = size($('second')), g = G.group(S.n), q = product(), Rs = [[[1, 0], [0, 1]], q.b.el.R, mm(q.a.el.R, q.b.el.R)], narrow = w / 3, r = Math.min(narrow * 0.36, h * 0.27);
    const shape = outline(g);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    Rs.forEach((R, k) => {
      const o = [narrow * (k + 0.5), h * 0.42], P = v => { const u = mv(R, v); return [o[0] + u[0] * r, o[1] - u[1] * r]; };
      path(x, shape.map(P), true); x.fillStyle = 'rgba(85,114,20,.08)'; x.fill(); x.strokeStyle = SLATE; x.lineWidth = 2; x.stroke(); dot(x, o, 3, SLATE);
      path(x, [P([0.12, 0.05]), P([0.12, 0.5])]); x.strokeStyle = INK; x.lineWidth = 3; x.stroke(); path(x, [P([0.12, 0.5]), P([0.55, 0.38]), P([0.12, 0.26])], true); x.fillStyle = G.det(R) < 0 ? GOLD : ORANGE; x.fill();
      if (k) arrow(x, [narrow * k - 11, o[1]], [narrow * k + 11, o[1]], GREY, 2);
    });
    const n = [q.b.name.html, q.a.name.html];
    setHTML($('steps'), `<span>Start</span><span>after ${n[0]}</span><span>then ${n[1]}</span>`);
  }

  // ---------- subgroups ----------
  // S.pick: the picked moves, as positions in the table. They are a subgroup when no product leaves the set.
  const subs = () => memo('s' + S.n, () => G.subgroups(G.group(S.n), tab()));
  const startPick = () => { const l = subs(); S.pick = S.view === 'classes' ? tab().els.map((e, i) => i) : S.n === 11 ? [0, 2, 4, 5] : l.length > 1 ? l.find(q => q.key === l[l.length - 1].below[0]).els : [0]; };
  const braces = (set, t) => `{${set.map(i => t.els[i].name.html).join(', ')}}`;
  function picked() {
    const t = tab(), set = S.pick.filter(i => i < t.els.length), full = G.closure(t, set), out = [];
    set.forEach(i => set.forEach(j => { const c = t.cells[i][j].i; if (!set.includes(c) && !out.some(q => q.c === c)) out.push({ i, j, c }); }));
    return { t, set, full, out, closed: full.length === set.length, sub: subs().find(q => q.key === full.join()) };
  }
  function drawPicks() {
    if (inClasses()) return drawConj();
    const { t, set } = picked(), N = t.els.length, on = i => set.includes(i);
    const head = (e, i) => `<button type="button" data-pick="${i}" aria-pressed="${on(i)}"${i ? '' : ' disabled'} aria-label="${e.name.text}${i ? '' : ', always in'}">${e.name.html}</button>`;
    setHTML($('oplist'), `<p class="mult-cap">Click a move's name to pick it or drop it.</p><table class="mult mult--pick${N > 8 ? ' mult--big' : ''}"><tr><th></th>${t.els.map((e, j) => `<th scope="col">${head(e, j)}</th>`).join('')}</tr>${t.els.map((e, i) => `<tr><th scope="row">${head(e, i)}</th>${t.cells[i].map((q, j) => `<td><span class="${on(i) && on(j) ? (on(q.i) ? 'in' : 'out') : ''}">${t.els[q.i].name.html}</span></td>`).join('')}</tr>`).join('')}</table>`);
  }
  // the copies of a leaf. A subgroup only ever moves a copy within its own team, so each team gets a colour.
  const TEAMS = [TEAL, '#d9932b', '#3b7fc0', '#d0533f', '#8a6bbf', '#8a9a2b', '#c2689b', '#8b6a4f', '#5fb4c9', '#27506b', '#e0a78f', '#9aa7b0'];
  // where the first leaf stands, chosen in each group so that its copies stay clear of one another
  const LEAF_AT = [0, [0.02, 0.02], [0.22, 0.98], [0.14, 0.02], [0.14, 0.02], [0.22, 0.02], [0.06, 0.62], [0.86, 0.98], [0.3, 0.98], [0.06, 0.06], [0.74, 0.38], [0.06, 0.14], [0.3, 0.58], [0.86, 0.54], [0.1, 0.1], [0.26, 0.14], [0.26, 0.14], [0.5, 0.58]];
  function drawTeams() {
    if (inClasses()) return drawView();
    const { x, w, h } = size(cv), g = G.group(S.n), M = g.M, q = picked(), team = q.closed ? G.teams(q.t, q.set) : q.t.els.map((e, i) => (q.set.includes(i) ? 0 : -1)), a = Math.sqrt(Math.abs(G.det(M)));
    view.w = w; view.h = h; view.sc = Math.min(w, h) / (a * (g.lat === 'crect' ? 2.4 : 2.6)); view.o = [w / 2, h / 2]; hits = { pts: [], lines: [] };
    const half = [w / 2 / view.sc, h / 2 / view.sc], at = LEAF_AT[S.n], lf = a * (g.ops.length > 8 ? 0.25 : g.ops.length * g.cv.length > 4 ? 0.32 : 0.4), turn = [[Math.cos(0.5), -Math.sin(0.5)], [Math.sin(0.5), Math.cos(0.5)]], T = tiles(M, [half[0] + 0.6, half[1] + 0.6]);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    path(x, [[0, 0], [1, 0], [1, 1], [0, 1]].map(c => px(mv(M, c))), true); x.fillStyle = 'rgba(85,114,20,.07)'; x.fill(); x.strokeStyle = BRAND; x.lineWidth = 2; x.stroke();
    const els = q.closed ? memo('se' + S.n + '-' + q.sub.key, () => G.elements(q.set.map(i => q.t.els[i].op), g.cv, M, [3.2, 2.6])) : { pts: [], lines: [] };
    els.lines.forEach(e => { x.setLineDash(e.kind === 'g' ? [8, 6] : []); x.strokeStyle = e.kind === 'm' ? 'rgba(31,111,180,.6)' : 'rgba(46,125,50,.7)'; x.lineWidth = 1.8; if (e.kind === 'g' && els.lines.some(m => m.kind === 'm' && Math.abs(m.u[0] * e.u[1] - m.u[1] * e.u[0]) < 1e-4)) return; path(x, [px(add(e.c, scl(e.u, -9))), px(add(e.c, scl(e.u, 9)))]); x.stroke(); });
    x.setLineDash([]);
    q.t.els.forEach((e, i) => { const R = G.classify(e.op, M).R; g.cv.forEach(c => T.forEach(t => { const o = mv(M, add(add(add(mv(e.op.W, at), e.op.w), c), t)); path(x, LEAF.map(l => px(add(o, mv(R, mv(turn, scl(l, lf)))))), true); x.fillStyle = team[i] < 0 ? '#dde4e8' : TEAMS[team[i]]; x.fill(); dot(x, px(add(o, mv(R, mv(turn, scl([0.42, 0.24], lf))))), lf * view.sc * 0.06, '#fff'); })); });
    els.pts.forEach(e => centre(x, px(e.c), e.n, 6.5, ORANGE));
  }
  const subName = (q, t) => svgset(q.sch === 'Cₛ' ? t.els[q.els[1]].name.text : q.sch === 'C₁' ? 'E' : q.sch);
  // places in the C6v map, in boxes from the middle, chosen so that lines pass between the boxes
  const SPOT = { '0,1,2,3,4,5': -1.25, '0,2,4,6,7,8': -2.5, '0,2,4,9,10,11': -0.25, '0,3,6,10': 2.75, '0,3,7,11': 0.75, '0,3,8,9': 1.75, '0,2,4': -2.25, '0,3': 2, '0,6': 3, '0,7': -1, '0,8': -3, '0,9': 1, '0,10': -2, '0,11': 0 };
  function drawMap() {   // every subgroup, one row for each size
    const l = subs(), q = picked(), t = q.t, svg = $('map'), sizes = [...new Set(l.map(s => s.els.length))].reverse(), rowH = 62, H = Math.max(110, sizes.length * rowH + 6), W = Math.max(260, $('pa-box').clientWidth), wide = W > 520, left = wide ? 84 : 24;
    const most = Math.max(...sizes.map(n => l.filter(s => s.els.length === n).length)), step = Math.min(128, (W - left) / most), bw = Math.min(82, step * 0.86), at = {};
    sizes.forEach((n, r) => { const row = l.filter(s => s.els.length === n); row.forEach((s, i) => { at[s.key] = [left + (W - left) / 2 + (S.n === 17 && s.key in SPOT ? SPOT[s.key] : i - (row.length - 1) / 2) * step, 26 + r * rowH]; }); });
    const cl = inClasses(), mates = cl && q.closed ? G.twins(t, q.set) : [], kind = s => (cl && G.twins(t, s.els).length === 1 ? ' normal' : '') + (mates.includes(s.key) ? ' twin' : ''), within = s => q.closed && s.els.every(i => q.set.includes(i)), here = s => q.closed && s.key === q.sub.key;
    $('pa-box').style.height = H + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-label', `The ${l.length} subgroups of ${G.group(S.n).sym}, largest at the top`);
    setHTML(svg, sizes.map((n, r) => `<text class="size" x="0" y="${31 + r * rowH}">${n}${wide ? (n === 1 ? ' move' : ' moves') : ''}</text>`).join('')
      + l.flatMap(s => s.below.map(k => { const a = at[s.key], b = at[k], gap = S.n === 17 && s.key === '0,2,4' ? `${left + (W - left) / 2 - 1.5 * step},${b[1] - 85} ${left + (W - left) / 2 - 1.5 * step},${b[1] - 38} ` : ''; return `<polyline class="${within(s) ? 'in' : ''}" points="${a[0]},${a[1] + 20} ${gap}${b[0]},${b[1] - 20}"/>`; })).join('')
      + l.map(s => { const a = at[s.key]; return `<g class="${here(s) ? 'on' : within(s) ? 'in' : ''}${kind(s)}" role="button" tabindex="0" data-sub="${s.key}" aria-pressed="${here(s)}" aria-label="${s.els.map(i => t.els[i].name.text).join(', ')}: ${s.sym}"><rect x="${a[0] - bw / 2}" y="${a[1] - 21}" width="${bw}" height="42" rx="8"/><text x="${a[0]}" y="${a[1] - 2}">${subName(s, t)}</text><text class="sym" x="${a[0]}" y="${a[1] + 14}">${s.sym}</text></g>`; }).join(''));
  }
  // ---------- classes, the second view of the subgroups tab ----------
  // S.conj = [h, g]: the cell h g h^-1 of the table, which is g seen after the crystal has made the move h.
  // Colours are [fill, line]. The classes of the whole group take the first ones, and a class that splits needs more.
  const KIN = [['#e6ebee', '#5f7382'], ['#cdebe6', '#0c8375'], ['#e2d6f3', '#6a3fa8'], ['#fbe0ae', '#a86400'], ['#cfe2f5', '#1f6fb4'], ['#f8d3cd', '#cf4436'], ['#dbe8c0', '#557214'], ['#f6d3e4', '#b03a78']];
  const inClasses = () => mode === 'sub' && S.view === 'classes', family = () => memo('fam' + S.n, () => G.classes(tab()));
  const startConj = () => { const t = tab(), N = t.els.length, m = t.els.findIndex(e => G.det(e.op.W) < 0), go = [[1, m], [m, 1]].find(([h, g]) => h > 0 && g > 0 && G.conj(t, h, g) !== g); S.conj = go || [Math.min(1, N - 1), m > 0 ? m : Math.min(1, N - 1)]; };
  function kin() {   // the classes of the picked subgroup, or of the whole group while the picks are not a subgroup
    const q = picked(), all_ = family(), base = i => all_.findIndex(c => c.includes(i)), own = q.closed ? G.classes(q.t, q.set) : all_, used = [], col = {}; let free = all_.length;
    own.forEach(c => { let k = base(c[0]); if (used.includes(k)) k = free++; used.push(k); c.forEach(i => { col[i] = k; }); });
    q.t.els.forEach((e, i) => { if (!(i in col)) col[i] = base(i); });
    const split = q.closed ? all_.map(c => own.filter(o => c.includes(o[0]))).filter(l => l.length > 1) : [];
    return Object.assign(q, { all_, own, col, split, part: q.closed && all_.some(c => { const k = c.filter(i => q.set.includes(i)).length; return k && k < c.length; }) });
  }
  function drawConj() {
    const { t, set, col } = kin(), N = t.els.length, on = i => set.includes(i), [r, c] = S.conj;
    const head = (e, i, sel) => `<button type="button" data-pick="${i}" aria-pressed="${on(i)}"${sel ? ' data-on' : ''}${i ? '' : ' disabled'} aria-label="${e.name.text}${i ? '' : ', always in'}">${e.name.html}</button>`;
    setHTML($('oplist'), `<p class="mult-cap mult-cap--fit">Row h, column g: the cell is h g h<sup>−1</sup>, which is g seen after h. Click a cell to see it. Click a name to pick or drop a move.</p><table class="mult mult--pick mult--conj${N > 8 ? ' mult--big' : ''}"><tr><th></th>${t.els.map((e, j) => `<th scope="col">${head(e, j, j === c)}</th>`).join('')}</tr>${t.els.map((e, i) => `<tr><th scope="row">${head(e, i, i === r)}</th>${t.els.map((f, j) => { const k = G.conj(t, i, j), live = on(i) && on(j); return `<td><button type="button" data-conj="${i},${j}"${live ? ` style="background:${KIN[col[k]][0]}"` : ' class="off"'} aria-pressed="${i === r && j === c}" aria-label="${f.name.text} seen after ${e.name.text} is ${t.els[k].name.text}">${t.els[k].name.html}</button></td>`; }).join('')}</tr>`).join('')}</table>`);
  }
  // the mark of a move about o: a line for a mirror, an arrow for a turn. el, q: a move that carries the mark along
  function mark(x, o, R, g, col, lw, el, q) {
    const at = v => { const u = el ? G.moved(el, v, q) : v; return [o[0] + u[0] * R, o[1] - u[1] * R]; };
    if (g.u) { path(x, [at(scl(g.u, -1.08)), at(scl(g.u, 1.08))]); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); return; }
    if (g.kind === '1') return; const n = 40, P = Array.from({ length: n + 1 }, (_, i) => { const a = g.ang * i / n; return at([0.56 * Math.cos(a), 0.56 * Math.sin(a)]); });
    path(x, P.slice(0, n - 2)); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); dot(x, P[0], lw * 1.3, col);
    const a = P[n], b = P[n - 5], d = sub(a, b), L = norm(d) || 1, u = scl(d, 1 / L), v = [-u[1], u[0]], s = 11; path(x, [a, sub(sub(a, scl(u, s)), scl(v, s * 0.55)), add(sub(a, scl(u, s)), scl(v, s * 0.55))], true); x.fillStyle = col; x.fill();
  }
  function conjNow() { const g = G.group(S.n), t = tab(), [h, a] = S.conj, b = G.conj(t, h, a), el = i => G.classify({ W: t.els[i].op.W, w: [0, 0] }, g.M); return { g, t, h, a, b, H: el(h), A: el(a), B: el(b), name: i => t.els[i].name, el }; }
  function drawView() {   // the mark of g, before and after the crystal makes the move h
    const { x, w, h } = size(cv), q = conjNow(), { col } = kin(), wide = Math.min(w / 4 - 22, h / 2 - 90, 130), tall = Math.min(w / 2 - 26, (h / 2 - 66) / 2.2, 130), stack = tall > wide + 8, R = stack ? tall : wide, at = stack ? [0, 1].map(i => [w / 2, i * h / 2 + 34 + R * 1.1]) : [1, 3].map(i => [i * w / 4, h / 2 - 8]), done = p > 0.999, box = outline(q.g), line = KIN[col[q.a]][1];
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    at.forEach(([cx, y], side) => {
      path(x, box.map(v => [cx + v[0] * R, y - v[1] * R]), true); x.fillStyle = 'rgba(85,114,20,.05)'; x.fill(); x.strokeStyle = '#c3d0d7'; x.lineWidth = 1.5; x.stroke();
      q.t.els.forEach((e, i) => { const m = q.el(i); if (m.u) mark(x, [cx, y], R, m, family().find(c => c.includes(q.a)).includes(i) ? line + '66' : '#dbe4e9', 1.5); });
      if (side && q.H.u && q.h !== q.a) { x.setLineDash([6, 5]); mark(x, [cx, y], R * 1.06, q.H, INK, 1.8); x.setLineDash([]); }
      mark(x, [cx, y], R, q.A, done && side ? KIN[col[q.b]][1] : line, 4, side ? q.H : null, p);
      if (side && q.H.kind === 'r') centre(x, [cx, y], q.H.n, 8, ORANGE); else dot(x, [cx, y], 3, SLATE);
    });
    if (stack) { path(x, [[16, h / 2], [w - 16, h / 2]]); x.strokeStyle = FAINT; x.lineWidth = 1; x.stroke(); } else arrow(x, [w / 2 - 12, at[0][1]], [w / 2 + 12, at[0][1]], GREY, 2);
    const A = q.name(q.a).html, B = q.name(q.b).html, spot = (i, y) => `style="left:${Math.round(100 * at[i][0] / w)}%;top:${Math.round(y)}px${stack ? ';width:94%' : ''}"`, low = i => at[i][1] + R * 1.1 + 6;
    setHTML($('chi-cap'), `<b ${spot(0, 10)}>Before</b><b ${spot(1, stack ? h / 2 + 10 : 10)}>Seen after ${q.name(q.h).html}</b><span ${spot(0, low(0))}>${A}</span><span ${spot(1, low(1))}>${done ? (q.a === q.b ? `still ${B}` : `now it is ${B}`) : '&nbsp;'}</span>`);
  }
  const listed = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
  const kinBox = (c, t, col, on) => `<span class="kin${on ? '' : ' kin--off'}" style="background:${KIN[col[c[0]]][0]}">${c.map(i => t.els[i].name.html).join(', ')}</span>`;
  function classPanels() {
    const q = kin(), { t, set, full, out, closed, sub, all_, own, col, split, part } = q, g = G.group(S.n), N = t.els.length, n = set.length, nm = i => t.els[i].name.html, v = conjNow(), whole = n === N, mates = closed ? G.twins(t, set) : [], sch = closed ? sub.sch : '';
    stats([['Moves picked', `${n} of ${N}`, closed ? (whole ? 'the whole group' : `the subgroup ${sch}`) : 'and the set is not closed'], ['Classes', closed ? own.length : '–', closed ? (whole ? 'one for each irrep' : 'counted inside the subgroup') : 'needs a subgroup'], ['Whole group', all_.length, `class${all_.length > 1 ? 'es' : ''} in ${g.sch}`], ['Whole classes?', closed ? (part ? 'No' : 'Yes') : '–', closed ? (part ? `one of ${mates.length} subgroups alike` : 'a normal subgroup') : 'needs a subgroup']]);
    $('st-title').innerHTML = typeset(closed && !whole ? `Classes of ${sch}, inside ${g.sch}` : `Classes of ${g.sch}`); $('st-cap').textContent = 'A class is a family: the same move, seen from another side. Each class has its own colour.';
    legend([[KIN[col[v.a]][1], '', G.det(t.els[v.a].op.W) < 0 ? 'the mirror g' : 'the turn g']].concat(v.H.u && v.h !== v.a ? [[INK, 'swatch--dash', 'the mirror h']] : v.H.kind === 'r' ? [[ORANGE, 'swatch--stem', 'the centre of h']] : []));
    const lost = l => t.els.map((e, i) => i).filter(h => !set.includes(h) && G.conj(t, h, l[0][0]) === l[1][0]);
    setHTML($('info'), !closed ? `<b>${braces(set, t)} is not a subgroup yet.</b> ${nm(out[0].i)} ${nm(out[0].j)} = ${nm(out[0].c)}, which you have not picked. Classes are counted inside a group.`
      : whole ? (own.length === N ? `<b>${g.sch} has ${N} class${N > 1 ? 'es, one for each move' : ''}.</b> ${N > 1 ? 'Here the order of two moves never matters, so no move is changed by looking at it from another side.' : 'The only move is E.'}` : `<b>${g.sch} has ${own.length} classes.</b> Go down any column: the colour never changes. From any side, a move is still seen as one of its own family.`)
        : split.length ? `<b>${split.map(l => `${listed(l.map(c => nm(c[0])))} are no longer in one class.`).join(' ')}</b> ${listed(lost(split[0]).map(nm))} turned${split.length > 1 ? ` ${nm(split[0][0][0])} into ${nm(split[0][1][0])}` : ' one into the other'}, and the subgroup does not have ${lost(split[0]).length > 1 ? 'those moves' : 'that move'}.`
          : n === 1 ? '<b>E is always a class of its own.</b> Doing nothing looks the same from every side.' : `<b>No class splits here.</b> ${own.some(c => c.length > 1) ? `Moves that shared a class in ${g.sch} still share one in ${sch}.` : `No two of these moves shared a class in ${g.sch} to begin with.`}`);
    $('pa-title').textContent = `All ${subs().length} subgroups`.replace('All 1 subgroups', 'The only subgroup'); $('pa-cap').textContent = 'Click a box to see how the classes change. Purple boxes are made of whole classes. A dashed box is the picked subgroup, seen from another side.';
    const A = nm(v.a), B = nm(v.b), H = nm(v.h), I = nm(G.inverse(t, v.h)), same = v.a === v.b, mirrorH = !!v.H.u, turnA = v.A.kind === 'r';
    cv.setAttribute('aria-label', `${t.els[v.a].name.text} seen after ${t.els[v.h].name.text} is ${t.els[v.b].name.text}`);
    setHTML($('pb-title'), same ? `${A} looks the same after ${H}` : `${A} becomes ${B} after ${H}`);
    const why = v.a === 0 ? 'Doing nothing looks the same from every side.' : v.h === 0 ? 'E does not change your point of view.' : turnA ? (mirrorH ? (same ? 'A mirror reverses the sense of a turn, but a half-turn either way is the same move.' : 'A mirror reverses the sense of a turn, so anticlockwise is seen as clockwise.') : 'Turns about one centre do not change one another.') : same ? 'The mirror line lands on itself.' : 'The mirror line lands on another mirror line.';
    const mate = part && mates.filter(k => k !== sub.key).map(k => braces(k.split(',').map(Number), t));
    setHTML($('opcard'), `<p><b>${H} ${A} ${I} = ${B}</b><br>Read it from the right: ${v.h === 0 ? 'E does nothing' : `${I} undoes ${v.h === G.inverse(t, v.h) ? 'itself' : H}`}, ${A} is the move, and ${H} brings you back. ${why}</p>`
      + (closed ? `<p style="margin-bottom:6px">Classes of ${g.sch}${whole ? '' : ', with the picked moves in solid colour'}:</p><div class="kins">${all_.map(c => { const mine = own.filter(o => c.includes(o[0])); return whole ? kinBox(c, t, col, true) : `<span class="kin-set">${mine.map(o => kinBox(o, t, col, true)).join('')}${c.some(i => !set.includes(i)) ? kinBox(c.filter(i => !set.includes(i)), t, col, false) : ''}</span>`; }).join('')}</div>`
        + (whole ? '<p>Apart from E alone, a class is never a subgroup, because it leaves out E.</p>' : part ? `<p>This subgroup takes only part of a class, so it has ${mate.length === 1 ? 'a twin' : `${mate.length} twins`}: ${mate.join(' and ')}. ${mate.length === 1 ? 'It is' : 'They are'} the same subgroup seen from another side. A crystal that falls to one could just as well have fallen to ${mate.length === 1 ? 'the other' : 'another'}.</p>` : '<p>This subgroup is made of whole classes, so it looks the same from every side. It is called a normal subgroup.</p>')
        + `<button type="button" class="chip-btn" data-mode="chi">${whole ? 'See the classes as columns of the character table' : `Go to the character table of ${g.sch}`}</button>`
        : `<p>Keep adding what is missing and you reach ${full.length === N ? `all ${N} moves` : braces(full, t)}.</p><button type="button" class="chip-btn" data-close>Add what is missing</button>`));
  }

  // where else in the lab does this subgroup turn up? Distortions and k points that keep exactly these moves.
  const TRIALS = [['square', { stretch: 20, lean: 0 }, 'Stretch the square'], ['square', { stretch: 0, lean: 12 }, 'Lean the square over'], ['square', { stretch: 20, lean: 12 }, 'Stretch and lean the square'], ['polar', { shift: 14, dir: 0 }, 'Push an atom along a side'], ['polar', { shift: 14, dir: 45 }, 'Push an atom along a diagonal'], ['polar', { shift: 14, dir: 20 }, 'Push an atom off at a slant'],
    ['honeycomb', { diff: 100, stretch: 0, dir: 0 }, 'Make the two atoms different'], ['honeycomb', { diff: 0, stretch: 12, dir: 0 }, 'Stretch the honeycomb'], ['honeycomb', { diff: 0, stretch: 12, dir: 15 }, 'Stretch the honeycomb at a slant'], ['honeycomb', { diff: 100, stretch: 12, dir: 90 }, 'Stretch it, with two kinds of atom'], ['honeycomb', { diff: 100, stretch: 12, dir: 15 }, 'Slanted stretch, two kinds of atom']];
  const survivors = (id, v) => { const old = [mode, S.crystal, S.v[id]]; mode = 'break'; S.crystal = id; S.v[id] = v; const b = broken(); [mode, S.crystal, S.v[id]] = old; return b; };
  const links = () => memo('go' + S.n + '-' + S.pick, () => {
    const g = G.group(S.n), t = tab(), names = S.pick.map(i => t.els[i].name.text).sort().join(), out = [];
    if (S.n === 11 || S.n === 17) { const f = TRIALS.find(([id, v]) => { const b = survivors(id, v); return b.from === g.sym && b.list.filter(o => o.state !== 'lost' && o.was !== 't').map(o => G.opName(o.R0, g.lat, S.n === 17).text).sort().join() === names; }); if (f) out.push({ label: f[2], id: f[0], v: f[1] }); }
    const B = G.recip(G.primitive(g)), top = Math.min(norm(mv(B, [1, 0])), norm(mv(B, [0, 1]))), ks = G.namedK(g, B).map(q => ({ k: q.k, label: `Go to ${q.n}` }));
    if (g.lat === 'hex') G.namedK(g, B).slice(1).forEach(q => [1, 2].forEach(i => { const a = i * Math.PI / 3; ks.push({ k: mv([[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]], q.k), label: `Go to another ${q.n}` }); }));
    S.pick.forEach(i => { const e = G.classify({ W: t.els[i].op.W, w: [0, 0] }, g.M); if (e.u) ks.push({ k: scl(e.u, 0.27 * top), label: 'Put k on this mirror line' }); });
    ks.push({ k: genK(S.n), label: 'Go to a general k' });
    const f = ks.find(q => G.little(g, q.k, B).filter(o => o.keep).map(o => G.nameIn(g, o.o.W).text).sort().join() === names); if (f) out.push(f);
    return out;
  });
  function subPanels() {
    if (inClasses()) return classPanels();
    const g = G.group(S.n), q = picked(), { t, set, full, out, closed, sub } = q, N = t.els.length, n = set.length, all_ = braces(set, t), nm = i => t.els[i].name.html;
    stats([['Moves picked', `${n} of ${N}`, closed ? 'E is always in' : 'and the set is not closed'], ['A subgroup?', closed ? 'Yes' : 'Not yet', closed ? `point group ${sub.sch}` : `${full.length - n} more move${full.length - n > 1 ? 's' : ''} needed`], ['Group left', closed ? sub.sym : '–', closed ? (n === N ? 'the whole group' : `what is left of ${g.sym}`) : 'needs a subgroup'], ['Teams', closed ? N / n : '–', closed ? `of copies: ${N} ÷ ${n}` : 'needs a subgroup']]);
    $('st-title').textContent = `Subgroups of ${g.sym}`; $('st-cap').textContent = closed ? 'One leaf and all its copies. The picked moves keep each colour on its own colour.' : 'One leaf and all its copies. The coloured ones are made by the picked moves.';
    const ge = closed ? memo('se' + S.n + '-' + sub.key, () => G.elements(set.map(i => t.els[i].op), g.cv, g.M, [3.2, 2.6])) : { pts: [], lines: [] }, has = k => ge.lines.some(e => e.kind === k);
    legend([[TEAL, 'swatch--box swatch--fill', 'table: the product stays inside']].concat(closed ? [] : [[CORAL, 'swatch--box swatch--fill', 'table: the product escapes'], ['#dde4e8', 'swatch--box swatch--fill', 'leaf: a move not picked']], ge.pts.length ? [[ORANGE, 'swatch--stem', 'rotation centre']] : [], has('m') ? [[BLUE, '', 'mirror']] : [], has('g') && !has('m') ? [[GREEN, 'swatch--dash', 'glide']] : []));
    setHTML($('info'), closed ? (n === N ? `<b>All ${N} moves: the whole group.</b> It counts as a subgroup of itself. Drop a move to see what breaks.` : n === 1 ? '<b>E alone is a subgroup, the smallest one.</b> Every group has it.' : `<b>${all_} is a subgroup.</b> Multiply any two of its moves and you get another of them.`) : `<b>${all_} is not a subgroup.</b> ${nm(out[0].i)} ${nm(out[0].j)} = ${nm(out[0].c)}, which you have not picked. A set of symmetries that a crystal can have must contain every product.`);
    $('pa-title').textContent = `All ${subs().length} subgroups`.replace('All 1 subgroups', 'The only subgroup'); $('pa-cap').textContent = 'Lines join each subgroup to the next larger ones that contain it. Click a box to pick its moves. The lower name is the wallpaper group.';
    cv.setAttribute('aria-label', closed ? `A leaf pattern with symmetry ${g.sym}, its copies coloured in ${N / n} teams` : `A leaf pattern with symmetry ${g.sym}`);
    setHTML($('pb-title'), closed ? (n === N ? `The whole group, ${sub.sch}` : `The subgroup ${sub.sch}`) : 'What is missing');
    const go = closed ? links() : [], turns = n < N && n > 1 && set.every(i => G.det(t.els[i].op.W) > 0) && t.els.every((e, i) => G.det(e.op.W) < 0 || set.includes(i));
    setHTML($('opcard'), closed
      ? `<p><b>${all_}</b></p>${n < N ? `<p>If each colour were a different material, the crystal would keep these moves and all the slides by whole cells, and nothing else. ${g.sym} would fall to <b>${sub.sym}</b>.</p>` : ''}<p>${N === 1 ? 'With no turns or reflections there is nothing to choose.' : `Every team has ${n} cop${n === 1 ? 'y' : 'ies'} in each ${g.cv.length > 1 ? 'primitive ' : ''}cell, so ${n} must divide ${N}: ${N} ÷ ${n} = ${N / n}.`}</p>${turns ? '<p>A magnetic field pointing out of the plane leaves exactly these: it turns with the crystal, but a reflection reverses it.</p>' : ''}${go.length ? `<p style="margin-bottom:6px">See it elsewhere in this lab:</p><div class="chips">${go.map((o, i) => `<button type="button" class="chip-btn" data-go="${i}">${o.label}</button>`).join('')}</div>` : ''}`
      : `<p>These products are not in your set:</p><p>${out.slice(0, 4).map(o => `${nm(o.i)} ${nm(o.j)} = <b>${nm(o.c)}</b>`).join('<br>')}</p><p>Keep adding what is missing and you reach ${full.length === N ? `<b>all ${N} moves</b>. The moves you picked are enough to build the whole group.` : `<b>${braces(full, t)}</b>, the subgroup ${sub.sch}.`}</p><button type="button" class="chip-btn" data-close>Add what is missing</button>`);
  }

  // ---------- the character table ----------
  // S.chi: the chosen row (irrep) and column (class). S.rep: which move of that class is drawn. S.shell: l of the orbitals below.
  const VIOLET = '#6a3fa8', chars = () => memo('c' + S.n, () => G.characters(G.group(S.n), tab()));
  const startChi = () => { const c = chars(), b = c.rows.findIndex(r => r.name[0] === 'B'), q = c.rows.findIndex(r => r.pair); S.chi = [b >= 0 ? b : q >= 0 ? q : c.rows.length - 1, Math.min(1, c.classes.length - 1)]; S.rep = 0; };
  const ROOTS = { 0: '1', 60: '−ω*', 90: 'i', 120: 'ω', 180: '−1', 240: 'ω*', 270: '−i', 300: '−ω' };
  const chiText = z => (Math.abs(z[1]) < 1e-6 ? String(Math.round(z[0])).replace('-', '−') : ROOTS[(Math.round(Math.atan2(z[1], z[0]) * 180 / Math.PI) + 360) % 360]);
  const orb = t => t.replace(/^(\w)_(.+)$/, '$1<sub>$2</sub>'), waves = (m, s) => (m === 1 ? `x ${s} iy` : `(x ${s} iy)<sup>${m}</sup>`);
  function fnName(f) {   // the function f = {m, part} of an irrep, in words
    if (!f.m) return 's'; if (f.part === '+' || f.part === '-') return waves(f.m, f.part === '+' ? '+' : '−');
    const q = G.SHAPES.find(o => o[0] === f.m); return f.part === 'cs' ? `(${orb(q[1])}, ${orb(q[2])})` : orb(q[f.part === 'c' ? 1 : 2]);
  }
  function example(r) {   // what the table shows beside a row
    if (r.fns.length && !r.fns[0].m) return 's, p<sub>z</sub>'; if (r.dim === 2 || r.pair) return fnName(r.fns[0]);
    const l = r.fns.filter(f => f.m <= 2); return l.length ? l.slice(0, 2).map(fnName).join(', ') : r.field ? 'R<sub>z</sub>' : fnName(r.fns[0]);
  }
  const signOf = z => (Math.abs(z[1]) > 1e-6 ? 'z' : z[0] > 0.5 ? 'pos' : z[0] < -0.5 ? 'neg' : '');
  function charTable(c, o) {   // o: { cell: contents of a cell, last: heading and contents of the last column, on: the column to mark }
    return `<tr><th></th>${c.classes.map((q, j) => `<th scope="col"${j === o.on ? ' data-on' : ''}>${q.html}</th>`).join('')}<th scope="col" class="ex">${o.last[0]}</th></tr>${c.rows.map((r, i) => `<tr><th scope="row"${i === o.row ? ' data-on' : ''}>${r.name}</th>${r.chi.map((z, j) => `<td>${o.cell(r, i, z, j)}</td>`).join('')}<td class="ex">${o.last[1](r)}</td></tr>`).join('')}`;
  }
  const omega = c => (c.rows.some(r => r.chi.some(z => Math.abs(z[1]) > 1e-6 && Math.abs(z[0]) > 1e-6)) ? 'ω = e<sup>2πi/3</sup>, a third of a turn of phase, and ω* is its complex conjugate.' : '');
  function drawChars() {
    const c = chars(), [r, k] = S.chi;
    setHTML($('oplist'), `<p class="mult-cap mult-cap--fit">Columns: classes of moves. Rows: irreps. Click a cell to see its move.</p><table class="mult mult--chi">${charTable(c, { on: k, row: r, last: ['Example', example], cell: (row, i, z, j) => `<button type="button" class="${signOf(z)}" data-chi="${i},${j}" aria-pressed="${i === r && j === k}" aria-label="${row.name} under ${c.classes[j].text}: ${chiText(z)}">${chiText(z)}</button>` })}</table>${omega(c) ? `<p class="mult-cap mult-cap--fit" style="margin-top:8px">${omega(c)}</p>` : ''}`);
  }
  const outline = g => (g.lat === 'hex' ? [0, 1, 2, 3, 4, 5].map(k => [Math.cos(Math.PI / 6 + k * Math.PI / 3), Math.sin(Math.PI / 6 + k * Math.PI / 3)]) : g.lat === 'square' ? [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(v => scl(v, 0.8)) : g.lat === 'oblique' ? [[1.05, 0.55], [-0.6, 0.55], [-1.05, -0.55], [0.6, -0.55]] : [[1, 0.62], [-1, 0.62], [-1, -0.62], [1, -0.62]]);
  function chiNow() {   // the chosen cell: irrep, class, the move drawn and its matrix on the functions drawn
    const g = G.group(S.n), t = tab(), c = chars(), r = c.rows[S.chi[0]], k = c.classes[S.chi[1]], e = t.els[k.els[Math.min(S.rep, k.els.length - 1)]], el = G.classify({ W: e.op.W, w: [0, 0] }, g.M), f = r.fns[0];
    return { g, t, c, r, k, e, el, f, z: r.chi[S.chi[1]], D: f.m ? G.onAngle(el.R, f.m) : [[1, 0], [0, 1]] };
  }
  const COEF = v => (Math.abs(v - 1) < 1e-6 ? '' : Math.abs(v - 0.5) < 1e-6 ? '½ ' : '(√3/2) ');
  function becomes(D, j, names) {   // what the function number j turns into: column j of D
    const l = [0, 1].filter(i => Math.abs(D[i][j]) > 1e-6); return l.map((i, n) => (D[i][j] < 0 ? (n ? ' − ' : '−') : n ? ' + ' : '') + COEF(Math.abs(D[i][j])) + names[i]).join('');
  }
  // one function drawn about o: petals with the sign as colour, or for x ± iy a disc with the phase as colour
  function drawFn(x, o, r, m, part, el, q) {
    const at = (a, d) => { const v = G.moved(el, [d * Math.cos(a), d * Math.sin(a)], q); return [o[0] + v[0] * r, o[1] - v[1] * r]; }, N = 72;
    if (!m) { path(x, Array.from({ length: N }, (_, i) => at(i * 2 * Math.PI / N, 0.6)), true); x.fillStyle = TEAL; x.fill(); return; }
    if (part === '+' || part === '-') { for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N, b = a + (i < N - 1 ? 3.2 : 2) * Math.PI / N; path(x, [at(a, 0.24), at(a, 0.8), at(b, 0.8), at(b, 0.24)], true); x.fillStyle = hue((part === '+' ? m : -m) * (a + Math.PI / N)); x.fill(); } return; }
    const from = part === 's' ? Math.PI / 2 / m : 0;
    for (let j = 0; j < 2 * m; j++) { const mid = from + j * Math.PI / m; path(x, [[o[0], o[1]]].concat(Array.from({ length: 33 }, (_, i) => { const a = (i / 32 - 0.5) * Math.PI / m; return at(mid + a, Math.pow(Math.max(0, Math.cos(m * a)), 0.7) * 0.92); })), true); x.fillStyle = j % 2 ? CORAL : TEAL; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1; }
  }
  function drawChi() {   // before and after the move, one line for each function
    const { x, w, h } = size(cv), q = chiNow(), { r, f, el, e } = q, parts = r.dim === 2 ? ['c', 's'] : [f.part], rows = parts.length, top = 34, rowH = (h - top) / rows, R = Math.min(w / 4 - 16, rowH / 2 - 26, 130), done = p > 0.999;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const cap = [`<b style="left:25%;top:10px">Before</b>`, `<b style="left:75%;top:10px">After ${e.name.html}</b>`], names = parts.map(b => fnName({ m: f.m, part: b })), box = outline(q.g);
    parts.forEach((b, i) => {
      const y = top + rowH * (i + 0.5) - 20;
      [w / 4, 3 * w / 4].forEach((cx, side) => {
        path(x, box.map(v => [cx + v[0] * R, y - v[1] * R]), true); x.fillStyle = 'rgba(85,114,20,.05)'; x.fill(); x.strokeStyle = '#c3d0d7'; x.lineWidth = 1.5; x.stroke();
        drawFn(x, [cx, y], R, f.m, b, el, side ? p : 0);
        if (r.pair) { path(x, [[cx + R * 0.84, y], [cx + R * 0.98, y - 6], [cx + R * 0.98, y + 6]], true); x.fillStyle = INK; x.fill(); }
        if (side && el.u) { path(x, [[cx - el.u[0] * R * 1.08, y + el.u[1] * R * 1.08], [cx + el.u[0] * R * 1.08, y - el.u[1] * R * 1.08]]); x.strokeStyle = BLUE; x.lineWidth = 2.5; x.stroke(); }
        if (side && el.kind === 'r') centre(x, [cx, y], el.n, 8, ORANGE);
      });
      arrow(x, [w / 2 - 12, y], [w / 2 + 12, y], GREY, 2);
      const ty = Math.round(y + R * 1.02 + 6), z = chiText(q.z), res = r.dim === 2 ? becomes(q.D, i, names) : z === '1' ? names[0] : z === '−1' ? `−${/^\(/.test(names[0]) || !/^x/.test(names[0]) ? names[0] : `(${names[0]})`}` : `${z} × ${/^x/.test(names[0]) ? `(${names[0]})` : names[0]}`;
      cap.push(`<span style="left:25%;top:${ty}px">${names[i]}</span>`, `<span style="left:75%;top:${ty}px">${done ? '= ' + res : '&nbsp;'}</span>`);
    });
    setHTML($('chi-cap'), cap.join(''));
  }
  // the orbitals of a free atom, sorted by the group: [m, part, name] for each shell
  const SHELLS = { 0: ['s', 'one s', [[0, 'c', 's']]], 1: ['p', 'three p', [[0, 'c', 'p_z'], [1, 'c', 'p_x'], [1, 's', 'p_y']]], 2: ['d', 'five d', [[0, 'c', 'd_z²'], [1, 'c', 'd_xz'], [1, 's', 'd_yz'], [2, 'c', 'd_x²−y²'], [2, 's', 'd_xy']]], 3: ['f', 'seven f', [[0, 'c', 'f_z³'], [1, 'c', 'f_xz²'], [1, 's', 'f_yz²'], [2, 'c', 'f_z(x²−y²)'], [2, 's', 'f_xyz'], [3, 'c', 'f_x(x²−3y²)'], [3, 's', 'f_y(3x²−y²)']]] };
  function drawShells() {
    const g = G.group(S.n), c = chars(), chi = G.shell(g, tab(), c, S.shell), n = G.reduce(c, chi), [, words, orbs] = SHELLS[S.shell], lev = [], [r] = S.chi, row = c.rows[r];
    c.rows.forEach((q, i) => {
      if (!n[i] || (q.pair && q.name[0] === '²')) return; const mine = orbs.filter(([m, part]) => q.fns.some(f => f.m === m && (q.dim === 2 || q.pair || f.part === part))).map(o => orb(o[2]));
      lev.push({ name: q.pair ? `${q.name}, ${c.rows[i + 1].name}` : q.name, wide: q.dim === 2 || q.pair, n: n[i], mine, on: i === r || (q.pair && i + 1 === r) });
    });
    const count = lev.reduce((s, l) => s + l.n, 0), W = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], sum = lev.map(l => (l.wide && l.name.includes(',') ? (l.n > 1 ? `${l.n}(${l.name.replace(',', ' +')})` : l.name.replace(',', ' +')) : (l.n > 1 ? l.n : '') + l.name)).join(' + '), neg = v => String(v).replace('-', '−'), par = v => (v < 0 ? `(${neg(v)})` : v);
    const flat = !row.pair, terms = flat && c.classes.map((q, i) => `${q.size}·${par(row.chi[i][0])}·${par(chi[i])}`).join(' + ');
    setHTML($('shells'), `<div class="seg" role="group" aria-label="Which orbitals to sort">${[0, 1, 2, 3].map(l => `<button type="button" data-shell="${l}" aria-pressed="${l === S.shell}" aria-label="${2 * l + 1} ${SHELLS[l][0]} orbital${l ? 's' : ''}">${2 * l + 1} ${SHELLS[l][0]}</button>`).join('')}</div>
      <table class="mult mult--chi mult--flat"><tr><th></th>${c.classes.map(q => `<th scope="col">${q.html}</th>`).join('')}</tr><tr><th scope="row">${SHELLS[S.shell][0]}</th>${chi.map(v => `<td><span>${neg(v)}</span></td>`).join('')}</tr></table>
      <p><b>${words.replace(/^\w/, a => a.toUpperCase())} = ${sum}</b>${count === orbs.length && count > 1 ? `. All ${W[count]} can have different energies.` : count === 1 ? '. It is round, so every move leaves it alone, and a single orbital cannot split.' : `: ${W[count]} levels.`}</p>
      <div class="levels">${lev.map(l => `<div class="lev${l.on ? ' lev--on' : ''}"><b>${l.name}${l.n > 1 ? ` × ${l.n}` : ''}</b><span class="bars">${`<em>${'<i></i>'.repeat(l.wide ? 2 : 1)}</em>`.repeat(l.n)}</span><span>${l.wide && l.mine.length === 2 ? `(${l.mine.join(', ')})` : l.mine.join(', ')}${l.n > 1 ? ', which can mix' : ''}</span></div>`).join('')}</div>
      ${flat ? `<p class="how">For ${row.name}: n = (${terms}) / ${c.order} = ${n[r]}. Each term is size of class · row · orbitals.</p>` : ''}`);
  }
  function nameReads(c, r) {   // how to read an irrep's name, for this group
    const n = r.name, t0 = c.classes[1] && c.classes[1].html.replace(/^\d/, ''), m0 = c.mirrors && c.classes.find(q => /σ/.test(q.text)).html.replace(/^\d/, '');
    if (r.pair) return `<b>${n}</b> is one state, not two. Its partner ${n[0] === '¹' ? '²' : '¹'}${n.slice(1)} is its complex conjugate. Time reversal turns one into the other, so without a magnetic field they share one energy, and many tables print the two as a single row E.`;
    if (r.dim === 2) return `<b>${n}</b> means two states that the moves mix, so they must share one energy. Three things are called E: the identity move, this irrep, and energy.${n.length > 1 ? ` The number says how fast the pair turns: E₁ like x and y, E₂ twice as fast.` : ''}`;
    if (c.order === 1) return '<b>A</b> is the only irrep. With no turns and no mirrors, symmetry says nothing about a state.';
    if (n === 'A′' || n === 'A″') return `<b>${n}</b>: ${n === 'A′' ? 'one prime means even, +1' : 'two primes mean odd, −1'} under the mirror.`;
    const s = n[1], letter = `<b>${n[0]}</b> means ${n[0] === 'A' ? '+1' : '−1'} under ${t0}`;
    if (!s) return letter + '.';
    if (c.n === 2 && n[0] === 'B') return `${letter}. The number only says which mirror keeps the state. Here B₁ is the one like x, as in episode 7. It is not the B₁ of C₄ᵥ, which is like x² − y². Each name belongs to its own table.`;
    return `${letter}, and the subscript ${s === '₁' ? 1 : 2} means ${s === '₁' ? '+1' : '−1'} under ${m0}.${n[0] === 'B' ? ' Books that swap the names σᵥ and σ<sub>d</sub> swap B₁ and B₂ too.' : ''}`;
  }
  function chiPanels() {
    const q = chiNow(), { g, t, c, r, k, e, f, D } = q, z = chiText(q.z), mv_ = e.name.html, N = c.order, two = r.dim === 2, names = two ? ['c', 's'].map(b => fnName({ m: f.m, part: b })) : [fnName(f)], shifts = g.ops.some(o => norm(o.w) > 1e-6), sq = c.rows.map(o => o.dim * o.dim);
    stats([['Point group', g.sch, `of ${g.sym}, also written ${g.hm}`], ['Classes', c.classes.length, `${N} move${N > 1 ? 's' : ''}, sorted into families`], ['Irreps', c.rows.length, N === 1 ? 'as many as classes' : `sizes squared: ${sq.join(' + ')} = ${N}`], ['This cell', `χ = ${z}`, `${r.name} under ${k.html}`]]);
    $('st-title').innerHTML = typeset(`Character table of ${g.sch}`); $('st-cap').textContent = `The point group of ${g.sym}. The picture shows what the chosen move does to the example.`;
    legend(r.pair ? [[hue(0), 'swatch--box swatch--fill', 'phase 1'], [hue(Math.PI / 2), 'swatch--box swatch--fill', 'phase i'], [hue(Math.PI), 'swatch--box swatch--fill', 'phase −1'], [hue(-Math.PI / 2), 'swatch--box swatch--fill', 'phase −i']] : [[TEAL, 'swatch--box swatch--fill', 'positive'], [CORAL, 'swatch--box swatch--fill', 'negative']].concat(q.el.u ? [[BLUE, '', 'mirror']] : q.el.kind === 'r' ? [[ORANGE, 'swatch--stem', 'rotation centre']] : []));
    const say = q.el.kind === '1' ? `Doing nothing keeps ${two ? 'both states' : 'the state'} whole, so this column always gives the number of states: ${r.dim}.` : two ? `${names[0]} becomes ${becomes(D, 0, names)}, and ${names[1]} becomes ${becomes(D, 1, names)}. The character adds up how much of itself each one keeps: ${keeps(D[0][0])} ${D[1][1] < -1e-6 ? '−' : '+'} ${keeps(Math.abs(D[1][1]))} = ${z}.` : r.pair ? (z === '1' ? 'Every phase stays where it was.' : z === '−1' ? 'Every phase is reversed. Compare the colour at the black marker before and after.' : `The state is multiplied by ${z}: it is the same pattern with every phase shifted by ${Math.round((Math.atan2(q.z[1], q.z[0]) * 180 / Math.PI + 360) % 360)}°. Compare the colour at the black marker before and after.`) : z === '1' ? `${cap1(names[0])} lands on itself, positive on positive.` : `${cap1(names[0])} lands on itself with every sign reversed.`;
    setHTML($('info'), `<b>${r.name} under ${mv_}: χ = ${z}.</b> ${say}`);
    $('pa-title').textContent = 'Sort an atom\'s orbitals'; $('pa-cap').textContent = shifts ? `The table tells you which orbitals must share an energy. No point of ${g.sym} keeps all of these moves, so a real atom in it splits by the smaller group of its own site.` : 'An atom at a point that keeps all of these moves. The table says how many levels its orbitals split into, but not their order.';
    cv.setAttribute('aria-label', `${r.name} example before and after ${e.name.text}: character ${z}`);
    setHTML($('pb-title'), `${r.name} under ${k.html}`);
    const mat = M => `<span class="mat2 mat2--chi">${M.flat().map(v => `<span>${keeps(v)}</span>`).join('')}</span>`, also = r.fns.filter(o => o.m <= 3).slice(1).map(fnName).concat(r.fns[0].m ? [] : ['p<sub>z</sub>'], r.field ? ['R<sub>z</sub>'] : []);
    setHTML($('opcard'), `<p style="margin-bottom:6px">${k.size > 1 ? `This column stands for ${k.size} moves in one class. A move of the group turns each into the others, so they share a character. Try them:` : 'This move is in a class of its own.'}</p>${k.size > 1 ? `<div class="chips" style="margin-bottom:12px">${k.els.map((i, j) => `<button type="button" class="chip-btn" data-rep="${j}" aria-pressed="${t.els[i] === e}">${t.els[i].name.html}</button>`).join('')}</div>` : ''}${two ? `<p class="prod"><span>D(${mv_}) =</span> ${mat(D)} <span>trace ${z}</span></p>` : ''}<p>${nameReads(c, r)}</p>${also.length ? `<p>Also change${also.length === 1 ? 's' : ''} this way: ${also.join(', ')}.${r.field ? ' R<sub>z</sub> is a turning motion about z: turns keep it and mirrors reverse it, as they do a magnetic field out of the plane.' : ''}</p>` : ''}${shifts ? '<p>Any slides are left out: this is the table of the turns and reflections.</p>' : ''}`);
  }
  const keeps = v => (Math.abs(v) < 1e-6 ? '0' : (v < 0 ? '−' : '') + (Math.abs(Math.abs(v) - 1) < 1e-6 ? '1' : Math.abs(Math.abs(v) - 0.5) < 1e-6 ? '½' : '√3/2')), cap1 = h => (h === 's' ? 'The s orbital' : h);
  // the same table for the moves that survive at k, for tab 6
  function labelsAt(s, cur, stuck) {
    const t = tab(), set = s.keep.map(o => t.els.findIndex(e => e.op === o.o)).sort((a, b) => a - b); if (set.length < 2) return '';
    if (!G.plain(s.g, S.k, s.B)) return '<p><b>Band labels:</b> at this k the slides bring in extra phases, so the character table of the point group is not enough.</p>';
    const c = G.characters(s.g, t, set), on = cur.keep ? c.classes.findIndex(q => q.els.some(i => t.els[i].op === cur.o)) : -1, slid = norm(S.k) > 1e-6 && s.keep.some(o => norm(o.o.w) > 1e-6);
    const back = c.rows.some(r => r.pair) && s.list.filter(o => G.equivK(scl(o.q, -1), S.k, s.B)), tied = back && back.some(o => G.det(o.el.R) > 0), pairs = c.rows.filter(r => r.pair).map(r => r.name).slice(0, 2).join(' and ');
    return `<p style="margin-bottom:6px"><b>Labels a band can have here</b>, from the character table of ${s.little.sch}:</p><div class="tab-scroll"><table class="mult mult--chi mult--flat">${charTable(c, { on, last: stuck ? ['States', r => r.dim] : ['Bands', r => (r.dim === 2 ? 'two' : 'one')], cell: (r, i, z) => `<span class="${signOf(z)}">${chiText(z)}</span>` })}</table></div>${!stuck && c.rows.some(r => r.dim === 2) ? '<p>A label for two bands forces them to meet here.</p>' : ''}${back ? `<p>${tied ? `Time reversal ties ${pairs} together at this k, so those two bands meet as well.` : `Nothing ties ${pairs} together at this k, so those bands can have different energies.`}</p>` : ''}${omega(c) ? `<p>${omega(c)}</p>` : ''}${stuck ? '<p>The sticking joins the one-state labels in pairs.</p>' : ''}${slid ? '<p>A move that carries a slide also multiplies the state by a phase.</p>' : ''}${c.n === 2 && c.mirrors && s.g.lat === 'hex' ? '<p>B₁ and B₂ differ only in which of the two mirrors keeps the state.</p>' : ''}`;
  }

  // ---------- drawing the stage ----------
  let hits = { pts: [], lines: [] };
  function tiles(M, half) { const Mi = inv(M), r = [0, 1].map(i => Math.ceil(Math.abs(Mi[i][0]) * half[0] + Math.abs(Mi[i][1]) * half[1]) + 1), out = []; for (let i = -r[0]; i <= r[0]; i++) for (let j = -r[1]; j <= r[1]; j++) out.push([i, j]); return out; }
  function drawAtom(x, a, r, el, q, fade) {
    const at = px(el ? G.moved(el, r, q) : r), rad = a.r * view.sc;
    x.globalAlpha = fade;
    if (S.draw === 'flags' && mode !== 'break') {
      const L = 0.3 * view.sc;
      a.R.forEach((R, i) => { const pts = LEAF.map(l => { const o = add(r, mv(R, [l[0] * L / view.sc, l[1] * L / view.sc])); return px(el ? G.moved(el, o, q) : o); }); path(x, pts, true); x.fillStyle = a.flip[i] ? GOLD : SLATE; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1; x.stroke(); });
    } else {
      const g = x.createRadialGradient(at[0] - rad * 0.35, at[1] - rad * 0.4, rad * 0.1, at[0], at[1], rad); g.addColorStop(0, '#fff'); g.addColorStop(0.35, a.col); g.addColorStop(1, a.col);
      dot(x, at, rad, a.col); x.globalAlpha = fade * 0.55; dot(x, at, rad, g); x.globalAlpha = fade;
      if (mode !== 'break' && a.R.length === 1 && a.flip[0]) dot(x, at, rad * 0.38, '#fff');
    }
    x.globalAlpha = 1;
  }
  function drawStage() {
    if (mode === 'chi') return drawChi(); if (mode === 'sub') return drawTeams();
    const { x, w, h } = size(cv); view.w = w; view.h = h;
    const s = mode === 'break' ? broken() : sceneOps(), M = s.M, cur = current(), el = cur.el, area = Math.sqrt(Math.abs(G.det(M)));
    view.sc = Math.min(w, h) / (area * (mode === 'break' ? (S.crystal === 'rotating' ? 2.15 : 3.3) : G.group(S.n).lat === 'crect' ? 2.5 : 2.9)); view.o = [w / 2, h / 2];
    const half = [w / 2 / view.sc, h / 2 / view.sc], T = tiles(M, [half[0] + 0.4, half[1] + 0.4]), big = tiles(M, [half[0] + half[1] + 0.6, half[0] + half[1] + 0.6]), going = (p > 0.001 && el.kind !== '1') || !!el.pre;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    // the lattice
    x.lineWidth = 1; x.strokeStyle = FAINT;
    T.forEach(t => { path(x, [px(mv(M, add(t, [1, 0]))), px(mv(M, t)), px(mv(M, add(t, [0, 1])))]); x.stroke(); });
    const cell = [[0, 0], [1, 0], [1, 1], [0, 1]].map(c => mv(M, c));
    path(x, cell.map(px), true); x.fillStyle = 'rgba(85,114,20,.07)'; x.fill(); x.strokeStyle = BRAND; x.lineWidth = 2; x.stroke();
    const solid = (tt, e, q, fade) => {
      const at = r => px(e ? G.moved(e, r, q) : r); x.globalAlpha = fade;
      (s.polys || []).forEach(pl => tt.forEach(t => { path(x, pl.map(c => at(mv(M, add(c, t)))), true); x.fillStyle = 'rgba(217,147,43,.22)'; x.fill(); x.strokeStyle = 'rgba(160,100,20,.55)'; x.lineWidth = 1.5; x.stroke(); }));
      x.strokeStyle = '#a9b8c1'; x.lineWidth = 3; s.bonds.forEach(([i, j, o]) => tt.forEach(t => { const a = mv(M, add(s.atoms[i].x, t)), b = mv(M, add(add(s.atoms[j].x, o), t)); path(x, [at(a), at(b)]); x.stroke(); }));
      x.globalAlpha = 1;
      s.atoms.forEach(a => tt.forEach(t => drawAtom(x, a, mv(M, add(a.x, t)), e, q, fade)));
    };
    // symmetry elements: lines under the atoms, centres on top
    hits = { pts: [], lines: [] };
    const line = (e, col, lw, dash) => { const a = px(add(e.c, scl(e.u, -9))), b = px(add(e.c, scl(e.u, 9))); x.setLineDash(dash || []); x.strokeStyle = col; x.lineWidth = lw; path(x, [a, b]); x.stroke(); x.setLineDash([]); };
    // "main": leave out the glides that come free with a mirror of the same direction
    const free = e => e.kind === 'g' && s.els.lines.some(m => m.kind === 'm' && Math.abs(m.u[0] * e.u[1] - m.u[1] * e.u[0]) < 1e-4);
    if (show !== 'none' && mode !== 'mult') s.els.lines.forEach(e => { if (show === 'main' && free(e)) return; line(e, e.kind === 'm' ? 'rgba(31,111,180,.55)' : 'rgba(46,125,50,.7)', 1.6, e.kind === 'g' ? [8, 6] : null); hits.lines.push(e); });
    // the chosen line goes under the atoms
    const lost = cur.state === 'lost', pickCol = lost ? CORAL : INK;
    if (el.u) { line(el, 'rgba(255,255,255,.8)', 7); line(el, pickCol, 3.5, el.kind === 'g' ? [12, 7] : null); }
    if (going) {
      solid(T, null, 0, 0.22);
      solid(big, el, p, 0.95);
      path(x, cell.map(c => px(G.moved(el, c, p))), true); x.strokeStyle = ORANGE; x.lineWidth = 2.5; x.stroke();
    } else solid(T, null, 0, 1);
    if (show !== 'none' && mode !== 'mult') s.els.pts.forEach(e => { const q = px(e.c); if (q[0] < -20 || q[1] < -20 || q[0] > w + 20 || q[1] > h + 20) return; centre(x, q, e.n, S.n > 15 && mode === 'ops' ? 6 : 7, ORANGE); hits.pts.push(e); });
    // a flag planted in the cell, so that a move leaves a trace even when the crystal looks the same
    const flag = (e, col) => { const at = f => px(e ? G.moved(e, mv(M, f), p) : mv(M, f)); path(x, [at([0.13, 0.12]), at([0.13, 0.62])]); x.strokeStyle = col; x.lineWidth = 3; x.stroke(); path(x, [at([0.13, 0.62]), at([0.47, 0.5]), at([0.13, 0.38])], true); x.fillStyle = col; x.fill(); };
    if (mode === 'mult' || going) { flag(null, going ? 'rgba(77,100,117,.45)' : ORANGE); if (going) flag(el, ORANGE); }
    // the chosen one
    if (el.u) { if (el.kind === 'g') arrow(x, px(el.c), px(add(el.c, el.slide)), pickCol, 3.5); }
    else if (el.kind === 'r') { const q = px(el.c); dot(x, q, 17, 'rgba(255,255,255,.75)', pickCol, 3); centre(x, q, el.n, 11, pickCol); const a0 = -Math.PI / 2, da = -el.ang; x.beginPath(); x.arc(q[0], q[1], 25, a0, a0 + da, da < 0); x.strokeStyle = pickCol; x.lineWidth = 3; x.stroke(); const e = a0 + da, tip = [q[0] + 25 * Math.cos(e), q[1] + 25 * Math.sin(e)], dr = da > 0 ? 1 : -1; arrow(x, [tip[0] + 6 * dr * Math.sin(e), tip[1] - 6 * dr * Math.cos(e)], [tip[0] - 5 * dr * Math.sin(e), tip[1] + 5 * dr * Math.cos(e)], pickCol, 1); }
    else if (el.kind === 't') arrow(x, px([0, 0]), px(el.slide), pickCol, 3.5);
    // where a broken move leaves atoms with nothing underneath
    let miss = 0, seen = 0;
    if (lost && p > 0.999) {
      const Mi = inv(M);
      s.atoms.forEach(a => big.forEach(t => { const r = G.moved(el, mv(M, add(a.x, t)), 1), q = px(r); if (q[0] < 0 || q[1] < 0 || q[0] > w || q[1] > h) return; seen++; const f = mv(Mi, r); if (!s.atoms.some(b => b.kind === a.kind && G.isInt(sub(f, b.x), 2e-3))) { miss++; dot(x, q, a.r * view.sc + 5, null, CORAL, 3); } }));
    }
    // cell labels
    x.font = FONT(15, 700); x.fillStyle = BRAND; x.textAlign = 'center'; x.textBaseline = 'middle';
    const la = px(mv(M, [0.75, 0])), lb = px(mv(M, [0, 0.75]));
    [['a', [la[0], la[1] + 16]], ['b', [lb[0] - 16, lb[1]]]].forEach(([t, q]) => { x.lineWidth = 5; x.strokeStyle = '#fff'; x.strokeText(t, q[0], q[1]); x.fillText(t, q[0], q[1]); });
    return { miss, seen };
  }
  function arrow(x, a, b, col, lw) {
    const d = sub(b, a), L = norm(d) || 1, u = scl(d, 1 / L), n = [-u[1], u[0]], hd = Math.min(12, L);
    x.strokeStyle = x.fillStyle = col; x.lineWidth = lw; path(x, [a, sub(b, scl(u, hd * 0.8))]); x.stroke();
    path(x, [b, add(sub(b, scl(u, hd)), scl(n, hd * 0.55)), sub(sub(b, scl(u, hd)), scl(n, hd * 0.55))], true); x.fill();
  }

  // ---------- tab 3: the zone ----------
  function kScene() {
    const g = G.group(S.n), geo = memo('k' + S.n, () => { const P = G.primitive(g), B = G.recip(P), z = G.zone(B); return { P, B, z, named: G.namedK(g, B), top: Math.max(...z.map(norm)) }; });
    const list = G.little(g, S.k, geo.B).sort((a, b) => rank(a) - rank(b)), keep = list.filter(o => o.keep);
    const star = []; list.forEach(o => { if (!star.some(q => G.equivK(q, o.q, geo.B))) star.push(o.q); });
    return Object.assign({ g, list, keep, star, little: G.pointName(keep.map(o => o.o.W)), name: kName(g, geo) }, geo);
  }
  function kName(g, geo) {
    const k = S.k, B = geo.B, eq = (a, b) => G.equivK(a, b, B);
    if (norm(k) < 1e-6) return 'Γ';
    for (const q of geo.named.slice(1)) {
      if (eq(k, q.k)) return q.n;
      if (g.lat === 'hex') { for (let i = 1; i < 6; i++) { const a = i * Math.PI / 3, r = mv([[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]], q.k); if (eq(k, r)) return q.n === 'K' ? 'K′' : 'M'; } }
      if (g.lat === 'square' && q.n === 'X' && eq(k, [-q.k[1], q.k[0]])) return 'X';
    }
    if (eq(k, scl(k, -1))) return 'Edge middle';
    const n = geo.z.length, edge = geo.z.some((a, i) => { const b = geo.z[(i + 1) % n], d = sub(b, a), t = Math.abs(d[0] * (k[1] - a[1]) - d[1] * (k[0] - a[0])) / norm(d); return t < 1e-5 * geo.top; });
    return geo.z.some(c => norm(sub(c, k)) < 1e-5) ? 'Corner' : edge ? 'On the edge' : 'Inside';
  }
  function drawZone() {
    const { x, w, h } = size(cv), s = kScene(), sc = 0.36 * Math.min(w, h) / s.top;
    view.sc = sc; view.o = [w / 2, h / 2]; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    const cur = s.list[Math.min(S.kop, s.list.length - 1)];
    // neighbouring zones and reciprocal lattice points
    x.lineWidth = 1.2; x.strokeStyle = FAINT;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = mv(s.B, [i, j]); path(x, s.z.map(c => px(add(c, q))), true); x.stroke(); }
    path(x, s.z.map(px), true); x.fillStyle = 'rgba(31,111,180,.09)'; x.fill(); x.strokeStyle = BLUE; x.lineWidth = 2.5; x.stroke();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) dot(x, px(mv(s.B, [i, j])), 4, '#8fb2d2');
    // mirror directions through Γ
    x.save(); path(x, s.z.map(px), true); x.clip();
    s.list.forEach(o => { if (!o.el.u) return; x.strokeStyle = o.keep ? TEAL : '#b9c8d0'; x.lineWidth = o.keep ? 3 : 1.5; path(x, [px(scl(o.el.u, -2 * s.top)), px(scl(o.el.u, 2 * s.top))]); x.stroke(); });
    x.restore();
    x.font = FONT(16, 700); x.textAlign = 'center'; x.textBaseline = 'middle';
    s.named.forEach(q => { const u = norm(q.k) ? scl(q.k, 1 / norm(q.k)) : [-0.75, -0.75], a = px(q.k), t = [a[0] + u[0] * 21, a[1] - u[1] * 21]; dot(x, a, 4.5, INK); x.lineWidth = 5; x.strokeStyle = '#fff'; x.strokeText(q.n, t[0], t[1]); x.fillStyle = INK; x.fillText(q.n, t[0], t[1]); });
    // the star, the chosen image and the vector that brings it home
    s.star.forEach(q => dot(x, px(q), 8, '#fff', '#8a6bbf', 2.5));
    const k = px(S.k), q = px(cur.q);
    if (norm(sub(cur.q, S.k)) > 1e-6) {
      const col = cur.keep ? TEAL : CORAL;
      if (cur.keep) { x.setLineDash([7, 5]); path(x, [q, k]); x.strokeStyle = col; x.lineWidth = 2.5; x.stroke(); x.setLineDash([]); const m = scl(add(q, k), 0.5); x.lineWidth = 5; x.strokeStyle = '#fff'; x.fillStyle = col; x.strokeText('G', m[0] + 14, m[1] - 12); x.fillText('G', m[0] + 14, m[1] - 12); }
      else if (cur.el.kind === 'r') { const r = norm(S.k) * sc, a = -Math.atan2(S.k[1], S.k[0]), da = -cur.el.ang; x.beginPath(); x.arc(view.o[0], view.o[1], r, a, a + da, da < 0); x.strokeStyle = col; x.lineWidth = 2.5; x.stroke(); }
      else { x.setLineDash([4, 5]); path(x, [k, q]); x.strokeStyle = col; x.lineWidth = 2.5; x.stroke(); x.setLineDash([]); }
      dot(x, q, 8, '#fff', col, 3.5);
    }
    { const o = px([0, 0]), d = sub(k, o), L = norm(d); if (L > 26) arrow(x, o, sub(k, scl(d, 11 / L)), '#6a3fa8', 3); } dot(x, k, 10, '#6a3fa8', '#fff', 2.5);
  }
  const hue = a => `hsl(${((a / (2 * Math.PI) % 1) + 1) % 1 * 360} 62% 50%)`;
  function drawPhase() {
    const { x, w, h } = size($('second')), s = kScene(), sc = Math.min(w, h) / (4.6 * Math.sqrt(Math.abs(G.det(s.P))));
    const o = [w / 2, h / 2], half = [w / 2 / sc, h / 2 / sc], r = 0.36 * sc * Math.min(norm(mv(s.P, [1, 0])), norm(mv(s.P, [0, 1])));
    tiles(s.P, half).forEach(t => { const v = mv(s.P, t), a = S.k[0] * v[0] + S.k[1] * v[1], q = [o[0] + v[0] * sc, o[1] - v[1] * sc]; dot(x, q, r, hue(a)); path(x, [q, [q[0] + r * 0.82 * Math.cos(a), q[1] - r * 0.82 * Math.sin(a)]]); x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineCap = 'round'; x.stroke(); x.lineCap = 'butt'; });
  }
  // tab 1, second picture: the same group acting on a leaf instead of an atom
  function drawPattern() {
    const { x, w, h } = size($('second')), g = G.group(S.n), M = g.M, sc = Math.min(w, h) / (3.4 * Math.sqrt(Math.abs(G.det(M)))), o = [w / 2, h / 2], P = r => [o[0] + r[0] * sc, o[1] - r[1] * sc];
    x.fillStyle = '#f7f3e6'; x.fillRect(0, 0, w, h); const lf = 0.42 * Math.sqrt(Math.abs(G.det(M))) * (g.ops.length * g.cv.length > 4 ? 0.8 : 1);
    const a0 = 0.5, turn = [[Math.cos(a0), -Math.sin(a0)], [Math.sin(a0), Math.cos(a0)]], T = tiles(M, [w / 2 / sc + 0.6, h / 2 / sc + 0.6]);
    g.ops.forEach(op => { const R = G.classify(op, M).R, flip = G.det(op.W) < 0; g.cv.forEach(c => T.forEach(t => { const r = mv(M, add(add(add(mv(op.W, S.x), op.w), c), t)), L = q => P(add(r, mv(R, mv(turn, scl(q, lf))))); path(x, LEAF.map(L), true); x.fillStyle = flip ? 'rgba(201,138,30,.86)' : 'rgba(85,114,20,.86)'; x.fill(); dot(x, L([0.42, 0.24]), lf * sc * 0.06, '#f7f3e6'); })); });
  }
  // slider settings that bring the crystal to one of the groups in its tree
  function settingsFor(sym) {
    const c = crystal(), mid = s => Math.round(0.6 * s.max / s.step) * s.step, dirs = c.choice ? c.choice.options.map(o => o[0]) : [null];
    for (let m = 0; m < 1 << c.sliders.length; m++) for (const d of dirs) { const v = Object.fromEntries(c.sliders.map((q, i) => [q.id, m >> i & 1 ? mid(q) : 0])); if (d !== null) v.dir = d; if (survivors(c.id, v).sym === sym) return v; }
    return null;
  }
  function drawTree() {
    const b = broken(), t = crystal().tree, svg = $('tree'), rows = Math.max(...Object.values(t.nodes).map(q => q[1])), at = n => [62 + 118 * t.nodes[n][0], 26 + (248 / rows) * t.nodes[n][1]];
    svg.setAttribute('viewBox', '0 0 360 300'); svg.setAttribute('aria-label', `The groups this crystal can fall to. It is now ${b.sym}.`);
    setHTML(svg, t.edges.map(([p1, q]) => { const a = at(p1), c = at(q); return `<line x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}"/>`; }).join('') + t.edges.map(([p1, q, l]) => { const a = at(p1), c = at(q); return l ? `<text class="lab" x="${(a[0] + c[0]) / 2}" y="${(a[1] + c[1]) / 2 + 4}">${l}</text>` : ''; }).join('') + Object.keys(t.nodes).map(n => { const a = at(n); return `<g class="${n === b.sym ? 'on' : ''}" role="button" tabindex="0" data-tree="${n}" aria-pressed="${n === b.sym}" aria-label="Distort the crystal to ${n}"><rect x="${a[0] - 36}" y="${a[1] - 18}" width="72" height="36" rx="9"/><text x="${a[0]}" y="${a[1] + 5.5}">${n}</text></g>`; }).join(''));
  }

  // ---------- everything around the pictures ----------
  const opButton = (o, i, on, cls) => `<button type="button" class="op-btn ${cls || ''}" data-i="${i}" aria-pressed="${on}"><b>${symbol(o)}</b><span>${short(o)}</span></button>`;
  function listOps() {
    let h = '';
    if (mode === 'ops') {
      // a centre or line picked in the picture may be a copy of a listed move, somewhere else in the cell
      const like = o => o.el.kind !== 't' && S.any.el.kind !== 't' && G.sameM(o.op.W, S.any.op.W);
      const l = opsList(), sec = [['Turns', e => e.kind === 'r' || e.kind === '1'], ['Mirrors', e => e.kind === 'm'], ['Glides', e => e.kind === 'g'], ['Slides', e => e.kind === 't']];
      h = sec.map(([t, f]) => { const b = l.map((o, i) => (f(o.el) ? opButton(o, i, S.any ? like(o) : i === S.op).replace('slide</span>', (o.op.w[0] && o.op.w[1] ? 'half the diagonal' : o.op.w[0] ? 'one cell along a' : 'one cell along b') + '</span>') : '')).join(''); return b && `<h4>${t}</h4>${b}`; }).join('');
    } else if (mode === 'break') {
      const b = broken(); h = [['kept', 'Still symmetries'], ['changed', 'Now need a slide'], ['lost', 'Broken']].map(([k, t]) => { const q = b.list.map((o, i) => (o.state === k ? opButton(o, i, i === S.bop, 'is-' + k).replace('>slide<', '>half the diagonal<') : '')).join(''); return q && `<h4>${t}</h4>${q}`; }).join('');
    } else {
      const s = kScene(); h = [[true, 'Survive at this k'], [false, 'Move k somewhere else']].map(([k, t]) => { const q = s.list.map((o, i) => (o.keep === k ? opButton(o, i, i === S.kop, k ? 'is-kept' : 'is-lost') : '')).join(''); return q && `<h4>${t}</h4>${q}`; }).join('');
    }
    setHTML($('oplist'), h);
  }
  function opCard(o, extra, noMatrix) {
    const e = o.el, op = o.op;
    setHTML($('pb-title'), 'The move you picked: ' + symbol(o));
    const W = op.W, n = v => String(v).replace('-', '−'), wr = v => num(Math.abs(v) < 1e-6 ? 0 : v);
    const lines = [`<p>${sentence(e)}</p>`];
    if (e.kind === 'r') lines.push(`<p>The point is at ${pt(e.x0)} in units of a and b.</p>`);
    if (e.kind === 'g' || e.kind === 't') lines.push(`<p>The slide is ${pt(e.glide)} in units of a and b.</p>`);
    if (extra) lines.push(`<p>${extra}</p>`);
    if (!noMatrix) lines.push(`<p style="margin-bottom:4px">As a matrix and a shift, in cell coordinates:</p><div class="mat"><span>${n(W[0][0])}</span><span>${n(W[0][1])}</span><span></span><span>${wr(op.w[0])}</span><span>${n(W[1][0])}</span><span>${n(W[1][1])}</span><span></span><span>${wr(op.w[1])}</span></div><p>It sends (x, y) to <code>${text(op)}</code>. The International Tables write this move as ${IT(e)}.</p>`);
    setHTML($('opcard'), lines.join(''));
  }
  const KINDNAME = { m: 'mirror', g: 'glide', r: 'turn', t: 'slide', 1: 'identity' };
  function panels(res) {
    if (mode === 'chi') return chiPanels(); if (mode === 'sub') return subPanels();
    if (mode === 'ops') {
      const g = G.group(S.n), st = G.stabiliser(g, S.x), sp = G.pointName(st.map(o => o.W)), tot = g.ops.length * g.cv.length, m = tot / st.length;
      stats([['Group', g.sym, `number ${g.n} of 17`], ['Point group', g.sch, `${g.ops.length} operation${g.ops.length > 1 ? 's' : ''}, also written ${g.hm}`], ['Atoms per cell', m, m === tot ? (g.cv.length > 1 ? 'one for every operation, at each of 2 lattice points' : 'one for every operation') : `${tot} copies, merged in ${st.length}s`], ['Site symmetry', sp.sch, st.length === 1 ? 'nothing special here' : `${st.length} moves leave it in place`]]);
      const pre = PRESETS.find(q => q.n === S.n && G.isInt(sub(q.x, S.x), 1e-4));
      $('st-title').textContent = pre ? `${pre.name}, ${g.sym}` : `${g.sym}, on a ${g.lattice} lattice`;
      $('st-cap').textContent = 'Drag any atom. Click a centre or a line to apply it to the whole crystal.';
      const L = s => [s.pts.length, s.lines.some(e => e.kind === 'm'), g.ops.some(o => G.classify(o, g.M).kind === 'g') || (show === 'all' && s.lines.some(e => e.kind === 'g'))], q = L(memo('g' + S.n, () => G.elements(g.ops, g.cv, g.M, [3.2, 2.6])));
      const see = show !== 'none'; legend([].concat(see && q[0] ? [[ORANGE, 'swatch--stem', 'rotation centre']] : [], see && q[1] ? [[BLUE, '', 'mirror']] : [], see && q[2] ? [[GREEN, 'swatch--dash', 'glide']] : [], S.draw === 'atoms' && g.ops.some(o => G.det(o.W) < 0) && st.length === 1 ? [[SLATE, 'swatch--ring', 'white dot: mirror-image copy']] : []));
      const c = current();
      setHTML($('info'), p > 0.999 ? (c.el.kind === '1' ? 'Nothing moved, so nothing changed.' : '<b>Every atom has landed on an atom.</b> The crystal looks exactly as it did before, so this move is one of its symmetries.') : p > 0.001 ? 'The faint crystal is where it started. The solid one is moving.' : st.length > 1 ? `This atom sits on a special position: ${st.length} of the group's moves leave it where it is. Drag it off and its copies come apart.` : S.n === 1 || S.n === 4 ? 'This atom sits at a general position. This group has no rotation centres and no mirrors, so its copies never merge.' : 'This atom sits at a general position. Drag it onto a centre or a mirror and copies merge.');
      $('pa-title').textContent = 'The same group as wallpaper'; $('pa-cap').textContent = 'A leaf placed where your atom is. Drag the atom to redesign it. Mirror images are gold.';
      $('second').setAttribute('aria-label', `A repeating leaf pattern with symmetry ${g.sym}`); cv.setAttribute('aria-label', `Crystal with symmetry ${g.sym}, ${m} atoms per cell. Arrow keys move the atom.`);
      opCard(c, S.any && c.el.kind !== 'g' ? `This is the listed ${KINDNAME[c.el.kind]} ${nameOf(c).html}, about another ${c.el.kind === 'r' ? 'centre' : 'line'}: the same turning part with a different slide.` : c.el.kind === 'g' && g.ops.every(o => G.classify(o, g.M).kind !== 'g') ? 'This glide is not in the list, because it is one of the listed mirrors followed by a slide by a lattice vector.' : '');
    } else if (mode === 'mult') {
      const g = G.group(S.n), t = tab(), q = product(), N = t.els.length, A = q.a.name.html, B = q.b.name.html, C = q.ab.name.html, ex = norm(q.c.extra) > 1e-6, slid = t.els.some(e => norm(e.op.w) > 1e-6), back = t.cells[S.cell[1]][S.cell[0]];
      stats([['Group', g.sym, `number ${g.n} of 17`], ['Moves', N, `point group ${g.sch}`], ['Order matters?', t.abelian ? 'No' : 'Yes', t.abelian ? (t.cells.some((row, i) => row.some((c, j) => norm(sub(c.extra, t.cells[j][i].extra)) > 1e-6)) ? 'every pair commutes, up to whole-cell slides' : 'every pair commutes') : 'some pairs do not commute'], ['This cell', `${A} ${B} = ${C}`, `${B} first, then ${A}`]]);
      $('st-title').textContent = `Multiplication table of ${g.sym}`; $('st-cap').textContent = 'Click a cell to make its two moves, one after the other.';
      legend([[ORANGE, 'swatch--stem', 'where the flag goes'], ['#c98a1e', 'swatch--box', 'the result is a reflection']].concat(slid ? [[GREEN, 'swatch--dash', 'this move carries a shift']] : [], t.cells.some(row => row.some(c => norm(c.extra) > 1e-6)) ? [[INK, 'swatch--stem', 'plus a slide by whole cells']] : []));
      const swap = back.i === q.c.i ? `In the other order you get ${C} again${norm(sub(back.extra, q.c.extra)) > 1e-6 ? ', up to a whole-cell slide' : ''}.` : `In the other order, ${B} ${A} = ${t.els[back.i].name.html}, a different move.`;
      setHTML($('info'), `<b>${A} ${B} = ${C}.</b> As in the lectures, the move on the right happens first: ${B}, then ${A}. ${swap}`);
      $('pa-title').textContent = 'The same two moves on a flagged shape'; $('pa-cap').textContent = 'Turns and reflections only, with any slides left out. The flag turns gold when it is mirror-reversed.';
      $('second').setAttribute('aria-label', `A flagged shape at the start, after ${q.b.name.text}, and then after ${q.a.name.text}`); cv.setAttribute('aria-label', `Crystal with symmetry ${g.sym}`);
      setHTML($('pb-title'), 'Check it with matrices');
      const m = W => `<span class="mat2">${W.flat().map(v => `<span>${String(v).replace('-', '−')}</span>`).join('')}</span>`;
      setHTML($('opcard'), `<p class="prod">${m(q.a.op.W)} ${m(q.b.op.W)} = ${m(q.c.W)}</p><p>These are ${A}, ${B} and ${C} in cell coordinates. Every row and every column of the table holds each move exactly once.</p>${slid ? `<p>${norm(q.a.op.w) + norm(q.b.op.w) > 1e-6 ? `Here the shifts matter too: {R₁|t₁}{R₂|t₂} = {R₁R₂|R₁t₂+t₁}, which gives ${symbol({ op: { w: q.c.w }, el: q.ab.el })}.` : 'Some moves of this group carry a shift t, written {R|t}: first R, then the slide.'}${ex ? ` That is ${symbol(q.ab)} and a slide by whole cells, (${num(q.c.extra[0])}, ${num(q.c.extra[1])}).` : ''}</p>` : ''}<p>${N === 1 ? 'The only moves here are slides.' : 'Slides by whole cells are left out of the table. With them, the group has infinitely many moves.'}</p>`);
    } else if (mode === 'break') {
      const b = broken(), c = crystal(), n0 = b.list.filter(o => o.was !== 't').length, k = b.list.filter(o => o.state !== 'lost').length, g = b.g, same = b.sym === b.from && k === n0;
      stats([['Group', b.sym, same ? 'undistorted' : `was ${b.from}`], ['Point group', g.sch, same ? 'all of it' : `was ${G.bySym(b.from).sch}`], ['Moves left', `${k} of ${n0}`, k === n0 ? 'none broken' : `${n0 - k} broken`], ['Smallest cell', b.grew > 1.01 ? 'doubled' : 'same', b.grew > 1.01 ? 'half of the slides are lost' : 'no slides lost']]);
      $('st-title').textContent = `${c.name}: ${b.sym}`; $('st-cap').textContent = 'The lines and centres are the ones the distorted crystal still has.';
      const see = show !== 'none', lines = b.els.lines, mirror = e => lines.some(m => m.kind === 'm' && Math.abs(m.u[0] * e.u[1] - m.u[1] * e.u[0]) < 1e-4);
      legend([].concat(see && b.els.pts.length ? [[ORANGE, 'swatch--stem', 'rotation centre']] : [], see && lines.some(e => e.kind === 'm') ? [[BLUE, '', 'mirror']] : [], see && lines.some(e => e.kind === 'g' && (show === 'all' || !mirror(e))) ? [[GREEN, 'swatch--dash', 'glide']] : [], current().state === 'lost' ? [[CORAL, '', 'broken move']] : []));
      const cur = current(), nm = cur.el.kind === 'r' ? { 2: 'half-turn', 3: 'three-fold turn', 4: 'quarter-turn', 6: 'six-fold turn' }[cur.el.n] : KINDNAME[cur.el.kind];
      setHTML($('info'), cur.state === 'lost' && p > 0.999 ? `<b>${res.miss} of the ${res.seen} atoms in view miss.</b> The ${nm} is no longer a symmetry.` : cur.state !== 'lost' && p > 0.999 ? `<b>Every atom has landed on an atom of the same kind.</b> This ${nm} is still a symmetry.` : c.say[b.sym]);
      $('pa-title').textContent = 'How the symmetry falls'; $('pa-cap').textContent = 'Each step down loses operations. The filled box is your crystal now. Click another to go there.';
      cv.setAttribute('aria-label', `${c.name}, symmetry ${b.sym}`);
      // a rigid move that the distorted lattice does not have has no whole-number matrix in its cell
      const M = b.M, W = mm(mm(M, cur.op.W), inv(M)), rigid = G.sameM(mm(G.tr(W), W), [[1, 0], [0, 1]], 1e-4);
      opCard(cur, cur.state === 'lost' ? 'The distorted crystal does not have this move. Play it to see the atoms miss.' + (rigid ? '' : ' The distorted lattice does not have it either, so in the new cell it has no whole-number matrix to show.') : cur.state === 'changed' ? 'Before the distortion this was a plain mirror. Now the reflection fits only when followed by a slide.' : '', !rigid);
    } else {
      const s = kScene(), N = s.list.length, K = s.keep.length, cur = s.list[Math.min(S.kop, N - 1)], e = cur.el, kf = mv(inv(s.B), S.k);
      stats([['Point', s.name, `k = ${num(kf[0])} b₁ + ${num(kf[1])} b₂`.replace('+ −', '− ')], ['Survive', `${K} of ${N}`, `${s.g.sym} has point group ${s.g.sch}`], ['Little co-group', s.little.sch, K === 1 ? 'only the identity' : `also written ${s.little.hm}`], ['Equal energies', s.star.length, s.star.length === 1 ? 'k stands alone' : `${N} operations ÷ ${K}`]]);
      $('st-title').textContent = `The Brillouin zone of ${s.g.sym}`; $('st-cap').textContent = 'Drag the purple point. Pick an operation to see where it sends k.';
      legend([['#6a3fa8', 'swatch--stem', 'k'], ['#8a6bbf', 'swatch--ring', 'same energies as k'], [TEAL, '', 'mirror that survives'], ['#b9c8d0', '', 'other mirrors'], [cur.keep ? TEAL : CORAL, 'swatch--ring', 'where the move sends k'], ['#8fb2d2', 'swatch--stem', 'reciprocal lattice']]);
      const stick = { pg: 'on the zone edge at ½ b₂', p2mg: 'on the zone edge at ½ b₁', p2gg: 'along the whole zone edge', p4gm: 'along the whole zone edge' }[s.g.sym], half = f => Math.abs(Math.abs(f) - 0.5) < 1e-4;
      const stuck = (s.g.sym === 'pg' && half(kf[1])) || (s.g.sym === 'p2mg' && half(kf[0])) || ((s.g.sym === 'p2gg' || s.g.sym === 'p4gm') && (half(kf[0]) || half(kf[1])));
      const say = s.name === 'Γ' ? 'Γ is k = 0. Every operation leaves it alone, so the whole point group survives.' : K === N && N > 1 ? `Every operation survives at ${s.name}, just as at Γ. The images of k differ from it only by reciprocal lattice vectors.` : K === 1 ? 'Nothing survives but the identity. At a k like this, the operations of the group alone never force two bands to meet.' : `${K} operations survive. A Bloch state here is labelled by an irrep of the little group, and the label tells you how it changes under each of them.`;
      setHTML($('info'), say + (stuck ? ' <b>But this k is on an edge where bands stick together in pairs.</b> See the card below.' : ''));
      $('pa-title').textContent = 'The Bloch phase at this k'; $('pa-cap').textContent = 'Each disc is one unit cell. Its colour and hand show the phase k·T of a Bloch state there.';
      $('second').setAttribute('aria-label', 'Bloch phase on each lattice point'); cv.setAttribute('aria-label', `Brillouin zone, k at ${s.name}, ${K} of ${N} operations survive. Arrow keys move k.`);
      setHTML($('pb-title'), 'The operation you picked: ' + symbol(cur));
      const g = mv(inv(s.B), cur.G), one = (v, b) => (v === 1 ? '' : v === -1 ? '−' : num(v) + ' ') + b, combo = (a, b) => (!b ? one(a, 'b₁') : !a ? one(b, 'b₂') : one(a, 'b₁') + (b < 0 ? ' − ' : ' + ') + one(Math.abs(b), 'b₂'));
      setHTML($('opcard'), `<p>${e.kind === '1' ? 'The identity leaves every k where it is.' : e.kind === 'r' ? `A turn by ${nameOf(cur).a}° about Γ, anticlockwise.` : `A reflection in the ${heading(e.u)} line through Γ.`}</p><p>${cur.keep ? (norm(cur.G) < 1e-6 ? 'It leaves k exactly where it is, so it <b>survives</b>.' : `It moves k by a reciprocal lattice vector, G = ${combo(Math.round(g[0]), Math.round(g[1]))}. That is the same k, so it <b>survives</b>.`) : 'It sends k to a different point of the zone, so it <b>does not survive</b>. The two points still have the same energies.'}</p><p>${cur.keep ? 'Apply it to the phase pattern on the left, about the middle disc, and every disc lands on one with the same phase.' : 'Apply it to the phase pattern on the left, about the middle disc, and the phases no longer match.'}</p>${s.g.ops.some(o => G.classify(o, s.g.M).kind === 'g') ? '<p>Slides are left out here: in k-space only the turning or reflecting part moves k.</p>' : ''}${stick ? `<p><b>Sticking bands:</b> ${s.g.sym} has glides without mirrors to match. Together with time reversal, they make the bands stick together in pairs ${stick}.</p>` : ''}${labelsAt(s, cur, stuck)}`);
      setHTML($('kpoints'), s.named.map(q => `<button type="button" class="chip-btn" data-k="${q.n}" aria-pressed="${q.n === s.name}">${q.n}</button>`).join('') + `<button type="button" class="chip-btn" data-k="any" aria-pressed="${s.name === 'Inside' && K === 1}">A general k</button>`);
    }
  }
  function controls() {
    all('[data-modes]').forEach(e => { e.hidden = !e.dataset.modes.split(' ').includes(mode); });
    all('.mode-intro').forEach(e => { e.hidden = e.dataset.for !== mode; });
    all('.tab').forEach(t => { const on = t.dataset.mode === mode; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('lab').setAttribute('aria-labelledby', t.id); });
    setHTML($('presets'), PRESETS.map((q, i) => `<button type="button" class="preset" data-preset="${i}" aria-pressed="${q.n === S.n && G.isInt(sub(q.x, S.x), 1e-4)}"><strong>${q.name}</strong><span>${q.sub}</span></button>`).join(''));
    setHTML($('groups'), ORDER.map(([t, l]) => `<div class="lat-row"><span>${t}</span><div class="chips">${l.map(n => `<button type="button" class="chip-btn" data-n="${n}" aria-pressed="${n === S.n}">${G.group(n).sym}</button>`).join('')}</div></div>`).join(''));
    setHTML($('crystals'), CRYSTALS.map(c => `<button type="button" class="preset" data-c="${c.id}" aria-pressed="${c.id === S.crystal}"><strong>${c.name}</strong><span>${c.sub}</span></button>`).join(''));
    all('[data-draw]').forEach(b => b.setAttribute('aria-pressed', b.dataset.draw === S.draw));
    all('[data-show]').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === show)); all('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === S.view));
    const c = crystal(), v = S.v[c.id], box = $('sliders');
    if (box.dataset.c !== c.id) {
      box.dataset.c = c.id;
      box.innerHTML = c.sliders.map(s => `<div class="ctrl"><div class="ctrl__row"><label for="s-${c.id}-${s.id}">${s.label}</label><output id="o-${s.id}"></output></div><input type="range" id="s-${c.id}-${s.id}" data-s="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}"></div>`).join('') + (c.choice ? `<div class="ctrl"><span class="ctrl__name">${c.choice.label}</span><div class="seg" role="group" aria-label="${c.choice.label}">${c.choice.options.map(([d, l]) => `<button type="button" data-dir="${d}">${l}</button>`).join('')}</div></div>` : '');
    }
    c.sliders.forEach(s => { $(`s-${c.id}-${s.id}`).value = v[s.id]; $('o-' + s.id).textContent = v[s.id] + (s.unit[0] === '%' ? ' ' : '') + s.unit; });
    all('[data-dir]', box).forEach(b => b.setAttribute('aria-pressed', +b.dataset.dir === v.dir));
  }
  let queued = false;
  function render() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; now(); }); } }
  function now() {
    controls(); $('replay').textContent = mode === 'mult' ? 'Play the two moves' : 'Play the move'; $('second').hidden = mode === 'break' || mode === 'sub' || mode === 'chi'; $('chi-cap').hidden = mode !== 'chi' && !inClasses(); $('shells').hidden = mode !== 'chi'; if (mode === 'sub') { $('replay').hidden = !inClasses(); document.querySelector('.scrub').hidden = !inClasses(); } $('pa-box').classList.toggle('plot-box--auto', mode === 'chi'); $('steps').hidden = mode !== 'mult';
    $('tree').toggleAttribute('hidden', mode !== 'break');
    $('mag').classList.toggle('mag-view--mult', mode === 'mult' || mode === 'sub' || mode === 'chi'); $('pair').classList.toggle('plot-pair--map', mode === 'sub'); $('map').toggleAttribute('hidden', mode !== 'sub'); if (mode !== 'sub') $('pa-box').style.height = '';
    if (mode === 'sub') { drawPicks(); drawTeams(); drawMap(); subPanels(); $('scrub').value = Math.round(p * 100); return; }
    if (mode === 'chi') { drawChars(); drawChi(); drawShells(); chiPanels(); $('scrub').value = Math.round(p * 100); return; }
    if (mode === 'k') { listOps(); drawZone(); drawPhase(); panels(); return; }
    if (mode === 'mult') drawTable(); else listOps(); const res = drawStage(); if (mode === 'ops') drawPattern(); else if (mode === 'mult') drawSteps(); else drawTree(); panels(res); $('scrub').value = Math.round(mode === 'mult' ? 50 * (S.step + p) : p * 100);
  }
  // play the chosen move once; in the table, both moves, one after the other
  function play() {
    cancelAnimationFrame(raf); const two = mode === 'mult'; if (still) { S.step = two ? 1 : 0; p = 1; return render(); }
    let t0 = performance.now(); const T = two ? 1300 : 1700; p = 0; S.step = 0;
    const step = t => {
      const u = Math.min(1, Math.max(0, (t - t0) / T)); p = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; const res = drawStage(); $('scrub').value = Math.round(two ? 50 * (S.step + p) : p * 100);
      if (u < 1 || (two && !S.step && t - t0 < T + 350)) raf = requestAnimationFrame(step); else if (two && !S.step) { S.step = 1; p = 0; t0 = t; raf = requestAnimationFrame(step); } else { p = 1; panels(res); }
    };
    now(); raf = requestAnimationFrame(step);
  }
  const rest = () => { cancelAnimationFrame(raf); p = mode === 'chi' || inClasses() ? 1 : 0; S.step = 0; };   // these two views rest on the finished move

  // ---------- pointer and keys ----------
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let drag = null;
  function nearest(q) {   // which copy of the atom is under the pointer, and by which operation it got there
    const g = G.group(S.n), Mi = inv(g.M), f = mv(Mi, un(q)); let best = null;
    g.ops.forEach(o => g.cv.forEach(c => { const y = add(add(mv(o.W, S.x), o.w), c), t = [Math.round(f[0] - y[0]), Math.round(f[1] - y[1])]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const w = add(add(o.w, c), add(t, [i, j])), d = norm(sub(px(mv(g.M, add(mv(o.W, S.x), w))), q)); if (!best || d < best.d - 1e-6) best = { d, W: o.W, w }; } }));
    return best;
  }
  const lineDist = (e, r) => Math.abs(e.u[0] * (r[1] - e.c[1]) - e.u[1] * (r[0] - e.c[0]));
  function snapAtom(r) {
    const els = memo('g' + S.n, () => G.elements(G.group(S.n).ops, G.group(S.n).cv, G.group(S.n).M, [3.2, 2.6]));
    const c = els.pts.map(e => [norm(sub(e.c, r)) * view.sc, e]).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 11) return c[1].c;
    const l = els.lines.filter(e => e.kind === 'm').map(e => [lineDist(e, r) * view.sc, e]).sort((a, b) => a[0] - b[0])[0]; if (l && l[0] < 7) { const e = l[1]; return add(e.c, scl(e.u, (r[0] - e.c[0]) * e.u[0] + (r[1] - e.c[1]) * e.u[1])); }
    return r;
  }
  function hitElement(q) {
    const c = hits.pts.map(e => [norm(sub(px(e.c), q)), e]).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 16) return c[1];
    const l = hits.lines.map(e => [lineDist(e, un(q)) * view.sc, e]).sort((a, b) => a[0] - b[0])[0]; return l && l[0] < 9 ? l[1] : null;
  }
  function setK(r) {
    const s = kScene(), n = s.z.length; let k = r;
    for (let i = 0; i < n; i++) {   // stay in the zone, and stick to its edge
      const a = s.z[i], d = sub(s.z[(i + 1) % n], a), nrm = scl([d[1], -d[0]], 1 / norm(d)), h = a[0] * nrm[0] + a[1] * nrm[1], t = k[0] * nrm[0] + k[1] * nrm[1]; if (t > h - 7 / view.sc) k = add(k, scl(nrm, h - t));
    }
    const sp = [[0, 0]].concat(s.z, s.z.map((a, i) => scl(add(a, s.z[(i + 1) % n]), 0.5)), s.named.map(q => q.k)).map(q => [Math.min(norm(sub(q, r)), norm(sub(q, k))) * view.sc, q]).sort((a, b) => a[0] - b[0])[0];
    if (sp[0] < 13) k = sp[1];
    else for (const o of s.list) { if (!o.el.u) continue; const u = o.el.u, off = Math.abs(u[0] * k[1] - u[1] * k[0]) * view.sc; if (off < 7) { const onEdge = norm(sub(k, r)) > 1e-9; if (!onEdge) k = scl(u, k[0] * u[0] + k[1] * u[1]); break; } }
    for (let i = 0; i < n; i++) { const a = s.z[i], d = sub(s.z[(i + 1) % n], a), nrm = scl([d[1], -d[0]], 1 / norm(d)), over = (k[0] - a[0]) * nrm[0] + (k[1] - a[1]) * nrm[1]; if (over > 1e-9) k = sub(k, scl(nrm, over)); }
    S.k = k; render();
  }
  // on a touch screen a swipe scrolls the page, unless it starts on something that can be dragged
  const grabs = q => (mode === 'k' ? norm(sub(px(S.k), q)) < 34 : (mode === 'ops' || mode === 'mult') && nearest(q).d < Math.max(18, 0.16 * view.sc));
  cv.addEventListener('touchstart', e => { if (e.touches.length === 1 && grabs(pos(e.touches[0]))) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointerdown', e => {
    if (mode === 'sub' || mode === 'chi') return; const q = pos(e);
    if (mode === 'k') { if (e.pointerType === 'touch' && !grabs(q)) { drag = { tap: q }; return; } drag = { k: true }; cv.setPointerCapture(e.pointerId); setK(un(q)); return; }
    drag = { q, at: mode === 'break' ? null : nearest(q), moved: false }; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (mode === 'sub' || mode === 'chi') { cv.style.cursor = ''; return; } const q = pos(e);
    if (!drag) { if (mode === 'k') { cv.style.cursor = 'crosshair'; return; } const at = mode !== 'break' && nearest(q); cv.style.cursor = at && at.d < 0.15 * view.sc ? 'grab' : mode !== 'mult' && hitElement(q) ? 'pointer' : 'default'; return; }
    if (drag.tap) return; if (drag.k) return setK(un(q));
    if (!drag.at || drag.at.d > Math.max(18, 0.16 * view.sc)) return;
    if (!drag.moved && norm(sub(q, drag.q)) < 4) return;
    if (!drag.moved) { rest(); drag.moved = true; cv.style.cursor = 'grabbing'; }
    const g = G.group(S.n), f = mv(inv(g.M), snapAtom(un(q))); S.x = G.mod1(mv(inv(drag.at.W), sub(f, drag.at.w))); render();
  });
  const drop = e => {
    if (drag && drag.tap) { if (e.type === 'pointerup' && norm(sub(pos(e), drag.tap)) < 10) setK(un(drag.tap)); drag = null; return; }
    if (drag && !drag.k && !drag.moved && e.type === 'pointerup') {
      const el = hitElement(drag.q);
      if (el && mode !== 'mult') {
        if (mode === 'ops') { const i = opsList().findIndex(o => G.sameM(o.op.W, el.op.W) && norm(sub(o.op.w, el.op.w)) < 1e-6); if (i >= 0) { S.op = i; S.any = null; } else S.any = { op: el.op, el }; play(); }
        else { const b = broken(), i = b.list.findIndex(o => o.state !== 'lost' && G.sameM(o.op.W, el.op.W)); if (i >= 0) { S.bop = i; play(); } }
      }
    }
    drag = null; cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  cv.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d || mode === 'break' || mode === 'sub' || mode === 'chi') return; e.preventDefault();
    if (mode === 'k') { const s = kScene(); const step = scl(d, 16 / view.sc); setK(add(S.k, step)); } else { rest(); const g = G.group(S.n); S.x = G.mod1(add(S.x, mv(inv(g.M), scl(d, 0.02)))); render(); }
  });

  // ---------- controls ----------
  const choose = n => { rest(); S.n = n; S.op = Math.min(1, G.group(n).ops.length - 1) || G.group(n).ops.length; S.any = null; S.kop = 1; S.k = genK(n); startCell(); startPick(); startConj(); startChi(); };
  const genK = n => mv(G.recip(G.primitive(G.group(n))), [0.29, 0.12]);
  const toLab = () => (window.innerWidth < 981 ? document.querySelector('.plot-card') : $('lab')).scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  function setMode(m) { mode = m; rest(); render(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mode) return setMode(d.mode);
    if (d.preset) { const q = PRESETS[+d.preset]; choose(q.n); S.x = q.x.slice(); return render(); }
    if (d.n) { const s = kScene().name; choose(+d.n); if (mode !== 'k') S.x = mode === 'mult' && S.n === 17 ? [1 / 3, 2 / 3] : mode === 'mult' && S.n === 11 ? [0, 0] : gen(S.n); else { const q = kScene().named.find(o => o.n === s.replace('′', '')); if (q) S.k = q.k; } return render(); }
    if (d.show) { show = d.show; return render(); }
    if (d.draw) { S.draw = d.draw; return render(); }
    if (d.c) { rest(); S.crystal = d.c; S.bop = 1; return render(); }
    if (d.dir !== undefined) { rest(); S.v[S.crystal].dir = +d.dir; return render(); }
    if (d.cell) { S.cell = d.cell.split(',').map(Number); play(); const n = $('oplist').querySelector(`[data-cell="${d.cell}"]`); if (n) n.focus({ preventScroll: true }); return; }
    if (d.pick) { const i = +d.pick; S.pick = S.pick.includes(i) ? S.pick.filter(j => j !== i) : [...S.pick, i].sort((a, c) => a - c); const row = b.closest('[scope]').getAttribute('scope'); now(); const n = $('oplist').querySelector(`[scope="${row}"] [data-pick="${i}"]`); if (n) n.focus({ preventScroll: true }); return; }
    if (d.chi) { S.chi = d.chi.split(',').map(Number); S.rep = 0; play(); return; }
    if (d.rep) { S.rep = +d.rep; play(); return; }
    if (d.shell) { S.shell = +d.shell; return render(); }
    if (d.view) {   // the classes view starts from the whole group, and gives the picks back when it is left
      if (d.view !== S.view) { S.view = d.view; const all_ = tab().els.map((e, i) => i); if (d.view === 'classes') { S.held = [S.n, S.pick]; S.pick = all_; } else if (S.pick.length === all_.length && S.held && S.held[0] === S.n) S.pick = S.held[1]; rest(); } return render();
    }
    if (d.conj) { S.conj = d.conj.split(',').map(Number); play(); return; }
    if (d.close !== undefined) { S.pick = G.closure(tab(), S.pick); return render(); }
    if (d.go) { const o = links()[+d.go]; rest(); if (o.id) { mode = 'break'; S.crystal = o.id; S.v[o.id] = Object.assign({}, o.v); S.bop = 1; } else { mode = 'k'; S.k = o.k.slice(); S.kop = Math.min(1, tab().els.length - 1); } now(); toLab(); return; }
    if (d.k) { const s = kScene(); S.k = d.k === 'any' ? genK(S.n) : s.named.find(q => q.n === d.k).k.slice(); return render(); }
    if (d.i !== undefined) { const i = +d.i; if (mode === 'k') { S.kop = i; return render(); } if (mode === 'ops') { S.op = i; S.any = null; } else S.bop = i; play(); const n = $('oplist').querySelector(`[data-i="${i}"]`); if (n) n.focus({ preventScroll: true }); return; }
    if (d.q) return load(d.q);
    if (b.id === 'replay') return play();
    if (b.id === 'reset') { rest(); const f = fresh(); if (mode === 'k') { choose(11); S.x = f.x; } else if (mode === 'break') { S.v = f.v; S.crystal = f.crystal; S.bop = 1; } else { S = Object.assign(S, { n: f.n, x: f.x, op: 1, any: null, draw: 'atoms', view: 'groups' }); startCell(); startPick(); startConj(); startChi(); } show = 'main'; return render(); }
  });
  const pickSub = e => { const b = e.target.closest('[data-sub]'); if (!b || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const k = b.dataset.sub; S.pick = k.split(',').map(Number); now(); $('map').querySelector(`[data-sub="${k}"]`).focus({ preventScroll: true }); };
  const pickTree = e => { const b = e.target.closest('[data-tree]'); if (!b || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const v = settingsFor(b.dataset.tree); if (v) { rest(); S.v[S.crystal] = v; S.bop = 1; now(); } };
  $('tree').addEventListener('click', pickTree); $('tree').addEventListener('keydown', pickTree);
  $('map').addEventListener('click', pickSub); $('map').addEventListener('keydown', pickSub);
  $('sliders').addEventListener('input', e => {
    const k = e.target.dataset.s; if (!k) return; const old = broken().list[S.bop], W = old && old.op.W; rest(); S.v[S.crystal][k] = +e.target.value;
    const i = broken().list.findIndex(o => W && o.was === old.was && G.sameM(o.op.W, W)); S.bop = i >= 0 ? i : 1; render();
  });
  $('scrub').addEventListener('input', e => { cancelAnimationFrame(raf); p = +e.target.value / 100; if (mode === 'mult') { S.step = p > 0.5 ? 1 : 0; p = S.step ? 2 * p - 1 : 2 * p; } const res = drawStage(); panels(res); });
  
  document.querySelector('[role="tablist"]').addEventListener('keydown', e => { const t = all('.tab'), i = t.indexOf(document.activeElement), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: t.length - 1 }[e.key]; if (i < 0 || j === undefined) return; const n = t[(j + t.length) % t.length]; setMode(n.dataset.mode); n.focus(); });
  function load(q) {
    rest(); S.draw = 'atoms'; show = 'main'; const Bk = n => G.recip(G.primitive(G.group(n)));
    if (q === 'q1') { mode = 'ops'; choose(11); S.x = [0, 0]; } if (q === 'q2') { mode = 'ops'; choose(17); S.x = [1 / 3, 2 / 3]; } if (q === 'q3') { mode = 'ops'; choose(8); S.x = gen(S.n); S.draw = 'flags'; }
    if (q === 'm1' || q === 'm2') { mode = 'mult'; choose(q === 'm1' ? 11 : 4); if (q === 'm1') { S.x = [0, 0]; S.cell = [0, 0]; } else { S.x = gen(4); S.cell = [0, 0]; } }
    if (q === 's1' || q === 's2') { mode = 'sub'; S.view = 'groups'; choose(11); S.pick = q === 's1' ? [0, 1] : [0]; }
    if (q === 's3') { mode = 'sub'; S.view = 'classes'; choose(11); }
    if (q === 'c1' || q === 'c2') { mode = 'chi'; choose(11); S.chi = [0, 0]; S.shell = 1; }
    if (q === 'q4') { mode = 'break'; S.crystal = 'square'; S.v.square = { stretch: 0, lean: 0 }; S.bop = 1; } if (q === 'q5') { mode = 'break'; S.crystal = 'honeycomb'; S.v.honeycomb = { diff: 0, stretch: 0, dir: 0 }; S.bop = 1; }
    if (q === 'q6') { mode = 'k'; choose(11); S.k = [0, 0]; } if (q === 'q7') { mode = 'k'; choose(14); S.k = mv(Bk(14), [1 / 3, 1 / 3]); }
    rest(); now(); toLab();
  }
  S.k = genK(11);
  const resized = new ResizeObserver(() => render()); resized.observe(cv.parentElement); resized.observe($('pa-box'));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
  now();
})();
