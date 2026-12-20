"""Reduce PubChem's periodic table to the fields the Elements page shows, with our corrections.

Source: PubChem Periodic Table, National Center for Biotechnology Information (NIH), public domain.
        https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON   (downloaded 20 Dec 2026, 44 KB)

  python3 build_elements_json.py path/to/pubchem_periodictable.json   -> elements.json (next to this script)

Values stay as PubChem's strings, so their significant figures are kept. Units: atomic weight in u,
ionization energy in eV, melting and boiling points in K, density in g/cm³ (the page shows gases in g/L).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))

# Field on the page <- PubChem column
FIELDS = {
    'z': 'AtomicNumber', 'sym': 'Symbol', 'name': 'Name', 'mass': 'AtomicWeight',
    'config': 'ElectronConfiguration', 'en': 'Electronegativity', 'ie': 'IonizationEnergy',
    'state': 'StandardState', 'mp': 'MeltingPoint', 'bp': 'BoilingPoint', 'density': 'Density',
    'cat': 'GroupBlock',
}

# Corrections after the spot-check against NIST, 20 Dec 2026 (see README.md). A note is shown in place of a missing value.
CORRECTIONS = {
    'He': {'mp': None, 'mpNote': 'none at 1 atm: helium never freezes; it turns solid only above about 25 atm'},  # PubChem: 0.95 K (under pressure)
    'Ne': {'bp': '27.10'},     # PubChem 27.07; NIST WebBook fluid data: 27.1000 K at 0.101325 MPa
    'Hg': {'bp': '629.81'},    # PubChem 629.88; NIST WebBook: 629.81 ± 0.01 K, a thermometry fixed point
    'As': {'mp': None, 'mpNote': 'none at 1 atm: arsenic melts (1090 K) only under pressure',      # PubChem: mp 1090 K, bp 887 K
           'bp': None, 'bpNote': 'none at 1 atm: arsenic sublimes, solid to gas, at 887 K (614 °C)'},
    # First ionization energies PubChem gives coarsely, from the NIST Atomic Spectra Database (rounded to 0.001 eV)
    'Os': {'ie': '8.438'},     # PubChem 8.7;  NIST 8.43823(20) eV
    'Ir': {'ie': '8.967'},     # PubChem 9.1;  NIST 8.96702(22) eV
    'Pt': {'ie': '8.959'},     # PubChem 9;    NIST 8.95883(10) eV
    'At': {'ie': '9.318'},     # PubChem 9.5;  NIST 9.31751(8) eV
    'Fr': {'ie': '4.073'},     # PubChem 3.9;  NIST 4.0727411(11) eV
}


# Elements with no stable isotope and no standard atomic weight: PubChem's "atomic weight" is the mass of one isotope
ISOTOPE_MASS = {43, 61} | set(range(84, 90)) | set(range(93, 119))


def order_config(c):
    """PubChem writes configurations in mixed orders ([Ar]4s2 3d6, [Ar]3d5 4s1); put the subshells in one order, by n then l"""
    m = re.fullmatch(r'\s*(\[[A-Z][a-z]?\])?\s*(.*?)\s*(\((?:predicted|calculated)\))?\s*', c)
    core, rest, note = m.groups()
    terms = rest.split()
    assert all(re.fullmatch(r'[1-7][spdf]\d{1,2}', t) for t in terms), f'unexpected configuration {c!r}'
    terms.sort(key=lambda t: (int(t[0]), 'spdf'.index(t[1])))
    return (core or '') + ' '.join(terms) + (' ' + note if note else '')


def main(src):
    table = json.load(open(src, encoding='utf-8'))['Table']
    cols = table['Columns']['Column']
    out = []
    for r in table['Row']:
        row = dict(zip(cols, r['Cell']))
        e = {k: (row[v].strip() or None) for k, v in FIELDS.items()}
        e['z'] = int(e['z'])
        st = e['state'] or ''
        if st.startswith('Expected to be a '):       # the heaviest elements: a prediction, not a measurement
            e['state'], e['predicted'] = st[len('Expected to be a '):], True
        if e['z'] >= 100:                             # from fermium on, no weighable sample has been made: PubChem's
            e['predicted'] = True                     # state, melting point and density are estimates
        if e['config']: e['config'] = order_config(e['config'])
        if e['z'] in ISOTOPE_MASS: e['massIsotope'] = True
        e.update(CORRECTIONS.get(e['sym'], {}))
        out.append(e)
    assert [e['z'] for e in out] == list(range(1, 119)), 'expected elements 1-118 in order'
    dst = os.path.join(HERE, 'elements.json')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False, separators=(',', ':')) for e in out) + '\n]\n')
    print(dst, len(out), 'elements')


if __name__ == '__main__':
    main(sys.argv[1])
