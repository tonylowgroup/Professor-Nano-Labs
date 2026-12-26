/* Projection lab: orbitals on the atoms of any of the 17 wallpaper groups, the projection method and the hopping Hamiltonian.
   No drawing here. The groups, moves and character tables come from the wallpaper groups lab (window.WP).
   Everything is for states that repeat from cell to cell without a sign or phase (k = 0). */
(function (root) {
  'use strict';
  const W = root.WP || require('../wallpaper-groups/physics.js');
  const { add, sub, mv, mm, inv, norm } = W, EPS = 1e-7;

  // ---------- places for an atom: the Wyckoff positions of the 17 groups, International Tables, volume A ----------
  // [letter, place, starting x, starting y]. A place without x or y is a fixed point.
  // "free" says which of x (1) and y (2) can be changed to some effect. In groups without a turn, a shift along the mirror or
  // glide line only moves the whole crystal, and in p1 any shift does.
  const P = (l, u, v, x, y, free) => ({ l, u, v, x, y, free: free === undefined ? (/x/.test(u + v) ? 1 : 0) + (/y/.test(u + v) ? 2 : 0) : free });
  const SITES = {
    1: [P('a', 'x', 'y', 0, 0, 0)],
    2: [P('a', '0', '0'), P('b', '0', '1/2'), P('c', '1/2', '0'), P('d', '1/2', '1/2'), P('e', 'x', 'y', 0.2, 0.13)],
    3: [P('a', '0', 'y', 0, 0, 0), P('b', '1/2', 'y', 0, 0, 0), P('c', 'x', 'y', 0.2, 0, 1)],
    4: [P('a', 'x', 'y', 0.16, -0.25, 1)],
    5: [P('a', '0', 'y', 0, 0, 0), P('b', 'x', 'y', 0.16, 0, 1)],
    6: [P('a', '0', '0'), P('b', '0', '1/2'), P('c', '1/2', '0'), P('d', '1/2', '1/2'), P('e', 'x', '0', 0.2), P('f', 'x', '1/2', 0.2), P('g', '0', 'y', 0, 0.2), P('h', '1/2', 'y', 0, 0.2), P('i', 'x', 'y', 0.18, 0.2)],
    7: [P('a', '0', '0'), P('b', '0', '1/2'), P('c', '1/4', 'y', 0, 0.2), P('d', 'x', 'y', 0.12, 0.2)],
    8: [P('a', '0', '0'), P('b', '1/2', '0'), P('c', 'x', 'y', 0.14, 0.17)],
    9: [P('a', '0', '0'), P('b', '0', '1/2'), P('c', '1/4', '1/4'), P('d', 'x', '0', 0.17), P('e', '0', 'y', 0, 0.2), P('f', 'x', 'y', 0.13, 0.17)],
    10: [P('a', '0', '0'), P('b', '1/2', '1/2'), P('c', '1/2', '0'), P('d', 'x', 'y', 0.24, 0.13)],
    11: [P('a', '0', '0'), P('b', '1/2', '1/2'), P('c', '1/2', '0'), P('d', 'x', '0', 0.26), P('e', 'x', '1/2', 0.26), P('f', 'x', 'x', 0.2), P('g', 'x', 'y', 0.32, 0.14)],
    12: [P('a', '0', '0'), P('b', '1/2', '0'), P('c', 'x', 'x+1/2', 0.16), P('d', 'x', 'y', 0.24, 0.1)],
    13: [P('a', '0', '0'), P('b', '1/3', '2/3'), P('c', '2/3', '1/3'), P('d', 'x', 'y', 0.26, 0.08)],
    14: [P('a', '0', '0'), P('b', '1/3', '2/3'), P('c', '2/3', '1/3'), P('d', 'x', '-x', 0.14), P('e', 'x', 'y', 0.33, 0.1)],
    15: [P('a', '0', '0'), P('b', '1/3', '2/3'), P('c', 'x', '0', 0.24), P('d', 'x', 'y', 0.33, 0.1)],
    16: [P('a', '0', '0'), P('b', '1/3', '2/3'), P('c', '1/2', '0'), P('d', 'x', 'y', 0.3, 0.08)],
    17: [P('a', '0', '0'), P('b', '1/3', '2/3'), P('c', '1/2', '0'), P('d', 'x', '0', 0.25), P('e', 'x', '-x', 0.18), P('f', 'x', 'y', 0.36, 0.1)]
  };
  const value = (s, x, y) => { let m; if (s === 'x') return x; if (s === '-x') return -x; if (s === 'y') return y; if (s === 'x+1/2') return x + 0.5; if ((m = s.match(/^(\d)\/(\d)$/))) return m[1] / m[2]; return +s; };
  const seed = (s, x, y) => [value(s.u, x, y), value(s.v, x, y)];

  // ---------- small matrices with complex entries, as {re, im} arrays of rows ----------
  const zeros = (n, m = n) => Array.from({ length: n }, () => Array(m).fill(0));
  const vec = n => ({ re: Array(n).fill(0), im: Array(n).fill(0) });
  const inner = (a, b) => { let r = 0, i = 0; for (let k = 0; k < a.re.length; k++) { r += a.re[k] * b.re[k] + a.im[k] * b.im[k]; i += a.re[k] * b.im[k] - a.im[k] * b.re[k]; } return [r, i]; };   // <a|b>
  const size = a => Math.sqrt(inner(a, a)[0]);
  const lin = (list) => { const o = vec(list[0][1].re.length); list.forEach(([c, v]) => { const [a, b] = Array.isArray(c) ? c : [c, 0]; for (let k = 0; k < o.re.length; k++) { o.re[k] += a * v.re[k] - b * v.im[k]; o.im[k] += a * v.im[k] + b * v.re[k]; } }); return o; };
  const act = (M, v) => ({ re: M.map(r => r.reduce((s, x, j) => s + x * v.re[j], 0)), im: M.map(r => r.reduce((s, x, j) => s + x * v.im[j], 0)) });   // a real matrix on a vector
  const unit = (n, j) => { const v = vec(n); v.re[j] = 1; return v; };
  // eigenvalues and eigenvectors of a Hermitian matrix h[i][j] = [re, im], lowest first (Jacobi, on the real matrix twice the size)
  function eigh(h) {
    const n = h.length, cplx = h.some(r => r.some(z => Math.abs(z[1]) > 1e-10)), N = cplx ? 2 * n : n, A = zeros(N), V = zeros(N);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { A[i][j] = h[i][j][0]; if (cplx) { A[i + n][j + n] = h[i][j][0]; A[i][j + n] = -h[i][j][1]; A[i + n][j] = h[i][j][1]; } }
    for (let i = 0; i < N; i++) V[i][i] = 1;
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0; for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) off += A[p][q] ** 2; if (off < 1e-24) break;
      for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < N; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < N; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < N; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    const all = Array.from({ length: N }, (_, k) => ({ E: A[k][k], v: { re: V.slice(0, n).map(r => r[k]), im: cplx ? V.slice(n).map(r => r[k]) : Array(n).fill(0) } })).sort((a, b) => a.E - b.E);
    if (!cplx) return all;
    const out = [];   // each level appears twice, as v and iv: keep one of them
    all.forEach(e => { let v = e.v; out.forEach(o => { const c = inner(o.v, v); v = lin([[1, v], [[-c[0], -c[1]], o.v]]); }); const s = size(v); if (s > 1e-3 && out.length < n) out.push({ E: e.E, v: lin([[1 / s, v]]) }); });
    return out;
  }

  // ---------- the crystal, its orbitals and what each move does to them ----------
  // m: 0 for s-like orbitals, 1 for the pair p_x, p_y, 2 for the pair d_x²−y², d_xy
  function build(n, site, x, y, m) {
    const g = W.group(n), t = W.table(g), S = SITES[n][site], Pm = W.primitive(g), Pi = inv(Pm), toPrim = mm(Pi, g.M), x0 = seed(S, x, y), els = t.els;
    const same = (a, b) => W.isInt(sub(a, b), 1e-5), atoms = [];
    els.forEach(e => { const f = mv(toPrim, add(mv(e.op.W, x0), e.op.w)); if (!atoms.some(a => same(a.f, f))) atoms.push({ f }); });
    const turn = r => { const a = Math.atan2(r[1], r[0]) * 180 / Math.PI; return a < -1e-4 ? a + 360 : Math.max(0, a); };
    atoms.forEach(a => {   // the copy of each atom nearest the origin
      const f0 = W.mod1(a.f); let best = null;
      for (let i = -2; i <= 1; i++) for (let j = -2; j <= 1; j++) { const f = add(f0, [i, j]), r = mv(Pm, f), d = norm(r), q = norm(r) < 1e-6 ? 0 : turn(r); if (!best || d < best.d - 1e-5 || (d < best.d + 1e-5 && q < best.q - 1e-3)) best = { f, r, d, q }; }
      Object.assign(a, best);
    });
    atoms.sort((a, b) => (Math.abs(a.q - b.q) > 1e-3 ? a.q - b.q : a.d - b.d));
    const N = atoms.length, dim = m ? 2 : 1, D = N * dim, chars = W.characters(g, t);
    const moves = els.map((e, i) => {
      const el = W.classify(e.op, g.M), R = W.classify({ W: e.op.W, w: [0, 0] }, g.M).R, block = m ? W.onAngle(R, m) : [[1]], U = zeros(D);
      const to = atoms.map((a, j) => {
        const r = add(mv(R, a.r), mv(g.M, e.op.w)), f = mv(Pi, r), k = atoms.findIndex(b => same(b.f, f)), T = sub(atoms[k].r, r);   // T: the slide by whole cells that brings the copy home
        for (let p = 0; p < dim; p++) for (let q = 0; q < dim; q++) U[k * dim + p][j * dim + q] = block[p][q];
        return { k, T, r };
      });
      return { i, e, el, R, block, U, to, name: e.name, shift: e.op.w, cls: chars.classes.findIndex(c => c.els.includes(i)) };
    });
    const model = { n, g, t, site: S, siteIndex: site, m, dim, N, D, atoms, moves, order: els.length, chars, P: Pm, seed: x0 };
    model.trace = chars.classes.map(c => moves[c.els[0]].U.reduce((s, r, i) => s + r[i], 0));
    model.count = chars.rows.map(r => count(model, r, model.trace));
    model.siteName = W.pointName(moves.filter(q => q.to[0].k === 0).map(q => q.e.op.W));
    model.sortBy = moves.find(q => W.det(q.R) < 0 && q.to[0].k === 0) || moves.find(q => W.det(q.R) < 0) || null;   // the mirror used to tell the two partners of a pair apart
    model.turn = moves.filter(q => W.det(q.R) > 0 && q.i).sort((a, b) => a.e.name.a - b.e.name.a)[0] || null;       // the smallest turn
    return model;
  }
  const chi = (model, row, i) => row.chi[model.moves[i].cls];
  const count = (model, row, tr) => Math.round(model.chars.classes.reduce((s, c, i) => s + c.size * row.chi[i][0] * tr[i], 0) / model.order);
  const conj = z => [z[0], -z[1] + 0];

  // ---------- projection ----------
  // P_i = (d_i / |G|) sum over g of chi_i(g)* U_g, on a vector
  const project = (model, row, v) => lin(model.moves.map((q, i) => { const c = conj(chi(model, row, i)), f = row.dim / model.order; return [[c[0] * f, c[1] * f], act(q.U, v)]; }));
  // the partner of a state v of a pair. The smallest turn c acts on the pair as a rotation by an angle a: c v = cos(a) v + sin(a) w
  function partner(model, row, v) {
    const c = chi(model, row, model.turn.i)[0] / 2, s = pairSine(model, row); return lin([[1 / s, act(model.turn.U, v)], [-c / s, v]]);
  }
  const pairSine = (model, row) => { const c = chi(model, row, model.turn.i)[0] / 2; return Math.sqrt(1 - c * c); };
  const zero = v => size(v) < 1e-6;
  const clean = v => ({ re: v.re.map(x => (Math.abs(x) < 1e-10 ? 0 : x)), im: v.im.map(x => (Math.abs(x) < 1e-10 ? 0 : x)) });
  // everything the page shows for one orbital j and one irrep
  function projection(model, ir, j) {
    const row = model.chars.rows[ir], start = unit(model.D, j), terms = model.moves.map((q, i) => ({ q, w: conj(chi(model, row, i)), image: act(q.U, start) }));
    const run = [vec(model.D)]; terms.forEach(s => run.push(clean(lin([[1, run[run.length - 1]], [s.w, s.image]]))));
    const sum = run[run.length - 1], f = row.dim / model.order, out = clean(lin([[f, sum]])), res = { row, ir, j, start, terms, run, sum, f, out, none: zero(out) };
    if (row.dim === 2 && !res.none) {
      const w = clean(partner(model, row, out)), M = model.sortBy, mv1 = act(M.U, out), inPair = v => { const nn = inner(out, out)[0], ww = inner(w, w)[0]; return zero(lin([[1, v], [-inner(out, v)[0] / nn, out], [-inner(w, v)[0] / ww, w]])); };
      if (inPair(mv1)) res.pair = [[out, w]];
      else { const e = clean(lin([[0.5, out], [0.5, mv1]])), o = clean(lin([[0.5, out], [-0.5, mv1]])); res.sorted = { even: e, odd: o }; res.pair = [[e, clean(partner(model, row, e))], [clean(lin([[-1, partner(model, row, o)]])), o]]; }   // the partner of a partner is minus the state
    }
    return res;
  }

  // a full set of projected states, sorted by irrep, partner and copy; all of length one and at right angles
  function basis(model) {
    const out = [];
    model.chars.rows.forEach((row, ir) => {
      const n = model.count[ir]; if (!n) return; const got = [];
      for (let j = 0; j < model.D && got.length < n; j++) {
        let v = project(model, row, unit(model.D, j)); if (row.dim === 2) v = lin([[0.5, v], [0.5, act(model.sortBy.U, v)]]);
        got.forEach(u => { const c = inner(u, v); v = lin([[1, v], [[-c[0], -c[1]], u]]); }); const s = size(v); if (s > 1e-6) got.push(clean(lin([[1 / s, v]])));
      }
      for (let p = 0; p < row.dim; p++) got.forEach((v, c) => out.push({ ir, row, partner: p, copy: c, v: p ? clean(partner(model, row, v)) : v }));
    });
    return out;
  }

  // ---------- hopping ----------
  // every pair of atoms at the shortest distance, and at the next one. i is at home, j is moved by whole cells.
  function bonds(model) {
    const all = [];
    model.atoms.forEach((a, i) => model.atoms.forEach((b, j) => { for (let p = -4; p <= 4; p++) for (let q = -4; q <= 4; q++) { const r = sub(add(b.r, mv(model.P, [p, q])), a.r), d = norm(r); if (d > 1e-5) all.push({ i, j, r, d }); } }));
    all.sort((a, b) => a.d - b.d); const ds = []; all.forEach(b => { if (!ds.length || b.d > ds[ds.length - 1] + 1e-4) ds.push(b.d); });
    return [0, 1].map(s => ({ d: ds[s], list: all.filter(b => Math.abs(b.d - ds[s]) <= 1e-4) }));
  }
  // H = sum over the hopping strengths of (strength) x (matrix). One strength per distance for s; two for p and d,
  // for the parts of the orbitals along and across the bond.
  function hopping(model, range) {
    const shells = bonds(model).slice(0, range), dim = model.dim, parts = [];
    shells.forEach((s, k) => (model.m ? ['a', 'b'] : ['a']).forEach(kind => {
      const M = zeros(model.D);
      s.list.forEach(b => { const th = model.m * Math.atan2(b.r[1], b.r[0]), u = model.m ? [Math.cos(th), Math.sin(th)] : [1]; for (let p = 0; p < dim; p++) for (let q = 0; q < dim; q++) M[b.i * dim + p][b.j * dim + q] += kind === 'a' ? u[p] * u[q] : (p === q ? 1 : 0) - u[p] * u[q]; });
      parts.push({ id: kind + (k + 1), kind, shell: k + 1, M: M.map(r => r.map(x => (Math.abs(x) < 1e-10 ? 0 : x))) });
    }));
    return { shells, parts };
  }
  const total = (parts, val, D) => { const H = zeros(D); parts.forEach(p => p.M.forEach((r, i) => r.forEach((x, j) => { H[i][j] += val[p.id] * x; }))); return H; };
  const between = (a, M, b) => inner(a, act(M, b));
  // the Hamiltonian in the projected basis, and its levels
  function solve(model, parts, val) {
    const B = basis(model), H = total(parts, val, model.D), HB = B.map(a => B.map(b => between(a.v, H, b.v))), partsB = parts.map(p => ({ id: p.id, M: B.map(a => B.map(b => between(a.v, p.M, b.v))) })), levels = [];
    model.chars.rows.forEach((row, ir) => {
      const own = B.map((b, i) => i).filter(i => B[i].ir === ir && !B[i].partner); if (!own.length) return;
      const e = eigh(own.map(i => own.map(j => HB[i][j])));
      e.forEach((s, c) => { const mix = p => { const set = B.filter(b => b.ir === ir && b.partner === p); return clean(lin(set.map((b, k) => [[s.v.re[k], s.v.im[k]], b.v]))); }; levels.push({ E: s.E, ir, row, copy: c, copies: own.length, own, u: s.v, v: Array.from({ length: row.dim }, (_, p) => mix(p)) }); });
    });
    levels.sort((a, b) => (Math.abs(a.E - b.E) > 1e-7 ? a.E - b.E : a.ir - b.ir));
    return { B, H, HB, partsB, levels };
  }
  const allowed = (a, b) => a.ir === b.ir && a.partner === b.partner;

  const api = { SITES, seed, build, chi, conj, count, project, partner, pairSine, projection, basis, bonds, hopping, total, solve, allowed, eigh, inner, lin, act, unit, size, zero, vec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PRJ = api;
})(typeof window === 'undefined' ? globalThis : window);
