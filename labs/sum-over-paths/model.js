/* Sum Over Paths: Why Quantum Is Hard to Simulate · the model (global SOP)
   A browser port of the episode's research/derivations/pathsum_model.py, checked against it by dev/check_against_model.py
   (which runs this very file in JavaScriptCore). No drawing here: lab.js draws.

   1. Mach-Zehnder: one photon, two paths; the arrows into each detector and the chance |sum|^2.
   2. Arrow chains: a list of arrows (amplitudes), their total length W and the length of their sum S.
   3. Circuits on up to 8 qubits: the state vector (the sum of every path's arrow), the same circuit with every gate
      replaced by its entrywise size |U| (the total length W_x of the arrows into each output), the number of paths,
      every path into one output (when there are few enough to draw), and an exact sampler that picks a path into
      that output with a chance in proportion to its arrow's length.
   4. The fermion sign problem, exactly: N free particles in a 3D harmonic trap. <sign> = Z_F / Z_B from all-positive
      recursions over the trap's shells (the episode's logZ), and a direct sampler of the bosons' exchange cycles,
      whose average sign is Z_F / Z_B.
   5. Memory: 16 bytes x 2^n.
   Complex numbers are pairs (re, im) or two Float64Arrays. Qubit 0 is the leftmost bit of an output (as in the episode). */
