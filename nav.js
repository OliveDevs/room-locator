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

    // Large catalog Loki: replace the old morphing WebP with discrete, matching drawings.
    var heroHost = document.getElementById('app'), heroReady = false, heroStop = null, heroNode = null;
    var heroAtlas = new Image();
    function installHero() {
      if (heroNode && heroNode.isConnected) return;
      if (heroStop) { heroStop(); heroStop = null; }
      var original = heroHost && heroHost.querySelector('.catalog-hero > img[src*="dog/hero."]');
      if (!original) return;
      // Use a still while the sheet loads, and keep it as the failure fallback.
      if (original.getAttribute('src').indexOf('hero.webp') !== -1) original.src = 'dog/hero.png?v=2';
      if (!heroReady) return;
      var box = document.createElement('span'), art = document.createElement('span');
      box.className = 'hero-loki'; box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'display:block;position:relative;width:clamp(76px,19vw,208px);max-width:100%;aspect-ratio:1;align-self:center;pointer-events:none;';
      art.className = 'hero-loki-art';
      art.style.cssText = 'display:block;width:100%;height:100%;background-image:url("loki-hero-atlas-v2.png");background-size:400% 200%;background-repeat:no-repeat;transform-origin:center bottom;will-change:transform;';
      box.appendChild(art); original.replaceWith(box); heroNode = box;
      var preference = matchMedia('(prefers-reduced-motion: reduce)'), raf = 0, last = 0, elapsed = 0;
      function draw(frame, lift) {
        art.style.backgroundPosition = (frame % 4) / 3 * 100 + '% ' + Math.floor(frame / 4) * 100 + '%';
        art.style.transform = 'translateY(' + (-(lift || 0)).toFixed(2) + 'px)';
        box.setAttribute('data-pose', String(frame));
      }
      function tick(now) {
        raf = 0;
        if (!box.isConnected) { stop(); return; }
        if (document.hidden || preference.matches) return;
        elapsed += last ? Math.min(50, now - last) : 0; last = now;
        var t = elapsed % 22000, frame = 0, lift = 0;
        if (t >= 2600 && t < 2780) frame = 1;
        else if (t >= 6500 && t < 7700) frame = [0,2,2,0][Math.min(3, Math.floor((t - 6500) / 300))];
        else if (t >= 10000 && t < 12100) frame = [0,3,4,3,4,3,0][Math.min(6, Math.floor((t - 10000) / 300))];
        else if (t >= 16000 && t < 16940) {
          var hop = t - 16000;
          if (hop < 160) frame = 5;
          else if (hop < 760) { frame = 6; var p = (hop - 160) / 600; lift = box.clientWidth * .1 * 4 * p * (1 - p); }
          else frame = 7;
        }
        draw(frame, lift); raf = requestAnimationFrame(tick);
      }
      function resume() {
        cancelAnimationFrame(raf); raf = 0; last = 0;
        if (preference.matches) draw(0, 0);
        else if (!document.hidden) raf = requestAnimationFrame(tick);
      }
      function stop() { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', resume); preference.removeEventListener('change', resume); }
      heroStop = stop; draw(0, 0);
      document.addEventListener('visibilitychange', resume); preference.addEventListener('change', resume); resume();
    }
    if (heroHost) {
      new MutationObserver(installHero).observe(heroHost, {childList:true});
      heroAtlas.onload = function () { heroReady = true; installHero(); };
      heroAtlas.src = 'loki-hero-atlas-v2.png'; installHero();
    }

    // One matching illustration atlas: six walk frames, sit/blink, two tilts and two wave poses.
    var run = document.querySelector('.loki-run'), fallback = run && run.querySelector('img');
    if (!fallback) return;
    var motion = matchMedia('(prefers-reduced-motion: reduce)');
    var atlas = new Image();
    atlas.onload = function () {
      var sprite = document.createElement('button');
      sprite.type = 'button'; sprite.className = 'loki-sprite';
      sprite.setAttribute('aria-label', 'Say hi to Loki'); sprite.title = 'Say hi to Loki';
      run.removeAttribute('aria-hidden');
      var bowArt = new Image(); bowArt.src = 'loki-hero-atlas-v2.png';
      var squishArt = new Image(); squishArt.src = 'loki-squish.png';   // crouched down, eyes shut, when someone taps him
      sprite.style.cssText = 'position:absolute;left:0;bottom:0;width:72px;height:60px;background-image:url("loki-header-atlas-v2.png");background-size:288px 180px;background-repeat:no-repeat;transform-origin:center bottom;will-change:transform;pointer-events:auto;cursor:pointer;border:0;padding:0;border-radius:8px;background-color:transparent;appearance:none;';
      run.appendChild(sprite); fallback.hidden = true; fallback.style.display = 'none'; run.style.overflow = 'hidden';
      var x = 2, left = false, resting = true, elapsed = 0, last = 0, raf = 0, trips = 0, reaction = -1;
      var width = function () { return Math.max(0, run.clientWidth - 76); };
      var endpoint = width(), from = 2, to = endpoint, duration = 0;
      function draw(frame, bow) {
        if (bow === 'squish') { sprite.style.backgroundImage = 'url("loki-squish.png")'; sprite.style.backgroundSize = '72px 60px'; sprite.style.backgroundPosition = '0 0'; sprite.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)' + (left ? ' scaleX(-1)' : ''); return; }
        sprite.style.backgroundImage = bow ? 'url("loki-hero-atlas-v2.png")' : 'url("loki-header-atlas-v2.png")';
        sprite.style.backgroundSize = bow ? '288px 120px' : '288px 180px';
        sprite.style.backgroundPosition = -(frame % 4) * 72 + 'px ' + -Math.floor(frame / 4) * 60 + 'px';
        sprite.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)' + (left ? ' scaleX(-1)' : '');
      }
      function tick(now) {
        raf = 0;
        if (document.hidden || motion.matches) return;
        var dt = last ? Math.min(50, now - last) : 0;
        last = now;
        if (reaction >= 0) {
          reaction += dt;
          var crouch = reaction >= 160 && reaction < 900 && ((squishArt.complete && squishArt.naturalWidth) || (bowArt.complete && bowArt.naturalWidth));
          var squish = crouch && squishArt.complete && squishArt.naturalWidth;
          draw(crouch ? 5 : reaction < 1040 ? 6 : [10,11,10,11,10,6][Math.min(5, Math.floor((reaction - 1040) / 240))], squish ? 'squish' : !!crouch);
          sprite.setAttribute('data-reaction', crouch ? 'crouch' : 'wave');
          if (reaction >= 2480) { reaction = -1; resting = false; elapsed = 0; from = x; to = left ? 2 : width(); duration = Math.max(900, Math.abs(to - from) / 40 * 1000); sprite.setAttribute('data-reaction', 'idle'); draw(6); }
          raf = requestAnimationFrame(tick); return;
        }
        // Keep the moving target still while someone reaches it with the keyboard.
        if (sprite.matches(':focus-visible')) { draw(6); raf = requestAnimationFrame(tick); return; }
        elapsed += dt;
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
      var taps = [];
      sprite.addEventListener('click', function (event) {
        event.preventDefault(); event.stopPropagation();
        if (motion.matches) { draw(11); sprite.setAttribute('data-reaction', 'wave'); return; }
        taps = taps.filter(function (t) { return Date.now() - t < 1600; }); taps.push(Date.now());
        if (taps.length >= 3 && typeof window.playLoki === 'function') { taps = []; window.playLoki(); }   // three quick taps: play fetch
        if (reaction >= 0) return;
        reaction = 0; last = 0; draw(6); sprite.setAttribute('data-reaction', 'greeting');
        if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
      });
      sprite.addEventListener('focus', function () { if (sprite.matches(':focus-visible')) { sprite.style.outline = '2px solid white'; sprite.style.outlineOffset = '-3px'; } });
      sprite.addEventListener('blur', function () { sprite.style.outline = ''; });
      draw(6); resume();
      document.addEventListener('visibilitychange', resume);
      motion.addEventListener('change', resume);
    };
    // If the new art cannot load, retain the original still image instead of a blank header.
    atlas.src = 'loki-header-atlas-v2.png';
  });
})();
