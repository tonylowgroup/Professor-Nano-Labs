# Professor Nano Labs

Interactive companion labs for the Professor Nano YouTube channel. The site is
plain HTML, CSS and JavaScript with no build step, so it can be served directly
by GitHub Pages.

## Layout

```
index.html            Homepage
assets/css/site.css   Shared styles: top bar, footer, buttons, cards, colour tokens
assets/css/lab.css    Shared lab components: controls, stat tiles, plots, questions
assets/js/hero.js     Homepage wave-packet animation
assets/js/tracks.js   Homepage labs: track tiles, one track at a time (index.html#quantum-foundations)
assets/js/nav.js      Homepage menu: lights up Labs, About or Summer school when its section is on screen
assets/js/plot.js     Small canvas plotting helper used by the labs
assets/js/bloch-sphere.js
                      Sphere drawing shared by the quantum computing, magnetization and quantum geometry labs
assets/img/           Favicon and images
elements/             The Elements page (elements/#he opens helium): an interactive periodic table for the
                      Critical Elements videos. See "Elements page" below.
courses/              The Courses page: one card per lecture course. See "Courses page" below.
labs/<name>/          One folder per lab: index.html, physics.js, lab.js (some add views.js);
                      the quantum metric lab has metric.js, and also loads the Berry phase
                      lab's physics.js and views.js; the space groups lab has data.js (all 230
                      groups, from gemmi) and crystals.js; the wallpaper groups lab has crystals.js
                      (the crystals to distort) and finds their groups in physics.js
```

## Labs

| Track | Lab | Folder |
|---|---|---|
| Quantum foundations | Gaussian Wave Packet | `labs/gaussian-wave-packet/` |
| Quantum foundations | Quantum Harmonic Oscillator: Ladders and Coherent States | `labs/harmonic-oscillator/` |
| Quantum foundations | The Hydrogen Atom: Orbitals and Spectral Lines | `labs/hydrogen-atom/` |
| Quantum foundations | Blackbody Radiation | `labs/blackbody-radiation/` |
| Quantum foundations | Perturbation Theory: Small Pushes, Order by Order | `labs/perturbation-theory/` |
| Quantum foundations | The Double Slit, One Particle at a Time | `labs/double-slit/` |
| Quantum foundations | The Quantum Eraser | `labs/quantum-eraser/` |
| Quantum foundations | A Watched Atom: The Quantum Zeno Effect | `labs/watched-atom/` |
| Quantum computing | Qubits on the Bloch Sphere | `labs/qubits-bloch-sphere/` |
| Quantum computing | Entanglement: Correlations No Coin Can Fake | `labs/entanglement-bell-test/` |
| Quantum computing | Three Qubits: Toffoli Gates and Teleportation | `labs/three-qubits-teleportation/` |
| Quantum computing | Trapped Ions and Phonon Sidebands | `labs/trapped-ion-qubit/` |
| Quantum computing | Sum Over Paths: Why Quantum Is Hard to Simulate | `labs/sum-over-paths/` |
| Crystals & energy bands | 14 Bravais Lattices in 3D | `labs/bravais-lattices/` |
| Crystals & energy bands | From Atoms to a Band | `labs/atoms-to-a-band/` |
| Crystals & energy bands | Graphene Band Structure: From Tight Binding to Dirac Cones | `labs/graphene-bands/` |
| Crystals & energy bands | Graphene Electrostatics and Quantum Capacitance | `labs/graphene-electrostatics/` |
| Crystals & energy bands | Twisted Bilayer Graphene | `labs/twisted-bilayer/` |
| Crystals & energy bands | The Lattice Wake | `labs/lattice-wake/` |
| Quantum geometry | Berry Phase, Connection and Curvature | `labs/berry-phase/` |
| Quantum geometry | The Quantum Metric | `labs/quantum-metric/` |
| Quantum geometry | Pairs in a Flat Band | `labs/flat-band-pairs/` |
| Nanoscale transport | Graphene Ballistic Transport | `labs/graphene-ballistic-transport/` |
| Nanoscale transport | Physics of the Nanoscale Transistor | `labs/nanoscale-transistor/` |
| Spintronics | Magnetization Dynamics and the LLG Equation | `labs/magnetization-dynamics/` |
| Spintronics | Tunnelling Magnetoresistance | `labs/tunneling-magnetoresistance/` |
| Spintronics | Altermagnets: Spin-Split Bands | `labs/altermagnet/` |
| Electromagnetism | Divergence and Curl: Reading Maxwell's Equations | `labs/divergence-curl/` |
| Electromagnetism | The Lorentz Transformation: Clocks, Trains and Light | `labs/lorentz-transformation/` |
| Symmetry | The 230 Space Groups | `labs/space-groups/` |
| Symmetry | The 17 Wallpaper Groups | `labs/wallpaper-groups/` |
| Symmetry | A Crystal for Every Space Group | `labs/common-space-groups/` |
| Symmetry | Cross, Repel or Split? | `labs/cross-repel-split/` |
| Symmetry | Don't Guess, Project | `labs/projection-method/` |

