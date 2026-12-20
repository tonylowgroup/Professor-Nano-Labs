/* Pairs in a Flat Band · the model (window.FB)
   The lecture's made-up chain: two orbitals a, b per cell, a hop t inside the cell and hops t' to the next cell,
     H(k) = d(k)·σ,   d(k) = (t, 2t' sin k, −2t' cos k),   E = ±|d| = ±√(t² + 4t'²)   (both bands flat),
   with the flat band's quantum metric g = t'²/(t² + 4t'²), the same at every k.
   Two electrons, spin up and spin down, attract with −U when they sit on the same orbital of the same cell.
   Everything here is exact for that model:
     - one electron: since h² = |d|², e^{−iht} = cos(|d|t) − i sin(|d|t) h/|d| (it only breathes);
     - the pair's band: bound states of two electrons with total momentum K, both bands kept, from det[1 + U χ(K,E)] = 0;
     - the pair's walk: the two-electron wave on a ring of N cells, propagated by a Chebyshev expansion of e^{−iHΔt}.
   The "dimer" chain (each a bonded only to a b in the next cell) has the same bands and the same naive metric, but its
   pairs cannot move: the metric that counts is the one left after sliding the orbitals (the minimal metric).
   Units: energies in units of a fixed energy ε (t, t', U are given in ε), time in ħ/ε, lengths in cells. */
