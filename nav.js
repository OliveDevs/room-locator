// The header on every page: the "Browse items" menu, and Loki next to the title.
(function () {
  'use strict';
  function ready(f) { if (document.readyState !== 'loading') f(); else document.addEventListener('DOMContentLoaded', f); }

  ready(function () {
    // Browse items: a menu of the categories. Opens on click, closes on a choice, a click elsewhere or Escape.
    document.querySelectorAll('.nav-drop').forEach(function (drop) {
      var btn = drop.querySelector('.nav-drop-btn'), menu = drop.querySelector('.nav-menu');
      if (!btn || !menu) return;
      function set(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); }
      btn.addEventListener('click', function (e) { e.stopPropagation(); set(menu.hidden); if (!menu.hidden) { var first = menu.querySelector('a'); if (first && e.detail === 0) first.focus(); } });
      menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
      document.addEventListener('click', function (e) { if (!drop.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
      window.addEventListener('hashchange', function () { set(false); });
    });

    // Loki trots back and forth beside the title, stops, and does something: a wave, a head tilt, a wag, a peek.
    var run = document.querySelector('.loki-run'), img = run && run.querySelector('img');
    if (!img) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var moves = [
      { src: 'dog/hero.webp?v=2', at: 0, flip: false },
      { src: 'dog/tilt.png?v=3', at: 1, flip: false },
      { src: 'dog/thanks-wag.webp?v=1', at: 1, flip: true },
      { src: 'dog/peek.png?v=3', at: 0, flip: true },
      { src: 'dog/surprised.png?v=3', at: 0, flip: false },
      { src: 'dog/wave.png?v=3', at: 1, flip: false }
    ];
    moves.forEach(function (m) { var pre = new Image(); pre.src = m.src; });
    var i = 0;
    function next() {
      if (document.hidden) return;
      i = (i + 1) % moves.length;
      var m = moves[i];
      run.classList.add('trot');
      run.style.setProperty('--x', m.at ? 'var(--loki-track)' : '0px');
      run.style.setProperty('--face', m.flip ? '-1' : '1');
      setTimeout(function () { img.src = m.src; run.classList.remove('trot'); }, 700);
    }
    img.src = moves[0].src;
    setInterval(next, 4200);
  });
})();
