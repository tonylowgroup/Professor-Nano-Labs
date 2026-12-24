/* Wallpaper groups lab: the 17 plane groups and the 2D symmetry algebra. No drawing here.
   Works in the browser (window.WP) and in Node (module.exports). */
(function (root) {
  'use strict';
  const EPS = 1e-6;
  // ---------- 2D vectors and matrices ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], scl = (a, s) => [a[0] * s, a[1] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1], norm = a => Math.hypot(a[0], a[1]);
  const mv = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
  const mm = (A, B) => [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]], [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]];
  const det = M => M[0][0] * M[1][1] - M[0][1] * M[1][0];
  const inv = M => { const d = det(M); return [[M[1][1] / d, -M[0][1] / d], [-M[1][0] / d, M[0][0] / d]]; };
  const tr = M => [[M[0][0], M[1][0]], [M[0][1], M[1][1]]];
  const I = [[1, 0], [0, 1]];
  const near = (a, b, e = EPS) => Math.abs(a - b) < e;
  const isInt = (v, e = 1e-5) => Math.abs(v[0] - Math.round(v[0])) < e && Math.abs(v[1] - Math.round(v[1])) < e;
  const mod1 = v => { const f = x => { const y = x - Math.floor(x); return y > 1 - 1e-7 || y < 1e-7 ? 0 : y; }; return [f(v[0]), f(v[1])]; };
  const sameM = (A, B, e = EPS) => A.every((r, i) => r.every((x, j) => near(x, B[i][j], e)));

  // ---------- the 17 groups, general positions as in the International Tables, volume A ----------
  const SQ3 = Math.sqrt(3);
  const shape = (a, b, deg) => [[a, b * Math.cos(deg * Math.PI / 180)], [0, b * Math.sin(deg * Math.PI / 180)]];   // a along x; columns are a and b
  const LATTICES = {
    oblique: { name: 'oblique', M: shape(1, 0.86, 106) },
    rect: { name: 'rectangular', M: shape(1.12, 0.84, 90) },
    crect: { name: 'centred rectangular', M: shape(1.5, 1.0, 90) },
    square: { name: 'square', M: shape(1, 1, 90) },
    hex: { name: 'hexagonal', M: [[1, -0.5], [0, SQ3 / 2]] }
  };
  const P4 = 'x,y;-x,-y;-y,x;y,-x', P3 = 'x,y;-y,x-y;-x+y,-x', P6 = P3 + ';-x,-y;y,-x+y;x-y,x';
  const M1 = '-y,-x;-x+y,y;x,x-y', M2 = 'y,x;x-y,-y;-x,-x+y';
  const RAW = [
    [1, 'p1', 'oblique', '1', 'C₁', 'x,y'],
    [2, 'p2', 'oblique', '2', 'C₂', 'x,y;-x,-y'],
    [3, 'pm', 'rect', 'm', 'Cₛ', 'x,y;-x,y'],
    [4, 'pg', 'rect', 'm', 'Cₛ', 'x,y;-x,y+1/2'],
    [5, 'cm', 'crect', 'm', 'Cₛ', 'x,y;-x,y'],
    [6, 'p2mm', 'rect', '2mm', 'C₂ᵥ', 'x,y;-x,-y;-x,y;x,-y'],
    [7, 'p2mg', 'rect', '2mm', 'C₂ᵥ', 'x,y;-x,-y;-x+1/2,y;x+1/2,-y'],
    [8, 'p2gg', 'rect', '2mm', 'C₂ᵥ', 'x,y;-x,-y;-x+1/2,y+1/2;x+1/2,-y+1/2'],
    [9, 'c2mm', 'crect', '2mm', 'C₂ᵥ', 'x,y;-x,-y;-x,y;x,-y'],
    [10, 'p4', 'square', '4', 'C₄', P4],
    [11, 'p4mm', 'square', '4mm', 'C₄ᵥ', P4 + ';-x,y;x,-y;y,x;-y,-x'],
    [12, 'p4gm', 'square', '4mm', 'C₄ᵥ', P4 + ';-x+1/2,y+1/2;x+1/2,-y+1/2;y+1/2,x+1/2;-y+1/2,-x+1/2'],
    [13, 'p3', 'hex', '3', 'C₃', P3],
    [14, 'p3m1', 'hex', '3m', 'C₃ᵥ', P3 + ';' + M1],
    [15, 'p31m', 'hex', '3m', 'C₃ᵥ', P3 + ';' + M2],
    [16, 'p6', 'hex', '6', 'C₆', P6],
    [17, 'p6mm', 'hex', '6mm', 'C₆ᵥ', P6 + ';' + M1 + ';' + M2]
  ];
  function parse(t) {
    const W = [[0, 0], [0, 0]], w = [0, 0];
    t.split(',').forEach((s, i) => {
      for (const m of s.matchAll(/([+-]?)(\d+\/\d+|x|y)/g)) {
        const sg = m[1] === '-' ? -1 : 1;
        if (m[2] === 'x') W[i][0] += sg; else if (m[2] === 'y') W[i][1] += sg; else { const [p, q] = m[2].split('/'); w[i] += sg * p / q; }
      }
    });
    return { W, w, text: t };
  }
  const GROUPS = RAW.map(([n, sym, lat, hm, sch, ops]) => ({ n, sym, lat, hm, sch, M: LATTICES[lat].M, lattice: LATTICES[lat].name, ops: ops.split(';').map(parse), cv: lat === 'crect' ? [[0, 0], [0.5, 0.5]] : [[0, 0]] }));
  const group = n => GROUPS[n - 1];
  const bySym = s => GROUPS.find(g => g.sym === s);

  // ---------- what kind of move is it? ----------
  // op: {W, w} in cell coordinates; M: the cell. Gives a rigid move in the plane, with the place it leaves fixed.
  function classify(op, M) {
    const { W, w } = op, d = Math.round(det(W)), Mi = inv(M), R = mm(mm(M, W), Mi);
    if (d === 1) {
      if (sameM(W, I)) return near(norm(w), 0) ? { kind: '1', n: 1, R } : { kind: 't', n: 1, R, slide: mv(M, w), glide: w };
      const ang = Math.atan2(R[1][0], R[0][0]), n = Math.round(2 * Math.PI / Math.abs(ang)), x0 = mv(inv([[1 - W[0][0], -W[0][1]], [-W[1][0], 1 - W[1][1]]]), w);
      return { kind: 'r', n, ang, R, x0, c: mv(M, x0) };
    }
    const glide = scl(add(w, mv(W, w)), 0.5), x0 = scl(sub(w, glide), 0.5);   // the slide along the line, and a point on it
    let dir = [W[0][0] + 1, W[1][0]]; if (norm(dir) < EPS) dir = [W[0][1], W[1][1] + 1];
    const q = Math.max(Math.abs(dir[0]), Math.abs(dir[1])), dd = scl(dir, 1 / q);
    let u = mv(M, dd); u = scl(u, 1 / norm(u)); let df = dd;
    if (u[0] < -EPS || (near(u[0], 0) && u[1] < 0)) { u = scl(u, -1); df = scl(dd, -1); }
    return { kind: norm(glide) < EPS ? 'm' : 'g', n: 2, R, x0, c: mv(M, x0), u, dir: df, glide, slide: mv(M, glide) };
  }
  // where a point is, part of the way (0 to 1) through a move
  // el.pre: another whole move made first (for products of two)
  function moved(el, r, p) {
    if (el.pre) r = moved(el.pre, r, 1);
    if (el.kind === '1') return r;
    if (el.kind === 't') return add(r, scl(el.slide, p));
    const d = sub(r, el.c);
    if (el.kind === 'r') { const a = el.ang * p, c = Math.cos(a), s = Math.sin(a); return add(el.c, [c * d[0] - s * d[1], s * d[0] + c * d[1]]); }
    const split = el.kind === 'g' ? 0.6 : 1, p1 = Math.min(1, p / split), p2 = el.kind === 'g' ? Math.max(0, (p - split) / (1 - split)) : 0;
    const par = scl(el.u, dot(d, el.u)), perp = sub(d, par);
    return add(add(el.c, add(par, scl(perp, 1 - 2 * p1))), scl(el.slide, p2));
  }

  // ---------- names, as in the lectures ----------
  // E; C4, C2, C4^3 anticlockwise; sigma_v for mirrors along the axes and sigma_d for the diagonals,
  // with primes for the others of the same kind. In a hexagonal lattice sigma_v runs at 0, 60, 120 degrees: through
  // graphene's bond middles, and the zone's corners K. sigma_d runs at 30, 90, 150 degrees: through its atoms.
  // R: the turning or reflecting part, in the undistorted crystal. six: the group has both kinds of hexagonal mirror.
  const PRIMES = ['', '′', '″'], DIGITS = '₀₁₂₃₄₅₆', POW = { 2: '²', 3: '³', 5: '⁵' };
  function opName(R, lat, six) {
    if (det(R) > 0) {
      let a = Math.round(Math.atan2(R[1][0], R[0][0]) * 180 / Math.PI); a = (a + 360) % 360;
      if (!a) return { text: 'E', html: 'E', key: 0, a };
      let n = 1; while ((n * a) % 360) n++;
      const j = Math.round(n * a / 360), text = 'C' + DIGITS[n] + (j > 1 ? POW[j] : '');
      return { text, html: text, key: a, a, n, j };
    }
    const th = ((Math.round(Math.atan2(R[1][0], R[0][0]) * 90 / Math.PI) % 180) + 180) % 180;   // direction of the line
    let fam = 'v', i;
    if (lat === 'hex') { i = Math.floor(th / 60); if (six && th % 60 === 30) fam = 'd'; }
    else if (th % 90) { fam = 'd'; i = th === 45 ? 0 : 1; } else i = th === 90 ? 0 : 1;
    return { text: 'σ' + (fam === 'v' ? 'ᵥ' : '_d') + PRIMES[i], html: `σ<sub>${fam}</sub>${PRIMES[i]}`, key: 1000 + (fam === 'd' ? 100 : 0) + i, th, fam };
  }
  const nameIn = (g, W) => opName(classify({ W, w: [0, 0] }, g.M).R, g.lat, g.n === 17);
  // the multiplication table: row g1, column g2, entry g1 g2, meaning g2 first and then g1:
  // {R1|t1}{R2|t2} = {R1 R2 | R1 t2 + t1}. Lattice slides are left out; "extra" is the whole-cell slide that was dropped.
  function table(g) {
    const els = g.ops.map(o => ({ op: o, name: nameIn(g, o.W) })).sort((a, b) => a.name.key - b.name.key);
    const cells = els.map(a => els.map(b => {
      const W = mm(a.op.W, b.op.W), w = add(mv(a.op.W, b.op.w), a.op.w), i = els.findIndex(e => sameM(e.op.W, W));
      return { i, extra: sub(w, els[i].op.w).map(x => Math.round(x * 1e6) / 1e6 + 0), W, w };
    }));
    return { els, cells, abelian: cells.every((r, i) => r.every((c, j) => c.i === cells[j][i].i)) };
  }

  // ---------- subgroups of the point operations; every lattice slide is kept ----------
  // sets are lists of positions in table(g).els, which starts with E
  function closure(t, set) {   // the smallest subgroup that contains the set
    const s = new Set([0, ...set]); let n;
    do { n = s.size; for (const i of [...s]) for (const j of [...s]) s.add(t.cells[i][j].i); } while (s.size > n);
    return [...s].sort((a, b) => a - b);
  }
  function subgroups(g, t) {   // start from E and keep adding one more move
    const out = new Map(), todo = [[0]];
    while (todo.length) { const s = todo.pop(), k = s.join(); if (out.has(k)) continue; out.set(k, s); t.els.forEach((e, i) => { if (!s.includes(i)) todo.push(closure(t, [...s, i])); }); }
    const list = [...out.values()].sort((a, b) => a.length - b.length || a.reduce((d, v, i) => d || v - b[i], 0)).map(els => ({ els, key: els.join(), sch: pointName(els.map(i => t.els[i].op.W)).sch, sym: groupOf(g, els.map(i => t.els[i].op)) }));
    const inside = (a, b) => a.els.length < b.els.length && a.els.every(i => b.els.includes(i));
    list.forEach(b => { b.below = list.filter(a => inside(a, b) && !list.some(c => inside(a, c) && inside(c, b))).map(a => a.key); });   // the next ones down
    return list;
  }
  // g seen after the move h: h g h^-1. Two moves are in one class if some move of the group turns one into the other this way.
  const inverse = (t, h) => t.cells[h].findIndex(c => c.i === 0);
  const conj = (t, h, g) => t.cells[t.cells[h][g].i][inverse(t, h)].i;
  function classes(t, set = t.els.map((e, i) => i)) {   // the classes of a subgroup, using only its own moves to compare
    const out = []; set.forEach(g => { if (!out.some(c => c.includes(g))) out.push([...new Set(set.map(h => conj(t, h, g)))].sort((a, b) => a - b)); }); return out;
  }
  // the same subgroup seen from every side: h K h^-1 for each h. Only K itself if K is made of whole classes (a normal subgroup)
  const twins = (t, set) => [...new Set(t.els.map((e, h) => set.map(g => conj(t, h, g)).sort((a, b) => a - b).join()))];
  function groupOf(g, ops) {   // the wallpaper group made of these operations and all of g's lattice slides
    const C = g.lat === 'crect' ? [[0.5, -0.5], [0.5, 0.5]] : I, Ci = inv(C);
    return identify(ops.map(o => ({ W: mm(mm(Ci, o.W), C), w: mv(Ci, o.w) })), mm(g.M, C));
  }
  // the copies g x of a general point split into teams that the subgroup moves among themselves: H g for each g
  function teams(t, set) { const team = Array(t.els.length).fill(-1); let n = 0; t.els.forEach((e, i) => { if (team[i] < 0) { set.forEach(h => { team[t.cells[h][i].i] = n; }); n++; } }); return team; }

  // ---------- character tables ----------
  // A move g acts on a function by (g f)(r) = f(g^-1 r). On the pair cos(m a), sin(m a), with a the angle in the plane,
  // it is this 2 x 2 matrix. Its columns say what each of the two becomes. m = 1 is p_x, p_y.
  function onAngle(R, m) {
    const a = m * Math.atan2(R[1][0], R[0][0]), c = Math.cos(a), s = Math.sin(a);   // for a reflection the angle is twice that of its line
    return det(R) > 0 ? [[c, -s], [s, c]] : [[c, s], [s, -c]];
  }
  // functions to put beside the irreps: [m, name of the cosine, name of the sine]
  const SHAPES = [[1, 'p_x', 'p_y'], [2, 'd_x²−y²', 'd_xy'], [3, 'f_x(x²−3y²)', 'f_y(3x²−y²)'], [4, 'x⁴−6x²y²+y⁴', 'xy(x²−y²)'], [6, 'cos 6θ', 'sin 6θ']];
  // set: positions in t.els that form a group (all of them if left out). Slides are ignored: this is the point group's table.
  // classes: moves that some move of the group turns into one another. rows: the irreps, with characters [re, im] for each class.
  // fns: the functions above that change exactly as the irrep says, as {m, part} with part c, s, cs (a pair), + or - (x ± iy)^m
  function characters(g, t, set = t.els.map((e, i) => i)) {
    const R = i => classify({ W: t.els[i].op.W, w: [0, 0] }, g.M).R, cls = classes(t, set).map(els => ({ els }));
    cls.forEach(c => { const e = t.els[c.els[0]].name, k = c.els.length > 1 ? c.els.length : ''; c.size = c.els.length; c.html = k + e.html; c.text = k + e.text; });
    const Rs = cls.map(c => R(c.els[0])), proper = r => det(r) > 0, turn = r => Math.atan2(r[1][0], r[0][0]), n = set.filter(i => proper(R(i))).length, mirrors = set.length > n;
    const first = mirrors ? turn(Rs.find(r => !proper(r))) : 0, rows = [], real = f => Rs.map(r => [f(r), 0]);
    const add1 = (name, chi) => rows.push({ name, dim: 1, chi });
    // the functions cos(n a/2) and sin(n a/2), measured from the first mirror: even and odd under it
    const half = s => real(r => Math.round(proper(r) ? Math.cos(n / 2 * turn(r)) : s * Math.cos(n / 2 * (turn(r) - first))));
    if (mirrors) {
      if (n === 1) { add1('A′', real(() => 1)); add1('A″', real(det)); } else { add1('A₁', real(() => 1)); add1('A₂', real(r => Math.round(det(r)))); }
      if (n === 2) { add1('B₁', half(-1)); add1('B₂', half(1)); } else if (n % 2 === 0) { add1('B₁', half(1)); add1('B₂', half(-1)); }
      for (let m = 1; m < n / 2; m++) rows.push({ name: 'E' + (n > 4 ? '₀₁₂'[m] : ''), dim: 2, chi: real(r => { const D = onAngle(r, m); return Math.round(D[0][0] + D[1][1]); }) });
    } else {
      add1('A', real(() => 1)); if (n % 2 === 0) add1('B', half(1));
      for (let m = 1; m < n / 2; m++) [1, -1].forEach(s => rows.push({ name: (s > 0 ? '¹E' : '²E') + (n > 4 ? '₀₁₂'[m] : ''), dim: 1, pair: true, chi: Rs.map(r => [Math.cos(m * turn(r)), s * Math.sin(m * turn(r))]) }));
    }
    const all = set.map(R), chiOf = (row, i) => row.chi[cls.findIndex(c => c.els.includes(set[i]))];
    rows.forEach(row => {
      const flat = row.chi.every(c => near(c[1], 0)); row.fns = row.chi.every(c => near(c[0], 1)) ? [{ m: 0, part: 'c' }] : [];
      SHAPES.forEach(([m]) => {
        const Ds = all.map(r => onAngle(r, m)), ok = f => Ds.every((D, i) => f(D, chiOf(row, i)));
        if (row.dim === 2) { if (ok((D, c) => near(D[0][0] + D[1][1], c[0]))) row.fns.push({ m, part: 'cs' }); return; }
        if (!flat) { ['+', '-'].forEach(q => { const s = q === '+' ? 1 : -1; if (all.every((r, i) => near(Math.cos(m * turn(r)), chiOf(row, i)[0]) && near(-s * Math.sin(m * turn(r)), chiOf(row, i)[1]))) row.fns.push({ m, part: q }); }); return; }
        if (ok((D, c) => near(D[0][0], c[0]) && near(D[1][0], 0))) row.fns.push({ m, part: 'c' });
        if (ok((D, c) => near(D[1][1], c[0]) && near(D[0][1], 0))) row.fns.push({ m, part: 's' });
      });
      row.field = flat && row.dim === 1 && all.every((r, i) => near(chiOf(row, i)[0], Math.round(det(r))));   // changes like R_z, or a magnetic field along z
    });
    return { classes: cls, rows, order: set.length, n, mirrors, set };
  }
  // how often each irrep appears in a set of functions with the characters chi (real numbers, one for each class)
  const reduce = (c, chi) => c.rows.map(r => Math.round(c.classes.reduce((s, q, i) => s + q.size * r.chi[i][0] * chi[i], 0) / c.order));
  // the 2l + 1 orbitals of one shell, split by m = 0, 1 .. l: its characters under the moves of the plane
  const shell = (g, t, c, l) => c.classes.map(q => { const R = classify({ W: t.els[q.els[0]].op.W, w: [0, 0] }, g.M).R; let s = 1; for (let m = 1; m <= l; m++) { const D = onAngle(R, m); s += D[0][0] + D[1][1]; } return Math.round(s); });

  // every rotation centre, mirror and glide line passing near a window |x|,|y| < half (cartesian)
  function elements(ops, cv, M, half) {
    const pts = new Map(), lines = new Map(), Mi = inv(M);
    const reach = Math.ceil((half[0] + half[1]) * Math.max(norm(Mi[0]), norm(Mi[1]))) * 2 + 1, key = (...v) => v.map(x => Math.round(x * 1e3) + 0).join('|');
    for (const o of ops) for (const c of cv) for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const op = { W: o.W, w: add(add(o.w, c), [i, j]) }, e = classify(op, M);
      if (e.kind === 'r') {
        if (Math.abs(e.c[0]) > half[0] || Math.abs(e.c[1]) > half[1]) continue;
        const k = key(...e.c), old = pts.get(k);
        if (!old || e.n > old.n || (e.n === old.n && e.ang > old.ang)) pts.set(k, Object.assign(e, { op }));
      } else if (e.kind === 'm' || e.kind === 'g') {
        const off = e.u[0] * e.c[1] - e.u[1] * e.c[0]; if (Math.abs(off) > half[0] * Math.abs(e.u[1]) + half[1] * Math.abs(e.u[0])) continue;
        const k = key(e.u[0], e.u[1], off), old = lines.get(k), len = norm(e.slide);
        if (!old || len < norm(old.slide) - EPS || (near(len, norm(old.slide)) && dot(e.slide, e.u) > dot(old.slide, old.u) + EPS)) lines.set(k, Object.assign(e, { op, off }));
      }
    }
    return { pts: [...pts.values()], lines: [...lines.values()] };
  }

  // ---------- which of the 17 is it? ops: {W,w} modulo a primitive lattice M ----------
  function identify(ops, M) {
    const T = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) T.push([i, j]);
    const all = ops.flatMap(o => T.map(t => classify({ W: o.W, w: add(o.w, t) }, M))), rots = all.filter(e => e.kind === 'r'), refl = ops.filter(o => det(o.W) < 0);
    const n = Math.max(1, ...rots.map(e => e.n)), mir = all.filter(e => e.kind === 'm');
    const off = e => e.u[0] * e.c[1] - e.u[1] * e.c[0];
    const own = all.filter(e => e.kind === 'g' && !mir.some(m => Math.abs(m.u[0] * e.u[1] - m.u[1] * e.u[0]) < 1e-4 && near(off(m), off(e), 1e-4)));   // glide lines that are not mirrors as well
    const mdirs = refl.filter(o => mir.some(m => sameM(m.R, classify(o, M).R, 1e-4))).length;
    const onMirror = c => mir.some(m => near(m.u[0] * c[1] - m.u[1] * c[0], off(m), 1e-4));
    if (n === 1) return !refl.length ? 'p1' : !mdirs ? 'pg' : own.length ? 'cm' : 'pm';
    if (n === 2) return !refl.length ? 'p2' : mdirs === 0 ? 'p2gg' : mdirs === 1 ? 'p2mg' : own.length ? 'c2mm' : 'p2mm';
    const top = rots.filter(e => e.n === n && norm(e.c) < 1.6 * norm(mv(M, [1, 0])));
    if (n === 3) return !refl.length ? 'p3' : top.every(e => onMirror(e.c)) ? 'p3m1' : 'p31m';
    if (n === 4) return !refl.length ? 'p4' : top.every(e => onMirror(e.c)) ? 'p4mm' : 'p4gm';
    return refl.length ? 'p6mm' : 'p6';
  }

  // ---------- find the symmetry of a crystal from its atoms alone ----------
  // atoms: [{x:[u,v], kind}] in the cell M. Returns the primitive cell, its operations and the group's name.
  function detect(M, atoms, tol = 1e-4) {
    const cart = mv, hit = (A, list) => list.every(a => list.some(b => b.kind === a.kind && isInt(sub(A(a.x), b.x), tol)));
    const kinds = {}; atoms.forEach(a => { (kinds[a.kind] = kinds[a.kind] || []).push(a); });
    const rare = Object.values(kinds).sort((a, b) => a.length - b.length)[0];
    const ts = rare.map(b => sub(b.x, rare[0].x)).filter(t => hit(x => add(x, t), atoms));   // hidden translations
    const cand = []; for (const t of ts) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const v = add(t, [i, j]); if (norm(v) > 1e-4) cand.push(v); }
    cand.sort((p, q) => norm(cart(M, p)) - norm(cart(M, q)) || q[0] - p[0] || q[1] - p[1]);
    const a = cand[0]; let b = cand.find(v => Math.abs(a[0] * v[1] - a[1] * v[0]) > 1e-6);
    if (a[0] * b[1] - a[1] * b[0] < 0) b = scl(b, -1);
    const C = [[a[0], b[0]], [a[1], b[1]]], Ci = inv(C), P = mm(M, C), prim = [];   // P: a primitive cell, columns in the plane
    for (const at of atoms) { const x = mod1(mv(Ci, at.x)); if (!prim.some(q => q.kind === at.kind && isInt(sub(q.x, x), tol))) prim.push({ x, kind: at.kind }); }
    const Pi = inv(P), ops = [], r0 = prim.filter(q => q.kind === rare[0].kind), E = [-2, -1, 0, 1, 2];
    for (const p of E) for (const q of E) for (const r of E) for (const s of E) {
      const W = [[p, q], [r, s]]; if (Math.abs(det(W)) !== 1) continue;
      const R = mm(mm(P, W), Pi); if (!sameM(mm(tr(R), R), I, 1e-4)) continue;
      for (const o of r0) { const w = mod1(sub(o.x, mv(W, r0[0].x))); if (hit(x => add(mv(W, x), w), prim)) { ops.push({ W, w }); break; } }
    }
    return { P, C, prim, ops, area: Math.abs(det(C)), sym: identify(ops, P) };
  }

  // ---------- one atom's site ----------
  const stabiliser = (g, x) => g.ops.flatMap(o => g.cv.map(c => ({ W: o.W, w: add(o.w, c), o }))).filter(o => isInt(sub(add(mv(o.W, x), o.w), x), 1e-4));
  function pointName(Ws) {   // from the turning parts only
    const m = Ws.some(W => det(W) < 0), n = Ws.filter(W => det(W) > 0).length;
    return { n, m, order: Ws.length, hm: m ? ['', 'm', '2mm', '3m', '4mm', '', '6mm'][n] : String(n), sch: m ? (n === 1 ? 'Cₛ' : 'C' + '₀₁₂₃₄₅₆'[n] + 'ᵥ') : 'C' + '₀₁₂₃₄₅₆'[n] };
  }

  // ---------- k-space ----------
  const primitive = g => (g.lat === 'crect' ? mm(g.M, [[0.5, -0.5], [0.5, 0.5]]) : g.M);
  const recip = P => { const B = tr(inv(P)); return B.map(r => r.map(v => 2 * Math.PI * v)); };   // columns are b1 and b2
  function zone(B) {   // cut a big square by the bisector of every short reciprocal lattice vector
    const L = 60; let poly = [[-L, -L], [L, -L], [L, L], [-L, L]];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      if (!i && !j) continue; const Gv = mv(B, [i, j]), h = dot(Gv, Gv) / 2, out = [];
      poly.forEach((p, k) => { const q = poly[(k + 1) % poly.length], dp = dot(p, Gv) - h, dq = dot(q, Gv) - h; if (dp <= 1e-9) out.push(p); if ((dp < -1e-9 && dq > 1e-9) || (dp > 1e-9 && dq < -1e-9)) out.push(add(p, scl(sub(q, p), dp / (dp - dq)))); });
      poly = out;
    }
    return poly.filter((p, k) => norm(sub(p, poly[(k + 1) % poly.length])) > 1e-6);
  }
  const equivK = (k, q, B) => isInt(mv(inv(B), sub(k, q)), 1e-4);
  const pointOps = g => g.ops.map(o => ({ o, el: classify({ W: o.W, w: [0, 0] }, g.M) }));   // the point group: the shifts dropped
  const little = (g, k, B) => pointOps(g).map(p => { const q = mv(p.el.R, k); return Object.assign(p, { q, G: sub(q, k), keep: equivK(q, k, B) }); });
  // Do the slides bring in phases at k that no choice of labels removes? If not, the irreps at k are those of the point group
  // of the surviving moves. Test: two of them that commute, up to a lattice slide v, must do so without a phase exp(-i k.v).
  function plain(g, k, B) {
    const l = little(g, k, B).filter(o => o.keep).map(o => o.o);
    return l.every(a => l.every(b => { if (!sameM(mm(a.W, b.W), mm(b.W, a.W))) return true; const ph = dot(k, mv(g.M, sub(add(mv(a.W, b.w), a.w), add(mv(b.W, a.w), b.w)))) / (2 * Math.PI); return near(ph, Math.round(ph), 1e-5); }));
  }
  // named points, only where the names are standard
  function namedK(g, B) {
    const K = (n, u, v) => ({ n, k: mv(B, [u, v]) });
    if (g.lat === 'square') return [K('Γ', 0, 0), K('X', 0.5, 0), K('M', 0.5, 0.5)];
    if (g.lat === 'hex') return [K('Γ', 0, 0), K('M', 0.5, 0), K('K', 1 / 3, 1 / 3)];
    if (g.lat === 'rect') return [K('Γ', 0, 0), K('X', 0.5, 0), K('S', 0.5, 0.5), K('Y', 0, 0.5)];
    return [K('Γ', 0, 0)];
  }
  const api = { opName, nameIn, table, closure, subgroups, teams, inverse, conj, classes, twins, onAngle, SHAPES, characters, reduce, shell, plain, add, sub, scl, dot, norm, mv, mm, det, inv, tr, isInt, mod1, sameM, near, shape, LATTICES, GROUPS, group, bySym, parse, classify, moved, elements, identify, detect, stabiliser, pointName, primitive, recip, zone, equivK, pointOps, little, namedK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WP = api;
})(typeof window === 'undefined' ? globalThis : window);
