/* The Quantum Eraser · the model (no drawing). Global QE.

   Two Gaussian slits, A and B, a distance d apart, seen in the far field on a screen a distance L away; a record of the
   path left in a polarization (the photon's partner): |eta_A> = |H>, |eta_B> = cos(theta_m)|H> + sin(theta_m)|V>.
       |Psi> = ( |A>|eta_A> + |B>|eta_B> ) / sqrt(2)
   The screen alone:          P(x)    = 1/2|psi_A|^2 + 1/2|psi_B|^2 + Re[ psi_A* psi_B <eta_A|eta_B> ]
   A dot and the partner's answer k (the eraser, a polarizer at phi: k = 1 passes phi, k = 2 passes phi + 90 deg):
                              P(x, k) = 1/2 | <k|eta_A> psi_A + <k|eta_B> psi_B |^2
   This is research/derivations/eraser_model.py (gaussian_slits, p_screen, p_joint) of the Quantum Eraser episode;
   dev/check_against_model.py runs this file and compares it with that script.

   Units: x and d and w in mm, the wavelength in nm, L in m. Every slit amplitude is normalised so that
   the integral of |psi|^2 dx over the screen is 1 (x in mm). */
(function (root) {
  'use strict';
  var PI = Math.PI;
  var DEFAULTS = { lam: 702.2, d: 0.7, w: 0.1, L: 1.0 };   // Kim et al. and Walborn et al.'s 702.2 nm, Kim's 0.7 mm; L illustrative

  // far-field width (mm) of a Gaussian aperture of 1/e amplitude half-width w: sigma = lambda L / (2 pi w)
  function sigma(p) { return (p.lam * 1e-9) * p.L / (2 * PI * p.w * 1e-3) * 1e3; }
  // the phase tilt of each slit's wave: k = pi d / (lambda L), per mm; the fringe period is pi / k = lambda L / d
  function tilt(p) { return PI * (p.d * 1e-3) / ((p.lam * 1e-9) * p.L) * 1e-3; }
  function period(p) { return PI / tilt(p); }

  /* the two slits' amplitudes at x (mm): psi_A = env e^{+ikx}, psi_B = env e^{-ikx}, normalised */
  function slits(x, p) {
    var s = sigma(p), k = tilt(p), n = Math.sqrt(s * Math.sqrt(PI));
    var e = Math.exp(-x * x / (2 * s * s)) / n, c = Math.cos(k * x), sn = Math.sin(k * x);
    return { ar: e * c, ai: e * sn, br: e * c, bi: -e * sn };
  }

  /* the record: two real polarization vectors; the eraser: the two axes of a polarizing beam splitter at phi */
  function record(thm) { return { A: [1, 0], B: [Math.cos(thm), Math.sin(thm)] }; }
  function eraser(phi) { return [[Math.cos(phi), Math.sin(phi)], [-Math.sin(phi), Math.cos(phi)]]; }
  function dot2(u, v) { return u[0] * v[0] + u[1] * v[1]; }

  /* the partner's answers: a_k = <k|eta_A>, b_k = <k|eta_B> */
  function coeffs(thm, phi) {
    var r = record(thm), E = eraser(phi);
    return [{ a: dot2(E[0], r.A), b: dot2(E[0], r.B) }, { a: dot2(E[1], r.A), b: dot2(E[1], r.B) }];
  }
  function overlap(thm) { return Math.cos(thm); }                  // gamma = <eta_A|eta_B>

  /* the screen alone, and a dot together with the answer k */
  function pScreen(x, p, thm) {
    var s = slits(x, p), g = overlap(thm);
    var cross = (s.ar * s.br + s.ai * s.bi) * g;                    // Re[psi_A* psi_B] gamma (gamma real)
    return 0.5 * (s.ar * s.ar + s.ai * s.ai) + 0.5 * (s.br * s.br + s.bi * s.bi) + cross;
  }
  function pJoint(x, p, thm, phi, k) {
    var s = slits(x, p), c = coeffs(thm, phi)[k];
    var re = c.a * s.ar + c.b * s.br, im = c.a * s.ai + c.b * s.bi;
    return 0.5 * (re * re + im * im);
  }

  /* the numbers: visibility, distinguishability, and what the sort gives.
     V = |gamma|, D = sqrt(1 - gamma^2) (the trace distance of the two records);
     each answer k picks out a share p_k = (a_k^2 + b_k^2)/2 + a_k b_k s of the dots, where s = Re of the integral of psi_A* psi_B
     = exp(-(d/2w)^2), the tiny overlap of the two slits' waves (5e-6 at the video's values); its fringes have visibility
     V_k = 2|a_k b_k|/(a_k^2 + b_k^2) at every x,
     fringes if a_k b_k > 0 and anti-fringes if a_k b_k < 0;
     K = sum_k |a_k^2 - b_k^2| / 2: how well the answer tells the path; E = sum_k p_k V_k = sum_k |a_k b_k|. */
  function slitOverlap(p) { var r = p.d / (2 * p.w); return Math.exp(-r * r); }
  function numbers(thm, phi, p) {
    var g = overlap(thm), c = coeffs(thm, phi), so = slitOverlap(p || DEFAULTS);
    var out = { gamma: g, V: Math.abs(g), D: Math.sqrt(Math.max(0, 1 - g * g)), sets: [], slitOverlap: so };
    var K = 0, E = 0;
    c.forEach(function (q) {
      var w = 0.5 * (q.a * q.a + q.b * q.b), Vk = w > 1e-15 ? Math.abs(q.a * q.b) / w : 0;
      out.sets.push({ a: q.a, b: q.b, share: (w + q.a * q.b * so) / (1 + g * so), V: Vk, sign: q.a * q.b > 1e-12 ? 1 : q.a * q.b < -1e-12 ? -1 : 0, pA: 0.5 * q.a * q.a, pB: 0.5 * q.b * q.b });
      K += 0.5 * Math.abs(q.a * q.a - q.b * q.b);
      E += Math.abs(q.a * q.b);
    });
    out.K = K; out.E = E;
    return out;
  }

  /* ---------- sampling the screen ---------- */
  // a seeded generator (mulberry32), so that a run can be repeated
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
  var XMAX = 6, NGRID = 4001;                                        // the screen grid of eraser_model.py: -6 .. 6 mm, 4001 points
  /* the cumulative distribution of P(x) on the grid, for drawing dots by inverting it (linear between grid points) */
  function cdf(p, thm) {
    var xs = new Float64Array(NGRID), P = new Float64Array(NGRID), C = new Float64Array(NGRID), dx = 2 * XMAX / (NGRID - 1), i;
    for (i = 0; i < NGRID; i++) { xs[i] = -XMAX + i * dx; P[i] = pScreen(xs[i], p, thm); }
    C[0] = 0;
    for (i = 1; i < NGRID; i++) C[i] = C[i - 1] + 0.5 * (P[i] + P[i - 1]) * dx;
    var tot = C[NGRID - 1];
    for (i = 0; i < NGRID; i++) C[i] /= tot;
    return { xs: xs, C: C, P: P, total: tot };
  }
  // x with C(x) = u, by bisection on the grid and a straight line between the two grid points
  function invert(T, u) {
    var lo = 0, hi = NGRID - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (T.C[m] < u) lo = m; else hi = m; }
    var c0 = T.C[lo], c1 = T.C[hi], f = c1 > c0 ? (u - c0) / (c1 - c0) : 0.5;
    return T.xs[lo] + f * (T.xs[hi] - T.xs[lo]);
  }
  // the chance that a dot at x comes with answer 1 (coral), given the eraser at phi: P(x, 1) / P(x)
  function chance1(x, p, thm, phi) {
    var P = pScreen(x, p, thm);
    if (!(P > 1e-300)) return 0.5;
    return Math.min(1, Math.max(0, pJoint(x, p, thm, phi, 0) / P));
  }

  root.QE = {
    DEFAULTS: DEFAULTS, XMAX: XMAX, NGRID: NGRID,
    sigma: sigma, tilt: tilt, slitOverlap: slitOverlap, period: period, slits: slits, record: record, eraser: eraser, coeffs: coeffs, overlap: overlap,
    pScreen: pScreen, pJoint: pJoint, numbers: numbers, rng: rng, cdf: cdf, invert: invert, chance1: chance1,
  };
})(typeof window !== 'undefined' ? window : globalThis);
