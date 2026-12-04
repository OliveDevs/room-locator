// The header on every page: the "Browse items" menu, and Loki next to the title.
(function () {
  'use strict';
  function ready(f) { if (document.readyState !== 'loading') f(); else document.addEventListener('DOMContentLoaded', f); }

  ready(function () {
    // a device signed in as staff (it holds the site key) says so next to the title on every page, and the word leads back
    // to the staff tools
    // the word says how it signed in: Owner, Manager or Staff
    var signedIn = false, role = 'Staff';
    try { signedIn = !!localStorage.getItem('rl-key'); role = /^owner:/.test(localStorage.getItem('rl-slot') || '') ? 'Owner' : localStorage.getItem('rl-role') === 'manager' ? 'Manager' : 'Staff'; if (localStorage.getItem('rl-demo') === '1') role += ' (demo)'; } catch (e) { }
    var home = document.querySelector('.brand-home'), word = document.querySelector('.brand-staff');
    if (signedIn && home && !word) {
      var tag = document.createElement('a'); tag.className = 'brand-staff'; tag.href = 'staff.html'; tag.textContent = role;
      tag.setAttribute('aria-label', 'Signed in as ' + role.toLowerCase() + ': open the staff tools'); home.after(' ', tag);
    } else if (signedIn && word) word.textContent = role;
    addEventListener('rl-key-changed', function () { var w = document.querySelector('.brand-staff'); if (!w) return; var r = 'Staff'; try { r = !localStorage.getItem('rl-key') ? 'Staff' : /^owner:/.test(localStorage.getItem('rl-slot') || '') ? 'Owner' : localStorage.getItem('rl-role') === 'manager' ? 'Manager' : 'Staff'; if (localStorage.getItem('rl-demo') === '1') r += ' (demo)'; } catch (e) { } w.textContent = r; });

    // Browse items: a menu of the categories. Opens on click, closes on a choice, a click elsewhere or Escape.
    document.querySelectorAll('.nav-drop').forEach(function (drop) {
      var btn = drop.querySelector('.nav-drop-btn'), menu = drop.querySelector('.nav-menu');
      if (!btn || !menu) return;
      var shut = 0, hovered = false;                                  // hovered: the pointer opened it, so a click keeps it open
      function set(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); }
      btn.addEventListener('click', function (e) { e.stopPropagation(); set(hovered ? true : menu.hidden); hovered = false; if (!menu.hidden) { var first = menu.querySelector('a'); if (first && e.detail === 0) first.focus(); } });
      menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
      document.addEventListener('click', function (e) { if (!drop.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
      window.addEventListener('hashchange', function () { set(false); });
      // with a mouse, resting on "Browse items" opens the menu; it closes a moment after the pointer leaves
      drop.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; clearTimeout(shut); if (menu.hidden) hovered = true; set(true); });
      drop.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'mouse') return; shut = setTimeout(function () { hovered = false; set(false); }, 220); });
    });

    // A fixed sprite box keeps every pose on the same baseline and center.
    var run = document.querySelector('.loki-run'), img = run && run.querySelector('img');
    if (!img) return;
    var PIC = function (name) { return 'dog/console/' + name + '.png?v=1'; };
    var motion = matchMedia('(prefers-reduced-motion: reduce)');
    var frames = {}, names = ['sit-0', 'sit-1'];
    for (var i = 0; i < 6; i++) names.push('walk-' + i);
    img.style.cssText = 'width:72px;height:60px;object-fit:contain;object-position:center bottom;transform-origin:center bottom;will-change:transform;';
    run.style.overflow = 'hidden';
    var x = 2, left = false, resting = true, elapsed = 0, last = 0, raf = 0;
    var width = function () { return Math.max(0, run.clientWidth - 76); };
    var endpoint = width(), from = 2, to = endpoint, duration = 0;
    function draw(name) {
      if (frames[name] && frames[name].complete && frames[name].naturalWidth && img.getAttribute('src') !== PIC(name)) img.src = PIC(name);
      img.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)' + (left ? ' scaleX(-1)' : '');
    }
    function tick(now) {
      raf = 0;
      if (document.hidden || motion.matches) return;
      var dt = last ? Math.min(50, now - last) : 0;
      last = now; elapsed += dt;
      var edge = width();
      // On resize, restart from the visible position instead of snapping to an old endpoint.
      if (edge !== endpoint) { endpoint = edge; x = Math.min(x, edge); from = x; to = left ? 2 : edge; duration = Math.max(600, Math.abs(to - from) / 40 * 1000); elapsed = 0; }
      if (resting) {
        draw(elapsed > 2600 && elapsed < 2780 ? 'sit-1' : 'sit-0');
        if (elapsed >= 5000 && edge > 4) {
          resting = false; elapsed = 0; from = x; to = left ? 2 : edge;
          duration = Math.max(900, Math.abs(to - from) / 40 * 1000);
        }
      } else {
        var p = Math.min(1, elapsed / duration), ease = p * p * (3 - 2 * p);
        x = from + (to - from) * ease;
        // Advance feet with distance, so they slow with the walk at either end.
        draw('walk-' + (Math.floor(Math.abs(x - from) / 6) % 6));
        if (p >= 1) { resting = true; elapsed = 0; left = !left; draw('sit-0'); }
      }
      raf = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(raf); raf = 0; last = 0;
      if (motion.matches) { x = 2; left = false; resting = true; elapsed = 0; draw('sit-0'); }
      else if (!document.hidden) raf = requestAnimationFrame(tick);
    }
    Promise.all(names.map(function (name) {
      return new Promise(function (resolve) {
        var frame = frames[name] = new Image();
        frame.onload = resolve; frame.onerror = resolve; frame.src = PIC(name);
      });
    })).then(function () { draw('sit-0'); resume(); });
    document.addEventListener('visibilitychange', resume);
    motion.addEventListener('change', resume);
  });
})();
