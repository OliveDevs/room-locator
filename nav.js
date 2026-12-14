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

    var heroHost = document.getElementById('app'), heroReady = false, heroNode = null;
    var heroAtlas = new Image();
    var idle = [[0, 2250], [1, 135], [0, 1500], [2, 490], [0, 1150], [5, 280], [0, 900]];
    var greetings = [
      { name: 'wave', steps: [[3, 140], [4, 210], [3, 120], [4, 235], [0, 160]] },
      { name: 'double-hop', steps: [[5, 130], [6, 350, .12], [7, 100], [6, 410, .17], [7, 125], [1, 120]] },
      { name: 'play-bow', steps: [[2, 185], [5, 380, 0, .03, 5, .89], [5, 290, 0, -.03, -5, .89], [1, 135], [0, 150]] },
      { name: 'side-hop', steps: [[5, 170], [6, 420, .12, .08, 8], [7, 130], [6, 420, .12, -.08, -8], [1, 145], [0, 150]] }
    ];
    function installHero() {
      if (!heroReady || (heroNode && heroNode.isConnected)) return;
      var original = heroHost.querySelector('.catalog-hero > img[src*="dog/hero."]');
      if (!original) return;
      var box = document.createElement('button'), art = document.createElement('span');
      box.type = 'button'; box.className = 'hero-loki'; box.setAttribute('aria-label', 'Say hi to Loki');
      art.className = 'hero-loki-art'; art.setAttribute('aria-hidden', 'true');
      box.appendChild(art); original.replaceWith(box); heroNode = box;
      var motion = matchMedia('(prefers-reduced-motion: reduce)');
      var steps = idle, step = 0, started = 0, timer = 0, raf = 0, greeting = 0, pausedAt = 0;
      function paint(frame, lift, sway, tilt, squeeze) {
        art.style.backgroundPosition = (frame % 4) / 3 * 100 + '% ' + Math.floor(frame / 4) * 100 + '%';
        art.style.transform = 'translate(' + (sway || 0) + 'px,' + -(lift || 0) + 'px) rotate(' + (tilt || 0) + 'deg) scaleY(' + (squeeze || 1) + ')';
        box.dataset.pose = frame;
      }
      function clear() { clearTimeout(timer); cancelAnimationFrame(raf); }
      function play() {
        clear();
        if (!box.isConnected || document.hidden || motion.matches) return;
        var pose = steps[step], t = Math.min(1, (performance.now() - started) / pose[1]);
        var arc = 4 * t * (1 - t), w = box.clientWidth;
        paint(pose[0], (pose[2] || 0) * w * arc, (pose[3] || 0) * w * arc, (pose[4] || 0) * arc, 1 + ((pose[5] || 1) - 1) * arc);
        if (t >= 1) {
          step++;
          if (step >= steps.length) { steps = idle; step = 0; box.dataset.reaction = 'idle'; }
          started = performance.now();
          play();
        } else if (pose.length > 2) raf = requestAnimationFrame(play);
        else timer = setTimeout(play, Math.max(1, pose[1] * (1 - t)));
      }
      function sync() {
        if (motion.matches) { clear(); steps = idle; step = 0; box.dataset.reaction = 'idle'; paint(0); return; }
        if (document.hidden) { clear(); pausedAt = performance.now(); return; }
        started = pausedAt ? started + performance.now() - pausedAt : performance.now();
        pausedAt = 0; play();
      }
      box.addEventListener('click', function () {
        var choice = greetings[greeting++ % greetings.length];
        box.dataset.reaction = choice.name;
        if (motion.matches) { paint([4, 6, 5, 2][(greeting - 1) % greetings.length]); return; }
        steps = choice.steps; step = 0; started = performance.now(); play();
      });
      box.stopLoki = function () {
        clear(); motion.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync);
      };
      motion.addEventListener('change', sync);
      document.addEventListener('visibilitychange', sync);
      paint(0, 0); sync();
    }
    if (heroHost) {
      new MutationObserver(function () {
        if (heroNode && !heroNode.isConnected) { heroNode.stopLoki(); heroNode = null; }
        installHero();
      }).observe(heroHost, { childList: true });
      heroAtlas.onload = function () { heroReady = true; installHero(); };
      heroAtlas.src = 'loki-hero-atlas-v2.png';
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

      run.appendChild(sprite); fallback.hidden = true; fallback.style.display = 'none'; run.style.overflow = 'hidden';
      var x = 0, left = false, resting = true, elapsed = 0, last = 0, raf = 0, trips = 0, reaction = -1, taps = [], greeting = 0;
      var width = function () { return Math.max(0, run.clientWidth - sprite.offsetWidth); };
      var endpoint = width(), from = 0, to = endpoint, duration = 0;
      var previousFrame, previousSheet;
      function draw(frame, sheet, lift, stretch) {
        if (previousFrame !== frame || previousSheet !== sheet) {
          var asset = sheet === 'squish' ? 'loki-squish.png' : sheet === 'hero' ? 'loki-hero-atlas-v2.png' : 'loki-header-atlas-v2.png';
          sprite.style.backgroundImage = 'url("' + asset + '")';
          sprite.style.backgroundSize = sheet === 'squish' ? '100% 100%' : sheet === 'hero' ? '400% 200%' : '400% 300%';
          sprite.style.backgroundPosition = sheet === 'squish' ? 'center' : (frame % 4) / 3 * 100 + '% ' + Math.floor(frame / 4) * (sheet === 'hero' ? 100 : 50) + '%';
          previousFrame = frame; previousSheet = sheet;
        }
        sprite.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + -(lift || 0) + 'px,0) scale(' + (left ? -1 : 1) + ',' + (stretch || 1) + ')';
      }
      function tick(now) {
        raf = 0;
        if (document.hidden || motion.matches) return;
        var dt = last ? Math.min(50, now - last) : 0;
        last = now;
        if (reaction >= 0) {
          reaction += dt;
          if (greeting % 3 === 2) {
            var turn = Math.min(1, reaction / 680);
            var bow = reaction > 680;
            draw(bow ? 7 : 8 + Number(turn >= .5), null, bow ? 0 : 4 * Math.sin(Math.PI * turn), bow ? .87 : 1);
            sprite.dataset.reaction = 'look-and-bow';
            if (reaction >= 1050) { reaction = -1; elapsed = 0; resting = true; sprite.dataset.reaction = 'idle'; }
            raf = requestAnimationFrame(tick); return;
          }
          var crouch = reaction < (greeting % 3 === 0 ? 250 : 420);
          var hopTime = Math.max(0, (reaction - (greeting % 3 === 0 ? 250 : 420)) / 460);
          if (crouch && squishArt.naturalWidth) draw(0, 'squish', 0, .94 + .06 * Math.cos(reaction / 420 * Math.PI));
          else if (crouch) draw(7);
          else if (hopTime < 1 && bowArt.naturalWidth) draw(6, 'hero', 10 * 4 * hopTime * (1 - hopTime));
          else if (reaction < 1010) draw(7);
          else draw([10, 11, 10, 11, 6][Math.min(4, Math.floor((reaction - 1010) / 145))]);
          sprite.dataset.reaction = crouch ? 'crouch' : hopTime < 1 ? 'hop' : 'wave';
          if (reaction >= 1740) {
            reaction = -1; elapsed = 0; resting = true; sprite.dataset.reaction = 'idle'; draw(6);
          }
          raf = requestAnimationFrame(tick); return;
        }
        // Keep the moving target still while someone reaches it with the keyboard.
        if (sprite.matches(':focus-visible')) { draw(6); raf = requestAnimationFrame(tick); return; }
        elapsed += dt;
        var edge = width(), zoomies = trips % 4 === 3;
        if (edge !== endpoint) { endpoint = edge; x = Math.min(x, edge); from = x; to = left ? 0 : edge; duration = Math.max(600, Math.abs(to - from) / 71 * 1000); elapsed = 0; }
        if (resting) {
          var frame = 6;
          if (elapsed > 300 && elapsed < 1580) {
            var sequence = trips % 3 === 1 ? [6,8,8,6,9,9,6] : trips % 3 === 2 ? [6,10,11,10,11,10,6] : [6,6,7,6,6,6,6];
            frame = sequence[Math.min(6, Math.floor((elapsed - 300) / 190))];
          }
          draw(frame);
          if (elapsed >= 1750) {
            if (edge <= 4) { elapsed = 0; trips++; raf = requestAnimationFrame(tick); return; }
            resting = false; elapsed = 0; from = x; to = left ? 0 : edge;
            duration = Math.max(zoomies ? 460 : 900, Math.abs(to - from) / (zoomies ? 155 : 71) * 1000);
          }
        } else {
          var p = Math.min(1, elapsed / duration), ease = p * p * (3 - 2 * p);
          x = from + (to - from) * ease;
          var walked = Math.abs(x - from);
          sprite.dataset.reaction = zoomies ? 'zoomies' : 'walking';
          draw(Math.floor(walked / (zoomies ? 8 : 5)) % 6, null, (zoomies ? 3 : 1.5) * Math.abs(Math.sin(walked / 9)));
          if (p >= 1) { resting = true; elapsed = 0; left = !left; trips++; sprite.dataset.reaction = 'idle'; draw(6); }
        }
        raf = requestAnimationFrame(tick);
      }
      function resume() {
        cancelAnimationFrame(raf); raf = 0; last = 0;
        if (motion.matches) { x = 0; left = false; reaction = -1; sprite.dataset.reaction = "idle"; resting = true; elapsed = 0; draw(6); }
        else if (!document.hidden) raf = requestAnimationFrame(tick);
      }
      sprite.addEventListener('click', function (event) {
        event.preventDefault(); event.stopPropagation();
        taps = taps.filter(function (t) { return Date.now() - t < 1600; }); taps.push(Date.now());
        if (taps.length >= 3 && typeof window.playLoki === 'function') { taps = []; window.playLoki(); }   // three quick taps: play fetch
        if (motion.matches) { draw(previousFrame === 11 ? 7 : 11); return; }
        if (reaction >= 0) return;
        greeting++; reaction = 0; last = 0; draw(6); sprite.setAttribute('data-reaction', 'greeting');
        if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
      });
      draw(6); resume();
      document.addEventListener('visibilitychange', resume);
      motion.addEventListener('change', resume);
    };
    // If the new art cannot load, retain the original still image instead of a blank header.
    atlas.src = 'loki-header-atlas-v2.png';
  });
})();