Each lab folder holds its page, its JavaScript and its companion Jupyter
notebook (saved without outputs). The wallpaper groups lab, the common space
groups lab, the cross, repel or split lab and the projection method lab have no notebook yet. The common space groups lab also loads `data.js`, `physics.js` and
`crystals.js` from `labs/space-groups/`. The cross, repel or split lab and the
projection method lab also load `physics.js` from `labs/wallpaper-groups/`, for the groups and their character tables.

## Elements page

`elements/` holds an interactive periodic table for the Critical Elements series, one element per video.
Hovering over a tile shows the element's properties; elements with an episode are lit (▶) and open a panel
with the video (click to play, from youtube-nocookie.com), the summary card to download, and the key facts
as text. Each element has its own link, for example `professornano.me/elements/#he`, for the video description.

| File | What it holds |
|---|---|
| `elements/data/elements.json` | Properties of all 118 elements, from PubChem's periodic table (public domain), reduced and corrected by `elements/data/build_elements_json.py`; see `elements/data/README.md` |
| `elements/data/episodes.json` | One entry per episode: symbol, title, YouTube id (`null` shows "Video coming soon"), thumbnail, card, facts file, links, related labs |
| `elements/cards/<symbol>.png`, `<symbol>_facts.json` | The episode's summary card and the same lines as text, both written by the episode's `make_summary_card.py` |

To add an episode: copy its card and facts file into `elements/cards/`, add its entry to `episodes.json`, and
add it to the plain episode list in `elements/index.html` (shown without JavaScript). When the video is public,
set `youtube` to its id and `thumbnail` to a copy of its thumbnail in `elements/cards/`.

## Courses page

`courses/index.html` holds one card per lecture course; `courses.css` styles them. A course with a website is a
`course course--open` card whose title links to it (the whole card is clickable). A course still to come has a
"Coming soon" chip and no link: to open it, add `course--open`, put a `course__link` around its title, and replace the
chip with the `course__go` line. The pictures in `courses/images/` are calculated by `make_covers.py` in the same folder.

## Track colours

Each track has its own accent colour, set in `assets/css/site.css`:
quantum foundations (violet), quantum computing (berry), crystals and
energy bands (emerald), quantum geometry (gold), nanoscale transport (copper), spintronics (cobalt blue), electromagnetism (teal) and symmetry (olive). A lab page picks its colour with
`<html data-track="quantum">` (or `computing`, `crystals`, `geometry`, `transport`, `spintronics`, `fields`, `symmetry`); on the homepage
each track row carries the same attribute. Everything inside follows the
`--brand` tokens, so new labs need no extra colour work.

## Menu colours

Each item of the top menu lights up in its own colour, bold, while its page or homepage section is open. The colours are
the `--lit-…` values on `.site-nav` in `assets/css/site.css`, given out by position, so keep the items in the same order
on every page. A page lights its item with `aria-current="page"`.

## Preview locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.
