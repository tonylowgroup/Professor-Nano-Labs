/* Common space groups lab: names, multiplication tables, subgroups, symmetry finding and k-space in three dimensions.
   No drawing here. Builds on the space groups lab's physics.js (window.SG) and data.js, which hold the groups themselves.
   Conventions: (W, w) acts on cell coordinates, x -> Wx + w; a wavevector k is a row of coordinates along a*, b*, c*. */
(function () {
  'use strict';
  const S = window.SG, { mm, mv, add, sub, scl, dot, cross, norm, inv3, det3, T } = S;
  const E3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], EPS = 1e-6;
  const isInt = (v, e = 1e-5) => v.every(x => Math.abs(x - Math.round(x)) < e);
  const inLat = (t, cv, e = 1e-5) => cv.some(c => isInt(sub(t, c), e));
  const wkey = W => W.map(r => r.map(x => Math.round(x * 1000) / 1000 + 0).join()).join(';');
  const mod1 = v => v.map(x => { const y = x - Math.floor(x); return y > 1 - 1e-6 || y < 1e-6 ? 0 : y; });

  // ---------- a move as a rigid motion: what turns, about where, and how far it slides ----------
  // M: the cell the operation belongs to. el.c, el.slide, el.axis and el.nu are Cartesian.
  function rigid(op, cv, M) {
    const el = Object.assign({}, S.classify(op, cv, M)), R = mm(mm(M, op.W), inv3(M));
    el.R = R; el.c = mv(M, el.x0 || [0, 0, 0]); el.slide = mv(M, el.kind === '1' ? op.w : el.tin || [0, 0, 0]);
    if (el.kind === '1' && norm(op.w) > EPS) el.kind = 't';
    if (el.kind === 'm') { for (const e of E3) { const v = sub(e, mv(R, e)); if (norm(v) > 1e-6) { el.nu = scl(v, 1 / norm(v)); break; } } }
    else if (el.u) {
      const P = el.det < 0 ? R.map(r => r.map(x => -x)) : R, a = mv(M, el.u); el.axis = scl(a, 1 / norm(a));
      el.ang = Math.atan2(0.5 * dot(el.axis, [P[2][1] - P[1][2], P[0][2] - P[2][0], P[1][0] - P[0][1]]), (P[0][0] + P[1][1] + P[2][2] - 1) / 2);
      // a rotoinversion is drawn as the lecture's S: turn by 180 degrees more, then reflect across the axis
      if (el.det < 0) { el.sang = el.ang > 0 ? el.ang - Math.PI : el.ang + Math.PI; }
    }
    return el;
  }
  function turn(u, th, v) { const c = Math.cos(th), s = Math.sin(th), d = dot(u, v), x = cross(u, v); return [0, 1, 2].map(i => v[i] * c + x[i] * s + u[i] * d * (1 - c)); }
  // where a point is, part of the way (s from 0 to 1) through a move; el.pre is a whole move made first
  const twoStep = el => el.kind !== '1' && el.kind !== 't' && ((el.slide && norm(el.slide) > 1e-9) || (el.det < 0 && el.u));
  function moved(el, r, s) {
    if (el.pre) r = moved(el.pre, r, 1);
    if (el.kind === '1') return r;
    if (el.kind === 't') return add(r, scl(el.slide, s));
    const two = twoStep(el), s1 = two ? Math.min(1, s / 0.6) : s, s2 = two ? Math.max(0, (s - 0.6) / 0.4) : 0, d = sub(r, el.c);
    if (el.kind === 'm') return add(add(el.c, sub(d, scl(el.nu, 2 * s1 * dot(d, el.nu)))), scl(el.slide, s2));
    if (el.kind === '-1') return add(el.c, scl(d, 1 - 2 * s));
    if (el.det < 0) { const q = turn(el.axis, el.sang * s1, d); return add(el.c, sub(q, scl(el.axis, 2 * s2 * dot(q, el.axis)))); }
    return add(add(el.c, turn(el.axis, el.ang * s1, d)), scl(el.slide, s2));
  }

  // ---------- names of the moves, as in the lectures (Schoenflies) ----------
  // C2 along the main axis; C2' and C2'' for half-turns across it. sigma_h across the main axis, sigma_v and sigma_d along it.
  // Tetragonal: v is (100), d is (110). Hexagonal: sigma_v contain the a axes, sigma_d lie between them. Cubic: h is (100), d is (110).
  // Orthorhombic: no axis is the main one, so mirrors are plain sigma, told apart by their planes.
  const dirText = v => v.map(x => (x < 0 ? '−' : '') + Math.abs(x)).join(v.some(x => Math.abs(x) > 9) ? ' ' : '');
  const dirHTML = v => v.map(x => (x < 0 ? `<span class="ovl" aria-hidden="true">${-x}</span><span class="visually-hidden">minus ${-x} </span>` : x)).join('');
  const SUB = '₀₁₂₃₄₅₆', POW = { 2: '²', 3: '³', 5: '⁵' };
  function opName(el, sys, pg) {   // el from rigid() or classify(); sys: the crystal system
    const mk = (sym, sub_, prime, pow, rest) => Object.assign({ html: `${sym}${sub_ ? `<sub>${sub_}</sub>` : ''}${prime || ''}${pow > 1 ? `<sup>${pow}</sup>` : ''}`, text: `${sym}${sub_ ? (/\d/.test(sub_) ? SUB[sub_] : { v: 'ᵥ', h: 'ₕ', d: '_d' }[sub_]) : ''}${prime || ''}${pow > 1 ? POW[pow] : ''}` }, rest);
    if (el.kind === '1' || el.kind === 't') return mk('E', '', '', 1, { rank: 0, where: '', whereText: '' });
    if (el.kind === '-1') return mk('i', '', '', 1, { rank: 50, where: '', whereText: '' });
    const v = el.kind === 'm' ? el.n : el.u, a = v.map(Math.abs), nz = a.filter(x => x).length, along = v[0] === 0 && v[1] === 0;
    const at = el.kind === 'm' ? { where: `(${dirHTML(v)})`, whereText: `(${dirText(v)})` } : { where: `[${dirHTML(v)}]`, whereText: `[${dirText(v)}]` };
    if (el.kind === 'm') {
      let f = '';
      if (sys === 'cubic') f = nz === 1 ? 'h' : 'd'; else if (sys === 'monoclinic') f = 'h'; else if (sys !== 'orthorhombic' && along) f = 'h';
      else if (sys === 'tetragonal') f = nz === 1 && pg !== '-42m' && pg !== '-4m2' ? 'v' : 'd';   // in D2d the upright mirrors are sigma_d, wherever the axes point
      else if (sys === 'hexagonal' || sys === 'trigonal') { const inA = [[1, 0, 0], [0, 1, 0], [1, 1, 0]].some(q => dot(q, v) === 0); f = pg === '-3m' ? 'd' : pg === '6/mmm' || pg === '6mm' ? (inA ? 'v' : 'd') : 'v'; }
      return mk('σ', f, '', 1, Object.assign(at, { rank: { h: 70, v: 80, '': 80, d: 90 }[f], fam: f }));
    }
    const n = Math.abs(+el.kind);
    if (el.det > 0) {
      let pr = '';
      if (n === 2) { if (sys === 'cubic') pr = nz === 1 ? '' : '′'; else if ((sys === 'tetragonal' || sys === 'hexagonal' || sys === 'trigonal') && !along) pr = sys === 'tetragonal' ? (nz === 1 || pg === '-42m' || pg === '-4m2' ? '′' : '″') : pg === '6/mmm' || pg === '622' ? ([[1, 0, 0], [0, 1, 0], [1, 1, 0]].some(q => norm(cross(q, v)) === 0) ? '′' : '″') : '′'; }
      return mk('C', String(n), pr, el.sense < 0 ? n - 1 : 1, Object.assign(at, { rank: 40 - 5 * n + (pr ? 15 + pr.charCodeAt(0) % 2 : 0) }));
    }
    // rotoinversions -4, -3 and -6 are S4, S6 and S3, and turn by 180 degrees more than the rotation inside them
    const s = { 3: 6, 4: 4, 6: 3 }[n], pow = n === 3 ? (el.sense > 0 ? 5 : 1) : n === 4 ? (el.sense > 0 ? 3 : 1) : (el.sense > 0 ? 5 : 1);
    return mk('S', String(s), '', pow, Object.assign(at, { rank: 60 - s }));
  }

  // ---------- point groups ----------
  const SCH = { '1': 'C₁', '-1': 'Cᵢ', '2': 'C₂', m: 'Cₛ', '2/m': 'C₂ₕ', '222': 'D₂', mm2: 'C₂ᵥ', mmm: 'D₂ₕ', '4': 'C₄', '-4': 'S₄', '4/m': 'C₄ₕ', '422': 'D₄', '4mm': 'C₄ᵥ', '-42m': 'D₂ₔ', '4/mmm': 'D₄ₕ', '3': 'C₃', '-3': 'S₆', '32': 'D₃', '3m': 'C₃ᵥ', '-3m': 'D₃ₔ', '6': 'C₆', '-6': 'C₃ₕ', '6/m': 'C₆ₕ', '622': 'D₆', '6mm': 'C₆ᵥ', '-6m2': 'D₃ₕ', '6/mmm': 'D₆ₕ', '23': 'T', 'm-3': 'Tₕ', '432': 'O', '-43m': 'Tₔ', 'm-3m': 'Oₕ' };
  // the largest irreducible representation without spin
  const BIG = hm => (/^(23|m-3|432|-43m|m-3m)$/.test(hm) ? 3 : /^(1|-1|2|m|2\/m|222|mm2|mmm|4|-4|4\/m|3|-3|6|-6|6\/m)$/.test(hm) ? 1 : 2);
  const kindOf = W => { const t = Math.round(W[0][0] + W[1][1] + W[2][2]); return det3(W) > 0 ? { 3: '1', [-1]: '2', 0: '3', 1: '4', 2: '6' }[t] : { [-3]: '-1', 1: 'm', 0: '-3', [-1]: '-4', [-2]: '-6' }[t]; };
  const ORDER = ['1', '2', '3', '4', '6', '-1', 'm', '-3', '-4', '-6'];
  const census = Ws => { const c = Array(10).fill(0); Ws.forEach(W => c[ORDER.indexOf(kindOf(W))]++); return c.join(); };
  // [turns..., improper...] counts single out each of the 32 crystal classes
  const CENSUS = (() => {
    const m = {}; S.DATA.forEach(d => { const Ws = d[5].map(t => S.parseOp(t).W), pg = { '-4m2': '-42m', '-62m': '-6m2', '321': '32', '312': '32', '3m1': '3m', '31m': '3m', '-3m1': '-3m', '-31m': '-3m', 'm-3m': 'm-3m' }[d[2]] || d[2]; m[census(Ws)] = pg; }); return m;
  })();
  const pointName = Ws => { const hm = CENSUS[census(Ws)]; return { hm, sch: SCH[hm], order: Ws.length, big: BIG(hm) }; };

  // ---------- integer lattices, for telling space groups apart ----------
  function reduceRows(rows) {   // integer row echelon form: a basis of the lattice the rows span
    let A = rows.map(r => r.map(Math.round)).filter(r => r.some(x => x)), out = [];
    for (let c = 0; c < 3; c++) {
      for (;;) {
        const p = A.filter(r => r[c]).sort((a, b) => Math.abs(a[c]) - Math.abs(b[c])); if (p.length < 2) break;
        p.slice(1).forEach(r => { const q = Math.round(r[c] / p[0][c]); for (let j = 0; j < 3; j++) r[j] -= q * p[0][j]; });
      }
      const i = A.findIndex(r => r[c]); if (i >= 0) { out.push(A[i]); A.splice(i, 1); } A = A.filter(r => r.some(x => x));
    }
    return out;
  }
  function spans(B, v) { v = v.slice(); for (const b of B) { const c = b.findIndex(x => x), q = v[c] / b[c]; if (Math.abs(q - Math.round(q)) > 1e-5) return false; v = v.map((x, j) => x - Math.round(q) * b[j]); } return v.every(x => Math.abs(x) < 1e-5); }
  function kernel(A) {   // whole-number vectors x with Ax = 0
    const C = T(A).map((r, i) => r.concat(E3[i])); let rows = C, out = [];
    for (let c = 0; c < 3; c++) {
      for (;;) { const p = rows.filter(r => r[c]).sort((a, b) => Math.abs(a[c]) - Math.abs(b[c])); if (p.length < 2) break; p.slice(1).forEach(r => { const q = Math.round(r[c] / p[0][c]); for (let j = 0; j < 6; j++) r[j] -= q * p[0][j]; }); }
      rows = rows.filter(r => !r[c]);
    }
    rows.forEach(r => out.push(r.slice(3))); return out;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  function minors(vs) {   // rank and the gcd of the largest minors: how much of the lattice a set of directions spans
    const B = reduceRows(vs.map(v => v.slice())); if (B.length === 3) return '3:' + Math.abs(B[0][0] * B[1][1] * B[2][2]);
    if (B.length === 2) { const c = cross(B[0], B[1]); return '2:' + c.reduce((g, x) => gcd(g, Math.round(x)), 0); } return B.length + ':' + (B[0] || [0]).reduce((g, x) => gcd(g, x), 0);
  }
  // a description of a space group that does not depend on the choice of cell or origin.
  // ops: {W, w} in a primitive basis, one for each point operation.
  function fingerprint(ops) {
    const per = [], dirs = {}, slides = [];
    ops.forEach(o => {
      const W = o.W.map(r => r.map(Math.round)), kind = kindOf(W), proper = det3(W) > 0, k = { 1: 1, 2: 2, 3: 3, 4: 4, 6: 6, m: 2 }[kind] || 0;
      if (kind === '1' || kind === '-1') { per.push(kind); return; }
      let slip = 1;
      if (k) { let P = E3, sum = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let j = 0; j < k; j++) { sum = sum.map((r, a) => r.map((x, b) => x + P[a][b])); P = mm(P, W); } const B = reduceRows(T(sum)), t = mv(sum, o.w); while (slip < 7 && !spans(B, scl(t, slip))) slip++; slides.push({ sum, t, kind, slip, k }); }
      const R = proper ? W : W.map(r => r.map(x => -x)), fix = kernel(R.map((r, i) => r.map((x, j) => x - E3[i][j]))), n = { 2: 2, 3: 3, 4: 4, 6: 6, m: 2, '-3': 3, '-4': 4, '-6': 6 }[kind];
      let Q = E3, tot = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let j = 0; j < n; j++) { tot = tot.map((r, a) => r.map((x, b) => x + Q[a][b])); Q = mm(Q, R); }
      const perp = kernel(tot), index = Math.abs(Math.round(det3([fix[0], ...perp]))), key = kind + '/' + slip + '/' + index;
      per.push(key); (dirs[key] = dirs[key] || []).push(fix[0]); (dirs[kind] = dirs[kind] || []).push(fix[0]);
    });
    // how each slide lies along and across the other elements: this tells an a glide from a c glide or an n glide
    const pair = []; slides.forEach(a => { if (a.slip > 1) slides.forEach(b => { if (a === b) return; const c = [b.sum, b.sum.map((r, i) => r.map((x, j) => (i === j ? b.k : 0) - x))].map(D => { const B = reduceRows(T(mm(D, a.sum))), v = mv(D, a.t); let q = 1; while (q < 7 && !spans(B, scl(v, q))) q++; return q; }); pair.push(a.kind + a.slip + b.kind + b.slip + ':' + c); }); });
    const count = {}; pair.forEach(p => { count[p] = (count[p] || 0) + 1; });
    return per.sort().join(' ') + ' | ' + Object.keys(count).sort().map(k => k + 'x' + count[k]).join(' ') + ' | ' + Object.keys(dirs).sort().map(k => k + '=' + minors(dirs[k])).join(' ') + ' | ' + meet(ops);
  }
  // do the elements share points? The largest site symmetry, looked for on a fine grid of the primitive cell's special fractions.
  function meet(ops) {
    if (ops.length > 12) return '';
    let best = 1; const F = []; for (let i = 0; i < 24; i++) if (i % 3 === 0 || i % 2 === 0) F.push(i / 24);
    for (const x of F) for (const y of F) for (const z of F) { let n = 0; const p = [x, y, z]; for (const o of ops) if (isInt(sub(add(mv(o.W, p), o.w), p), 1e-4)) n++; if (n > best) { best = n; if (best === ops.length) return best; } }
    return best;
  }
  const PRIM = { P: E3, I: [[-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5]], F: [[0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]], C: [[0.5, 0.5, 0], [-0.5, 0.5, 0], [0, 0, 1]], A: [[1, 0, 0], [0, 0.5, 0.5], [0, -0.5, 0.5]], R: [[2 / 3, -1 / 3, -1 / 3], [1 / 3, 1 / 3, -2 / 3], [1 / 3, 1 / 3, 1 / 3]] };   // columns: a primitive basis
  const toPrim = (o, C, Ci) => ({ W: mm(mm(Ci, o.W), C).map(r => r.map(Math.round)), w: mv(Ci, o.w) });
  const primOps = (ops, C) => { const Ci = inv3(C); return ops.map(o => toPrim(o, C, Ci)); };
  let PRINTS = null;
  function numberOf(ops) {   // ops in a primitive basis
    if (!PRINTS) { PRINTS = new Map(); S.DATA.forEach(d => { const o = primOps(d[5].map(S.parseOp), PRIM[d[4]]), f = fingerprint(o); if (!PRINTS.has(f)) PRINTS.set(f, []); PRINTS.get(f).push({ n: d[0], hand: hand(o) }); }); }
    const l = PRINTS.get(fingerprint(ops)) || []; if (l.length < 2) return l.map(q => q.n);
    const h = hand(ops); return l.filter(q => q.hand === h).map(q => q.n);
  }
  // eleven pairs of groups are mirror images of each other and have the same fingerprint. The sense of their screws tells
  // them apart: how far a turn of order 3 or 4 climbs along its axis when it turns to the right.
  function hand(ops) {
    const out = new Set();
    ops.forEach(o => {
      const kind = kindOf(o.W); if (kind !== '3' && kind !== '4') return;
      const n = +kind, u = kernel(o.W.map((r, i) => r.map((x, j) => x - E3[i][j])))[0], q = u.findIndex(x => x); let P = E3, sum = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let j = 0; j < n; j++) { sum = sum.map((r, a) => r.map((x, b) => x + P[a][b] / n)); P = mm(P, o.W); }
      if (!isInt(sum[q].map(x => x / u[q]))) return;   // lattice slides reach part of the way along this axis: no use
      const x = E3.find(e => norm(cross(e, u)) > EPS), side = Math.sign(det3([u, x, mv(o.W, x)])), f = mv(sum, o.w)[q] / u[q] * side;
      out.add(kind + ':' + Math.round(mod1([f, 0, 0])[0] * 12));
    });
    return [...out].sort().join();
  }

  // ---------- the simplest copy of each operation, and the group's multiplication table ----------
  // Adding a lattice vector to w gives another copy of the same move. Of all copies, take the one with the least slide,
  // then the one whose element passes nearest the middle of the cell.
  const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const SHIFTS = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) SHIFTS.push([i, j, k]);
  // a glide by half of one cell edge (a, b or c) is chosen before any other glide, even a shorter one
  const ZERO = [0, 0, 0], half = v => v.filter(x => Math.abs(x) > 1e-6).length === 1 && v.some(x => Math.abs(Math.abs(x) - 0.5) < 1e-6);
  function simplest(o, cv, M, mid = [0.5, 0.5, 0.5]) {
    const W = o.W, k = { 1: 1, 2: 2, 3: 3, 4: 4, 6: 6, m: 2 }[kindOf(W)] || 0; let P = E3, sum = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let j = 0; j < k; j++) { sum = sum.map((r, a) => r.map((x, b) => x + P[a][b] / k)); P = mm(P, W); }
    let best = null; const c0 = mv(M, mid);
    for (const c of cv) for (const s of SHIFTS) { const w = add(add(o.w, c), s), part = k ? mv(sum, w) : ZERO, sl = k ? norm(mv(M, part)) : 0, odd = k === 2 && det3(W) < 0 && sl > 1e-6 && !half(part) ? 10 : 0, far = norm(sub(mv(M, add(mv(W, mid), w)), c0)), back = sl > 1e-6 && part.find(x => Math.abs(x) > 1e-6) < 0 ? 1e-3 : 0, sc = 1000 * odd + 100 * sl + far + back + 1e-4 * (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2])) + 1e-6 * (w[0] + 2 * w[1] + 3 * w[2]); if (!best || sc < best.sc - 1e-9) best = { sc, w }; }
    return { W, w: best.w.map(x => Math.round(x * 24) / 24 + 0) };
  }
  // list of the point operations of group n, sorted by class, each with its simplest copy, its geometry (in cell M) and its name
  function moves(n, M, mid) {   // M, mid: the cell drawn and its middle, when they are not the standard ones
    const g = S.group(n), cell = M || g.M;
    return memo('m' + n + '|' + wkey(cell) + '|' + mid, () => {
      const l = g.reps.map(r => { const op = simplest(r, g.cv, cell, mid), el = rigid(op, g.cv, cell); return { op, el, name: opName(el, g.system, g.pg) }; });
      const v = o => o.el.u || o.el.n || [0, 0, 0], neg = o => v(o).filter(x => x < 0).length, sum = o => v(o)[2] * 100 + v(o)[0] * 10 + v(o)[1];
      return l.sort((a, b) => a.name.rank - b.name.rank || (a.name.html.replace(/<sup>.*?<\/sup>/, '') < b.name.html.replace(/<sup>.*?<\/sup>/, '') ? -1 : a.name.html.replace(/<sup>.*?<\/sup>/, '') > b.name.html.replace(/<sup>.*?<\/sup>/, '') ? 1 : 0) || neg(a) - neg(b) || sum(b) - sum(a) || (a.name.html < b.name.html ? -1 : 1));
    });
  }
  // row i, column j: move j first and then move i. extra: the lattice slide left over, not shown in the table
  function table(n) {
    return memo('t' + n, () => {
      const g = S.group(n), els = moves(n), at = new Map(els.map((e, i) => [wkey(e.op.W), i]));
      const cells = els.map(a => els.map(b => { const W = mm(a.op.W, b.op.W), i = at.get(wkey(W)); return i; }));
      const inv = cells.map(r => r.indexOf(0)), cls = Array(els.length).fill(-1); let c = 0; const classes = [];
      els.forEach((e, i) => { if (cls[i] >= 0) return; const l = []; els.forEach((q, j) => { const k = cells[cells[j][i]][inv[j]]; if (cls[k] < 0) { cls[k] = c; l.push(k); } }); classes.push(l.sort((x, y) => x - y)); c++; });
      return { g, els, cells, inv, cls, classes, abelian: classes.length === els.length };
    });
  }
  function product(els, cells, i, j) { const a = els[i].op, b = els[j].op, k = cells[i][j], w = add(mv(a.W, b.w), a.w); return { k, w, W: mm(a.W, b.W), extra: sub(w, els[k].op.w).map(x => Math.round(x * 24) / 24 + 0) }; }

  // ---------- subgroups of the point operations; every lattice slide is kept ----------
  function closure(t, set) {
    const has = new Uint8Array(t.els.length), l = []; const put = i => { if (!has[i]) { has[i] = 1; l.push(i); } }; put(0); set.forEach(put);
    for (let a = 0; a < l.length; a++) for (let b = 0; b <= a; b++) { put(t.cells[l[a]][l[b]]); put(t.cells[l[b]][l[a]]); }
    return l.sort((a, b) => a - b);
  }
  // all subgroups, in families of equivalent ones: turn the crystal by one of its own moves and one becomes the other
  function subgroups(n) {
    return memo('s' + n, () => {
      const t = table(n), all = new Map(), todo = [[0]];
      while (todo.length) { const s = todo.pop(), k = s.join(); if (all.has(k)) continue; all.set(k, { els: s, key: k }); t.els.forEach((e, i) => { if (!s.includes(i)) { const c = closure(t, s.concat(i)); if (!all.has(c.join())) todo.push(c); } }); }
      const fams = [], C = PRIM[t.g.cen], Ci = inv3(C);
      for (const s of [...all.values()].sort((a, b) => b.els.length - a.els.length || cmp(a.els, b.els))) {
        if (s.fam !== undefined) continue; const mem = new Set();
        t.els.forEach((e, j) => mem.add(s.els.map(i => t.cells[t.cells[j][i]][t.inv[j]]).sort((a, b) => a - b).join()));
        const f = { id: fams.length, order: s.els.length, members: [...mem], rep: s.els, pg: pointName(s.els.map(i => t.els[i].op.W)) };
        mem.forEach(k => { all.get(k).fam = f.id; }); fams.push(f);
      }
      fams.forEach(f => { const nums = numberOf(f.rep.map(i => toPrim(t.els[i].op, C, Ci))); f.sg = nums[0]; f.nums = nums; });
      const sets = [...all.values()].map(s => ({ s: new Set(s.els), n: s.els.length, fam: s.fam }));
      const below = fams.map(f => { const R = new Set(f.rep), inside = sets.filter(q => q.n < f.order && [...q.s].every(i => R.has(i))); return [...new Set(inside.filter(q => !inside.some(r => r.n > q.n && [...q.s].every(i => r.s.has(i)))).map(q => q.fam))]; });
      fams.forEach((f, i) => { f.below = below[i]; });
      return { all, fams, total: all.size };
    });
  }
  const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  // which team each copy of a general point belongs to, when a subgroup moves them: the cosets H g
  function teams(t, set) { const team = Array(t.els.length).fill(-1); let n = 0; t.els.forEach((e, i) => { if (team[i] < 0) { set.forEach(h => { team[t.cells[h][i]] = n; }); n++; } }); return team; }

  // ---------- find the symmetry of a crystal from its atoms alone ----------
  // M: the drawn cell (columns), atoms: [{ f, kind }] in it. Returns every operation, in the drawn cell's coordinates.
  function detect(M, atoms, tol = 1e-4) {
    const kinds = {}; atoms.forEach(a => { (kinds[a.kind] = kinds[a.kind] || []).push(a); });
    const rare = Object.values(kinds).sort((a, b) => a.length - b.length)[0];
    const hit = f => atoms.every(a => { const y = f(a.f); return kinds[a.kind].some(b => isInt(sub(y, b.f), tol)); });
    const ts = rare.map(b => mod1(sub(b.f, rare[0].f))).filter(t => hit(x => add(x, t)));   // lattice points inside the drawn cell
    const cand = []; ts.forEach(t => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const v = add(t, [i, j, k]); if (norm(v) > 1e-4) cand.push([norm(mv(M, v)), v]); } });
    cand.sort((a, b) => a[0] - b[0]);
    const a = cand[0][1], b = cand.find(c => norm(cross(a, c[1])) > 1e-4)[1]; let c = cand.find(q => Math.abs(det3([a, b, q[1]])) > 1e-4)[1];
    if (det3([a, b, c]) < 0) c = scl(c, -1);
    const C = T([a, b, c]), Ci = inv3(C), P = mm(M, C), G0 = mm(T(P), P), size = G0[0][0], ops = [];   // P: the shortest primitive cell
    // columns of W must keep their lengths, so look for them one at a time
    const V = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) V.push([i, j, k]);
    const ip = (u, v) => dot(u, mv(G0, v)), same = (x, y) => Math.abs(x - y) < 1e-4 * size, cols = [0, 1, 2].map(q => V.filter(v => same(ip(v, v), G0[q][q])));
    for (const u of cols[0]) for (const v of cols[1]) { if (!same(ip(u, v), G0[0][1])) continue; for (const w of cols[2]) {
      if (!same(ip(u, w), G0[0][2]) || !same(ip(v, w), G0[1][2])) continue;
      const W = mm(mm(C, T([u, v, w])), Ci).map(r => r.map(x => Math.round(x * 1e6) / 1e6 + 0));
      for (const o of rare) { const s = sub(o.f, mv(W, rare[0].f)); if (hit(x => add(mv(W, x), s))) { ops.push({ W, w: mod1(s) }); break; } }
    } }
    const nums = numberOf(primOps(ops, C));
    return { C, P, cv: ts, ops, nums, sg: nums[0], vol: Math.abs(det3(C)) };
  }

  // ---------- one atom's site ----------
  function stabiliser(g, x, tol = 1e-4) { return g.all.map(o => { const d = sub(add(mv(o.W, x), o.w), x); return { W: o.W, w: sub(o.w, d.map(Math.round)), r: d }; }).filter(o => isInt(o.r, tol)); }
  // the spots near x where more symmetry meets: each move's nearest fixed point, then the one that the most moves leave alone
  function snap(g, x, M, reach) {
    let best = { x, n: 1, d: 0 };
    const tryFrom = (x0, depth) => g.all.forEach(o => {
      const y = add(mv(o.W, x0), o.w), op = { W: o.W, w: sub(o.w, sub(y, x0).map(Math.round)) }; let q = x0, s = [0, 0, 0], k = 0; do { s = add(s, q); q = add(mv(op.W, q), op.w); k++; } while (k < 6 && norm(sub(q, x0)) > 1e-6);
      if (norm(sub(q, x0)) > 1e-5) return; const f = scl(s, 1 / k), d = norm(mv(M, sub(f, x))); if (d > reach) return;
      const n = stabiliser(g, f).length; if (n < 2) return; if (n > best.n || (n === best.n && d < best.d - 1e-9)) { best = { x: f, n, d }; if (depth) tryFrom(f, depth - 1); }
    });
    tryFrom(x, 2); return best;
  }

  // ---------- k-space ----------
  const recip = M => { const B = T(inv3(M)); return B; };   // columns a*, b*, c* (without the 2 pi)
  function zone(B, cv) {   // the points nearer to 0 than to any other reciprocal lattice point: a list of faces
    const Gs = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) { const h = [i, j, k]; if ((i || j || k) && cv.every(c => Math.abs(dot(h, c) - Math.round(dot(h, c))) < 1e-6)) { const v = mv(B, h); Gs.push({ h, v, L: norm(v) }); } }
    Gs.sort((a, b) => a.L - b.L); const near = Gs.slice(0, 90), faces = [], big = near[near.length - 1].L * 3;
    near.forEach(g => {
      const n = scl(g.v, 1 / g.L), c = scl(g.v, 0.5); let e1 = cross(n, Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]); e1 = scl(e1, 1 / norm(e1)); const e2 = cross(n, e1);
      let poly = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(q => add(c, add(scl(e1, q[0] * big), scl(e2, q[1] * big))));
      for (const o of near) { if (o === g || !poly.length) continue; const h = o.L * o.L / 2, out = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = dot(p, o.v) - h, b = dot(q, o.v) - h; if (a <= 1e-9) out.push(p); if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) out.push(add(p, scl(sub(q, p), a / (a - b)))); }); poly = out; }
      poly = poly.filter((p, i) => norm(sub(p, poly[(i + 1) % poly.length])) > 1e-7); if (poly.length > 2) faces.push({ pts: poly, h: g.h, n });
    });
    return faces;
  }
  const inRecip = (d, cv) => isInt(d, 1e-5) && cv.every(c => Math.abs(dot(d, c) - Math.round(dot(d, c))) < 1e-5);
  const actK = (W, k) => mv(T(inv3(W)), k);   // k as a row of coordinates: k -> k W^-1
  function little(n, k) { const t = table(n), cv = t.g.cv; return t.els.map((e, i) => { const q = actK(e.op.W, k), G = sub(q, k).map(x => Math.round(x * 1e6) / 1e6 + 0); return { i, q, G, keep: inRecip(G, cv) }; }); }
  function star(n, k) { const cv = S.group(n).cv, out = []; little(n, k).forEach(o => { if (!out.some(q => inRecip(sub(q, o.q), cv))) out.push(o.q); }); return out; }
  // bands that must stick together in pairs: a screw or glide g followed by time reversal brings k back, and made twice it
  // multiplies the state by exp(-ik.R) = -1 (R the slide made twice). No spin here. Returns the move responsible, or null.
  function sticks(n, k) {
    const t = table(n), cv = t.g.cv;
    for (let i = 1; i < t.els.length; i++) { const { W, w } = t.els[i].op; if (wkey(mm(W, W)) !== wkey(E3)) continue; const R = add(w, mv(W, w)); if (norm(R) < 1e-6) continue; if (!inRecip(add(actK(W, k), k), cv)) continue; const ph = dot(k, R); if (Math.abs(ph - Math.floor(ph) - 0.5) < 1e-5) return { i, R }; }
    return null;
  }
  // do the slides bring in phases that no choice of labels removes? If not, the irreps at k are those of the point group.
  // Test: any two surviving moves that commute, up to a lattice slide R, must do so without a phase exp(-ik.R).
  function plain(n, k) {
    const t = table(n), l = little(n, k).filter(o => o.keep).map(o => t.els[o.i].op);
    return l.every(a => l.every(b => { if (wkey(mm(a.W, b.W)) !== wkey(mm(b.W, a.W))) return true; const ph = dot(k, sub(add(mv(a.W, b.w), a.w), add(mv(b.W, a.w), b.w))); return Math.abs(ph - Math.round(ph)) < 1e-5; }));
  }
  // time reversal after a move g that sends k to -k pairs different irreps if g turns some surviving move h into one that is
  // not in the class of its inverse. Only used where all surviving moves leave k exactly in place or the group needs no slides.
  function pairs(n, k) {
    const t = table(n), l = little(n, k).filter(o => o.keep).map(o => o.i), g = t.els.findIndex(e => inRecip(add(actK(e.op.W, k), k), t.g.cv)); if (g < 0) return null;
    const conj = (a, h) => t.cells[t.cells[t.inv[a]][h]][a];
    return l.some(h => { const q = conj(g, t.inv[h]); return !l.some(a => conj(a, h) === q); }) ? g : null;
  }
  // How many bands share each energy at k, without spin but with time reversal: [1, 2] means single levels and pairs.
  // One orbital sits on a general point and on its copies under the moves that keep k or send it to -k. Every irrep of the
  // little group turns up among them. A random Hamiltonian made symmetric under those moves then has only the degeneracies
  // that symmetry forces, and its eigenvalues show them.
  function levels(n, k) {
    const t = table(n), cv = t.g.cv, ops = [], x0 = [0.1234, 0.2718, 0.3907], TAU = 2 * Math.PI;
    t.els.forEach(e => { const q = actK(e.op.W, k), keep = inRecip(sub(q, k), cv), flip = inRecip(add(q, k), cv); if (keep || flip) ops.push({ W: e.op.W, w: e.op.w, keep, flip }); });
    const X = ops.map(o => add(mv(o.W, x0), o.w)), N = X.length; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    const re = X.map(() => Array(N).fill(0)), im = X.map(() => Array(N).fill(0)), hr = X.map(() => Array(N).fill(0)), hi = X.map(() => Array(N).fill(0));
    for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) { hr[i][j] = hr[j][i] = rnd(); if (i !== j) { hi[i][j] = rnd(); hi[j][i] = -hi[i][j]; } }
    ops.forEach(o => {
      const to = X.map(x => { const y = add(mv(o.W, x), o.w), i = X.findIndex(z => inLat(sub(y, z), cv)); return { i, ph: -TAU * dot(k, sub(y, X[i])) }; });
      [o.keep && 1, o.flip && -1].forEach(sg => { if (sg) for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const ph = to[a].ph - to[b].ph, c = Math.cos(ph), d = Math.sin(ph), u = hr[a][b], v = sg * hi[a][b]; re[to[a].i][to[b].i] += c * u - d * v; im[to[a].i][to[b].i] += c * v + d * u; } });
    });
    const A = Array.from({ length: 2 * N }, (_, i) => Array.from({ length: 2 * N }, (_2, j) => (i < N ? (j < N ? re[i][j] : -im[i][j - N]) : j < N ? im[i - N][j] : re[i - N][j - N])));
    const ev = jacobi(A).sort((a, b) => a - b), big = Math.max(1, ...ev.map(Math.abs)), out = new Set(); let run = 1;   // each level appears twice, because the complex matrix was written as a real one
    for (let i = 1; i <= ev.length; i++) if (i < ev.length && ev[i] - ev[i - 1] < 1e-7 * big) run++; else { out.add(run / 2); run = 1; }
    return [...out].sort((a, b) => a - b);
  }
  function jacobi(A) {   // eigenvalues of a real symmetric matrix
    const n = A.length;
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0, tot = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { tot += A[i][j] * A[i][j]; if (i !== j) off += A[i][j] * A[i][j]; } if (off <= 1e-22 * tot) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-18) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let i = 0; i < n; i++) { const a = A[i][p], b = A[i][q]; A[i][p] = c * a - s * b; A[i][q] = s * a + c * b; }
        for (let i = 0; i < n; i++) { const a = A[p][i], b = A[q][i]; A[p][i] = c * a - s * b; A[q][i] = s * a + c * b; }
      }
    }
    return A.map((r, i) => r[i]);
  }
  const hexR = (r, C) => mv(T(inv3(C)), r);   // from the primitive reciprocal basis to a*, b*, c*
  // Special points and a walk through them. M is the cell of the crystal: its shape decides which copy of a point lies in the
  // first zone. Points have their usual names where one set of names is in common use, and otherwise their coordinates.
  function special(n, M) {
    const g = S.group(n), h = 1 / 3, H = 0.5, R = r => hexR(r, PRIM.R), B = recip(M || g.M), cv = g.cv;
    const minus = v => v.filter(x => x < -EPS).length;
    const fold = k => { let best = k, L = norm(mv(B, k)); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) { const G = [a, b, c]; if (!inRecip(G, cv)) continue; const q = add(k, G), l = norm(mv(B, q)); if (l < L * (1 - 1e-6) || (best !== k && l < L * (1 + 1e-6) && minus(q) < minus(best))) { best = q; L = l; } } return best; };
    const key = { cubic: 'c', tetragonal: 't', orthorhombic: 'o', hexagonal: 'h', trigonal: 'h', monoclinic: 'm', triclinic: 'a' }[g.system] + g.cen;
    const D = {
      cP: [{ Γ: [0, 0, 0], X: [0, H, 0], M: [H, H, 0], R: [H, H, H] }, 'Γ X M Γ R X'],
      cF: [{ Γ: [0, 0, 0], X: [0, 1, 0], W: [H, 1, 0], L: [H, H, H], K: [0.75, 0.75, 0], U: [0.25, 1, 0.25] }, 'L Γ X W L K Γ'],
      cI: [{ Γ: [0, 0, 0], H: [0, 1, 0], N: [H, H, 0], P: [H, H, H] }, 'Γ H N Γ P H'],
      hP: [{ Γ: [0, 0, 0], M: [H, 0, 0], K: [h, h, 0], A: [0, 0, H], L: [H, 0, H], H: [h, h, H] }, 'Γ M K Γ A L H A'],
      hR: [{ Γ: [0, 0, 0], Z: R([H, H, H]), L: R([H, 0, 0]), F: R([H, H, 0]) }, 'F Γ L Z Γ'],
      tP: [{ Γ: [0, 0, 0], X: [0, H, 0], M: [H, H, 0], Z: [0, 0, H], R: [0, H, H], A: [H, H, H] }, 'Γ X M Γ Z R A Z'],
      tI: [{ Γ: [0, 0, 0], X: [H, H, 0], N: [H, 0, H], P: [H, H, H], Z: [0, 0, 1] }, 'Γ X P N Γ Z'],
      oP: [{ Γ: [0, 0, 0], X: [H, 0, 0], S: [H, H, 0], Y: [0, H, 0], Z: [0, 0, H], U: [H, 0, H], R: [H, H, H], T: [0, H, H] }, 'Γ X S Y Γ Z U R T Z']
    }[key];
    if (D) {
      const pts = Object.entries(D[0]).map(([name, k]) => ({ name, k: fold(k) })); let path = D[1].split(' ');
      // in a squat body-centred cell the end of the c* axis is not a corner of the zone, and the corner is called M
      if (key === 'tI' && Math.abs(pts[4].k[2]) < 0.5) { pts[4].name = 'M'; path = path.map(q => (q === 'Z' ? 'M' : q)); }
      return { points: pts, path, named: true };
    }
    const Q = { C: [[[0, 1, 0], [0, 0, H], [H, H, 0], [0, 1, H]], [3, 0, 1, 4, 2, 0]], A: [[[H, 0, 0], [0, 1, 0], [0, H, H], [H, 1, 0]], [3, 0, 1, 4, 2, 0]], F: [[[1, 0, 0], [0, 1, 0], [0, 0, 1], [H, H, H]], [1, 0, 2, 4, 0, 3]], I: [[[0, 0, 1], [H, H, 0], [H, 0, H], [0, H, H]], [2, 0, 3, 4, 0, 1]], P: [[[H, 0, 0], [0, H, 0], [0, 0, H], [H, H, 0]], [0, 1, 4, 2, 0, 3]] }[g.cen];
    const label = k => k.map(x => (x < -EPS ? '−' : '') + { 0: '0', 0.5: '½', 1: '1', 1.5: '³⁄₂' }[Math.round(Math.abs(x) * 2) / 2]).join('');
    // these points are the same as their opposites, and often have more copies on the zone's surface: take the copies that
    // make the walk shortest, and among those the ones with the fewest minus signs
    const all = Q[0].map(k => { const f = fold(k), L = norm(mv(B, f)), l = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) { const G = [a, b, c], q = add(f, G); if (inRecip(G, cv) && Math.abs(norm(mv(B, q)) - L) < 1e-6 * L) l.push(q); } return l; });
    let best = null; const pick = l => { if (l.length < all.length) { all[l.length].forEach(k => pick(l.concat([k]))); return; } const p = [[0, 0, 0]].concat(l), len = Q[1].slice(1).reduce((t, j, i) => t + norm(mv(B, sub(p[j], p[Q[1][i]]))), 0), sc = len + 1e-5 * len * l.reduce((t, k) => t + minus(k), 0); if (!best || sc < best.sc - 1e-9 * len) best = { sc, l }; };
    pick([]); const pts = [{ name: 'Γ', k: [0, 0, 0] }].concat(best.l.map(k => ({ name: label(k), k })));
    return { points: pts, path: Q[1].map(i => pts[i].name), named: false };
  }
  window.CG = { E3, isInt, inLat, mod1, wkey, rigid, moved, twoStep, turn, opName, dirText, dirHTML, pointName, SCH, kindOf, fingerprint, numberOf, PRIM, primOps, simplest, moves, table, product, closure, subgroups, teams, detect, stabiliser, snap, recip, zone, inRecip, actK, little, star, sticks, plain, pairs, levels, special };
})();
