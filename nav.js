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

    // Loki, the same way he moves on the Lending console (RoomLocatorV5.ino, dogTick): he walks across, sits for a few
    // seconds and does one small thing (pants, bounces, waves, tilts his head or sniffs), blinks, then turns round and
    // walks back. The pictures are the console's own, taken from its dog.h.
    var run = document.querySelector('.loki-run'), img = run && run.querySelector('img');
    if (!img) return;
    var PIC = function (n) { return 'dog/console/' + n + '.png?v=1'; };
    var FRAMES = { walk: 6, sit: 2, bark: 3, wave: 3, tilt: 3, sniff: 3 };
    var pick = function (a, i) { var n = FRAMES[a]; return a + '-' + (i < n ? i : n - 1 === 2 && a !== 'bark' ? 1 : n - 1); };   // the console reuses a frame past the last one
    var W = { walk: 72, sit: 62, bark: 62, wave: 60, tilt: 58, sniff: 62 }, REST_W = 62, LIFT = 6;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw(name, x, flip, lift) {
      var src = PIC(name);
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.style.width = W[name.split('-')[0]] + 'px';
      img.style.transform = 'translate(' + x + 'px,' + (-(lift || 0)) + 'px)' + (flip ? ' scaleX(-1)' : '');
    }
    if (still) { draw('sit-0', 0, false); return; }
    Object.keys(FRAMES).forEach(function (a) { for (var i = 0; i < FRAMES[a]; i++) { var pre = new Image(); pre.src = PIC(a + '-' + i); } });
    var track = function () { return Math.max(REST_W + 10, run.clientWidth); };
    var left = false, x = 2, step = 1, at = 0, trips = 0, restAt = 0, resting = false;
    var STEP_MS = 42, STEP_PX = 3, REST_MS = 4200;
    var headFrame = function (tick, frames) { var s = Math.floor(tick / 2); return s < frames ? s : 2 * (frames - 1) - s; };
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden) return;
      var stopX = track() - W.walk - 2;
      if (resting) {
        var sat = now - restAt, restX = left ? 2 : track() - REST_W;
        var name = 'sit-0', lift = 0;
        if (sat >= 500 && sat < 2300) {
          var fr = Math.floor((sat - 500) / 150);
          switch (trips % 5) {
            case 0: name = pick('bark', 1 + (fr & 1)); break;                                       // panting
            case 1: lift = (fr % 4 === 1 || fr % 4 === 2) ? LIFT : 0; break;                         // a bounce
            case 2: name = pick('wave', fr % 4); break;
            case 3: name = pick('tilt', headFrame(fr, 4)); break;
            default: name = pick('sniff', headFrame(fr, 4));
          }
        } else if (sat >= 3100 && sat < 3350) name = 'sit-1';                                          // a blink
        draw(name, restX + (REST_W - W[name.split('-')[0]]) / 2, false, lift);
        if (sat >= REST_MS) { resting = false; left = !left; x = left ? stopX : 2; step = 1; at = now; }
        return;
      }
      if (now - at < STEP_MS) return;
      var steps = Math.min(4, Math.floor((now - at) / STEP_MS)); at = now;
      x += (left ? -1 : 1) * STEP_PX * steps; step += steps;
      if ((!left && x >= stopX) || (left && x <= 2)) { x = left ? 2 : stopX; resting = true; restAt = now; trips++; return; }
      draw(pick('walk', Math.floor(((step - 1) * STEP_MS) / 115) % 6), x, left);
    }
    draw('walk-0', 2, false);
    requestAnimationFrame(function (t) { at = t; tick(t); });
  });
})();
