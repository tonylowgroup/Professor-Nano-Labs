/* Cross, Repel or Split lab: tight-binding bands of three 2D crystals, and the symmetry label of every band. No drawing here.
   The groups, their multiplication tables and their character tables come from the wallpaper groups lab (window.WP).
   Works in the browser (window.CRS) and in Node (module.exports). */
(function (root) {
  'use strict';
  const W = root.WP || require('../wallpaper-groups/physics.js');
  const { mv, mm, inv, tr, dot, norm, sub } = W, TAU = 2 * Math.PI, I2 = [[1, 0], [0, 1]];

  // ---------- small complex matrices, as {n, re, im} with rows of numbers ----------
  const zeros = (n, m = n) => ({ n, m, re: Array.from({ length: n }, () => Array(m).fill(0)), im: Array.from({ length: n }, () => Array(m).fill(0)) });
  function mul(A, B) {
    const C = zeros(A.n, B.m);
    for (let i = 0; i < A.n; i++) for (let j = 0; j < B.m; j++) for (let k = 0; k < A.m; k++) {
      C.re[i][j] += A.re[i][k] * B.re[k][j] - A.im[i][k] * B.im[k][j]; C.im[i][j] += A.re[i][k] * B.im[k][j] + A.im[i][k] * B.re[k][j];
    }
    return C;
  }
  function dag(A) { const C = zeros(A.m, A.n); for (let i = 0; i < A.n; i++) for (let j = 0; j < A.m; j++) { C.re[j][i] = A.re[i][j]; C.im[j][i] = -A.im[i][j]; } return C; }
  const columns = (V, js) => { const C = zeros(V.n, js.length); js.forEach((j, q) => { for (let i = 0; i < V.n; i++) { C.re[i][q] = V.re[i][j]; C.im[i][q] = V.im[i][j]; } }); return C; };
  // all eigenvalues (rising) and eigenvectors (columns) of a Hermitian matrix, by complex Jacobi rotations
  function eigh(H) {
    const n = H.n; let A = { n, m: n, re: H.re.map(r => r.slice()), im: H.im.map(r => r.slice()) }, V = zeros(n); for (let i = 0; i < n; i++) V.re[i][i] = 1;
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A.re[p][q] ** 2 + A.im[p][q] ** 2;
      if (off < 1e-26) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        const a = Math.hypot(A.re[p][q], A.im[p][q]); if (a < 1e-15) continue;
        const er = A.re[p][q] / a, ei = A.im[p][q] / a, th = (A.re[q][q] - A.re[p][p]) / (2 * a), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.hypot(th, 1)), c = 1 / Math.hypot(t, 1), s = t * c;
        // the unitary: column p -> c p - s e* q, column q -> s e p + c q, with e the phase of A_pq
        const col = M => { for (let i = 0; i < n; i++) { const pr = M.re[i][p], pi = M.im[i][p], qr = M.re[i][q], qi = M.im[i][q]; M.re[i][p] = c * pr - s * (er * qr + ei * qi); M.im[i][p] = c * pi - s * (er * qi - ei * qr); M.re[i][q] = s * (er * pr - ei * pi) + c * qr; M.im[i][q] = s * (er * pi + ei * pr) + c * qi; } };
        col(A); col(V);
        for (let i = 0; i < n; i++) { const pr = A.re[p][i], pi = A.im[p][i], qr = A.re[q][i], qi = A.im[q][i]; A.re[p][i] = c * pr - s * (er * qr - ei * qi); A.im[p][i] = c * pi - s * (er * qi + ei * qr); A.re[q][i] = s * (er * pr + ei * pi) + c * qr; A.im[q][i] = s * (er * pi - ei * pr) + c * qi; }
      }
    }
    const order = A.re.map((r, i) => i).sort((a, b) => A.re[a][a] - A.re[b][b]);
    return { w: order.map(i => A.re[i][i]), V: columns(V, order) };
  }

  // ---------- the crystals ----------
  // Bloch states are |k, j> = sum over cells of e^{ik.r} times orbital j at r. k is held in fractions u of the reciprocal vectors,
  // so that a named point keeps its name when the crystal is distorted. Orbitals: s, x and y (p in the plane), z (p out of the plane).
  const S3 = Math.sqrt(3), HEX = W.LATTICES.hex.M;
  const CRYSTALS = {
    square: { id: 'square', name: 'Square lattice', group: 11, M: I2, atoms: [{ x: [0, 0] }], orbs: ['s', 'x', 'y'], cut: 1.45, unit: '', points: { 'Γ': [0, 0], X: [0.5, 0], M: [0.5, 0.5] }, path: ['Γ', 'X', 'M', 'Γ'] },
    triangular: { id: 'triangular', name: 'Triangular lattice', group: 17, M: HEX, atoms: [{ x: [0, 0] }], orbs: ['s', 'x', 'y'], cut: 1.05, unit: '', points: { 'Γ': [0, 0], K: [2 / 3, -1 / 3], M: [0.5, 0] }, path: ['Γ', 'K', 'M', 'Γ'] },
    honeycomb: { id: 'honeycomb', name: 'Honeycomb', group: 17, M: HEX, atoms: [{ x: [2 / 3, 1 / 3] }, { x: [1 / 3, 2 / 3] }], orbs: ['z'], cut: 0.6, unit: 'eV', points: { 'Γ': [0, 0], K: [2 / 3, -1 / 3], M: [0.5, 0] }, path: ['Γ', 'K', 'M', 'Γ'] }
  };
  // the hops. s, p on the square: the model of episodes 2 to 9, in units of the sigma hop between p orbitals. Graphene: 2.7 eV.
  const HOPS = {
    square: { 1: { sss: -0.4, pps: 1, ppp: -0.3 }, 2: { sss: 0, pps: 0.25, ppp: -0.25 } },
    triangular: { 1: { sss: -0.4, pps: 1, ppp: -0.3 } }
  };
  const T0 = 2.7, BETA = 3.37, POISSON = 0.165;
  const REST = { Es: -4, sps: 0.5, delta: 0, stretch: 0, dir: 0, polar: 0, pdir: 0 };
  const strain = (e, deg, nu) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), t = -nu * e, d = e - t; return [[1 + t + d * c * c, d * c * s], [d * c * s, 1 + t + d * s * s]]; };

  // every bond of the undistorted crystal: from orbital site i to site j in the cell n
  function bondsOf(c) {
    const out = [];
    c.atoms.forEach((a, i) => c.atoms.forEach((b, j) => { for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const f = [b.x[0] + p - a.x[0], b.x[1] + q - a.x[1]], d = norm(mv(c.M, f)); if (d > 1e-6 && d < c.cut) out.push({ i, j, f, d0: d }); } }));
    const ds = [...new Set(out.map(b => Math.round(b.d0 * 1e4)))].sort((a, b) => a - b); out.forEach(b => { b.shell = ds.indexOf(Math.round(b.d0 * 1e4)) + 1; });
    return out;
  }
  // the hop from an orbital a here to an orbital b in the direction l: the Slater-Koster rules
  function hop(a, b, l, V, sps) {
    if (a === 'z') return -V.t; const ax = { x: 0, y: 1 };
    if (a === 's') return b === 's' ? V.sss : l[ax[b]] * sps;
    if (b === 's') return -l[ax[a]] * sps;
    return l[ax[a]] * l[ax[b]] * (V.pps - V.ppp) + (a === b ? V.ppp : 0);
  }
  const groupTable = {}; const tableOf = n => groupTable[n] || (groupTable[n] = W.table(W.group(n)));
  const charCache = new Map();

  // params: Es the s level, sps the s-p hop, delta the difference between the two sites, stretch (0.1 is 10%) along the angle dir,
  // polar: an s-p mixing on the atom itself, as when its surroundings slide along the angle pdir
  function build(id, params) {
    const c = CRYSTALS[id], P = Object.assign({}, REST, params), g = W.group(c.group), t = tableOf(c.group), S = strain(P.stretch, P.dir, id === 'honeycomb' ? POISSON : 0), M = mm(S, c.M), n = c.atoms.length * c.orbs.length;
    const F = [P.polar * Math.cos(P.pdir * Math.PI / 180), P.polar * Math.sin(P.pdir * Math.PI / 180)], site = zeros(n), idx = (i, o) => i * c.orbs.length + o;
    c.atoms.forEach((a, i) => c.orbs.forEach((o, q) => {
      site.re[idx(i, q)][idx(i, q)] = o === 's' ? P.Es : o === 'z' ? (i ? -P.delta / 2 : P.delta / 2) : 0;
      if (o === 's') c.orbs.forEach((o2, q2) => { if (o2 === 'x' || o2 === 'y') { const v = F[o2 === 'x' ? 0 : 1]; site.re[idx(i, q)][idx(i, q2)] = v; site.re[idx(i, q2)][idx(i, q)] = v; } });
    }));
    const bonds = bondsOf(c).map(b => {
      const r = mv(M, b.f), d = norm(r), l = [r[0] / d, r[1] / d], z = id === 'honeycomb', s = z ? Math.exp(-BETA * (d / b.d0 - 1)) : (b.d0 / d) ** 2, h = z ? { t: T0 * s } : Object.fromEntries(Object.entries(HOPS[id][b.shell]).map(([k, v]) => [k, v * s]));
      return Object.assign({}, b, { r, l, h, sps: b.shell === 1 ? P.sps * s : 0, m: c.orbs.map(a => c.orbs.map(o => hop(a, o, l, h, b.shell === 1 ? P.sps * s : 0))) });
    });
    function H(u) {
      const A = { n, m: n, re: site.re.map(r => r.slice()), im: site.im.map(r => r.slice()) };
      for (const b of bonds) { const ph = TAU * (u[0] * b.f[0] + u[1] * b.f[1]), co = Math.cos(ph), si = Math.sin(ph); for (let p = 0; p < c.orbs.length; p++) for (let q = 0; q < c.orbs.length; q++) { const i = idx(b.i, p), j = idx(b.j, q); A.re[i][j] += b.m[p][q] * co; A.im[i][j] += b.m[p][q] * si; } }
      return A;
    }
    // which moves of the undistorted crystal are left? Test each on the crystal as it is now.
    const Mi = inv(M), ops = [];
    t.els.forEach((e, i) => {
      const Wm = e.op.W, R = mm(mm(M, Wm), Mi); if (!W.sameM(mm(tr(R), R), I2, 1e-7)) return;
      const Fr = mv(R, F); if (norm(sub(Fr, F)) > 1e-9) return;
      const to = c.atoms.map(a => { const x = mv(Wm, a.x); return c.atoms.findIndex(b => W.isInt(sub(x, b.x), 1e-6)); });
      if (to.some(j => j < 0) || (Math.abs(P.delta) > 1e-9 && to.some((j, k) => j !== k))) return;
      ops.push({ i, W: Wm, R, to, name: e.name, U: tr(inv(Wm)) });
    });
    const B = W.recip(M);
    return { id, c, P, g, t, M, B, n, bonds, H, ops, set: ops.map(o => o.i), F, k: u => mv(B, u), E: u => values(H(u)) };
  }
  // eigenvalues only, from the formulas for 2 x 2 and 3 x 3 matrices: fast enough for a whole map
  function values(A) {
    const r = A.re, m = A.im;
    if (A.n === 1) return [r[0][0]];
    if (A.n === 2) { const a = (r[0][0] + r[1][1]) / 2, d = Math.hypot((r[0][0] - r[1][1]) / 2, r[0][1], m[0][1]); return [a - d, a + d]; }
    const q = (r[0][0] + r[1][1] + r[2][2]) / 3, a = r[0][0] - q, b = r[1][1] - q, c = r[2][2] - q, x = r[0][1] ** 2 + m[0][1] ** 2, y = r[0][2] ** 2 + m[0][2] ** 2, z = r[1][2] ** 2 + m[1][2] ** 2;
    const p = Math.sqrt((a * a + b * b + c * c + 2 * (x + y + z)) / 6); if (p < 1e-14) return [q, q, q];
    const t = (r[0][1] * r[1][2] - m[0][1] * m[1][2]) * r[0][2] + (r[0][1] * m[1][2] + m[0][1] * r[1][2]) * m[0][2];   // real part of H01 H12 H20
    const D = (a * b * c + 2 * t - a * z - b * y - c * x) / (2 * p * p * p), f = Math.acos(Math.max(-1, Math.min(1, D))) / 3, hi = q + 2 * p * Math.cos(f), lo = q + 2 * p * Math.cos(f + TAU / 3);
    return [lo, 3 * q - hi - lo, hi];
  }

  // ---------- symmetry at a point ----------
  const little = (mod, u) => mod.ops.map(o => { const q = mv(o.U, u), G = [q[0] - u[0], q[1] - u[1]]; return { o, q, G: G.map(Math.round), keep: W.isInt(G, 1e-6) }; });
  // what a surviving move does to the Bloch states at u: |k, j> goes to e^{iG.r'} times the turned orbital on the atom at r'
  function D(mod, l) {
    const { c, n } = mod, A = zeros(n), N = c.orbs.length, R = l.o.R;
    c.atoms.forEach((a, j) => { const j2 = l.o.to[j], ph = TAU * dot(l.G, c.atoms[j2].x); c.orbs.forEach((o, q) => c.orbs.forEach((o2, p) => { const v = o === 's' || o === 'z' ? (o === o2 ? 1 : 0) : o2 === 'x' ? R[0][o === 'x' ? 0 : 1] : o2 === 'y' ? R[1][o === 'x' ? 0 : 1] : 0; A.re[j2 * N + p][j * N + q] = v * Math.cos(ph); A.im[j2 * N + p][j * N + q] = v * Math.sin(ph); })); });
    return A;
  }
  function chars(mod, set) { const k = mod.c.group + ':' + set.join(); if (!charCache.has(k)) charCache.set(k, W.characters(mod.g, mod.t, set)); return charCache.get(k); }
  // how often each irrep of the table T is in a set of characters chi = [re, im] by class
  const sortOut = (T, chi) => T.rows.map(r => T.classes.reduce((s, q, i) => s + q.size * (r.chi[i][0] * chi[i][0] + r.chi[i][1] * chi[i][1]), 0) / T.order);
  const listOf = (T, n) => T.rows.flatMap((r, i) => Array(Math.round(n[i])).fill(r.name));
  // the levels at u, with their irreps in the little group there
  function levels(mod, u, tol = 1e-6) {
    const L = little(mod, u).filter(l => l.keep), T = chars(mod, L.map(l => l.o.i)), e = eigh(mod.H(u)), out = [];
    for (let i = 0; i < e.w.length;) {
      let j = i; while (j + 1 < e.w.length && e.w[j + 1] - e.w[i] < tol) j++;
      const V = columns(e.V, Array.from({ length: j - i + 1 }, (q, a) => i + a)), chi = T.classes.map(q => { const X = mul(dag(V), mul(D(mod, L.find(l => l.o.i === q.els[0])), V)); let a = 0, b = 0; for (let s = 0; s < X.n; s++) { a += X.re[s][s]; b += X.im[s][s]; } return [a, b]; }), n = sortOut(T, chi);
      out.push({ E: e.w[i], deg: j - i + 1, first: i, V, chi, n, names: listOf(T, n) }); i = j + 1;
    }
    return { levels: out, T, little: L };
  }

  // ---------- along a line ----------
  // The states on a line are sorted into those even and those odd under the mirror that contains it, and each set is solved by itself.
  // That way a curve keeps its label right through a crossing. With no mirror left, there is one set.
  const at = (l, s) => [l.a[0] + s * (l.b[0] - l.a[0]), l.a[1] + s * (l.b[1] - l.a[1])];
  function line(mod, na, nb) {
    const l = { a: mod.c.points[na], b: mod.c.points[nb], na, nb }, mid = at(l, 0.3719), m = little(mod, mid).find(q => q.keep && W.det(q.o.W) < 0);
    l.mirror = m ? m.o : null; l.blocks = [{ label: 'A', par: 0, P: null }];
    if (m) { const e = eigh(D(mod, m)), pick = s => e.w.map((w, i) => i).filter(i => Math.sign(e.w[i]) === s); l.blocks = [[1, 'A′'], [-1, 'A″']].map(([s, label]) => ({ label, par: s, P: columns(e.V, pick(s)) })).filter(b => b.P.m); }
    l.solve = s => { const H = mod.H(at(l, s)); return l.blocks.map(b => { const e = eigh(b.P ? mul(dag(b.P), mul(H, b.P)) : H); return { w: e.w, V: b.P ? mul(b.P, e.V) : e.V }; }); };
    l.E = s => { const H = mod.H(at(l, s)); return l.blocks.map(b => values(b.P ? mul(dag(b.P), mul(H, b.P)) : H)); };
    return l;
  }
  function refineMin(f, a, b) { const r = (Math.sqrt(5) - 1) / 2; let x = b - r * (b - a), y = a + r * (b - a), fx = f(x), fy = f(y); for (let i = 0; i < 60; i++) { if (fx < fy) { b = y; y = x; fy = fx; x = b - r * (b - a); fx = f(x); } else { a = x; x = y; fx = fy; y = a + r * (b - a); fy = f(y); } } return (a + b) / 2; }
  // the places on a line where two bands cross (different labels) or come closest (same label)
  function meetings(l, N = 160) {
    const s = Array.from({ length: N + 1 }, (q, i) => 0.0123 + 0.9749 * i / N), E = s.map(l.E), out = [];
    if (l.blocks.length === 2) E[0][0].forEach((q, i) => E[0][1].forEach((q2, j) => {
      const f = x => { const e = l.E(x); return e[0][i] - e[1][j]; };
      for (let k = 0; k < N; k++) { const a = E[k][0][i] - E[k][1][j], b = E[k + 1][0][i] - E[k + 1][1][j]; if (a * b < 0) { let x = s[k], y = s[k + 1]; for (let r = 0; r < 50; r++) { const z = (x + y) / 2; if (f(z) * a > 0) x = z; else y = z; } const e = l.E(x); out.push({ s: x, E: e[0][i], gap: 0, same: false, bands: [i, j], low: e.flat().filter(v => v < e[0][i] - 1e-6).length }); } }
    }));
    l.blocks.forEach((b, q) => { for (let i = 0; i + 1 < E[0][q].length; i++) { const f = x => { const e = l.E(x)[q]; return e[i + 1] - e[i]; }, g = E.map(e => e[q][i + 1] - e[q][i]); for (let k = 1; k < N; k++) if (g[k] <= g[k - 1] && g[k] < g[k + 1]) { const x = refineMin(f, s[k - 1], s[k + 1]), e = l.E(x), mid = (e[q][i] + e[q][i + 1]) / 2; out.push({ s: x, E: mid, gap: f(x), same: true, block: q, bands: [i, i + 1], low: e.flat().filter(v => v < e[q][i] - 1e-9).length }); } } });
    return out.sort((a, b) => a.s - b.s);
  }

  // ---------- over the whole zone ----------
  // the places where bands b and b + 1 touch, found from a grid of k and then followed down to the lowest point of the gap
  function touchings(mod, b, N = 48, tol = 5e-7) {
    const gap = u => { const e = mod.E(u); return e[b + 1] - e[b]; }, G = [], at2 = (i, j) => G[((i % N) + N) % N][((j % N) + N) % N], found = []; let least = { gap: Infinity };
    const keep = w => { if (!found.some(f => { const d = [f.u[0] - w[0], f.u[1] - w[1]].map(x => x - Math.round(x)); return Math.hypot(...d) < 6e-4; })) found.push({ u: w }); };
    for (let i = 0; i < N; i++) { G.push([]); for (let j = 0; j < N; j++) G[i].push(gap([(i + 0.13) / N, (j + 0.29) / N])); }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const v = at2(i, j); let low = true; for (let p = -1; p <= 1 && low; p++) for (let q = -1; q <= 1; q++) if ((p || q) && at2(i + p, j + q) < v) { low = false; break; }
      if (!low) continue;
      let u = [(i + 0.13) / N, (j + 0.29) / N], h = 1 / N, best = v;
      for (let r = 0; r < 400 && h > 1e-9; r++) { let move = null; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { if (!p && !q) continue; const w = [u[0] + p * h, u[1] + q * h], x = gap(w); if (x < best) { best = x; move = w; } } if (move) u = move; else h /= 2; }
      if (best < least.gap) least = { u, gap: best };
      if (best < tol) [[u[0], u[1]]].concat(mod.ops.map(o => mv(o.U, u))).flatMap(w => [w, [-w[0], -w[1]]]).forEach(keep);   // symmetry and time reversal give the partners
    }
    // with no half-turn and no mirror nothing holds two bands together: what is left is a small gap, not a touching
    const held = mod.ops.some(o => W.det(o.W) < 0 || o.name.text === 'C₂') || mod.set.length > 2;
    return { points: held ? found : [], least };
  }
  // the copy of k = B u closest to the middle of the zone, and its equally close partners on the boundary
  function home(mod, u) { const c = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const v = [u[0] - Math.round(u[0]) + i, u[1] - Math.round(u[1]) + j], k = mod.k(v); c.push({ u: v, k, d: norm(k) }); } const m = Math.min(...c.map(q => q.d)); return c.filter(q => q.d < m + 1e-3); }

  // ---------- the coupling, neighbour by neighbour ----------
  // <a|H|b> at u, where a and b are combinations of the orbitals of one site each: a = {site, v}, v a number for each orbital
  function coupling(mod, u, a, b) {
    const parts = mod.bonds.filter(q => q.i === a.site && q.j === b.site).map(q => { let t = 0; a.v.forEach((x, p) => b.v.forEach((y, r) => { t += x * y * q.m[p][r]; })); const ph = TAU * dot(u, q.f); return { b: q, t, ph, re: t * Math.cos(ph), im: t * Math.sin(ph) }; });
    let on = 0; if (a.site === b.site) a.v.forEach((x, p) => b.v.forEach((y, r) => { if (p !== r && x && y) on += x * y * siteTerm(mod, p, r); }));
    return { parts, on, re: on + parts.reduce((s, p) => s + p.re, 0), im: parts.reduce((s, p) => s + p.im, 0) };
  }
  const siteTerm = (mod, p, r) => { const o = mod.c.orbs, q = o[p] === 's' ? o[r] : o[r] === 's' ? o[p] : ''; return q === 'x' ? mod.F[0] : q === 'y' ? mod.F[1] : 0; };

  const api = { CRYSTALS, REST, T0, build, values, eigh, mul, dag, columns, zeros, little, D, chars, sortOut, listOf, levels, line, at, meetings, touchings, home, coupling, tableOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRS = api;
})(typeof window === 'undefined' ? globalThis : window);
