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

    // One matching illustration atlas: six walk frames, sit/blink, two tilts and two wave poses.
    var run = document.querySelector('.loki-run'), fallback = run && run.querySelector('img');
    if (!fallback) return;
    var motion = matchMedia('(prefers-reduced-motion: reduce)');
    var atlas = new Image();
    atlas.onload = function () {
      var sprite = document.createElement('span');
      sprite.className = 'loki-sprite'; sprite.setAttribute('aria-hidden', 'true');
      sprite.style.cssText = 'position:absolute;left:0;bottom:0;width:72px;height:60px;background-image:url("loki-header-atlas-v2.png");background-size:288px 180px;background-repeat:no-repeat;transform-origin:center bottom;will-change:transform;pointer-events:none;';
      run.appendChild(sprite); fallback.hidden = true; fallback.style.display = 'none'; run.style.overflow = 'hidden';
      var x = 2, left = false, resting = true, elapsed = 0, last = 0, raf = 0, trips = 0;
      var width = function () { return Math.max(0, run.clientWidth - 76); };
      var endpoint = width(), from = 2, to = endpoint, duration = 0;
      function draw(frame) {
        sprite.style.backgroundPosition = -(frame % 4) * 72 + 'px ' + -Math.floor(frame / 4) * 60 + 'px';
        sprite.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)' + (left ? ' scaleX(-1)' : '');
      }
      function tick(now) {
        raf = 0;
        if (document.hidden || motion.matches) return;
        var dt = last ? Math.min(50, now - last) : 0;
        last = now; elapsed += dt;
        var edge = width();
        if (edge !== endpoint) { endpoint = edge; x = Math.min(x, edge); from = x; to = left ? 2 : edge; duration = Math.max(600, Math.abs(to - from) / 40 * 1000); elapsed = 0; }
        if (resting) {
          var frame = 6;
          if (elapsed > 1000 && elapsed < 3100) {
            var sequence = trips % 3 === 1 ? [6,8,8,6,9,9,6] : trips % 3 === 2 ? [6,10,11,10,11,10,6] : [6,6,7,6,6,6,6];
            frame = sequence[Math.min(6, Math.floor((elapsed - 1000) / 300))];
          }
          draw(frame);
          if (elapsed >= 5000 && edge > 4) {
            resting = false; elapsed = 0; from = x; to = left ? 2 : edge;
            duration = Math.max(900, Math.abs(to - from) / 40 * 1000);
          }
        } else {
          var p = Math.min(1, elapsed / duration), ease = p * p * (3 - 2 * p);
          x = from + (to - from) * ease;
          draw(Math.floor(Math.abs(x - from) / 6) % 6);
          if (p >= 1) { resting = true; elapsed = 0; left = !left; trips++; draw(6); }
        }
        raf = requestAnimationFrame(tick);
      }
      function resume() {
        cancelAnimationFrame(raf); raf = 0; last = 0;
        if (motion.matches) { x = 2; left = false; resting = true; elapsed = 0; draw(6); }
        else if (!document.hidden) raf = requestAnimationFrame(tick);
      }
      draw(6); resume();
      document.addEventListener('visibilitychange', resume);
      motion.addEventListener('change', resume);
    };
    // If the new art cannot load, retain the original still image instead of a blank header.
    atlas.src = 'loki-header-atlas-v2.png';
  });
})();
