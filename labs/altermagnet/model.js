/* Altermagnets: Spin-Split Bands · the model
   The episode's two-knob model, ported line for line from the Python in research/derivations:
     am_three_cases.py     the bands (closed form) and the three magnets as settings of two knobs
     am_symmetry_check.py  which spin-group operations survive, and the split's harmonics
     am_splitter_model.py  the spin splitter (Boltzmann transport, constant relaxation time)
     am_tmr_overlap.py     tunnelling magnetoresistance from the overlap of the two spins' Fermi surfaces
   No DOM in this file: the check script runs it in JavaScriptCore against the Python.

   Square lattice, lattice constant 1. Magnetic atoms A at (0,0) and B at (1/2,1/2). For each spin s = +1 (up) or -1 (down):
     H_s(k) = eps0(k) - s J_F + t1(k) tau_x + (td(k) - s J_N) tau_z
     eps0 = -2 tbar (cos kx + cos ky),  td = -delta (cos kx - cos ky),  t1 = -4 t cos(kx/2) cos(ky/2)
     J_F = J (mA + mB)/2,  J_N = J (mA - mB)/2
     E_s,+-(k) = eps0 - s J_F +- sqrt(t1^2 + (td - s J_N)^2)                                                      */
var AM = (function () {
  'use strict';
  var PI = Math.PI, TAU = 2 * Math.PI;
  var BASE = { t: 1, tbar: 0.4, J: 1, mA: 1, mB: -1, delta: 0.4 };
  var PRESETS = { FM: { mB: 1, delta: 0.4 }, AFM: { mB: -1, delta: 0 }, AM: { mB: -1, delta: 0.4 } };

  function full(P) {
    var o = {}, k;
    for (k in BASE) o[k] = BASE[k];
    if (P) for (k in P) o[k] = P[k];
    return o;
  }

  /* ---------- bands ---------- */
  function bands(kx, ky, s, P) {
    var e0 = -2 * P.tbar * (Math.cos(kx) + Math.cos(ky));
    var td = -P.delta * (Math.cos(kx) - Math.cos(ky));
    var t1 = -4 * P.t * Math.cos(kx / 2) * Math.cos(ky / 2);
    var JF = P.J * (P.mA + P.mB) / 2, JN = P.J * (P.mA - P.mB) / 2;
    var q = td - s * JN, r = Math.sqrt(t1 * t1 + q * q);
    return [e0 - s * JF - r, e0 - s * JF + r];
  }

  /* the band path G-X-M-G-Y-M, as am_three_cases.path(n) */
  function path(n) {
    n = n || 160;
    var pts = [[0, 0], [PI, 0], [PI, PI], [0, 0], [0, PI], [PI, PI]];
    var X = [], Y = [], ticks = [0];
    for (var a = 0; a < pts.length - 1; a++) {
      var x0 = pts[a][0], y0 = pts[a][1], x1 = pts[a + 1][0], y1 = pts[a + 1][1];
      var L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(2, Math.floor(n * L / PI));
      for (var i = 0; i < m; i++) { var s = i / m; X.push(x0 + (x1 - x0) * s); Y.push(y0 + (y1 - y0) * s); }
      ticks.push(ticks[ticks.length - 1] + L);
    }
    X.push(pts[pts.length - 1][0]); Y.push(pts[pts.length - 1][1]);
    var d = [0];
    for (i = 1; i < X.length; i++) d.push(d[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]));
    return { kx: X, ky: Y, d: d, ticks: ticks, labels: ['Γ', 'X', 'M', 'Γ', 'Y', 'M'] };
  }

  /* ---------- grids over the zone ----------
     mode 'end':  n points from -pi to pi, both ends (numpy linspace(-pi, pi, n))
     mode 'open': -pi + i 2pi/n            (linspace(-pi, pi, n, endpoint=False))
     mode 'mid':  -pi + (i + 1/2) 2pi/n    (linspace(-pi, pi, n, endpoint=False) + pi/n) */
  function Grid(n, mode) {
    this.n = n; this.mode = mode;
    var k = new Float64Array(n), c = new Float64Array(n), sn = new Float64Array(n), ch = new Float64Array(n), sh = new Float64Array(n);
    var step = TAU / (mode === 'end' ? n - 1 : n);                 // the same arithmetic as numpy.linspace
    for (var i = 0; i < n; i++) {
      var x = i * step + -PI;
      if (mode === 'mid') x = x + PI / n;
      if (mode === 'end' && i === n - 1) x = PI;
      k[i] = x; c[i] = Math.cos(x); sn[i] = Math.sin(x); ch[i] = Math.cos(x / 2); sh[i] = Math.sin(x / 2);
    }
    this.k = k; this.c = c; this.s = sn; this.ch = ch; this.sh = sh;
  }

  /* the four bands on a grid, index j*n + i (i along kx, j along ky). out = {lu, hu, ld, hd} (reused if given) */
  function gridBands(P, G, out) {
    var n = G.n, N = n * n;
    if (!out || out.lu.length !== N) out = { lu: new Float64Array(N), hu: new Float64Array(N), ld: new Float64Array(N), hd: new Float64Array(N) };
    var JF = P.J * (P.mA + P.mB) / 2, JN = P.J * (P.mA - P.mB) / 2;
    for (var j = 0; j < n; j++) {
      var cy = G.c[j], hy = G.ch[j];
      for (var i = 0; i < n; i++) {
        var cx = G.c[i], p = j * n + i;
        var e0 = -2 * P.tbar * (cx + cy), td = -P.delta * (cx - cy), t1 = -4 * P.t * G.ch[i] * hy, t2 = t1 * t1;
        var qu = td - JN, qd = td + JN;
        var ru = Math.sqrt(t2 + qu * qu), rd = Math.sqrt(t2 + qd * qd);
        out.lu[p] = e0 - JF - ru; out.hu[p] = e0 - JF + ru;
        out.ld[p] = e0 + JF - rd; out.hd[p] = e0 + JF + rd;
      }
    }
    return out;
  }

  /* electrons per cell for each spin below the Fermi level EF (T = 0; each band holds one electron per spin per cell) */
  function counts(P, EF, G, B) {
    B = gridBands(P, G, B);
    var nu = 0, nd = 0, N = G.n * G.n;
    for (var p = 0; p < N; p++) {
      if (B.lu[p] < EF) nu++;
      if (B.hu[p] < EF) nu++;
      if (B.ld[p] < EF) nd++;
      if (B.hd[p] < EF) nd++;
    }
    return { up: nu / N, dn: nd / N };
  }

  /* the split of the lower (band 0) or upper (band 1) band on its lowest harmonics, as am_symmetry_check.py:
     s (1), d_x2-y2 (cos kx - cos ky), d_xy (sin kx sin ky); plus its largest size */
  function harmonics(P, G, band, B) {
    B = gridBands(P, G, B);
    var n = G.n, N = n * n, a = band ? B.hu : B.lu, b = band ? B.hd : B.ld;
    var cs = 0, cd = 0, dd = 0, cx = 0, xx = 0, mx = 0;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var p = j * n + i, dE = a[p] - b[p], d2 = G.c[i] - G.c[j], dxy = G.s[i] * G.s[j];
      cs += dE; cd += dE * d2; dd += d2 * d2; cx += dE * dxy; xx += dxy * dxy;
      if (Math.abs(dE) > mx) mx = Math.abs(dE);
    }
    return { s: cs / N, d: cd / dd, dxy: cx / xx, max: mx };
  }

  /* ---------- the magnet map ---------- */
  function kind(P, tol) {
    tol = tol || 1e-9;
    if (Math.abs(P.mB + 1) < tol) return Math.abs(P.delta) < tol ? 'AFM' : 'AM';
    if (P.mB > -tol) return 'FM';          // moments parallel (or B without a moment): a ferromagnet
    return 'FiM';                          // -1 < mB < 0: antiparallel, unequal moments
  }

  /* ---------- spin-group symmetry (am_symmetry_check.py) ----------
     A space operation r -> R r + tau, R one of the 8 square point operations about an A site, tau = 0 or (1/2, 1/2);
     with the spin kept (spin = +1, [E||g]) or flipped (spin = -1, [C2||g]). */
  var POINT = {
    'E': [[1, 0], [0, 1]], 'C4': [[0, -1], [1, 0]], 'C2': [[-1, 0], [0, -1]], 'C4^3': [[0, 1], [-1, 0]],
    'Mx': [[-1, 0], [0, 1]], 'My': [[1, 0], [0, -1]], 'Md': [[0, 1], [1, 0]], "Md'": [[0, -1], [-1, 0]]
  };
  var OPS = [
    ['E', 0, 'identity'], ['C4', 0, 'C4 about an atom'], ['C2', 0, 'C2 about an atom'], ['C4^3', 0, 'C4^-1 about an atom'],
    ['Mx', 0, 'mirror x->-x through atoms'], ['My', 0, 'mirror y->-y through atoms'],
    ['Md', 0, 'diagonal mirror through atoms'], ["Md'", 0, 'anti-diagonal mirror through atoms'],
    ['E', 1, 'half shift t=(1/2,1/2)'], ['C4', 1, 'C4 about an empty edge centre'], ['C2', 1, 'inversion about a bond centre'],
    ['C4^3', 1, 'C4^-1 about an empty edge centre'], ['Mx', 1, 'glide x->-x, +1/2 y'], ['My', 1, 'glide y->-y, +1/2 x'],
    ['Md', 1, 'diagonal glide'], ["Md'", 1, 'anti-diagonal mirror between atoms']
  ].map(function (o) { return { R: POINT[o[0]], key: o[0], shift: o[1], name: o[2] }; });
  var NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];

  function isInt(x) { return Math.abs(x - Math.round(x)) < 1e-12; }
  function sub(p) {
    if (isInt(p[0]) && isInt(p[1])) return 'A';
    if (isInt(p[0] - 0.5) && isInt(p[1] - 0.5)) return 'B';
    return null;
  }
  function hop(s, d, P) {
    var ta = P.tbar + P.delta / 2, tb = P.tbar - P.delta / 2;
    if (Math.abs(Math.abs(d[0]) - 0.5) < 1e-12) return P.t;                 // A-B
    var alongX = Math.abs(d[1]) < 1e-12;
    return s === 'A' ? (alongX ? ta : tb) : (alongX ? tb : ta);
  }
  function apply(R, v) { return [R[0][0] * v[0] + R[0][1] * v[1], R[1][0] * v[0] + R[1][1] * v[1]]; }

  /* is [spin || op] a symmetry of the crystal with knobs P? Also says which part fails: the moments or the hops (the cages) */
  function testOp(op, spin, P, tol) {
    tol = tol || 1e-9;
    var tau = op.shift ? [0.5, 0.5] : [0, 0], m = { A: P.mA, B: P.mB }, momentsOK = true, hopsOK = true;
    var starts = [[0, 0], [0.5, 0.5]];
    for (var a = 0; a < 2; a++) {
      var r = starts[a], Rr = apply(op.R, r), gr = [Rr[0] + tau[0], Rr[1] + tau[1]];
      var s0 = sub(r), s1 = sub(gr);
      if (Math.abs(m[s1] - spin * m[s0]) > tol) momentsOK = false;
      for (var b = 0; b < NEIGH.length; b++) {
        if (Math.abs(hop(s1, apply(op.R, NEIGH[b]), P) - hop(s0, NEIGH[b], P)) > tol) hopsOK = false;
      }
    }
    return { ok: momentsOK && hopsOK, moments: momentsOK, hops: hopsOK };
  }

  function symmetries(P) {
    return OPS.map(function (op) { return { op: op, keep: testOp(op, 1, P).ok, flip: testOp(op, -1, P).ok }; });
  }

  /* the band relation E_{spin s}(R k) = E_s(k): its worst failure over a fixed set of k points */
  var KS = (function () {
    var out = [], x = 0.1234567;
    for (var i = 0; i < 48; i++) { x = (x * 9301 + 0.49297) % 1; var a = -PI + TAU * x; x = (x * 9301 + 0.49297) % 1; out.push([a, -PI + TAU * x]); }
    return out;
  })();
  function bandRelation(op, spin, P) {
    var worst = 0;
    for (var i = 0; i < KS.length; i++) {
      var k = KS[i], Rk = apply(op.R, k);
      for (var s = -1; s <= 1; s += 2) {
        var e1 = bands(Rk[0], Rk[1], spin * s, P), e0 = bands(k[0], k[1], s, P);
        worst = Math.max(worst, Math.abs(e1[0] - e0[0]), Math.abs(e1[1] - e0[1]));
      }
    }
    return worst;
  }

  /* ---------- the spin splitter (am_splitter_model.py) ----------
     sigma^s_ij ∝ sum_k v_i v_j delta(E_s(k) - EF), delta broadened to a Gaussian of width W; both bands; mid grid of N x N.
     Velocities are the exact derivatives of the closed form. Units e^2 tau / hbar^2 per cell (illustrative), as the Python. */
  function velocity(kx, ky, s, band, P) {
    var cx = Math.cos(kx), cy = Math.cos(ky), sx = Math.sin(kx), sy = Math.sin(ky);
    var hx = Math.cos(kx / 2), hy = Math.cos(ky / 2), gx = Math.sin(kx / 2), gy = Math.sin(ky / 2);
    var JN = P.J * (P.mA - P.mB) / 2;
    var td = -P.delta * (cx - cy), t1 = -4 * P.t * hx * hy, q = td - s * JN, r = Math.sqrt(t1 * t1 + q * q);
    var t1x = 2 * P.t * gx * hy, t1y = 2 * P.t * hx * gy, tdx = P.delta * sx, tdy = -P.delta * sy;
    var sg = band ? 1 : -1, ir = r > 1e-300 ? 1 / r : 0;
    return [2 * P.tbar * sx + sg * (t1 * t1x + q * tdx) * ir, 2 * P.tbar * sy + sg * (t1 * t1y + q * tdy) * ir];
  }

  function sigma(P, EF, N, W) {
    var G = new Grid(N, 'mid'), JF = P.J * (P.mA + P.mB) / 2, JN = P.J * (P.mA - P.mB) / 2;
    var cut = 8 * W, norm = 1 / (W * Math.sqrt(TAU)), i2w = 1 / (2 * W * W);
    var S = { up: [0, 0, 0, 0], dn: [0, 0, 0, 0] };            // xx, xy, yx, yy
    for (var j = 0; j < N; j++) {
      var cy = G.c[j], sy = G.s[j], hy = G.ch[j], gy = G.sh[j];
      for (var i = 0; i < N; i++) {
        var cx = G.c[i], sx = G.s[i], hx = G.ch[i], gx = G.sh[i];
        var e0 = -2 * P.tbar * (cx + cy), td = -P.delta * (cx - cy), t1 = -4 * P.t * hx * hy;
        for (var s = 1; s >= -1; s -= 2) {
          var q = td - s * JN, r = Math.sqrt(t1 * t1 + q * q), c0 = e0 - s * JF;
          for (var band = 0; band < 2; band++) {
            var E = band ? c0 + r : c0 - r, x = E - EF;
            if (x > cut || x < -cut) continue;
            var d = Math.exp(-x * x * i2w) * norm, sg = band ? 1 : -1, ir = r > 1e-300 ? 1 / r : 0;
            var vx = 2 * P.tbar * sx + sg * (t1 * (2 * P.t * gx * hy) + q * (P.delta * sx)) * ir;
            var vy = 2 * P.tbar * sy + sg * (t1 * (2 * P.t * hx * gy) + q * (-P.delta * sy)) * ir;
            var T = s > 0 ? S.up : S.dn;
            T[0] += d * vx * vx; T[1] += d * vx * vy; T[3] += d * vy * vy;
          }
        }
      }
    }
    var NN = N * N;
    ['up', 'dn'].forEach(function (k) { var T = S[k]; T[0] /= NN; T[1] /= NN; T[3] /= NN; T[2] = T[1]; });
    return S;
  }

  /* currents for a push (electric field) at angle phi: each spin's current j_s = sigma^s . e */
  function currents(S, phi) {
    var ex = Math.cos(phi), ey = Math.sin(phi), nx = -ey, ny = ex;
    var ju = [S.up[0] * ex + S.up[1] * ey, S.up[2] * ex + S.up[3] * ey];
    var jd = [S.dn[0] * ex + S.dn[1] * ey, S.dn[2] * ex + S.dn[3] * ey];
    var jc = [ju[0] + jd[0], ju[1] + jd[1]], js = [ju[0] - jd[0], ju[1] - jd[1]];
    return {
      up: ju, dn: jd, charge: jc[0] * ex + jc[1] * ey, chargeSide: jc[0] * nx + jc[1] * ny,
      spinAlong: js[0] * ex + js[1] * ey, spinSide: js[0] * nx + js[1] * ny,
      angUp: Math.atan2(ju[1], ju[0]), angDn: Math.atan2(jd[1], jd[0])
    };
  }

  /* ---------- the junction (am_tmr_overlap.py) ----------
     Layered electrodes: eps0 -> eps0 - 2 tz cos kz. Spectral weight at EF projected on the junction plane,
       A_s(k) = int dkz/2pi sum_n (eta/pi) / ((EF - E_s,n(k) + 2 tz cos kz)^2 + eta^2).
     The Python sums 256 values of kz; here the kz integral is done exactly:
       int dtheta/2pi 1/(z + b cos theta) = 1/sqrt((z - b)(z + b)),  z = EF - E + i eta,  b = 2 tz,
     so A_s = sum_n -(1/pi) Im[1/sqrt((z - b)(z + b))]  (principal square roots). Grid: 'open', n x n. */
  function csqrt(re, im) {
    var r = Math.hypot(re, im), a = Math.sqrt(Math.max(0, (r + re) / 2)), b = Math.sqrt(Math.max(0, (r - re) / 2));
    return [a, im < 0 ? -b : b];
  }
  function lorentzKz(x, eta, b) {           // -(1/pi) Im 1/(sqrt(z - b) sqrt(z + b)), z = x + i eta
    var p = csqrt(x - b, eta), q = csqrt(x + b, eta);
    var sr = p[0] * q[0] - p[1] * q[1], si = p[0] * q[1] + p[1] * q[0];
    return si / (PI * (sr * sr + si * si));
  }
  function projected(P, EF, eta, tz, n, G, B) {
    G = G && G.n === n ? G : new Grid(n, 'open');
    B = gridBands(P, G, B);
    var N = n * n, b = 2 * tz, Au = new Float64Array(N), Ad = new Float64Array(N);
    for (var p = 0; p < N; p++) {
      Au[p] = lorentzKz(EF - B.lu[p], eta, b) + lorentzKz(EF - B.hu[p], eta, b);
      Ad[p] = lorentzKz(EF - B.ld[p], eta, b) + lorentzKz(EF - B.hd[p], eta, b);
    }
    return { up: Au, dn: Ad, n: n, grid: G, bands: B };
  }
  function junction(A) {
    var gp = 0, gap = 0, N = A.up.length;
    for (var p = 0; p < N; p++) { var u = A.up[p], d = A.dn[p]; gp += u * u + d * d; gap += 2 * u * d; }
    gp /= N; gap /= N;
    return { GP: gp, GAP: gap, TMR: gap > 0 ? gp / gap - 1 : Infinity };
  }

  return {
    BASE: BASE, PRESETS: PRESETS, full: full, bands: bands, path: path, Grid: Grid, gridBands: gridBands, counts: counts,
    harmonics: harmonics, kind: kind, POINT: POINT, OPS: OPS, testOp: testOp, symmetries: symmetries, bandRelation: bandRelation,
    apply: apply, velocity: velocity, sigma: sigma, currents: currents, projected: projected, junction: junction, lorentzKz: lorentzKz
  };
})();
if (typeof window !== 'undefined') window.AM = AM;
