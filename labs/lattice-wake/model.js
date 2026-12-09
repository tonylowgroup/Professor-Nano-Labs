/* The Lattice Wake: the model (Professor Nano Labs).
   A square lattice of positive ions of mass M on springs: stiffness k between nearest neighbours and k' = k/2 along the
   diagonals, with light damping. Electron 1 runs at constant speed v along a line midway between two rows and pulls on the
   ions with a screened attraction. The ions answer slowly, so their bunched-up positive charge trails behind it: the wake.
   Electron 2 is a probe on the same line: it feels the wake's pull and electron 1's screened push, but moves no ions.
   Units: nm, fs, eV (mass in eV fs^2 / nm^2). The companion notebook lattice_wake.ipynb runs the same model in Python,
   line for line, and checks the numbers quoted on the page. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LatticeWake = factory();
})(this, function () {
  'use strict';

  var AMU = 10364.27;        // 1 u in eV fs^2/nm^2 (1.66054e-27 kg / 1.602177e-31 kg)
  var NPM = 6.241509;        // 1 N/m in eV/nm^2
  var E2 = 1.439965;         // e^2/(4 pi eps0), eV nm
  var A = 0.286;             // nm, the lattice spacing (aluminium's nearest-neighbour distance)
  var J11 = 3.8317059702;    // first zero of the Bessel function J1
  var SIGMA = 0.14;          // nm, the width of each electron's Gaussian cloud
  var KD = 0.5;              // diagonal springs: k' = KD k
  var Q_DAMP = 25;           // light damping: gamma = omega_max / Q_DAMP
  var VF_AL = 2.03;          // nm/fs, aluminium's Fermi speed (2,030 km/s; Ashcroft & Mermin)

  /* exp(x^2) erfc(x) for x >= 0 (Numerical Recipes' erfcc, fractional error below 1.2e-7) */
  function erfcx(x) {
    var t = 1 / (1 + 0.5 * x);
    return t * Math.exp(-1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  }
  function erfc(x) { return x >= 0 ? erfcx(x) * Math.exp(-x * x) : 2 - erfcx(-x) * Math.exp(-x * x); }

  /* The screened (Yukawa, length lam) potential between a point charge and a Gaussian cloud of width sig, at distance r,
     in units of e^2/(4 pi eps0): y = e^{s^2/2l^2} [e^{-r/l} erfc((s/l - r/s)/sqrt2) - e^{r/l} erfc((s/l + r/s)/sqrt2)] / 2r.
     Far away it is e^{s^2/2l^2} e^{-r/l}/r; with no screening (lam -> infinity) it is erf(r/(sqrt2 s))/r. */
  function yCloud(r, lam, sig) {
    if (r < 1e-12) return Math.sqrt(2 / Math.PI) / sig - erfcx(sig / (Math.SQRT2 * lam)) / lam;
    var x1 = (sig / lam - r / sig) / Math.SQRT2, x2 = (sig / lam + r / sig) / Math.SQRT2;
    var g = Math.exp(-r * r / (2 * sig * sig));
    var t1 = x1 >= 0 ? g * erfcx(x1) : Math.exp(sig * sig / (2 * lam * lam) - r / lam) * erfc(x1);
    return (t1 - g * erfcx(x2)) / (2 * r);
  }

  /* y and its force, tabulated against s = r^2 (y is even in r, so it is smooth in r^2), out to rmax where it is shifted
     to zero. fr(s) = -(1/r) dy/dr = -2 dy/ds, so the force on a charge is E2 * fr * (displacement vector). */
  function Table(lam, sig) {
    var n = 4096, rmax = 5 * sig + 10 * lam, smax = rmax * rmax, ds = smax / n, i;
    var V = new Float64Array(n + 2), F = new Float64Array(n + 2);
    for (i = 0; i <= n + 1; i++) V[i] = yCloud(Math.sqrt(i * ds), lam, sig);
    var vEnd = V[n];
    for (i = 0; i <= n + 1; i++) V[i] -= vEnd;
    for (i = 1; i <= n; i++) F[i] = -(V[i + 1] - V[i - 1]) / ds;      // -2 dV/ds by central differences
    F[0] = 2 * F[1] - F[2];
    F[n] = 0; F[n + 1] = 0; V[n + 1] = 0;
    this.lam = lam; this.sig = sig; this.n = n; this.rmax = rmax; this.smax = smax; this.inv = n / smax;
    this.V = V; this.F = F;
  }
  Table.prototype.fr = function (s) {
    var x = s * this.inv; if (x >= this.n) return 0;
    var i = x | 0, w = x - i; return this.F[i] + w * (this.F[i + 1] - this.F[i]);
  };
  Table.prototype.v = function (s) {
    var x = s * this.inv; if (x >= this.n) return 0;
    var i = x | 0, w = x - i; return this.V[i] + w * (this.V[i + 1] - this.V[i]);
  };

  /* The simulation. Columns i = 0..Nx-1 (periodic in x), rows j = 0..Ny-1 with fixed walls beyond the first and last.
     Ion n = i*Ny + j sits at X_i = i a, Y_j = (j - (Ny-1)/2) a, so electron 1's line y = 0 runs midway between rows
     Ny/2 - 1 and Ny/2. */
  function Sim(p) {
    p = p || {};
    var Nx = this.Nx = p.Nx || 256, Ny = this.Ny = p.Ny || 24, N = this.N = Nx * Ny;
    this.Lx = Nx * A;
    this.ux = new Float64Array(N); this.uy = new Float64Array(N);
    this.vx = new Float64Array(N); this.vy = new Float64Array(N);
    this.fx = new Float64Array(N); this.fy = new Float64Array(N);
    this.gamRow = new Float64Array(Ny); this.gamCol = new Float64Array(Nx);
    this.X = new Float64Array(Nx); this.Y = new Float64Array(Ny);
    for (var i = 0; i < Nx; i++) this.X[i] = i * A;
    for (var j = 0; j < Ny; j++) this.Y[j] = (j - (Ny - 1) / 2) * A;
    this.sponge = p.sponge === undefined ? 4 : p.sponge;        // damped rows at each wall
    this.aheadFrom = 12 * A; this.aheadWidth = 60 * A; this.aheadRamp = 15 * A;   // damped band ahead of electron 1
    this.t = 0; this.xe = p.xe === undefined ? 0.37 * A : p.xe;
    this.lam = -1;
    this.set(p);
    this.forces();
  }

  /* p: massU (u), kNm (N/m), vKms (km/s), lamNm (nm) */
  Sim.prototype.set = function (p) {
    if (p.massU !== undefined) this.massU = p.massU;
    if (p.kNm !== undefined) this.kNm = p.kNm;
    if (p.vKms !== undefined) this.vKms = p.vKms;
    if (p.lamNm !== undefined) this.lamNm = p.lamNm;
    this.M = this.massU * AMU; this.k = this.kNm * NPM; this.kp = KD * this.k;
    this.v = this.vKms * 1e-3;                                  // km/s -> nm/fs
    this.wmax = 2 * Math.sqrt((this.k + this.kp) / this.M);    // top of the lattice's vibration spectrum = sqrt(6k/M)
    this.tau = J11 / this.wmax;                                 // the ions beside the path swing in and back
    this.gamma0 = this.wmax / Q_DAMP;
    if (this.lamNm !== this.lam) {
      this.lam = this.lamNm;
      this.tei = new Table(this.lam, SIGMA);                    // electron cloud - point ion
      this.tee = new Table(this.lam, SIGMA * Math.SQRT2);       // electron cloud - electron cloud
    }
    var Ny = this.Ny, sp = this.sponge;
    for (var j = 0; j < Ny; j++) {
      var e = Math.min(j, Ny - 1 - j), g = this.gamma0;
      if (e < sp) g += 0.4 * this.wmax * Math.pow((sp - e) / sp, 2);
      this.gamRow[j] = g;
    }
    // the time step: resolve the fastest vibration and the electron's crossing of its own cloud
    this.dtMax = Math.min(1.0, 0.2 / this.wmax, 0.25 * SIGMA / Math.max(this.v, 1e-6));
  };

  Sim.prototype.wrap = function (dx) { var L = this.Lx; dx = dx % L; if (dx >= L / 2) dx -= L; else if (dx < -L / 2) dx += L; return dx; };

  /* the damped band ahead of electron 1 absorbs its old wake before the periodic lattice brings it round again */
  Sim.prototype.updateGamCol = function () {
    var Nx = this.Nx, a0 = this.aheadFrom, w = this.aheadWidth, r = this.aheadRamp, gmax = 0.5 * this.wmax;
    for (var i = 0; i < Nx; i++) {
      var s = this.wrap(this.X[i] - this.xe), g = 0;
      if (s > a0 && s < a0 + w) {
        var e = Math.min(s - a0, a0 + w - s) / r; if (e > 1) e = 1;
        g = gmax * e * e * (3 - 2 * e);
      }
      this.gamCol[i] = g;
    }
  };

  /* the spring forces plus electron 1's pull (evaluated at the ions' resting places: linear response) */
  Sim.prototype.forces = function () {
    var Nx = this.Nx, Ny = this.Ny, ux = this.ux, uy = this.uy, fx = this.fx, fy = this.fy;
    var k = this.k, hk = 0.5 * this.kp, kp = this.kp, i, j, n, m, d, q;
    fx.fill(0); fy.fill(0);
    for (i = 0; i < Nx; i++) {
      var base = i * Ny, rb = ((i + 1) % Nx) * Ny;
      for (j = 0; j < Ny; j++) {
        n = base + j;
        m = rb + j;                                   // right neighbour: bond along x
        d = ux[m] - ux[n]; fx[n] += k * d; fx[m] -= k * d;
        if (j < Ny - 1) {
          m = n + 1;                                  // upper neighbour: bond along y
          d = uy[m] - uy[n]; fy[n] += k * d; fy[m] -= k * d;
          m = rb + j + 1;                             // up-right diagonal, direction (1, 1)/sqrt2
          q = hk * ((ux[m] - ux[n]) + (uy[m] - uy[n]));
          fx[n] += q; fy[n] += q; fx[m] -= q; fy[m] -= q;
        }
        if (j > 0) {
          m = rb + j - 1;                             // down-right diagonal, direction (1, -1)/sqrt2
          q = hk * ((ux[m] - ux[n]) - (uy[m] - uy[n]));
          fx[n] += q; fy[n] -= q; fx[m] -= q; fy[m] += q;
        }
      }
      // the walls: bonds to fixed ions beyond the first and last rows (one along y, two diagonals)
      n = base; fx[n] -= kp * ux[n]; fy[n] -= (k + kp) * uy[n];
      n = base + Ny - 1; fx[n] -= kp * ux[n]; fy[n] -= (k + kp) * uy[n];
    }
    this.pullIons(this.xe);
  };

  Sim.prototype.pullIons = function (xe) {
    var t = this.tei, rmax = t.rmax, smax = t.smax, Ny = this.Ny, Nx = this.Nx, fx = this.fx, fy = this.fy;
    var i0 = Math.floor((xe - rmax) / A), i1 = Math.ceil((xe + rmax) / A);
    for (var ii = i0; ii <= i1; ii++) {
      var i = ((ii % Nx) + Nx) % Nx, dx = this.wrap(this.X[i] - xe), dx2 = dx * dx;
      if (dx2 >= smax) continue;
      for (var j = 0; j < Ny; j++) {
        var dy = this.Y[j], s = dx2 + dy * dy;
        if (s >= smax) continue;
        var f = E2 * t.fr(s), n = i * Ny + j;
        fx[n] -= f * dx; fy[n] -= f * dy;             // toward electron 1
      }
    }
  };

  /* one velocity-Verlet step of length dt, with damping gamma = gamma0 + sponges */
  Sim.prototype.step = function (dt) {
    var N = this.N, Ny = this.Ny, ux = this.ux, uy = this.uy, vx = this.vx, vy = this.vy, fx = this.fx, fy = this.fy;
    var iM = 1 / this.M, h = 0.5 * dt, gr = this.gamRow, gc = this.gamCol, n, g;
    this.updateGamCol();
    for (n = 0; n < N; n++) {
      g = gr[n % Ny] + gc[(n / Ny) | 0];
      vx[n] += h * (fx[n] * iM - g * vx[n]); vy[n] += h * (fy[n] * iM - g * vy[n]);
      ux[n] += dt * vx[n]; uy[n] += dt * vy[n];
    }
    this.xe = (this.xe + this.v * dt) % this.Lx; this.t += dt;
    this.forces();
    this.updateGamCol();
    for (n = 0; n < N; n++) {
      g = gr[n % Ny] + gc[(n / Ny) | 0];
      vx[n] += h * (fx[n] * iM - g * vx[n]); vy[n] += h * (fy[n] * iM - g * vy[n]);
    }
  };

  /* advance by T fs in equal steps no longer than dtMax; returns the number of steps */
  Sim.prototype.advance = function (T) {
    if (T <= 0) return 0;
    var ns = Math.ceil(T / this.dtMax - 1e-9), dt = T / ns;
    for (var s = 0; s < ns; s++) this.step(dt);
    return ns;
  };

  Sim.prototype.reset = function () {
    this.ux.fill(0); this.uy.fill(0); this.vx.fill(0); this.vy.fill(0);
    this.t = 0; this.forces();
  };

  /* The force (eV/nm, + = forward, toward electron 1) and energy (eV) of electron 2 at distance d behind electron 1 on its
     line: from the ions (their displacement only: the resting lattice's own pull is subtracted) and from electron 1. */
  Sim.prototype.probe = function (d, out) {
    var t = this.tei, rmax = t.rmax, smax = t.smax, Ny = this.Ny, Nx = this.Nx, ux = this.ux, uy = this.uy;
    var x2 = this.xe - d, F = 0, U = 0;
    var i0 = Math.floor((x2 - rmax) / A) - 1, i1 = Math.ceil((x2 + rmax) / A) + 1;
    for (var ii = i0; ii <= i1; ii++) {
      var i = ((ii % Nx) + Nx) % Nx, dx0 = this.wrap(this.X[i] - x2);
      if (Math.abs(dx0) > rmax + A) continue;
      for (var j = 0; j < Ny; j++) {
        var n = i * Ny + j, dy0 = this.Y[j], dx1 = dx0 + ux[n], dy1 = dy0 + uy[n];
        var s0 = dx0 * dx0 + dy0 * dy0, s1 = dx1 * dx1 + dy1 * dy1;
        if (s0 >= smax && s1 >= smax) continue;
        F += t.fr(s1) * dx1 - t.fr(s0) * dx0;         // toward the ion
        U -= t.v(s1) - t.v(s0);
      }
    }
    out = out || {};
    out.fIon = E2 * F; out.uIon = E2 * U;
    var sd = d * d;
    out.fPush = -E2 * this.tee.fr(sd) * d;            // away from electron 1
    out.uPush = E2 * this.tee.v(sd);
    return out;
  };

  /* the excess positive charge, as the fractional change in ion density -div u, on the cell whose lower-left ion is (i, j) */
  Sim.prototype.cellDensity = function (i, j) {
    var Nx = this.Nx, Ny = this.Ny, i1 = (i + 1) % Nx, ux = this.ux, uy = this.uy;
    var a = i * Ny + j, b = i1 * Ny + j, c = i * Ny + j + 1, e = i1 * Ny + j + 1;
    var div = 0.5 * ((ux[b] + ux[e]) - (ux[a] + ux[c])) / A + 0.5 * ((uy[c] + uy[e]) - (uy[a] + uy[b])) / A;
    return -div;
  };

  /* the sound speeds of the lattice along a row (nm/fs): longitudinal and transverse */
  Sim.prototype.soundSpeeds = function () {
    return { L: A * Math.sqrt((this.k + this.kp) / this.M), T: A * Math.sqrt(this.kp / this.M) };
  };

  return {
    AMU: AMU, NPM: NPM, E2: E2, A: A, J11: J11, SIGMA: SIGMA, KD: KD, Q_DAMP: Q_DAMP, VF_AL: VF_AL,
    erfcx: erfcx, yCloud: yCloud, Table: Table, Sim: Sim
  };
});
