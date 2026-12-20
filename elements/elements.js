/* Elements page: the periodic table, the hover card and the element panel.

   Data, all next to this file:
     data/elements.json   118 elements from PubChem's periodic table, reduced and corrected (data/build_elements_json.py)
     data/episodes.json   one entry per episode: symbol, title, YouTube id, card, facts file, links, related labs
     cards/<sym>_facts.json  the key facts as text, written by the episode's make_summary_card.py with the card itself

   A link to elements/#he opens helium's panel. Nothing loads from YouTube until someone presses play. */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const table = $('#ptable'), scroller = $('#ptable-scroll'), hover = $('#el-hover'), panel = $('#el-panel');
  const status = $('#el-status'), episodeList = $('#el-episodes-list');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const PLAY = '\u25B6\uFE0E';   // ▶ drawn as text, not as an emoji

  const CATS = {
    'Alkali metal': 'alkali', 'Alkaline earth metal': 'alkaline', 'Transition metal': 'transition',
    'Post-transition metal': 'post', 'Metalloid': 'metalloid', 'Nonmetal': 'nonmetal', 'Halogen': 'halogen',
    'Noble gas': 'noble', 'Lanthanide': 'lanthanide', 'Actinide': 'actinide'
  };
  const catClass = (e) => 'cat-' + (CATS[e.cat] || 'none');

  /* ---------- small DOM helper: h('div', {class: 'x', onclick: fn}, child, 'text') ---------- */
  function h(tag, attrs) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of Array.prototype.slice.call(arguments, 2).flat(Infinity)) {
      if (kid != null && kid !== false && kid !== '') el.append(kid instanceof Node ? kid : String(kid));
    }
    return el;
  }
  const DOWNLOAD_ICON = '<svg class="btn__icon" viewBox="0 0 20 20" aria-hidden="true" width="18" height="18"><path d="M10 3v9m0 0-3.5-3.5M10 12l3.5-3.5M4 14.5V16h12v-1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const icon = (svg) => { const s = document.createElement('span'); s.innerHTML = svg; return s.firstChild; };

  /* ---------- where each element sits: [row, column]; rows 9 and 10 are the f-block below the table ---------- */
  function place(z) {
    if (z === 1) return [1, 1];
    if (z === 2) return [1, 18];
    if (z <= 18) { const p = z <= 10 ? 2 : 3, i = z - (p === 2 ? 2 : 10); return [p, i <= 2 ? i : i + 10]; }
    if (z <= 36) return [4, z - 18];
    if (z <= 54) return [5, z - 36];
    if (z <= 56) return [6, z - 54];
    if (z <= 71) return [9, z - 54];      // La–Lu
    if (z <= 86) return [6, z - 68];
    if (z <= 88) return [7, z - 86];
    if (z <= 103) return [10, z - 86];    // Ac–Lr
    return [7, z - 100];
  }

  /* ---------- formatting ---------- */
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const fmtConfig = (c) => c.replace(/\]\s*/, '] ').replace(/([spdf])(\d+)/g, (m, l, n) => l + n.replace(/\d/g, (d) => SUP[d]));
  const decimals = (s) => (s.split('.')[1] || '').length;
  function fmtK(s) {
    const c = parseFloat(s) - 273.15, t = Math.abs(c).toFixed(decimals(s));
    return `${s} K (${c < 0 && +t !== 0 ? '−' : ''}${t} °C)`;
  }
  const sigfigs = (s) => s.replace('.', '').replace(/^0+/, '').length || 1;
  function fmtDensity(e) {   // PubChem gives g/cm³ for everything; gases read better in g/L (PubChem's are at 0 °C, 1 atm)
    if (e.state === 'Gas' && !e.predicted) return `${(parseFloat(e.density) * 1000).toPrecision(sigfigs(e.density))} g/L at 0 °C, 1 atm`;
    return `${e.density} g/cm³`;
  }

  function props(e, full) {
    const row = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value));
    const val = (v, fmt, note) => v != null ? fmt(v)
      : note ? h('span', { class: 'el-props__note' }, note)
      : h('span', { class: 'el-props__none', title: 'not known' }, '—');
    const note = (text) => h('span', { class: 'el-props__note' }, text);
    const est = (text) => e.predicted ? [text, note(' (estimate)')] : text;   // from fermium on, no weighable sample exists
    return h('dl', { class: 'el-props' },
      full && row('Atomic number', String(e.z)),
      row('Atomic mass', val(e.mass, (v) => e.massIsotope ? [v + ' u', note(' (one isotope; none is stable)')] : v + ' u')),
      full && row('Category', e.cat),
      row('Electron configuration', val(e.config, fmtConfig)),
      row('At room temperature', val(e.state, (v) => e.predicted ? [v, note(' (predicted)')] : v)),
      row('Melting point', val(e.mp, (v) => est(fmtK(v)), e.mpNote)),
      row('Boiling point', val(e.bp, (v) => est(fmtK(v)), e.bpNote)),
      row('Density', val(e.density, () => est(fmtDensity(e)))),
      row('First ionization energy', val(e.ie, (v) => v + ' eV')),
      row('Electronegativity', val(e.en, (v) => parseFloat(v).toFixed(2) + ' (Pauling)')));
  }

  /* ---------- data ---------- */
  const getJSON = (url) => fetch(url).then((r) => r.ok ? r.json() : Promise.reject(new Error(`${url}: HTTP ${r.status}`)));
  const map = () => Object.create(null);   // so '#constructor' is not an element
  const byZ = map(), bySym = map(), byName = map(), episodes = map(), tiles = map(), grid = map(), factsCache = map();
  const safeHref = (u) => {   // only http(s) and relative addresses from the data files
    try { return u && /^https?:$/.test(new URL(u, location.href).protocol) ? u : null; } catch (err) { return null; }
  };

  Promise.all([getJSON('data/elements.json'), getJSON('data/episodes.json')]).then(([els, eps]) => {
    for (const e of els) { byZ[e.z] = e; bySym[e.sym.toLowerCase()] = e; byName[e.name.toLowerCase()] = e; }
    for (const ep of eps) if (bySym[ep.symbol.toLowerCase()]) episodes[ep.symbol] = ep;
    buildTable(els);
    buildEpisodeList(eps);
    status.textContent = '';
    // a link to #he lands on helium's panel, also after a reload
    if (location.hash.length > 1 && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
    fromHash({ initial: true });
  }).catch((err) => {
    console.error(err);
    status.textContent = 'The periodic table could not load its data. The episodes are listed above.';
    $('#el-episodes').style.display = 'block';
  });

  /* ---------- the table ---------- */
  function buildTable(els) {
    const legend = h('ul', { class: 'el-legend', 'aria-label': 'Categories' },
      Object.keys(CATS).map((name) => h('li', { class: 'cat-' + CATS[name] }, h('span', { class: 'el-legend__swatch' }), name)),
      h('li', { class: 'el-legend__lit' }, h('span', { class: 'el-tile__badge', 'aria-hidden': 'true' }, PLAY), 'has a Critical Elements episode'));
    const slot = (row, cls, text, label) => h('div', { class: 'el-slot ' + cls, style: `grid-row: ${row}; grid-column: 3`, title: label, 'aria-hidden': 'true' }, text);
    table.append(legend,
      slot(6, 'cat-lanthanide', '57–71', 'The lanthanides, 57–71, are in the first row below the table'),
      slot(7, 'cat-actinide', '89–103', 'The actinides, 89–103, are in the second row below the table'));
    for (const e of els) {
      const [row, col] = place(e.z), ep = episodes[e.sym];
      const t = h('button', {
        type: 'button', class: `el-tile ${catClass(e)}${ep ? ' el-tile--lit' : ''}`,
        style: `grid-row: ${row}; grid-column: ${col}`, 'data-z': e.z, 'data-row': row, 'data-col': col,
        'aria-label': `${e.name}, ${e.sym}, element ${e.z}${ep ? ', has an episode' : ''}`, tabindex: '-1'
      },
        h('span', { class: 'el-tile__z', 'aria-hidden': 'true' }, e.z),
        h('span', { class: 'el-tile__sym', 'aria-hidden': 'true' }, e.sym),
        h('span', { class: 'el-tile__name', 'aria-hidden': 'true' }, e.name),
        ep && h('span', { class: 'el-tile__badge', 'aria-hidden': 'true' }, PLAY));
      tiles[e.sym] = t; grid[row + ',' + col] = t;
      table.append(t);
    }
    const first = Object.keys(episodes)[0];
    setTabStop(tiles[first] || tiles.H);
  }

  // one tab stop for the whole table (the last tile used); the arrow keys move between tiles
  let tabTile = null;
  function setTabStop(t) {
    if (!t || t === tabTile) return;
    if (tabTile) tabTile.tabIndex = -1;
    tabTile = t; t.tabIndex = 0;
  }

  function buildEpisodeList(eps) {   // the phone list of lit elements, rebuilt from episodes.json
    const items = eps.filter((ep) => bySym[ep.symbol.toLowerCase()]).map((ep) => h('li', null,
      h('a', { class: 'el-episodes__item', href: '#' + ep.symbol.toLowerCase() },
        h('span', { class: 'el-chip', 'aria-hidden': 'true' }, ep.symbol),
        h('span', null, h('strong', null, ep.title), ` · ${ep.series}, episode ${ep.episode}`))));
    if (items.length) episodeList.replaceChildren(...items);
  }

  /* ---------- hover card: mouse hover, keyboard focus, or a first tap on a touch screen ---------- */
  let hoverTile = null, pinned = false, hideTimer = 0, switchTimer = 0, lastPointer = 'mouse';
  let keyboardMode = false;   // after a key press, focus drives the card until the mouse really moves

  function fillHover(e) {
    const ep = episodes[e.sym];
    hover.replaceChildren(...[
      h('div', { class: 'el-hover__head' },
        h('div', { class: 'el-hover__sym ' + catClass(e) }, h('small', null, e.z), e.sym),
        h('div', null, h('div', { class: 'el-hover__name' }, e.name), h('div', { class: 'el-hover__cat' }, `Element ${e.z} · ${e.cat}`))),
      props(e, false),
      h('div', { class: 'el-hover__foot' },
        ep ? [h('strong', null, PLAY + ' Episode: '), ep.title, pinned ? '' : '. Open it for the key facts, the card and the video.']
           : (pinned ? 'No episode yet.' : 'No episode yet. Open it for the full list.')),
      pinned && h('button', { class: 'btn btn--brand el-hover__open', type: 'button', onclick: () => { hideHover(true); select(e, { user: true }); } },
        ep ? `Open ${e.name}: key facts and video` : `Open ${e.name}`)].filter(Boolean));
  }

  function showHover(tile, pin) {
    clearTimeout(hideTimer); clearTimeout(switchTimer);
    if (hoverTile && hoverTile !== tile) hoverTile.removeAttribute('aria-describedby');
    hoverTile = tile; pinned = !!pin;
    fillHover(byZ[tile.dataset.z]);
    hover.classList.toggle('is-pinned', pinned);
    if (pinned) hover.removeAttribute('role'); else hover.setAttribute('role', 'tooltip');   // a pinned card holds a button
    hover.hidden = false;
    position();
    tile.setAttribute('aria-describedby', 'el-hover');
  }

  function hideHover(now) {
    clearTimeout(hideTimer); clearTimeout(switchTimer);
    const go = () => {
      hover.hidden = true; pinned = false;
      if (hoverTile) hoverTile.removeAttribute('aria-describedby');
      hoverTile = null;
    };
    if (now) go(); else hideTimer = setTimeout(go, 90);
  }

  function position() {   // beside the tile if there is room, else below (or above) it; always inside the window
    if (!hoverTile || hover.hidden) return;
    const r = hoverTile.getBoundingClientRect(), m = 8;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const cw = hover.offsetWidth, ch = hover.offsetHeight;
    let x, y;
    if (r.right + m + cw <= vw - m || r.left - m - cw >= m) {
      x = r.right + m + cw <= vw - m ? r.right + m : r.left - m - cw;
      y = Math.min(Math.max(m, r.top), Math.max(m, vh - m - ch));
    } else {
      x = Math.min(Math.max(m, r.left + r.width / 2 - cw / 2), Math.max(m, vw - m - cw));
      if (r.bottom + m + ch <= vh - m) y = r.bottom + m;   // below
      else if (r.top - m - ch >= m) y = r.top - m - ch;    // above
      // no room either side (a tall card on a phone): a tapped card slides up to stay on screen, its Open button
      // included, even if it covers the tile; a hover card stays below so it never sits under the mouse
      else y = pinned ? Math.max(m, vh - m - ch) : r.bottom + m;
    }
    hover.style.left = Math.round(x + window.scrollX) + 'px';
    hover.style.top = Math.round(y + window.scrollY) + 'px';
  }

  const tileOf = (ev) => ev.target.closest && ev.target.closest('.el-tile');
  table.addEventListener('pointerdown', (ev) => { lastPointer = ev.pointerType; });
  document.addEventListener('keydown', () => { keyboardMode = true; }, true);
  table.addEventListener('pointermove', (ev) => {
    if (!keyboardMode || ev.pointerType === 'touch' || !(ev.movementX || ev.movementY)) return;
    keyboardMode = false;
    const t = tileOf(ev);
    if (t && !pinned) showHover(t, false);
  });
  table.addEventListener('pointerover', (ev) => {
    const t = tileOf(ev);
    if (!t || ev.pointerType === 'touch' || pinned || keyboardMode) return;
    clearTimeout(hideTimer);
    if (!hover.hidden && hoverTile && hoverTile !== t) {
      // wait a moment before switching, so the pointer can cross a neighbouring tile on its way onto the card
      clearTimeout(switchTimer);
      switchTimer = setTimeout(() => showHover(t, false), 100);
    } else if (hover.hidden || hoverTile !== t) showHover(t, false);
  });
  table.addEventListener('pointerout', (ev) => {
    const t = tileOf(ev);
    if (!t || ev.pointerType === 'touch' || pinned || keyboardMode || (ev.relatedTarget && t.contains(ev.relatedTarget))) return;
    hideHover(false);
  });
  // the pointer can move onto the card and read it there (WCAG 1.4.13)
  hover.addEventListener('pointerenter', () => { clearTimeout(hideTimer); clearTimeout(switchTimer); });
  hover.addEventListener('pointerleave', (ev) => {
    if (pinned || keyboardMode || ev.pointerType === 'touch') return;
    const t = ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.el-tile');
    if (t) showHover(t, false); else hideHover(false);
  });
  table.addEventListener('focusin', (ev) => { const t = tileOf(ev); if (!t) return; setTabStop(t); if (!pinned) showHover(t, false); });
  table.addEventListener('focusout', (ev) => {
    if (!pinned && !(ev.relatedTarget && (hover.contains(ev.relatedTarget) || table.contains(ev.relatedTarget)))) hideHover(false);
  });
  table.addEventListener('click', (ev) => {
    const t = tileOf(ev);
    if (!t) return;
    const e = byZ[t.dataset.z];
    // a tap shows the card first (with an Open button); a second tap on the same tile opens the panel
    if (ev.detail > 0 && lastPointer === 'touch' && !(pinned && hoverTile === t)) { showHover(t, true); return; }
    hideHover(true);
    select(e, { user: true });
  });
  table.addEventListener('keydown', (ev) => {   // arrow keys move around the table
    const t = tileOf(ev), d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key];
    if (!t || !d || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;   // Alt+← is Back
    ev.preventDefault();
    let r = +t.dataset.row, c = +t.dataset.col;
    for (;;) {
      r += d[0]; c += d[1];
      if (r < 1 || r > 10 || c < 1 || c > 18) return;
      if (grid[r + ',' + c]) { grid[r + ',' + c].focus(); return; }
    }
  });
  document.addEventListener('pointerdown', (ev) => {
    if (pinned && !hover.contains(ev.target) && !(ev.target.closest && ev.target.closest('.el-tile'))) hideHover(true);
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !hover.hidden) hideHover(true); });
  scroller.addEventListener('scroll', position, { passive: true });
  let lastWidth = window.innerWidth;   // a phone's address bar showing or hiding changes only the height
  window.addEventListener('resize', () => {
    if (window.innerWidth !== lastWidth) { lastWidth = window.innerWidth; hideHover(true); } else position();
  });

  /* ---------- the panel ---------- */
  let current = null, renderToken = 0, handledHash = null;

  function fromHash(opts) {
    opts = opts || {};
    if (!opts.initial && location.hash === handledHash) return;   // popstate and hashchange both fire for one change
    handledHash = location.hash;
    let key = location.hash.slice(1);
    try { key = decodeURIComponent(key); } catch (err) { /* a malformed escape such as #100%: use the text as it is */ }
    key = key.trim().toLowerCase();
    if (!key) { closePanel(); return; }
    const e = bySym[key] || byName[key] || (/^\d+$/.test(key) ? byZ[+key] : null);
    if (e) select(e, { push: false, user: !opts.initial, instant: !!opts.initial });
  }
  window.addEventListener('hashchange', () => fromHash());
  window.addEventListener('popstate', () => fromHash());

  function closePanel() {
    current = null; renderToken++;
    panel.hidden = true; panel.replaceChildren();
    for (const t of table.querySelectorAll('.el-tile[aria-current]')) t.removeAttribute('aria-current');
    document.title = 'Elements · Professor Nano Labs';
  }

  async function select(e, opts) {
    opts = opts || {};
    const hash = '#' + e.sym.toLowerCase();
    if (opts.push !== false && location.hash.toLowerCase() !== hash) history.pushState(null, '', hash);
    handledHash = location.hash;
    setTabStop(tiles[e.sym]);
    if (!(current === e && !panel.hidden)) {
      const token = ++renderToken;
      let content, failed = false;
      try { content = await render(e); } catch (err) {
        console.error(err); failed = true;
        content = h('div', { class: 'el-panel__inner' },
          h('h2', { class: 'el-panel__title', id: 'el-panel-title', tabindex: '-1' }, e.name),
          h('p', { class: 'el-sources' }, 'This panel could not be shown. Please try again.'));
      }
      if (token !== renderToken) return;   // another element was chosen meanwhile
      panel.replaceChildren(content);
      panel.hidden = false;
      current = failed ? null : e;
      for (const t of table.querySelectorAll('.el-tile[aria-current]')) t.removeAttribute('aria-current');
      tiles[e.sym].setAttribute('aria-current', 'true');
      document.title = `${e.name} · Elements · Professor Nano Labs`;
    }
    const tile = tiles[e.sym];   // on a phone, slide the table so the chosen tile is in view
    scroller.scrollLeft = tile.offsetLeft + tile.offsetWidth / 2 - scroller.clientWidth / 2;
    const nav = $('.site-nav');   // the sticky top bar is taller when its links wrap
    panel.style.scrollMarginTop = ((nav && getComputedStyle(nav).position === 'sticky' ? nav.offsetHeight : 0) + 16) + 'px';
    panel.scrollIntoView({ behavior: opts.instant ? 'instant' : reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    if (opts.user) { const title = $('#el-panel-title'); if (title) title.focus({ preventScroll: true }); }
  }

  function render(e) {
    const ep = episodes[e.sym];
    if (!ep) return Promise.resolve(renderPlain(e));
    if (!factsCache[e.sym]) factsCache[e.sym] = ep.facts ? getJSON(ep.facts).catch((err) => { console.error(err); delete factsCache[e.sym]; return null; }) : Promise.resolve(null);
    return factsCache[e.sym].then((facts) => renderEpisode(e, ep, facts));
  }

  const bigTile = (e, lit) => h('div', { class: `el-panel__tile ${catClass(e)}${lit ? ' el-panel__tile--lit' : ''}`, 'aria-hidden': 'true' }, h('small', null, e.z), e.sym);

  function backLink() {
    return h('p', { class: 'el-panel__back' }, h('a', {
      href: '#ptable', onclick: (ev) => {
        ev.preventDefault();
        const t = current && tiles[current.sym];
        table.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
        if (t) t.focus({ preventScroll: true });
      }
    }, '↑ Back to the table'));
  }

  function shareLine(e) {
    const url = location.host + location.pathname.replace(/index\.html$/, '') + '#' + e.sym.toLowerCase();
    return h('p', { class: 'el-share' }, 'Link to this element: ', h('code', null, url));
  }

  function renderPlain(e) {
    const lit = Object.values(episodes);
    return h('div', { class: 'el-panel__inner' },
      h('div', { class: 'el-panel__head' }, bigTile(e, false),
        h('div', null,
          h('div', { class: 'eyebrow' }, `Element ${e.z} · ${e.cat}`),
          h('h2', { class: 'el-panel__title', id: 'el-panel-title', tabindex: '-1' }, e.name))),
      h('div', { class: 'el-none' },
        props(e, true),
        h('div', { class: 'el-none__msg' },
          h('p', null, h('strong', null, 'No episode yet.'), ' Critical Elements covers one element per video: its physics, the technology that needs it, where it comes from and what it costs.'),
          lit.length ? h('p', null, 'Episodes so far: ',
            lit.map((ep, i) => [i ? ', ' : '', h('a', { href: '#' + ep.symbol.toLowerCase() }, bySym[ep.symbol.toLowerCase()].name)]), '.') : null)),
      shareLine(e), backLink());
  }

  function videoBox(e, ep) {
    const box = h('div', { class: 'el-video' });
    const id = ep.youtube && /^[A-Za-z0-9_-]{11}$/.test(ep.youtube) ? ep.youtube : null;
    if (!id) {
      box.append(h('div', { class: 'el-video__soon' }, bigTile(e, false),
        h('strong', null, 'Video coming soon'), h('span', null, `${ep.series}, episode ${ep.episode}`)));
      return [box];
    }
    box.append(h('button', {
      class: 'el-video__play' + (safeHref(ep.thumbnail) ? '' : ' el-video__play--poster'), type: 'button', 'aria-label': `Play the video: ${ep.title}. This loads YouTube.`,
      onclick: () => {
        const f = h('iframe', {
          src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, title: ep.title, allowfullscreen: true,
          allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
          referrerpolicy: 'strict-origin-when-cross-origin'
        });
        box.replaceChildren(f);
        f.focus();
      }
    }, safeHref(ep.thumbnail) ? h('img', { src: safeHref(ep.thumbnail), alt: '', width: 1280, height: 720, loading: 'lazy' })
       : h('span', { class: 'el-video__soon' }, h('strong', null, 'Watch the episode'), h('span', null, `${ep.series}, episode ${ep.episode}`),
           h('span', { class: 'el-video__icon', 'aria-hidden': 'true' }))));
    return [box, h('p', { class: 'el-media__caption' }, 'Nothing loads from YouTube until you press play. ',
      h('a', { href: `https://www.youtube.com/watch?v=${id}` }, 'Watch on YouTube ↗'))];
  }

  const line = (parts) => parts.map(([text, style]) => style === 'num' ? h('strong', null, text)
    : style === 'term' ? h('em', { class: 'el-facts__term' }, text) : text);
  const safeColour = (c) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : 'var(--brand)';

  function bar(b) {
    const named = b.pieces.filter((p) => p.label).map((p) => p.label).join(', ');
    return h('div', { class: 'el-bar', role: 'img', 'aria-label': `${named}; the rest: ${b.note}` },
      h('div', { class: 'el-bar__track' }, b.pieces.map((p) => h('div', {
        class: 'el-bar__piece', style: `flex: ${+p.value || 0} 1 0; background: ${safeColour(p.colour)}`
      }, p.label))),
      h('p', { class: 'el-bar__note', 'aria-hidden': 'true' }, b.note));
  }

  function factsBlocks(facts) {
    const block = (cls, title, colour, lines, extra) => h('div', { class: 'el-facts__block ' + cls, style: `--stripe: ${colour}` },
      h('h4', null, title), h('ul', null, lines.map((l) => h('li', null, line(l)))), extra);
    return h('div', { class: 'el-facts' },
      block('el-facts__atom', 'The atom', 'var(--brand)', facts.atom || []),
      (facts.panels || []).map((p) => block('', p.title, safeColour(p.colour), p.lines || [], p.bar && bar(p.bar))));
  }

  function renderEpisode(e, ep, facts) {
    const file = `professor-nano-${e.name.toLowerCase()}-key-facts.png`, card = safeHref(ep.card);
    const sources = facts && facts.sources ? facts.sources.replace(/^Sources:\s*/, '') : '';
    return h('div', { class: 'el-panel__inner' },
      h('div', { class: 'el-panel__head' }, bigTile(e, true),
        h('div', null,
          h('div', { class: 'eyebrow' }, `${ep.series} · Episode ${ep.episode} · ${e.name}`),
          h('h2', { class: 'el-panel__title', id: 'el-panel-title', tabindex: '-1' }, ep.title),
          ep.summary && h('p', { class: 'el-panel__summary' }, ep.summary))),
      h('div', { class: 'el-media' },
        h('div', null, videoBox(e, ep)),
        h('div', null,
          card && h('a', { class: 'el-card-img', href: card }, h('img', { src: card, alt: ep.cardAlt || `${e.name}: the key facts`, width: 1920, height: 1080 })),
          h('div', { class: 'el-media__actions' },
            card && h('a', { class: 'btn btn--brand', href: card, download: file }, icon(DOWNLOAD_ICON), 'Download the card (PNG)')))),
      h('h3', null, 'Key facts'),
      facts ? factsBlocks(facts) : h('p', { class: 'el-sources' }, 'The key facts could not load here; they are all on the card above.'),
      h('h3', null, 'Properties'),
      props(e, true),
      h('h3', null, 'Sources'),
      sources && h('p', { class: 'el-sources' }, sources),
      (ep.links || []).length ? h('ul', { class: 'el-links' }, ep.links.filter((l) => safeHref(l.url)).map((l) => h('li', null, h('a', { href: safeHref(l.url) }, l.label)))) : null,
      h('p', { class: 'el-sources' }, 'Properties: the PubChem Periodic Table (NIH), checked against NIST.'),
      (ep.labs || []).length ? [h('h3', null, 'Related labs'),
        h('ul', { class: 'el-links' }, ep.labs.filter((l) => safeHref(l.href)).map((l) => h('li', null, h('a', { href: safeHref(l.href) }, l.title))))] : null,
      shareLine(e), backLink());
  }
})();
