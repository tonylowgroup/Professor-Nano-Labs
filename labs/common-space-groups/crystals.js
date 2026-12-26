/* Common space groups lab: the groups, their crystals, and the crystals that can be distorted. The most common groups are
   described here; crystals230.js has a crystal for each of the others.
   Crystals already in the space groups lab (window.SG_CRYSTALS) are used from there by id; the others are added here in the
   same form: group number, cell (angstrom, degrees), atoms of the asymmetric unit in the standard setting, bond cut-off. */
(function () {
  'use strict';
  const h = 1 / 3, t = 2 / 3;
  const MORE = [
    { id: 'cu', name: 'Copper', sg: 225, cell: [3.615, 3.615, 3.615, 90, 90, 90], atoms: [{ el: 'Cu', f: [0, 0, 0] }], bond: 2.6 },
    { id: 'fe', name: 'Iron', sg: 229, cell: [2.866, 2.866, 2.866, 90, 90, 90], atoms: [{ el: 'Fe', f: [0, 0, 0] }], bond: 2.5 },
    { id: 'mnsi', name: 'MnSi', sg: 198, cell: [4.558, 4.558, 4.558, 90, 90, 90], atoms: [{ el: 'Mn', f: [0.137, 0.137, 0.137] }, { el: 'Si', f: [0.845, 0.845, 0.845] }], bond: 2.56 },
    { id: 'mgb2', like: 'B', name: 'MgB₂', sg: 191, cell: [3.084, 3.084, 3.522, 90, 90, 120], atoms: [{ el: 'Mg', f: [0, 0, 0] }, { el: 'B', f: [h, t, 0.5] }], bond: 1.9 },
    { id: 'mg', name: 'Magnesium', sg: 194, cell: [3.209, 3.209, 5.211, 90, 90, 120], atoms: [{ el: 'Mg', f: [h, t, 0.25] }], bond: 3.25 },
    { id: 'wc', name: 'Tungsten carbide', sg: 187, cell: [2.906, 2.906, 2.837, 90, 90, 120], atoms: [{ el: 'W', f: [0, 0, 0] }, { el: 'C', f: [t, h, 0.5] }], bond: 2.3 },
    { id: 'tis2', name: '1T-TiS₂', sg: 164, cell: [3.407, 3.407, 5.695, 90, 90, 120], atoms: [{ el: 'Ti', f: [0, 0, 0] }, { el: 'S', f: [h, t, 0.25] }], bond: 2.6 },
    { id: 'al2o3', name: 'Sapphire, Al₂O₃', sg: 167, cell: [4.761, 4.761, 12.995, 90, 90, 120], atoms: [{ el: 'Al', f: [0, 0, 0.3521] }, { el: 'O', f: [0.3061, 0, 0.25] }], bond: 2.1 },
    { id: 'cuau', name: 'CuAu', sg: 123, cell: [2.800, 2.800, 3.670, 90, 90, 90], atoms: [{ el: 'Au', f: [0, 0, 0] }, { el: 'Cu', f: [0.5, 0.5, 0.5] }], bond: 2.75 },
    { id: 'bafe2as2', name: 'BaFe₂As₂', sg: 139, cell: [3.9625, 3.9625, 13.0168, 90, 90, 90], atoms: [{ el: 'Ba', f: [0, 0, 0] }, { el: 'Fe', f: [0, 0.5, 0.25] }, { el: 'As', f: [0, 0, 0.3545] }], bond: 2.5 },
    { id: 'anatase', name: 'Anatase, TiO₂', sg: 141, cell: [3.785, 3.785, 9.514, 90, 90, 90], atoms: [{ el: 'Ti', f: [0, 0.75, 0.125] }, { el: 'O', f: [0, 0.25, 0.0831] }], bond: 2.1 },
    { id: 'fese', name: 'FeSe', sg: 129, cell: [3.772, 3.772, 5.524, 90, 90, 90], atoms: [{ el: 'Fe', f: [0.75, 0.25, 0] }, { el: 'Se', f: [0.25, 0.25, 0.267] }], bond: 2.5 },
    { id: 'pbtio3', name: 'PbTiO₃', sg: 99, cell: [3.899, 3.899, 4.150, 90, 90, 90], atoms: [{ el: 'Pb', f: [0, 0, 0] }, { el: 'Ti', f: [0.5, 0.5, 0.54] }, { el: 'O', f: [0.5, 0.5, 0.112] }, { el: 'O', f: [0.5, 0, 0.612] }], bond: 2.1 },
    { id: 'catio3', name: 'CaTiO₃', sg: 62, cell: [5.422, 7.651, 5.404, 90, 90, 90], atoms: [{ el: 'Ca', f: [0.4877, 0.25, 0.9916] }, { el: 'Ti', f: [0, 0, 0] }, { el: 'O', f: [0.0313, 0.25, 0.0586] }, { el: 'O', f: [0.288, 0.537, 0.213] }], bond: 2.1 },
    { id: 'zro2', name: 'Baddeleyite, ZrO₂', sg: 14, cell: [5.150, 5.212, 5.317, 90, 99.23, 90], atoms: [{ el: 'Zr', f: [0.2754, 0.0395, 0.2083] }, { el: 'O', f: [0.07, 0.3317, 0.3447] }, { el: 'O', f: [0.4496, 0.7569, 0.4792] }], bond: 2.35 },
    { id: 'alcl3', name: 'AlCl₃', sg: 12, cell: [5.914, 10.234, 6.148, 90, 108.25, 90], atoms: [{ el: 'Al', f: [0, 0.1662, 0] }, { el: 'Cl', f: [0.2147, 0, 0.2263] }, { el: 'Cl', f: [0.7518, 0.8213, 0.2248] }], bond: 2.5 }
  ];
  // what to say about a crystal that shares its group with a better-known one
  const WHY = {
    nacl: 'Two face-centred cubic lattices, one of sodium and one of chlorine, half a cell edge apart. Each ion has six of the other kind around it. MgO and many other oxides are built like this.',
    caf2: 'Calcium sits on a face-centred cubic lattice, with fluorine in every tetrahedral hole. CeO₂ and the nuclear fuel UO₂ have the same structure.',
    cscl: 'It looks body-centred, but it is not: the atom in the middle is of another kind, so the slide by half the diagonal is no symmetry. The lattice is simple cubic with two atoms.',
    hbn: 'An insulator with the honeycomb sheets of graphite, used to wrap and protect graphene. In the crystal each boron atom sits above a nitrogen atom.',
    mos2: 'A layered semiconductor. The crystal has an inversion between its layers, but a single layer has none, and there the band gap becomes direct.',
    mg: 'Hexagonal close packing, the structure of magnesium, zinc, titanium and cobalt. Every second layer lies above the first.'
  };
  const SHORT = { nacl: 'Rock salt', cscl: 'CsCl', diamond: 'Silicon', gaas: 'GaAs', caf2: 'Fluorite, CaF₂', srtio3: 'SrTiO₃', graphite: 'Graphite', hbn: 'Boron nitride', mos2: '2H-MoS₂', gan: 'GaN', tio2: 'Rutile, TiO₂', quartz: 'Quartz', bi2se3: 'Bi₂Se₃', bp: 'Black phosphorus' };
  // crystals230.js holds one for every other group. Its coordinates are rounded, so put simple fractions back.
  const exact = x => (Math.abs(x * 24 - Math.round(x * 24)) < 2e-4 ? Math.round(x * 24) / 24 : x);
  const REST = window.CG_MORE.map(c => ({ id: c.id, sg: c.sg, name: c.name, cell: c.cell, atoms: c.at.map(a => ({ el: a[0], f: a.slice(1).map(exact) })), pairs: new Map(c.pairs), why: c.why, note: c.note, src: c.src }));
  const ALL = window.SG_CRYSTALS.map(c => Object.assign({}, c, { name: SHORT[c.id], why: WHY[c.id] })).concat(MORE.map(c => Object.assign(c, { why: WHY[c.id] })), REST);
  // the groups, and one reason a student meets each of them
  const COMMON = [
    { n: 221, set: 'Cubic', ids: ['srtio3', 'cscl'], why: 'The ideal perovskite. It has all 48 point operations of the cube, each of them without a slide.' },
    { n: 225, set: 'Cubic', ids: ['cu', 'nacl', 'caf2'], why: 'The face-centred cubic metals, copper, silver, gold and aluminium, and rock salt as well.' },
    { n: 229, set: 'Cubic', ids: ['fe'], why: 'The body-centred cubic metals: iron, tungsten, sodium.' },
    { n: 227, set: 'Cubic', ids: ['diamond'], why: 'Silicon, germanium and diamond, the main crystal of this course. Its quarter-turns and its mirrors across the cube axes work only with a slide.' },
    { n: 216, set: 'Cubic', ids: ['gaas'], why: 'GaAs and most III–V semiconductors. It is silicon with two kinds of atom, so the inversion is gone.' },
    { n: 198, set: 'Cubic', ids: ['mnsi'], why: 'MnSi, the magnet where a lattice of skyrmions was first seen, and also FeGe and CoSi. Only turns and screws: these crystals are left- or right-handed.' },
    { n: 194, set: 'Hexagonal', ids: ['graphite', 'mos2', 'hbn', 'mg'], why: 'Graphite, 2H-MoS₂, boron nitride and the hexagonal close-packed metals. A 6₃ screw turns each layer into the next.' },
    { n: 191, set: 'Hexagonal', ids: ['mgb2'], why: 'MgB₂, a superconductor up to 39 K, and the kagome metals. Its layers are stacked straight above each other.' },
    { n: 186, set: 'Hexagonal', ids: ['gan'], why: 'Wurtzite: GaN and ZnO. No move turns the c axis upside down, so the crystal can be polar.' },
    { n: 187, set: 'Hexagonal', ids: ['wc'], why: 'A horizontal mirror and no inversion. A single layer of MoS₂ has this same point group, D₃ₕ.' },
    { n: 166, set: 'Trigonal', ids: ['bi2se3'], why: 'Bi₂Se₃ and Bi₂Te₃, the best-known topological insulators, and rhombohedral graphite.' },
    { n: 164, set: 'Trigonal', ids: ['tis2'], why: 'The 1T layered crystals: TiS₂, TiSe₂, and the hydroxides such as Mg(OH)₂.' },
    { n: 167, set: 'Trigonal', ids: ['al2o3'], why: 'Sapphire, ruby and calcite. Its upright reflections work only with a slide, here by half of c.' },
    { n: 152, set: 'Trigonal', ids: ['quartz'], why: 'Quartz, and tellurium. Its atoms wind round 3₁ screw axes, so the crystal is chiral.' },
    { n: 123, set: 'Tetragonal', ids: ['cuau'], why: 'A cube stretched along one axis. CuAu and FePt order this way, and FePt stores the bits in the newest hard disks.' },
    { n: 139, set: 'Tetragonal', ids: ['bafe2as2'], why: 'BaFe₂As₂, the parent of an iron superconductor, and the ideal structure of many layered copper oxides.' },
    { n: 129, set: 'Tetragonal', ids: ['fese'], why: 'FeSe, the simplest iron superconductor. A glide joins the two iron atoms of the cell.' },
    { n: 136, set: 'Tetragonal', ids: ['tio2'], why: 'Rutile. RuO₂ and the antiferromagnet MnF₂ have this structure too.' },
    { n: 141, set: 'Tetragonal', ids: ['anatase'], why: 'Anatase and white tin. Silicon stretched along a cube edge falls to this group too.' },
    { n: 99, set: 'Tetragonal', ids: ['pbtio3'], why: 'PbTiO₃ and BaTiO₃ at room temperature: a perovskite whose titanium has moved off centre, so it is ferroelectric.' },
    { n: 62, set: 'Lower', ids: ['catio3'], why: 'The most common perovskite of all: tilted octahedra, as in CaTiO₃ and the rare-earth ferrites and manganites.' },
    { n: 64, set: 'Lower', ids: ['bp'], why: 'Black phosphorus, a puckered layered semiconductor. Older books write this group as Cmca.' },
    { n: 14, set: 'Lower', ids: ['zro2'], why: 'The most common group among molecular crystals, and zirconia at room temperature.' },
    { n: 12, set: 'Lower', ids: ['alcl3'], why: 'Layered halides such as AlCl₃ and CrCl₃ at room temperature: honeycomb sheets, stacked with a sideways shift.' }
  ];

  const GROUPS = window.SG.DATA.map(d => {
    const n = d[0], q = COMMON.find(g => g.n === n), more = REST.filter(c => c.sg === n).map(c => c.id);
    return { n, set: q ? q.set : null, ids: (q ? q.ids : []).concat(more), why: q ? q.why : null };
  });

  // ---------- crystals to distort. build(v) returns the drawn cell and its atoms; physics.js finds the group from those alone ----------
  const G = window.SG, norm = G.norm, A = '#2f9e8f', B = '#7a8791', O = '#d0342c', SI = '#7d8c96', GA = '#c77d2e', AS = '#7b3fa0', FE = '#a8562f', X = '#4f7fb5';
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const strain = (s, d) => { const u = G.scl(d, 1 / norm(d)), t = -0.3 * s; return [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 + t : 0) + (s - t) * u[i] * u[j])); };
  const DIRS = [['001', '[001]', [0, 0, 1]], ['110', '[110]', [1, 1, 0]], ['111', '[111]', [1, 1, 1]]], dir = v => DIRS.find(d => d[0] === v.dir)[2];
  const diag = (a, b, c) => [[a, 0, 0], [0, b, 0], [0, 0, c]];
  const octa = (c, r) => { const q = r.map(d => G.add(c, d)), out = []; [0, 1].forEach(i => [2, 3].forEach(j => [4, 5].forEach(k => out.push([q[i], q[j], q[k]])))); return out; };
  const DISTORT = [
    {
      id: 'ferro', name: 'Perovskite', sub: 'pushed off centre, as in BaTiO₃', from: 221,
      sliders: [{ id: 'push', label: 'Push the titanium', min: 0, max: 16, step: 2, unit: '% of a' }, { id: 'stretch', label: 'Stretch along c', min: 0, max: 16, step: 2, unit: '%' }],
      choice: { id: 'dir', label: 'Push it towards', options: DIRS.map(d => [d[0], { '001': 'A face', '110': 'An edge', '111': 'A corner' }[d[0]]]) },
      build: v => {
        const d = G.scl(dir(v), v.push / 100 / norm(dir(v))), c = [0.5, 0.5, 0.5];
        return { M: diag(1, 1, 1 + v.stretch / 100), atoms: [{ f: [0, 0, 0], kind: 'A', name: 'barium', col: A, r: 0.12 }, { f: G.add(c, d), kind: 'B', name: 'titanium', col: B, r: 0.095 }, { f: [0.5, 0.5, 0], kind: 'O', name: 'oxygen', col: O, r: 0.075 }, { f: [0.5, 0, 0.5], kind: 'O', col: O, r: 0.075 }, { f: [0, 0.5, 0.5], kind: 'O', col: O, r: 0.075 }], polys: octa(c, [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.5], [0, 0, -0.5]]), bond: 0.72, pair: 'BO' };
      },
      tree: { nodes: { 221: [1.5, 0], 123: [0, 1], 99: [1, 2], 38: [2, 2], 160: [3, 2], 8: [2, 3] }, edges: [[221, 123, 'stretch'], [221, 160, 'corner'], [221, 99, 'face'], [221, 38, 'edge'], [123, 99, ''], [123, 38, ''], [99, 8, ''], [38, 8, ''], [160, 8, 'stretch']] },
      say: {
        221: 'The cube. Titanium sits at the exact centre of its oxygen octahedron, where all 48 point operations leave it in place. BaTiO₃ is like this above about 120 °C.',
        123: 'Stretched along c, the cube keeps 16 of its 48 operations. This is what growing a thin film on a slightly mismatched crystal does. x and y are still equivalent and z is not, so a set of three equal d levels (t<sub>2g</sub>) splits into two and one.',
        99: 'Titanium has moved towards a face, and only the moves that keep the c axis pointing up survive. There is no inversion left, so the crystal carries an electric polarization. This is BaTiO₃ at room temperature.',
        38: 'Titanium has moved towards an edge. Only a half-turn and two mirrors keep that direction. BaTiO₃ is like this between about 0 and −90 °C.',
        160: 'Titanium has moved towards a corner. The three-fold turns about that body diagonal survive, with three mirrors. This is the coldest phase of BaTiO₃, below about −90 °C.',
        8: 'The push and the stretch point in different directions. A single mirror contains both, and it is all that is left. The strong piezoelectric PZT has a phase with this group.'
      }
    },
    {
      id: 'silicon', name: 'Silicon', sub: 'strained, or turned into GaAs', from: 227,
      sliders: [{ id: 'diff', label: 'Make the two atoms different', min: 0, max: 100, step: 10, unit: '%' }, { id: 'stretch', label: 'Stretch the crystal', min: 0, max: 16, step: 2, unit: '%' }],
      choice: { id: 'dir', label: 'Stretch it along', options: DIRS.map(d => [d[0], d[1]]) },
      build: v => {
        const q = v.diff / 100, at = []; [[0, 0, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]].forEach(c => { at.push({ f: c, kind: 'A', col: mix(SI, GA, q), r: 0.075 }, { f: G.add(c, [0.25, 0.25, 0.25]), kind: q ? 'B' : 'A', col: mix(SI, AS, q), r: 0.075 + 0.01 * q }); });
        return { M: strain(v.stretch / 100, dir(v)), atoms: at, bond: 0.52 };
      },
      tree: { nodes: { 227: [1.5, 0], 216: [3, 1], 141: [0, 1], 166: [1, 1], 74: [2, 1], 119: [0, 2], 160: [1, 2], 44: [2, 2] }, edges: [[227, 216, 'two kinds'], [227, 141, '[001]'], [227, 166, '[111]'], [227, 74, '[110]'], [141, 119, 'two kinds'], [166, 160, ''], [74, 44, ''], [216, 119, ''], [216, 160, ''], [216, 44, '']] },
      say: {
        227: 'Silicon. Each atom has only the 24 operations of a tetrahedron around it. The other 24, inversion among them, swap the two atoms of the primitive cell, and are allowed because both are silicon.',
        216: 'Two different atoms, as in GaAs. The 24 operations that swapped them are gone, inversion among them. Bands that had to stick together in pairs at X in silicon can now separate.',
        141: 'Stretched along a cube edge. The three-fold axes are gone, so the three equal p-like states at the top of the valence band split into a pair and a single. Chip makers strain silicon to change its bands.',
        166: 'Stretched along a body diagonal. That one three-fold axis survives and the other three do not. The top of the valence band splits into a pair and a single again, a different pair this time.',
        74: 'Stretched along a face diagonal. No axis higher than a half-turn is left, and D₂ₕ has no irrep of dimension two. All three states at the top of the valence band can now have different energies.',
        119: 'Two kinds of atom, stretched along a cube edge. The S₄ moves survive along that axis: turn by 90° and reflect.',
        160: 'Two kinds of atom, stretched along a body diagonal. This crystal has a polar axis, so stretching GaAs along [111] can polarize it: that is piezoelectricity.',
        44: 'Two kinds of atom, stretched along a face diagonal. Four operations are left out of 48. The surviving half-turn axis is [001], and it is polar.'
      }
    },
    {
      id: 'bain', name: 'Iron', sub: 'from bcc to fcc in one stretch', from: 229,
      sliders: [{ id: 'bain', label: 'Stretch along c', min: 0, max: 100, step: 10, show: v => `c/a = ${(1 + (Math.SQRT2 - 1) * v / 100).toFixed(2)}` }, { id: 'diff', label: 'Make the centre atom different', min: 0, max: 100, step: 10, unit: '%' }],
      build: v => { const r = 1 + (Math.SQRT2 - 1) * v.bain / 100, a = Math.pow(r, -1 / 3), q = v.diff / 100; return { M: diag(a, a, a * r), atoms: [{ f: [0, 0, 0], kind: 'A', col: FE, r: 0.14 }, { f: [0.5, 0.5, 0.5], kind: q ? 'B' : 'A', col: mix(FE, X, q), r: 0.14 }], bond: 0.9 }; },
      tree: { nodes: { 229: [0, 0], 225: [2, 0], 139: [1, 1], 221: [0, 1], 123: [1, 2] }, edges: [[229, 139, 'stretch'], [225, 139, 'squash'], [229, 221, 'two kinds'], [139, 123, 'two kinds'], [221, 123, 'stretch']] },
      say: {
        229: 'Iron at room temperature: body-centred cubic. The outlined cell holds two atoms, and a slide by half its diagonal is a symmetry.',
        139: 'Stretched a little, the cube becomes a square prism, and 16 of the 48 operations survive. Hard steel is like this: carbon stretches the iron lattice by a few per cent. Keep going to the end of the slider.',
        225: 'At c/a = √2 the symmetry jumps up again. The lattice is now face-centred cubic, seen in a cell turned by 45°, and 32 new operations have appeared. This route from bcc to fcc iron is called the Bain path.',
        221: 'Two kinds of atom, as in the alloy FeCo. All 48 point operations survive, but the slide by half the diagonal does not. The lattice is no longer body-centred: it is simple cubic with two atoms.',
        123: 'Two kinds of atom and a stretch. Even at c/a = √2, where the positions are those of an fcc crystal, the two kinds lie in alternate layers and the crystal stays tetragonal. CuAu and FePt are ordered this way.'
      }
    },
    {
      id: 'tilt', name: 'Turning octahedra', sub: 'as in cold SrTiO₃', from: 221,
      sliders: [{ id: 'turn', label: 'Turn the octahedra', min: 0, max: 16, step: 2, unit: '°' }, { id: 'stretch', label: 'Stretch along c', min: 0, max: 16, step: 2, unit: '%' }],
      choice: { id: 'dir', label: 'The next layer up turns', options: [['opp', 'The opposite way'], ['same', 'The same way']] },
      build: v => {
        const q = Math.tan(v.turn * Math.PI / 180), at = [], polys = [];
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
          const s = (i + j) % 2 ? -q : q, z = v.dir === 'opp' && k ? -s : s, c = [(i + 0.5) / 2, (j + 0.5) / 2, (k + 0.5) / 2], d = [[0.25, 0.25 * z, 0], [-0.25, -0.25 * z, 0], [-0.25 * z, 0.25, 0], [0.25 * z, -0.25, 0], [0, 0, 0.25], [0, 0, -0.25]];
          at.push({ f: [i / 2, j / 2, k / 2], kind: 'A', col: A, r: 0.05 }, { f: c, kind: 'B', col: B, r: 0.04 }); [1, 3, 5].forEach(m => at.push({ f: G.add(c, d[m]).map(x => (x < -1e-9 ? x + 1 : x > 1 - 1e-9 ? x - 1 : x)), kind: 'O', col: O, r: 0.034 })); polys.push(...octa(c, d));
        }
        return { M: diag(1, 1, 1 + v.stretch / 100), atoms: at, polys, bond: 0 };
      },
      tree: { nodes: { 221: [1, 0], 123: [1, 1], 140: [0, 2], 127: [2, 2] }, edges: [[221, 123, 'stretch'], [123, 140, 'opposite'], [123, 127, 'same way']] },
      say: {
        221: 'Eight octahedra that share corners, all in line. The outlined block is eight times bigger than it needs to be: one octahedron makes a cell.',
        123: 'Stretched, but not turned. Each octahedron still makes a cell of its own.',
        140: 'Each octahedron turns, its neighbours in the layer turn the other way, and so does the one above. The primitive cell has doubled: half of the slides are lost, along with 32 of the 48 point operations. SrTiO₃ does this when it is cooled below 105 K.',
        127: 'Neighbours in a layer turn opposite ways, and the layers above follow exactly. The point group is D₄ₕ, the same as when the layers turn opposite ways, but the lattice is different, so this is another space group. CsPbBr₃ is usually given this group between about 90 and 130 °C.'
      }
    }
  ];
  window.CG_DATA = { CRYSTALS: ALL, GROUPS, DISTORT, crystal: id => ALL.find(c => c.id === id), COMMON, group: n => GROUPS[n - 1] };
})();
