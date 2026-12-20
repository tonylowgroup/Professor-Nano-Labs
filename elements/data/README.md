# Elements page data

## elements.json

Properties of all 118 elements, from the **PubChem Periodic Table** (National Center for Biotechnology
Information, US National Institutes of Health; public domain):
`https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON`, downloaded 20 Dec 2026 (44 KB).

`build_elements_json.py` keeps only the fields the page shows and applies the corrections below:

```bash
python3 build_elements_json.py path/to/pubchem_periodictable.json
```

Values stay as PubChem's strings, so their significant figures are kept. Units: atomic weight in u, first
ionization energy in eV, melting and boiling points in K, density in g/cm³ (the page shows gases in g/L).
Three more changes to PubChem's values:
- **Estimates:** for the heaviest elements PubChem's state reads "Expected to be a …"; the file stores the state with
  `"predicted": true`. The flag is also set from fermium (100) on, because no weighable sample of those elements has been made,
  and the page marks their state, melting point and density as estimates.
- **Isotope masses:** elements with no stable isotope and no standard atomic weight (Tc, Pm, Po–Ac, Np onwards) get
  `"massIsotope": true`: PubChem's value is the mass of one isotope, and the page says so.
- **Electron configurations** are written in one order, by shell then subshell (`[Ar]3d6 4s2`); PubChem mixes orders.

## Spot-check against NIST (20 Dec 2026)

Seventeen PubChem values, read against NIST's own web pages: the Atomic Weights and Isotopic Compositions
pages, the Atomic Spectra Database (ionization energies) and the Chemistry WebBook (phase changes and fluid data).

| Element | Property | PubChem | NIST | Verdict |
|---|---|---|---|---|
| He | atomic weight | 4.00260 | 4.002 602(2) | agrees |
| He | first ionization energy | 24.587 eV | 24.587 389 eV | agrees |
| He | boiling point | 4.22 K | 4.223 81 K at 1 atm | agrees |
| He | melting point | 0.95 K | none at 1 atm (no melting point; liquid at 2.2 K up to at least 38 atm in the WebBook's fluid data) | **corrected**: no melting point at 1 atm; solid only above about 25 atm |
| Ga | atomic weight | 69.723 | 69.723(1) | agrees |
| Ga | first ionization energy | 5.999 eV | 5.999 302 eV | agrees |
| Ga | melting point | 302.91 K | 302.9146 K (an ITS-90 fixed point) | agrees |
| Ga | boiling point | 2477 K | 2476.57 K at 1 bar (NIST-JANAF) | agrees |
| H | first ionization energy | 13.598 eV | 13.598 434 eV | agrees |
| N | boiling point (N₂) | 77.36 K | 77.355 K at 1 atm | agrees |
| Ne | boiling point | 27.07 K | 27.100 K at 1 atm | **corrected** to 27.10 K |
| Ar | boiling point | 87.3 K | 87.302 K at 1 atm | agrees |
| Ar | atomic weight | 39.9 | 39.948(1) | agrees, rounded coarsely; kept |
| Hg | boiling point | 629.88 K | 629.81 ± 0.01 K (a thermometry fixed point) | **corrected** to 629.81 K |
| Li | atomic weight | 7.0 | interval [6.938, 6.997] | agrees, rounded coarsely; kept |
| Fe | atomic weight | 55.84 | 55.845(2) | agrees, rounded coarsely; kept |
| Au | first ionization energy | 9.226 eV | 9.225 554 eV | agrees |

**Ionization energies.** PubChem gives five coarsely, and two are clearly off. They are replaced with NIST Atomic Spectra
Database values, rounded to 0.001 eV:

| Element | PubChem | NIST | On the page |
|---|---|---|---|
| Os | 8.7 eV | 8.43823(20) eV | 8.438 eV |
| Ir | 9.1 eV | 8.96702(22) eV | 8.967 eV |
| Pt | 9 eV | 8.95883(10) eV | 8.959 eV |
| At | 9.5 eV | 9.31751(8) eV | 9.318 eV |
| Fr | 3.9 eV | 4.0727411(11) eV | 4.073 eV |

**Arsenic** is also corrected, though no NIST web page gave its phase data. PubChem's "melting point" of
1090 K is above its "boiling point" of 887 K because arsenic melts only under pressure; at 1 atm it
sublimes at 887 K. The page shows both as notes instead of numbers.

## episodes.json

One entry per episode: `symbol`, `series`, `episode`, `title`, `summary`, `youtube` (the video id, or `null`
for "Video coming soon"), `thumbnail` (our own image, shown until someone presses play; a plain title poster
stands in if it is `null`), `card`, `cardAlt`, `facts` (the text version of the card), `links` (sources with
addresses) and `labs` (related labs, as `{"title": …, "href": "../labs/<name>/index.html"}`).

The card and its facts file come from the episode's `final/youtube/make_summary_card.py`, which writes both,
so the page text and the card always match. Copy both into `../cards/` after each rebuild.
