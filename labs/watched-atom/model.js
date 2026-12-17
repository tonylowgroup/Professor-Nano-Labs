/* A Watched Atom · the model (window.WA)
   Itano, Heinzen, Bollinger & Wineland, Phys. Rev. A 41, 2295 (1990): ions driven from level 1 ("start") to level 2
   ("changed") by a radio pulse that would flip every ion in T = 256 ms (a pi pulse, Omega = pi / T), checked by short
   laser pulses. A check finds an ion at the start with chance cos^2(theta/2), theta = how far its state arrow has turned
   since the last check, and puts the arrow back on the axis (up or down).
   - n evenly spaced checks, the last at the end: the crowd's Bloch height shrinks by cos(pi/n) per check, so the fraction
     found changed at the end is 1/2 [1 - cos^n(pi/n)].
   - Steady watching at rate gamma: the phase between the levels is lost at rate gamma (the Bloch equations
     du/dt = -gamma u, dv/dt = -gamma v - Omega w, dw/dt = Omega v, w = P1 - P2). For gamma >> Omega the height runs down at
     Omega^2 / gamma. Unravelled, it is the same as ideal checks at random times, at rate gamma per ion, which is how the
     crowd is drawn. Checks every dt act like gamma = 2 / dt.
   The same functions are written in Python in watched_atom.ipynb, and checked against the episode's ch05_lecture_check.py. */
(function () {
  'use strict';
  var PI = Math.PI;
  var T = 0.256, OM = PI / T;                       // the pi pulse: 256 ms; Omega in rad/s

  // Itano et al. 1990, Table I (1 -> 2): n, their full calculation, observed (uncertainty about 0.02)
  var ITANO = [[1, 0.995, 0.995], [2, 0.497, 0.500], [4, 0.351, 0.335], [8, 0.201, 0.194], [16, 0.095, 0.103], [32, 0.034, 0.013], [64, 0.006, -0.006]];

  function formula(n) { return 0.5 * (1 - Math.pow(Math.cos(PI / n), n)); }          // found changed at the end
  function neverLeft(n) { return Math.pow(Math.cos(PI / (2 * n)), 2 * n); }           // found at the start at every check
  function unwatched(t) { var s = Math.sin(OM * t / 2); return s * s; }                // P(changed) with no checks

  // the crowd's average chance of "changed" at time t, with n evenly spaced checks (exact, ideal checks)
  function crowdPulsed(n, t) {
    var dt = T / n, k = Math.min(n, Math.floor(t / dt + 1e-9)), z = Math.pow(Math.cos(PI / n), k) * Math.cos(OM * (t - k * dt));
    if (k >= n) z = Math.pow(Math.cos(PI / n), n);
    return 0.5 * (1 - z);
  }

  // the Bloch equations with dephasing gamma, from the start (w = 1), RK4; returns arrays of P(changed) on a grid
  function blochCurve(g, tEnd, N) {
    N = N || 400; tEnd = tEnd || T;
    var sub = Math.max(4, Math.ceil(g * tEnd / N * 4) + 4), dt = tEnd / (N * sub), v = 0, w = 1, out = [0];
    function dv(v, w) { return -g * v - OM * w; }
    function dw(v) { return OM * v; }
    for (var i = 0; i < N; i++) {
      for (var j = 0; j < sub; j++) {
        var a1 = dv(v, w), b1 = dw(v), a2 = dv(v + dt / 2 * a1, w + dt / 2 * b1), b2 = dw(v + dt / 2 * a1),
            a3 = dv(v + dt / 2 * a2, w + dt / 2 * b2), b3 = dw(v + dt / 2 * a2), a4 = dv(v + dt * a3, w + dt * b3), b4 = dw(v + dt * a3);
        v += dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4); w += dt / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
      }
      out.push(0.5 * (1 - w));
    }
    return out;
  }
  function blochEnd(g) { var c = blochCurve(g, T, 200); return c[c.length - 1]; }
  function slowWatch(g, t) { return 0.5 * (1 - Math.exp(-OM * OM * (t === undefined ? T : t) / g)); }   // the gamma >> Omega law

  // a small seeded generator (mulberry32), so a run can be repeated
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // one ion: its arrow angle is th0 + Omega (t - t0); a check at time t samples it and resets the arrow to 0 or pi
  function check(ion, t, u) {
    var th = ion.th0 + OM * (t - ion.t0), c = Math.cos(th / 2), up = u < c * c;
    ion.th0 = up ? 0 : PI; ion.t0 = t; ion.n++;
    return up;
  }
  // the whole experiment for many ions at once: returns the number found changed at the end
  function runPulsed(n, N, R) {
    var changed = 0;
    for (var i = 0; i < N; i++) {
      var ion = { th0: 0, t0: 0, n: 0 }, up = true;
      for (var k = 1; k <= n; k++) up = check(ion, k * T / n, R());
      if (!up) changed++;
    }
    return changed;
  }
  function runSteady(g, N, R) {
    var changed = 0;
    for (var i = 0; i < N; i++) {
      var ion = { th0: 0, t0: 0, n: 0 }, t = 0;
      for (;;) { t += -Math.log(1 - R()) / g; if (t >= T) break; check(ion, t, R()); }
      if (!check(ion, T, R())) changed++;                 // the final check, at the end of the pulse
    }
    return changed;
  }

  window.WA = { T: T, OM: OM, ITANO: ITANO, formula: formula, neverLeft: neverLeft, unwatched: unwatched, crowdPulsed: crowdPulsed,
                blochCurve: blochCurve, blochEnd: blochEnd, slowWatch: slowWatch, rng: rng, check: check, runPulsed: runPulsed, runSteady: runSteady };
})();