(function () {
  'use strict';
  var PI = Math.PI, TAU = 2 * PI;

  /* ---------- the chain ---------- */
  function dlen(P) { return Math.sqrt(P.t * P.t + 4 * P.tp * P.tp); }
  function metric(P) { var D2 = P.t * P.t + 4 * P.tp * P.tp; return D2 > 0 ? P.tp * P.tp / D2 : 0; }
  function dvec(k, P) { return [P.t, 2 * P.tp * Math.sin(k), -2 * P.tp * Math.cos(k)]; }
  // the dimer chain with the same gap and the same naive metric: u(k) = (1, λ e^{−ik})/√(1+λ²), H = |d| (1 − 2|u><u|)
  function lamOf(g) { if (!(g > 1e-14)) return 0; var s = Math.sqrt(g); return (1 - Math.sqrt(Math.max(0, 1 - 4 * g))) / (2 * s); }

  // H(k) as a 2×2 Hermitian matrix [[h00, h01],[conj(h01), h11]]: returns {a: h00 (real), c: h11 (real), br, bi} (h01 = br + i bi)
  function hk(k, P) {
    if (P.model === 'dimer') {
      var D = dlen(P), lam = lamOf(metric(P)), n = 1 + lam * lam;
      // P_ab = u_a conj(u_b) = λ e^{+ik}/n  ->  H_ab = −2|d| λ e^{ik}/n
      return { a: D * (1 - 2 / n), c: D * (1 - 2 * lam * lam / n), br: -2 * D * lam * Math.cos(k) / n, bi: -2 * D * lam * Math.sin(k) / n };
    }
    var d = dvec(k, P);
    return { a: d[2], c: -d[2], br: d[0], bi: -d[1] };       // d·σ = [[dz, dx − i dy],[dx + i dy, −dz]]
  }
  // the eigenvector of a 2×2 Hermitian matrix for eigenvalue lam: [re0, im0, re1, im1], normalised
  function evec(h, lam) {
    // (h00 − λ) v0 + h01 v1 = 0  ->  v = (h01, λ − h00);   conj(h01) v0 + (h11 − λ) v1 = 0  ->  v = (λ − h11, conj(h01))
    var v1 = [h.br, h.bi, lam - h.a, 0], v2 = [lam - h.c, 0, h.br, -h.bi];
    var n1 = v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2], n2 = v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2] + v2[3] * v2[3];
    var v = n1 >= n2 ? v1 : v2, n = Math.sqrt(Math.max(n1, n2));
    if (!(n > 1e-300)) return [1, 0, 0, 0];
    return [v[0] / n, v[1] / n, v[2] / n, v[3] / n];
  }
  function bands(k, P) {
    var h = hk(k, P), m = (h.a + h.c) / 2, r = Math.sqrt((h.a - h.c) * (h.a - h.c) / 4 + h.br * h.br + h.bi * h.bi);
    return { lo: m - r, hi: m + r, vlo: evec(h, m - r), vhi: evec(h, m + r) };
  }
  // the flat band's shape as an arrow on the sphere: n = <u|σ|u>, n_z = +1 all on a, −1 all on b
  function shape(k, P) {
    var v = bands(k, P).vlo;
    var re = v[0] * v[2] + v[1] * v[3], im = v[0] * v[3] - v[1] * v[2];       // conj(u_a) u_b
    return [2 * re, 2 * im, v[0] * v[0] + v[1] * v[1] - v[2] * v[2] - v[3] * v[3]];
  }
  function overlap2(k1, k2, P) {                                                    // |<u_k1|u_k2>|² of the flat band
    var a = bands(k1, P).vlo, b = bands(k2, P).vlo;
    var re = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], im = a[0] * b[1] - a[1] * b[0] + a[2] * b[3] - a[3] * b[2];
    return re * re + im * im;
  }
  // the metric the usual formula gives with u_b -> u_b e^{ik delta}. With psi_{j,alpha} = e^{ikj} u_alpha (H(k) = sum_R H_R e^{ikR}),
  // that is orbital b placed at -delta cells from a: for the dimers (a_j bonded to b_{j+1}) delta = +1 puts b on its a, and g = 0.
  function metricShift(P, delta, n) {
    n = n || 400; var s = 0, dk = 1e-4;
    for (var i = 0; i < n; i++) {
      var k = -PI + TAU * (i + 0.5) / n;
      var a = bands(k, P).vlo, b = bands(k + dk, P).vlo;
      var c1 = Math.cos(k * delta), s1 = Math.sin(k * delta), c2 = Math.cos((k + dk) * delta), s2 = Math.sin((k + dk) * delta);
      var ab = [a[2] * c1 - a[3] * s1, a[2] * s1 + a[3] * c1], bb = [b[2] * c2 - b[3] * s2, b[2] * s2 + b[3] * c2];
      var re = a[0] * b[0] + a[1] * b[1] + ab[0] * bb[0] + ab[1] * bb[1], im = a[0] * b[1] - a[1] * b[0] + ab[0] * bb[1] - ab[1] * bb[0];
      s += (1 - (re * re + im * im)) / (dk * dk);
    }
    return s / n;
  }

  /* ---------- the pair's band: exact, both bands kept ----------
     For total momentum K and energy E below the two-particle continuum, the amplitude φ_α for both electrons on orbital α
     of the same cell obeys φ = −U χ(E) φ, with
       χ_αβ(E) = (1/N) Σ_k Σ_{n,m} w_α conj(w_β) / (E − ε_n − ε_m),  w_α = ψ^n_α(k) ψ^m_α(K − k).
     Both bands are flat (±|d|), so ε_n + ε_m takes three values and χ = Σ_s A_s/(E − s): A_s is computed once per K. */
  function pairMats(P, K, Nk) {
    Nk = Nk || 96;
    var D = dlen(P), S = [-2 * D, 0, 2 * D], A = [];
    for (var s = 0; s < 3; s++) A.push([0, 0, 0, 0]);       // [A_aa, A_bb, Re A_ab, Im A_ab]
    for (var i = 0; i < Nk; i++) {
      var k = TAU * i / Nk, b1 = bands(k, P), b2 = bands(K - k, P);
      var V1 = [b1.vlo, b1.vhi], V2 = [b2.vlo, b2.vhi];
      for (var n = 0; n < 2; n++) for (var m = 0; m < 2; m++) {
        var p = V1[n], q = V2[m];
        // w_a = p_a q_a, w_b = p_b q_b (complex)
        var war = p[0] * q[0] - p[1] * q[1], wai = p[0] * q[1] + p[1] * q[0];
        var wbr = p[2] * q[2] - p[3] * q[3], wbi = p[2] * q[3] + p[3] * q[2];
        var si = n + m;                 // 0: both low (−2|d|), 1: one each (0), 2: both high (+2|d|)
        var T = A[si];
        T[0] += war * war + wai * wai; T[1] += wbr * wbr + wbi * wbi;
        T[2] += war * wbr + wai * wbi; T[3] += wai * wbr - war * wbi;            // w_a conj(w_b)
      }
    }
    for (s = 0; s < 3; s++) for (var j = 0; j < 4; j++) A[s][j] /= Nk;
    return { A: A, S: S, D: D };
  }
  function eigM(M, U, E) {           // eigenvalues of 1 + U Σ A_s/(E − s), a 2×2 Hermitian matrix
    var a = 1, b = 1, cr = 0, ci = 0;
    for (var s = 0; s < 3; s++) { var f = U / (E - M.S[s]); a += f * M.A[s][0]; b += f * M.A[s][1]; cr += f * M.A[s][2]; ci += f * M.A[s][3]; }
    var m = (a + b) / 2, r = Math.sqrt((a - b) * (a - b) / 4 + cr * cr + ci * ci);
    return [m - r, m + r];
  }
  // bound-state energies at momentum K, measured from the bottom of the continuum (2 × the flat band's energy, −2|d|)
  function pairEnergies(P, K, Nk) {
    var M = pairMats(P, K, Nk), U = P.U, base = -2 * M.D, out = [];
    if (!(U > 0)) return out;
    var lo0 = base - 1.02 * U - 1e-9, hi0 = base - 1e-12 * Math.max(1, U);
    for (var i = 0; i < 2; i++) {
      var flo = eigM(M, U, lo0)[i], fhi = eigM(M, U, hi0)[i];
      if (!(flo > 0 && fhi < 0)) continue;
      var lo = lo0, hi = hi0;
      for (var it = 0; it < 70; it++) { var mid = (lo + hi) / 2; if (eigM(M, U, mid)[i] > 0) lo = mid; else hi = mid; }
      out.push((lo + hi) / 2 - base);
    }
    return out.sort(function (x, y) { return x - y; });
  }
  // the lowest branch's inverse mass at K = 0: ħ²/m_pair = d²E/dK² (cell = 1)
  function pairInvMass(P, Nk) {
    var h = 0.02, e0 = pairEnergies(P, 0, Nk)[0], e1 = pairEnergies(P, h, Nk)[0], e2 = pairEnergies(P, -h, Nk)[0];
    if (e0 === undefined || e1 === undefined || e2 === undefined) return NaN;
    return (e1 - 2 * e0 + e2) / (h * h);
  }
  function pairFormula(P, K) { var g = P.model === 'dimer' ? 0 : metric(P); return -P.U / 2 + P.U * g * (1 - Math.cos(K)); }

  /* ---------- real space: the chain on a ring of N cells ----------
     orbital index i = 2 j + α (α = 0 for a, 1 for b); <j|H|j+R> = H_R with H(k) = Σ_R H_R e^{ikR}. */
  function blocks(P) {
    // returns {H0, Hp} as flat 2×2 real arrays [aa, ab, ba, bb]; H_{−1} = transpose(H_{+1})
    if (P.model === 'dimer') {
      var D = dlen(P), lam = lamOf(metric(P)), n = 1 + lam * lam;
      // H_ab(k) = −2|d| λ e^{ik}/n  ->  R = +1 block has ab = −2|d|λ/n (a in cell j bonded to b in cell j+1)
      return { H0: [D * (1 - 2 / n), 0, 0, D * (1 - 2 * lam * lam / n)], Hp: [0, -2 * D * lam / n, 0, 0] };
    }
    // d·σ: dz = −2t' cos k -> aa: −t' (e^{ik} + e^{−ik}), bb: +t' (...);  ab: dx − i dy = t − i 2t' sin k = t − t' e^{ik} + t' e^{−ik}
    return { H0: [0, P.t, P.t, 0], Hp: [-P.tp, -P.tp, P.tp, P.tp] };
  }
  function Ring(P, N) {
    var B = blocks(P), nb = [], L = 2 * N;
    // a sparse list per orbital: [target, value, ...]
    for (var j = 0; j < N; j++) for (var al = 0; al < 2; al++) {
      var row = [], i = 2 * j + al;
      function add(jj, be, v) { if (v !== 0) row.push(2 * (((jj % N) + N) % N) + be, v); }
      add(j, 0, B.H0[al * 2]); add(j, 1, B.H0[al * 2 + 1]);
      add(j + 1, 0, B.Hp[al * 2]); add(j + 1, 1, B.Hp[al * 2 + 1]);           // <j α|H|j+1 β> = Hp[α][β]
      add(j - 1, 0, B.Hp[0 * 2 + al]); add(j - 1, 1, B.Hp[1 * 2 + al]);       // <j α|H|j−1 β> = Hp[β][α]
      nb[i] = row;
    }
    // merge duplicate targets (small N)
    for (i = 0; i < L; i++) {
      var m = {}, r = nb[i], out = [];
      for (var q = 0; q < r.length; q += 2) m[r[q]] = (m[r[q]] || 0) + r[q + 1];
      for (var key in m) if (Math.abs(m[key]) > 1e-15) out.push(+key, m[key]);
      nb[i] = out;
    }
    this.N = N; this.L = L; this.nb = nb; this.D = dlen(P);
    var hd = new Float64Array(L); for (i = 0; i < L; i++) { r = nb[i]; for (q = 0; q < r.length; q += 2) if (r[q] === i) hd[i] = r[q + 1]; }
    this.onsite = hd;
  }
  Ring.prototype.apply1 = function (xr, xi, yr, yi) {       // y = h x for a single particle
    for (var i = 0; i < this.L; i++) {
      var r = this.nb[i], sr = 0, si = 0;
      for (var q = 0; q < r.length; q += 2) { var j = r[q], v = r[q + 1]; sr += v * xr[j]; si += v * xi[j]; }
      yr[i] = sr; yi[i] = si;
    }
  };

  /* one electron: exact, psi(t) = cos(|d|t) psi0 − i sin(|d|t) h psi0 / |d|  (two hops bring it back: h² = |d|²) */
  function Single(P, N, start) {
    this.ring = new Ring(P, N); var L = this.ring.L;
    this.p0r = new Float64Array(L); this.p0i = new Float64Array(L); this.p0r[start] = 1;
    this.h0r = new Float64Array(L); this.h0i = new Float64Array(L);
    this.ring.apply1(this.p0r, this.p0i, this.h0r, this.h0i);
  }
  Single.prototype.prob = function (t, out) {
    var D = this.ring.D, c = Math.cos(D * t), s = D > 0 ? Math.sin(D * t) / D : t, L = this.ring.L;
    out = out || new Float64Array(L);
    for (var i = 0; i < L; i++) {
      // c p0 − i s h p0
      var re = c * this.p0r[i] + s * this.h0i[i], im = c * this.p0i[i] - s * this.h0r[i];
      out[i] = re * re + im * im;
    }
    return out;
  };

  /* ---------- two electrons on the ring: Chebyshev propagation ---------- */
  function besselJ(x, nmax) {                  // J_0 .. J_nmax at x >= 0, Miller's backward recurrence
    var out = new Float64Array(nmax + 1);
    if (x === 0) { out[0] = 1; return out; }
    var M = Math.max(nmax, Math.ceil(x)) + 30 + Math.ceil(Math.sqrt(40 * Math.max(nmax, x)));
    if (M % 2) M++;
    var jp1 = 0, j = 1e-30, sum = 0, scale = 1;
    var tmp = new Float64Array(M + 2);
    tmp[M + 1] = 0; tmp[M] = j;
    for (var n = M; n >= 1; n--) {
      var jm1 = 2 * n / x * tmp[n] - tmp[n + 1];
      tmp[n - 1] = jm1;
      if (Math.abs(jm1) > 1e250) { for (var q = n - 1; q <= M + 1; q++) tmp[q] *= 1e-250; }
    }
    sum = tmp[0]; for (n = 2; n <= M; n += 2) sum += 2 * tmp[n];
    for (n = 0; n <= nmax; n++) out[n] = tmp[n] / sum;
    return out;
  }
  function Pair(P, N, start1, start2) {
    this.P = { t: P.t, tp: P.tp, U: P.U, model: P.model || 'chain' };
    this.ring = new Ring(this.P, N); var L = this.ring.L, Dm = L * L;
    this.L = L; this.Dm = Dm; this.time = 0;
    this.re = new Float64Array(Dm); this.im = new Float64Array(Dm);
    this.re[start1 * L + start2] = 1;
    var D = this.ring.D, U = Math.max(0, P.U);
    this.c = -U / 2; this.a = (2 * D + U / 2) * 1.01 + 1e-9;      // spectrum of H inside [c − a, c + a]
    this.w = [new Float64Array(Dm), new Float64Array(Dm), new Float64Array(Dm), new Float64Array(Dm), new Float64Array(Dm), new Float64Array(Dm)];
    this.acc = [new Float64Array(Dm), new Float64Array(Dm)];
    this.tr = new Float64Array(L); this.ti = new Float64Array(L); this.ur = new Float64Array(L); this.ui = new Float64Array(L);
  }
  // y = H~ x = ((h⊗1 + 1⊗h + V) − c) x / a
  Pair.prototype.applyH = function (xr, xi, yr, yi) {
    var L = this.L, nb = this.ring.nb, U = this.P.U, c = this.c, ia = 1 / this.a;
    for (var i1 = 0; i1 < L; i1++) {
      var base = i1 * L, r1 = nb[i1];
      for (var i2 = 0; i2 < L; i2++) {
        var idx = base + i2, sr = -c * xr[idx], si = -c * xi[idx];
        for (var q = 0; q < r1.length; q += 2) { var j = r1[q] * L + i2, v = r1[q + 1]; sr += v * xr[j]; si += v * xi[j]; }
        var r2 = nb[i2];
        for (q = 0; q < r2.length; q += 2) { j = base + r2[q]; v = r2[q + 1]; sr += v * xr[j]; si += v * xi[j]; }
        if (i1 === i2) { sr -= U * xr[idx]; si -= U * xi[idx]; }
        yr[idx] = sr * ia; yi[idx] = si * ia;
      }
    }
  };
  Pair.prototype.step = function (dt) {
    if (!(dt > 0)) return;
    var x = this.a * dt, nmax = Math.ceil(x + 12 * Math.cbrt(x) + 12), J = besselJ(x, nmax), Dm = this.Dm;
    var w = this.w, T0r = w[0], T0i = w[1], T1r = w[2], T1i = w[3], T2r = w[4], T2i = w[5], Ar = this.acc[0], Ai = this.acc[1];
    var i, n;
    for (i = 0; i < Dm; i++) { T0r[i] = this.re[i]; T0i[i] = this.im[i]; Ar[i] = J[0] * T0r[i]; Ai[i] = J[0] * T0i[i]; }
    this.applyH(T0r, T0i, T1r, T1i);
    // coefficient (2 − δ) (−i)^n J_n
    function addTerm(n, Tr, Ti) {
      var f = 2 * J[n], ph = n % 4;            // (−i)^n: 1, −i, −1, i
      for (var q = 0; q < Dm; q++) {
        var tr = Tr[q], ti = Ti[q];
        if (ph === 0) { Ar[q] += f * tr; Ai[q] += f * ti; }
        else if (ph === 1) { Ar[q] += f * ti; Ai[q] -= f * tr; }
        else if (ph === 2) { Ar[q] -= f * tr; Ai[q] -= f * ti; }
        else { Ar[q] -= f * ti; Ai[q] += f * tr; }
      }
    }
    addTerm(1, T1r, T1i);
    for (n = 2; n <= nmax; n++) {
      this.applyH(T1r, T1i, T2r, T2i);
      for (i = 0; i < Dm; i++) { T2r[i] = 2 * T2r[i] - T0r[i]; T2i[i] = 2 * T2i[i] - T0i[i]; }
      addTerm(n, T2r, T2i);
      var sr = T0r, si = T0i; T0r = T1r; T0i = T1i; T1r = T2r; T1i = T2i; T2r = sr; T2i = si;
      if (Math.abs(J[n]) < 1e-16 && n > x) break;
    }
    // overall phase e^{−i c dt}
    var cp = Math.cos(this.c * dt), sp = -Math.sin(this.c * dt);
    for (i = 0; i < Dm; i++) { var ar = Ar[i], ai = Ai[i]; this.re[i] = ar * cp - ai * sp; this.im[i] = ar * sp + ai * cp; }
    this.w = [T0r, T0i, T1r, T1i, T2r, T2i];
    this.time += dt;
  };
  Pair.prototype.norm = function () { var s = 0; for (var i = 0; i < this.Dm; i++) s += this.re[i] * this.re[i] + this.im[i] * this.im[i]; return s; };
  // joint probability per cell pair P[j1*N + j2], and per-electron densities per orbital
  Pair.prototype.observe = function () {
    var N = this.ring.N, L = this.L, Pc = new Float64Array(N * N), rho1 = new Float64Array(L), rho2 = new Float64Array(L);
    for (var i1 = 0; i1 < L; i1++) for (var i2 = 0; i2 < L; i2++) {
      var idx = i1 * L + i2, p = this.re[idx] * this.re[idx] + this.im[idx] * this.im[idx];
      Pc[(i1 >> 1) * N + (i2 >> 1)] += p; rho1[i1] += p; rho2[i2] += p;
    }
    // rms of the centre and of the separation, in cells, measured on the ring: the separation is the shorter way round,
    // and the centre is the midpoint along it, taken from the starting cell j0 (also the shorter way round)
    var j0 = Math.floor(N / 2), xc2 = 0, dx2 = 0, same = 0;
    function wrap(x) { x = ((x % N) + N) % N; return x > N / 2 ? x - N : x; }
    for (var a = 0; a < N; a++) for (var b = 0; b < N; b++) {
      var pp = Pc[a * N + b];
      if (!pp) continue;
      var d = wrap(b - a), c = wrap(a - j0 + d / 2);
      xc2 += pp * c * c; dx2 += pp * d * d;
      if (a === b) same += pp;
    }
    return { Pc: Pc, rho1: rho1, rho2: rho2, xc: Math.sqrt(xc2), dx: Math.sqrt(dx2), same: same };
  };

  /* ---------- many pairs (the lecture's mean-field formula) ----------
     D_s = (2e)² n_pair (1 − ν) / m_pair  with n_pair = ν per cell  ->  D_s/(4e²/ħ²) = ν (1 − ν) ħ²/m_pair  (units 4e²εa/ħ², a = one cell) */
  function stiffness(nu, invMass) { return nu * (1 - nu) * invMass; }

  window.FB = {
    dlen: dlen, metric: metric, dvec: dvec, lamOf: lamOf, hk: hk, bands: bands, shape: shape, overlap2: overlap2, metricShift: metricShift,
    pairMats: pairMats, pairEnergies: pairEnergies, pairInvMass: pairInvMass, pairFormula: pairFormula,
    blocks: blocks, Ring: Ring, Single: Single, Pair: Pair, besselJ: besselJ, stiffness: stiffness
  };
})();
