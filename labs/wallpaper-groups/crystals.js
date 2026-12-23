/* Wallpaper groups lab: the crystals of the tab that breaks the symmetry, each with the distortions that lower its symmetry.
   build(v) returns the cell M (columns a and b, in the plane) and the atoms in cell coordinates.
   Nothing here states a group: physics.js finds it from the atoms. */
(function (root) {
  'use strict';
  const W = root.WP || require('./physics.js');
  const rad = d => d * Math.PI / 180, rot = d => [[Math.cos(rad(d)), -Math.sin(rad(d))], [Math.sin(rad(d)), Math.cos(rad(d))]];
  // stretch by s along the direction at angle deg, with a small squeeze across it
  const strain = (s, deg) => { const c = Math.cos(rad(deg)), n = Math.sin(rad(deg)), t = -0.15 * s, d = s - t; return [[1 + t + d * c * c, d * c * n], [d * c * n, 1 + t + d * n * n]]; };
  const SLATE = '#4d6475', GOLD = '#d9932b', BLUE = '#3b7fc0', OXY = '#3b8f8a';
  const CRYSTALS = [
    {
      id: 'square', name: 'Square lattice', sub: 'one atom per cell',
      sliders: [{ id: 'stretch', label: 'Stretch b', min: 0, max: 30, step: 2, unit: '%' }, { id: 'lean', label: 'Lean the cell over', min: 0, max: 20, step: 2, unit: '°' }],
      build: v => ({ M: W.shape(1, 1 + v.stretch / 100, 90 - v.lean), atoms: [{ x: [0, 0], kind: 'A', col: SLATE, r: 0.15 }], bonds: [[0, 0, [1, 0]], [0, 0, [0, 1]]] }),
      tree: { nodes: { p4mm: [1, 0], p2mm: [0, 1], c2mm: [2, 1], p2: [1, 2] }, edges: [['p4mm', 'p2mm', 'stretch'], ['p4mm', 'c2mm', 'lean'], ['p2mm', 'p2', 'lean'], ['c2mm', 'p2', 'stretch']] },
      say: {
        p4mm: 'The square has four quarter-turns and four mirrors: the point group C₄ᵥ of the course. A p<sub>x</sub> orbital turned by 90° becomes p<sub>y</sub>, so the two must have the same energy.',
        p2mm: 'The quarter-turns and the two diagonal mirrors are gone. Nothing turns p<sub>x</sub> into p<sub>y</sub> any more, so the pair is free to split: C₄ᵥ has a two-dimensional irrep, E, and C₂ᵥ has none.',
        c2mm: 'All four sides are still equal, but the corners are not square: a rhombus. It keeps the mirrors along its diagonals and loses the two along its sides, the opposite of stretching.',
        p2: 'Stretched and leaning, the lattice keeps only its half-turns. Every 2D lattice has those: turning a lattice by 180° sends each lattice vector to its negative.'
      }
    },
    {
      id: 'honeycomb', name: 'Honeycomb', sub: 'graphene, boron nitride',
      sliders: [{ id: 'diff', label: 'Make the two atoms different', min: 0, max: 100, step: 10, unit: '%' }, { id: 'stretch', label: 'Stretch the sheet', min: 0, max: 20, step: 2, unit: '%' }],
      choice: { id: 'dir', label: 'Stretch it', options: [[0, 'Across a bond'], [90, 'Along a bond'], [15, 'Slanted']] },
      build: v => {
        const t = v.diff / 100, mix = (a, b) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
        return { M: W.mm(strain(v.stretch / 100, v.dir), W.LATTICES.hex.M), atoms: [{ x: [1 / 3, 2 / 3], kind: 'A', col: mix(SLATE, BLUE), r: 0.12 + 0.02 * t }, { x: [2 / 3, 1 / 3], kind: t > 0 ? 'B' : 'A', col: mix(SLATE, GOLD), r: 0.12 - 0.025 * t }], bonds: [[0, 1, [0, 0]], [0, 1, [0, 1]], [0, 1, [-1, 0]]] };
      },
      tree: { nodes: { p6mm: [1, 0], p3m1: [0, 1], c2mm: [2, 1], cm: [0, 2], p2: [2, 2], p1: [1, 3] }, edges: [['p6mm', 'p3m1', 'two kinds'], ['p6mm', 'c2mm', 'stretch'], ['p3m1', 'cm', 'stretch'], ['c2mm', 'cm', ''], ['c2mm', 'p2', 'slanted'], ['cm', 'p1', ''], ['p2', 'p1', 'two kinds']] },
      say: {
        p6mm: 'Graphene. Six-fold turns about the empty centre of a hexagon swap the two atoms of the cell, which is allowed because both are carbon.',
        p3m1: 'Two different atoms, as in a sheet of boron nitride. Every move that swapped the two is gone: the six-fold and two-fold turns, and three of the six mirrors. At the K point the symmetry falls from C₃ᵥ to C₃, which has no two-dimensional irrep, so the two bands that touch in graphene can separate.',
        c2mm: 'A stretched sheet of graphene keeps its half-turns, which still swap the two atoms. Together with time reversal, that is why a small stretch moves graphene\'s Dirac points away from K but does not open a gap.',
        cm: 'Two kinds of atom and a stretch along or across a bond: one family of mirrors is all that survives, with glide lines midway between them.',
        p2: 'Stretched in a slanted direction, the sheet loses every mirror. The half-turns stay, because any uniform stretch keeps them.',
        p1: 'Only the lattice translations are left. The other sixteen groups all have something more.'
      }
    },
    {
      id: 'rotating', name: 'Turning squares', sub: 'as in perovskite layers',
      sliders: [{ id: 'turn', label: 'Turn the squares', min: 0, max: 20, step: 2, unit: '°' }, { id: 'stretch', label: 'Stretch along the big cell', min: 0, max: 20, step: 2, unit: '%' }],
      build: v => {
        const d = 0.25 * Math.tan(rad(v.turn)), x = 0.25 + d, O = p => ({ x: p, kind: 'O', col: OXY, r: 0.085 }), q = Math.SQRT1_2 * 1.7;
        return {
          M: W.mm(rot(-45), W.shape(q * (1 + v.stretch / 100), q, 90)),
          atoms: [{ x: [0, 0], kind: 'M', col: SLATE, r: 0.13 }, { x: [0.5, 0.5], kind: 'M', col: SLATE, r: 0.13 }, O([x, x + 0.5]), O([1 - x, 0.5 - x]), O([0.5 - x, x]), O([x + 0.5, 1 - x])],
          polys: [[[0.5 - x, x], [-x, 0.5 - x], [x - 0.5, -x], [x, x - 0.5]], [[x + 0.5, 1 - x], [x, x + 0.5], [0.5 - x, x], [1 - x, 0.5 - x]]]
        };
      },
      tree: { nodes: { p4mm: [1, 0], p4gm: [0, 1], c2mm: [2, 1], p2gg: [1, 2] }, edges: [['p4mm', 'p4gm', 'turn'], ['p4mm', 'c2mm', 'stretch'], ['p4gm', 'p2gg', 'stretch'], ['c2mm', 'p2gg', 'turn']] },
      say: {
        p4mm: 'Corner-sharing squares, all lined up. The outlined cell holds two of them, but it is twice as big as it needs to be: a slide by half its diagonal is already a symmetry.',
        p4gm: 'Neighbouring squares turn opposite ways, as layers of octahedra do in many perovskites. The slide by half the diagonal is no longer a symmetry by itself, so the cell doubles. No mirror passes through a square\'s centre now: half of the mirror directions survive only on lines between the squares, and the other half only as glides.',
        c2mm: 'Stretching along the big cell pulls each square into a rhombus. The quarter-turns go; the mirrors along the stretch and across it stay.',
        p2gg: 'Turned and stretched: half-turns and glides, and not a single mirror. The point group still counts two reflections, because a glide reflects too.'
      }
    },
    {
      id: 'polar', name: 'Off-centre atom', sub: 'as in a ferroelectric',
      sliders: [{ id: 'shift', label: 'Push the middle atom', min: 0, max: 18, step: 2, unit: '% of a' }],
      choice: { id: 'dir', label: 'Push it', options: [[0, 'Along a side'], [45, 'Along a diagonal'], [20, 'Slanted']] },
      build: v => ({ M: W.shape(1, 1, 90), atoms: [{ x: [0, 0], kind: 'A', col: SLATE, r: 0.14 }, { x: [0.5 + v.shift / 100 * Math.cos(rad(v.dir)), 0.5 + v.shift / 100 * Math.sin(rad(v.dir))], kind: 'B', col: GOLD, r: 0.1 }], bonds: [[0, 0, [1, 0]], [0, 0, [0, 1]]] }),
      tree: { nodes: { p4mm: [1, 0], pm: [0, 1], cm: [2, 1], p1: [1, 2] }, edges: [['p4mm', 'pm', 'along a side'], ['p4mm', 'cm', 'diagonal'], ['pm', 'p1', 'slanted'], ['cm', 'p1', 'slanted']] },
      say: {
        p4mm: 'An atom at the exact centre of the square leaves every symmetry of the square lattice in place.',
        pm: 'Pushed towards a side, the atom gives the crystal a direction. Every rotation is gone, and only the mirrors that contain the push survive. With no rotation left, the crystal can hold an electric polarization in the plane.',
        cm: 'Pushed towards a corner, the atom keeps the diagonal mirrors that contain the push. The lattice is still a perfect square, but the crystal is not: the group is that of a centred rectangle, cm.',
        p1: 'Pushed in no special direction, the atom breaks everything except the translations.'
      }
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = CRYSTALS; else root.WP_CRYSTALS = CRYSTALS;
})(typeof window === 'undefined' ? globalThis : window);
