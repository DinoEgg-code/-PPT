/* =============================================
   BizHelper Presentation — Navigation Engine
   CSS Variable --slide-index drives translateX
============================================= */
(function () {
  'use strict';

  const TOTAL = 4;
  let current = 0;
  let wheelLock = false;
  let touchStartX = null;

  const root        = document.documentElement;
  const fill        = document.getElementById('progress-fill');
  const counter     = document.getElementById('slide-counter');
  const dots        = document.querySelectorAll('.dot');
  const btnPrev     = document.getElementById('btn-prev');
  const btnNext     = document.getElementById('btn-next');

  /* ------------------------------------------
     Core: goTo(index)
  ------------------------------------------ */
  function goTo(index) {
    const next = Math.max(0, Math.min(index, TOTAL - 1));
    current = next;

    /* 1. CSS variable → drives translateX on #wrapper */
    root.style.setProperty('--slide-index', current);

    /* 2. Progress bar fill */
    fill.style.width = ((current + 1) / TOTAL * 100) + '%';

    /* 3. Nav dots */
    dots.forEach((d, i) => d.classList.toggle('active', i === current));

    /* 4. Slide counter */
    counter.textContent =
      String(current + 1).padStart(2, '0') + ' / 0' + TOTAL;

    /* 5. Arrow visibility */
    btnPrev.classList.toggle('ghost', current === 0);
    btnNext.classList.toggle('ghost', current === TOTAL - 1);

    /* 6. URL hash (no scroll jump) */
    history.replaceState(null, '', '#' + (current + 1));
  }

  /* ------------------------------------------
     Init: restore from hash
  ------------------------------------------ */
  (function init() {
    const hash  = parseInt(location.hash.slice(1), 10) - 1;
    const start = (!isNaN(hash) && hash >= 0 && hash < TOTAL) ? hash : 0;
    goTo(start);
  })();

  /* ------------------------------------------
     Browser back/forward
  ------------------------------------------ */
  window.addEventListener('popstate', function (e) {
    const i = e.state ? e.state.i : 0;
    goTo(i ?? 0);
  });

  /* ------------------------------------------
     Arrow buttons
  ------------------------------------------ */
  btnPrev.addEventListener('click', function () { goTo(current - 1); });
  btnNext.addEventListener('click', function () { goTo(current + 1); });

  /* ------------------------------------------
     Dot buttons
  ------------------------------------------ */
  dots.forEach(function (dot, i) {
    dot.addEventListener('click', function () { goTo(i); });
  });

  /* ------------------------------------------
     Keyboard
  ------------------------------------------ */
  document.addEventListener('keydown', function (e) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case ' ': case 'PageDown':
        e.preventDefault(); goTo(current + 1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
        e.preventDefault(); goTo(current - 1); break;
      case 'Home': goTo(0); break;
      case 'End':  goTo(TOTAL - 1); break;
    }
  });

  /* ------------------------------------------
     Mouse wheel (throttled 900ms)
  ------------------------------------------ */
  document.addEventListener('wheel', function (e) {
    if (wheelLock) return;
    wheelLock = true;
    setTimeout(function () { wheelLock = false; }, 900);
    goTo(current + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });

  /* ------------------------------------------
     Touch swipe (>50px threshold)
  ------------------------------------------ */
  document.addEventListener('touchstart', function (e) {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });

  document.addEventListener('touchend', function (e) {
    if (touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) goTo(current + (dx < 0 ? 1 : -1));
    touchStartX = null;
  }, { passive: true });

})();