(function (root) {
  'use strict';
  var SQ2 = Math.SQRT1_2, PI = Math.PI;

  /* ---------- a small seeded generator (mulberry32), so a seed gives the same circuit and samples every time ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- 1. Mach-Zehnder: H, then a phase phi on the second arm, then H ---------- */
  function mz(phi) {
    var c = Math.cos(phi), s = Math.sin(phi);
    // into detector 1: 1/2 by the first arm, e^{i phi}/2 by the second; into detector 2: 1/2 and -e^{i phi}/2
    var d1 = [[0.5, 0], [0.5 * c, 0.5 * s]], d2 = [[0.5, 0], [-0.5 * c, -0.5 * s]];
    function chance(p) { var x = p[0][0] + p[1][0], y = p[0][1] + p[1][1]; return x * x + y * y; }
    return { d1: d1, d2: d2, P1: chance(d1), P2: chance(d2), coins: 0.5 };
  }

  /* ---------- 2. arrow chains ---------- */
  // The video's opening chain (Video_chapters/tools/simkit.py: CH_L, and CH_TH = default_rng(39240).uniform(0, 2 pi, 10)).
  var HOOK = {
    L: [1.00, 0.80, 1.15, 0.90, 1.05, 0.75, 1.10, 0.95, 0.85, 1.00],
    TH: [3.9318084975631566, 2.289057570265812, 3.2424413581753875, 4.373377824137836, 5.543741166024524,
         0.5254644764022982, 5.9909836445418065, 0.52870404658833, 2.1987216307321056, 1.4206042063702498]
  };
  function chain(re, im) {          // arrows as two arrays: W, the sum S, and the cumulative lengths for sampling
    var n = re.length, W = 0, sr = 0, si = 0, cum = new Float64Array(n);
    for (var k = 0; k < n; k++) { W += Math.hypot(re[k], im[k]); cum[k] = W; sr += re[k]; si += im[k]; }
    return { re: re, im: im, n: n, W: W, Sr: sr, Si: si, S: Math.hypot(sr, si), cum: cum };
  }
  function hookChain() {
    var n = HOOK.L.length, re = new Float64Array(n), im = new Float64Array(n);
    for (var k = 0; k < n; k++) { re[k] = HOOK.L[k] * Math.cos(HOOK.TH[k]); im[k] = HOOK.L[k] * Math.sin(HOOK.TH[k]); }
    return chain(re, im);
  }
  function pickArrow(ch, u) {       // the arrow whose share of W contains u*W: a chance in proportion to its length
    var t = u * ch.W, lo = 0, hi = ch.n - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (ch.cum[mid] > t) hi = mid; else lo = mid + 1; }
    return lo;
  }

  /* ---------- 3. circuits ---------- */
  // one-qubit gates as [a, b, c, d] for [[a, b], [c, d]], each entry [re, im]
  function e(ph) { return [Math.cos(ph), Math.sin(ph)]; }
  function sc(z, f) { return [z[0] * f, z[1] * f]; }
  var G1 = {
    H:  { m: [[SQ2, 0], [SQ2, 0], [SQ2, 0], [-SQ2, 0]], fork: true, name: 'Hadamard' },
    SX: { m: [[SQ2, 0], [0, -SQ2], [0, -SQ2], [SQ2, 0]], fork: true, name: '√X' },
    SY: { m: [[SQ2, 0], [-SQ2, 0], [SQ2, 0], [SQ2, 0]], fork: true, name: '√Y' },
    SW: { m: [[SQ2, 0], sc(e(PI / 4), -SQ2), sc(e(-PI / 4), SQ2), [SQ2, 0]], fork: true, name: '√W' },
    X:  { m: [[0, 0], [1, 0], [1, 0], [0, 0]], fork: false, name: 'X (flip)' },
    Z:  { m: [[1, 0], [0, 0], [0, 0], [-1, 0]], fork: false, name: 'Z (minus sign on 1)' },
    S:  { m: [[1, 0], [0, 0], [0, 0], [0, 1]], fork: false, name: 'S (quarter turn on 1)' }
  };
  // a gate: { t: 'H' | 'SX' | 'SY' | 'SW' | 'X' | 'Z' | 'S' | 'CZ' | 'CCX', q: [qubits] (CCX: two controls, then the target), col }
  function isFork(g) { return !!(G1[g.t] && G1[g.t].fork); }
  function bitOf(s, q, n) { return (s >> (n - 1 - q)) & 1; }

  // apply a gate to (re, im); mode 'amp' (the gate), 'abs' (entrywise |U|, im ignored) or 'count' (1 where U != 0)
  function applyGate(g, n, re, im, mode) {
    var N = 1 << n, i, j;
    if (G1[g.t]) {
      var m = G1[g.t].m, mask = 1 << (n - 1 - g.q[0]);
      var a = m[0], b = m[1], c = m[2], d = m[3];
      if (mode !== 'amp') {
        var f = mode === 'abs' ? function (z) { return Math.hypot(z[0], z[1]); } : function (z) { return (z[0] !== 0 || z[1] !== 0) ? 1 : 0; };
        var A = f(a), B = f(b), C = f(c), Dd = f(d);
        for (i = 0; i < N; i++) if (!(i & mask)) { j = i | mask; var x = re[i], y = re[j]; re[i] = A * x + B * y; re[j] = C * x + Dd * y; }
        return;
      }
      for (i = 0; i < N; i++) if (!(i & mask)) {
        j = i | mask;
        var xr = re[i], xi = im[i], yr = re[j], yi = im[j];
        re[i] = a[0] * xr - a[1] * xi + b[0] * yr - b[1] * yi; im[i] = a[0] * xi + a[1] * xr + b[0] * yi + b[1] * yr;
        re[j] = c[0] * xr - c[1] * xi + d[0] * yr - d[1] * yi; im[j] = c[0] * xi + c[1] * xr + d[0] * yi + d[1] * yr;
      }
      return;
    }
    if (g.t === 'CZ') {                              // |CZ| = the identity: it turns arrows, never forks
      if (mode !== 'amp') return;
      var m1 = 1 << (n - 1 - g.q[0]), m2 = 1 << (n - 1 - g.q[1]);
      for (i = 0; i < N; i++) if ((i & m1) && (i & m2)) { re[i] = -re[i]; im[i] = -im[i]; }
      return;
    }
    if (g.t === 'CCX') {                             // Toffoli: flips the target when both controls are 1; never forks
      var c1 = 1 << (n - 1 - g.q[0]), c2 = 1 << (n - 1 - g.q[1]), tg = 1 << (n - 1 - g.q[2]);
      for (i = 0; i < N; i++) if ((i & c1) && (i & c2) && !(i & tg)) {
        j = i | tg;
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        if (mode === 'amp') { var ti = im[i]; im[i] = im[j]; im[j] = ti; }
      }
      return;
    }
    throw new Error('unknown gate ' + g.t);
  }
  function order(circ) {                             // gates in time order: by column, then as listed
    return circ.gates.map(function (g, k) { return [g.col == null ? k : g.col, k, g]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (r) { return r[2]; });
  }
  function simulate(circ) {
    var n = circ.n, N = 1 << n, gs = order(circ);
    var re = new Float64Array(N), im = new Float64Array(N), om = new Float64Array(N), ct = new Float64Array(N);
    re[0] = 1; om[0] = 1; ct[0] = 1;
    var layers = [Float64Array.from(om)];
    for (var k = 0; k < gs.length; k++) {
      applyGate(gs[k], n, re, im, 'amp');
      applyGate(gs[k], n, om, null, 'abs');
      applyGate(gs[k], n, ct, null, 'count');
      layers.push(Float64Array.from(om));
    }
    var forks = 0; gs.forEach(function (g) { if (isFork(g)) forks++; });
    return { n: n, N: N, gates: gs, re: re, im: im, W: om, count: ct, layers: layers, forks: forks };
  }
  // the moves a path can make through gate g from state s: [next state, factor re, factor im]
  function steps(g, n, s) {
    if (G1[g.t]) {
      var q = g.q[0], mask = 1 << (n - 1 - q), b = (s & mask) ? 1 : 0, m = G1[g.t].m, out = [];
      for (var o = 0; o < 2; o++) {
        var z = m[o * 2 + b];
        if (z[0] !== 0 || z[1] !== 0) out.push([o ? (s | mask) : (s & ~mask), z[0], z[1]]);
      }
      return out;
    }
    if (g.t === 'CZ') { var neg = bitOf(s, g.q[0], n) && bitOf(s, g.q[1], n); return [[s, neg ? -1 : 1, 0]]; }
    if (g.t === 'CCX') { var fl = bitOf(s, g.q[0], n) && bitOf(s, g.q[1], n); return [[fl ? s ^ (1 << (n - 1 - g.q[2])) : s, 1, 0]]; }
    throw new Error('unknown gate ' + g.t);
  }
  // every path into output x, in time order of its choices (a fork's 0 before its 1); null if there are more than max
  function paths(sim, x, max) {
    if (sim.count[x] > max) return null;
    var n = sim.n, gs = sim.gates, G = gs.length, N = sim.N, reach = new Array(G + 1), s, k;
    reach[G] = new Uint8Array(N); reach[G][x] = 1;
    for (k = G - 1; k >= 0; k--) {
      reach[k] = new Uint8Array(N);
      for (s = 0; s < N; s++) {
        var st = steps(gs[k], n, s);
        for (var j = 0; j < st.length; j++) if (reach[k + 1][st[j][0]]) { reach[k][s] = 1; break; }
      }
    }
    var re = [], im = [], tr = [];
    if (!reach[0][0]) return chain(new Float64Array(0), new Float64Array(0));
    var stack = [[0, 0, 1, 0, []]];
    while (stack.length) {
      var top = stack.pop(), gk = top[0], sk = top[1], ar = top[2], ai = top[3];
      if (gk === G) { re.push(ar); im.push(ai); tr.push(top[4]); continue; }
      var mv = steps(gs[gk], n, sk);
      for (var m = mv.length - 1; m >= 0; m--) {
        var s2 = mv[m][0];
        if (!reach[gk + 1][s2]) continue;
        var fr = mv[m][1], fi = mv[m][2];
        stack.push([gk + 1, s2, ar * fr - ai * fi, ar * fi + ai * fr, isFork(gs[gk]) ? top[4].concat([s2]) : top[4]]);
      }
    }
    var ch = chain(Float64Array.from(re), Float64Array.from(im));
    ch.trace = tr;                                   // the states after each fork, for each path
    return ch;
  }
  // pick one path into output x with a chance |A_path| / W_x (exact, no enumeration): walk backwards from x, choosing each
  // earlier state in proportion to |U| times the total length of the arrows that reach it. Returns the path's arrow.
  function samplePath(sim, x, u) {
    var n = sim.n, gs = sim.gates, s = x, ar = 1, ai = 0, p = 1;
    for (var k = gs.length; k >= 1; k--) {
      var g = gs[k - 1], prev = sim.layers[k - 1];
      if (!(sim.layers[k][s] > 0)) return null;      // no path reaches this state
      if (G1[g.t]) {
        var q = g.q[0], mask = 1 << (n - 1 - q), bo = (s & mask) ? 1 : 0, m = G1[g.t].m;
        var s0 = s & ~mask, s1 = s | mask, z0 = m[bo * 2], z1 = m[bo * 2 + 1];
        var w0 = Math.hypot(z0[0], z0[1]) * prev[s0], w1 = Math.hypot(z1[0], z1[1]) * prev[s1];
        var pick1 = u() * (w0 + w1) >= w0, z = pick1 ? z1 : z0;
        p *= (pick1 ? w1 : w0) / (w0 + w1);
        s = pick1 ? s1 : s0;
        var nr = ar * z[0] - ai * z[1]; ai = ar * z[1] + ai * z[0]; ar = nr;
      } else if (g.t === 'CZ') {
        if (bitOf(s, g.q[0], n) && bitOf(s, g.q[1], n)) { ar = -ar; ai = -ai; }
      } else if (g.t === 'CCX') {
        if (bitOf(s, g.q[0], n) && bitOf(s, g.q[1], n)) s ^= 1 << (n - 1 - g.q[2]);
      }
    }
    return { re: ar, im: ai, p: p };
  }

  // circuits from the episode
  function randomCircuit(n, depth, seed) {     // pathsum_model.py section 4: each layer a random sqrt(X/Y/W) on every qubit, then CZ on alternating pairs
    var r = rng(seed), gates = [], names = ['SX', 'SY', 'SW'];
    for (var d = 0; d < depth; d++) {
      for (var q = 0; q < n; q++) gates.push({ t: names[Math.min(2, Math.floor(r() * 3))], q: [q], col: 2 * d });
      for (var a = d % 2; a + 1 < n; a += 2) gates.push({ t: 'CZ', q: [a, a + 1], col: 2 * d + 1 });
    }
    return { n: n, gates: gates };
  }
  function lectureCircuit() {                  // lecture_data.py: H1 H2 H3 Toffoli(1,2->3) H1 H3 Toffoli(1,2->3) H1
    return { n: 3, gates: [{ t: 'H', q: [0], col: 0 }, { t: 'H', q: [1], col: 0 }, { t: 'H', q: [2], col: 0 }, { t: 'CCX', q: [0, 1, 2], col: 1 },
      { t: 'H', q: [0], col: 2 }, { t: 'H', q: [2], col: 2 }, { t: 'CCX', q: [0, 1, 2], col: 3 }, { t: 'H', q: [0], col: 4 }] };
  }
  function sandwich(n) {                       // pathsum_model.py section 2: H on every qubit, twice
    var gates = [];
    for (var c = 0; c < 2; c++) for (var q = 0; q < n; q++) gates.push({ t: 'H', q: [q], col: c });
    return { n: n, gates: gates };
  }

  /* ---------- 4. the fermion sign problem: N free particles in a 3D isotropic trap, hbar omega = 1 ---------- */
  var NMAX_SHELL = 60;                          // shells kept, as in pathsum_model.py
  function lse(a, b) { if (a === -Infinity) return b; if (b === -Infinity) return a; var m = Math.max(a, b); return m + Math.log(Math.exp(a - m) + Math.exp(b - m)); }
  // log Z_m for m = 0..Nmax (energies k + 3/2): shell k (degeneracy g) multiplies the generating function by (1 + y t)^g for
  // fermions or (1 - y t)^-g for bosons, y = exp(-beta k). All coefficients are positive, so it is done in logs with no cancellation.
  function logZ(Nmax, beta, fermi) {
    var L = new Float64Array(Nmax + 1).fill(-Infinity), lc = new Float64Array(Nmax + 1), next = new Float64Array(Nmax + 1);
    L[0] = 0;
    for (var k = 0; k <= NMAX_SHELL; k++) {
      var g = (k + 1) * (k + 2) / 2, ly = -beta * k, m;
      lc[0] = 0;
      for (m = 1; m <= Nmax; m++) {
        if (fermi) lc[m] = m <= g ? lc[m - 1] + Math.log((g - m + 1) / m) : -Infinity;   // log C(g, m)
        else lc[m] = lc[m - 1] + Math.log((g + m - 1) / m);                                // log C(g + m - 1, m)
      }
      for (m = 0; m <= Nmax; m++) {
        var top = -Infinity, i;
        for (i = 0; i <= m; i++) { var v = L[m - i] + lc[i] + i * ly; if (v > top) top = v; }
        if (top === -Infinity) { next[m] = -Infinity; continue; }
        var sum = 0;
        for (i = 0; i <= m; i++) sum += Math.exp(L[m - i] + lc[i] + i * ly - top);
        next[m] = top + Math.log(sum);
      }
      L.set(next);
    }
    for (var j = 0; j <= Nmax; j++) L[j] -= j * beta * 1.5;
    return L;
  }
  // log <sign> = log Z_F - log Z_B, for N = 0..Nmax
  function logSign(Nmax, beta) {
    var F = logZ(Nmax, beta, true), B = logZ(Nmax, beta, false), out = new Float64Array(Nmax + 1);
    for (var m = 0; m <= Nmax; m++) out[m] = F[m] - B[m];
    return { ls: out, F: F, B: B };
  }
  // The bosons' exchange cycles. Integrating the paths exactly leaves a weight on each permutation: the product over its
  // cycles of z(k beta), the one-particle partition function at k times beta, k the cycle's length. Bosons count every
  // permutation with + ; fermions with the sign (-1)^(k-1) per cycle. So the bosons' sampler, carrying the sign, averages
  // Z_F / Z_B. The cycle holding particle 1 has length k with chance z(k beta) Z_B(m - k) / (m Z_B(m)).
  function cycles(Nmax, beta) {
    var lz = new Float64Array(Nmax + 1), lZ = new Float64Array(Nmax + 1), k, m;
    for (k = 1; k <= Nmax; k++) {               // z(k beta) over the same 61 shells as logZ
      var acc = -Infinity;
      for (var s = 0; s <= NMAX_SHELL; s++) acc = lse(acc, Math.log((s + 1) * (s + 2) / 2) - k * beta * (s + 1.5));
      lz[k] = acc;
    }
    lZ[0] = 0;
    for (m = 1; m <= Nmax; m++) { var a = -Infinity; for (k = 1; k <= m; k++) a = lse(a, lz[k] + lZ[m - k]); lZ[m] = a - Math.log(m); }
    var cum = [];                                // cum[m][k-1]: the chance that the cycle has length <= k, for m particles
    for (m = 1; m <= Nmax; m++) {
      var row = new Float64Array(m), t = 0;
      for (k = 1; k <= m; k++) { t += Math.exp(lz[k] + lZ[m - k] - lZ[m] - Math.log(m)); row[k - 1] = t; }
      cum[m] = row;
    }
    function sample(N, u) {                      // the cycle lengths of one sampled permutation of N bosons, and its sign
      var out = [], sign = 1, left = N;
      while (left > 0) {
        var row = cum[left], v = u() * row[left - 1], kk = 0;
        while (kk < left - 1 && row[kk] <= v) kk++;
        out.push(kk + 1);
        if ((kk + 1) % 2 === 0) sign = -sign;
        left -= kk + 1;
      }
      return { cycles: out, sign: sign };
    }
    function chance(m, k) { return Math.exp(lz[k] + lZ[m - k] - lZ[m] - Math.log(m)); }
    return { lz: lz, lZ: lZ, sample: sample, chance: chance };
  }

  /* ---------- 5. memory ---------- */
  function memoryBytes(n) { return 16 * Math.pow(2, n); }

  root.SOP = {
    rng: rng, mz: mz, HOOK: HOOK, chain: chain, hookChain: hookChain, pickArrow: pickArrow,
    G1: G1, isFork: isFork, simulate: simulate, paths: paths, samplePath: samplePath, steps: steps,
    randomCircuit: randomCircuit, lectureCircuit: lectureCircuit, sandwich: sandwich, order: order,
    NMAX_SHELL: NMAX_SHELL, logZ: logZ, logSign: logSign, cycles: cycles, memoryBytes: memoryBytes
  };
})(typeof window !== 'undefined' ? window : this);
