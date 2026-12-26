/* Homepage menu: the item whose section is on screen lights up (Home at the top of the page).
   The other pages mark their item in their own HTML. */
(function () {
  'use strict';
  const nav = document.querySelector('.site-nav');
  const links = nav ? Array.from(nav.querySelectorAll('.site-nav__links a:not(.nav-cta)')) : [];
  const home = links.find(a => a.getAttribute('aria-current') === 'page');
  const items = links.map(a => ({ a, section: a.hash && document.getElementById(a.hash.slice(1)) })).filter(x => x.section);
  if (!home || !items.length) return;
  links.forEach(a => { a.dataset.label = a.textContent.trim(); });

  function light(link) {
    links.forEach(a => {
      if (a !== link) a.removeAttribute('aria-current');
      else a.setAttribute('aria-current', a === home ? 'page' : 'location');
    });
  }

  /* the last section that starts in the upper third of the window */
  function onScreen() {
    const line = window.innerHeight / 3;
    const passed = items.filter(x => x.section.getBoundingClientRect().top <= line);
    return passed.length ? passed[passed.length - 1].a : home;
  }

  /* An item that was clicked, or named in the address, lights up at once and stays lit until its scroll has ended:
     the page may pass other sections on the way, and the last section may be too short to reach the top. */
  let held = false, timer = 0, queued = false;
  function settle() { clearTimeout(timer); timer = setTimeout(() => { held = false; }, 200); }
  function hold(item) { if (item) { held = true; light(item.a); settle(); } }
  const inAddress = () => items.find(x => x.a.hash === location.hash);
  items.forEach(x => x.a.addEventListener('click', () => hold(x)));
  window.addEventListener('hashchange', () => hold(inAddress()));

  function update() { queued = false; if (!held) light(onScreen()); }
  function changed() {
    if (held) settle();
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', changed, { passive: true });
  window.addEventListener('resize', changed);
  window.addEventListener('load', changed);
  hold(inAddress());
  changed();
})();
