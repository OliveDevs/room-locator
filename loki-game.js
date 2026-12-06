// Fetch, Loki! A 30-second game: gear falls from the shelves, steer Loki to catch it before it hits the floor.
// Opens when someone taps Loki three times quickly (or from the link in the footer). Arrow keys, A/D, or drag.
// Nothing is sent anywhere: the best score stays in this browser.
(function () {
  if (window.LokiGame) return;
  var CAT = { 'Photo & Video': '#007bc0', Audio: '#009647', Lighting: '#fdb515', Computing: '#ec4096', 'Virtual Reality': '#ef3a47', 'Soft Tech': '#8c52e6', 'Shop & Tools': '#f56e14', 'Cables & More': '#008f91' };
  function best(v) { try { if (v != null) localStorage.setItem('rl-loki-best', String(v)); return Number(localStorage.getItem('rl-loki-best') || 0); } catch (e) { return 0; } }

  function open() {
    if (document.querySelector('.loki-game')) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var d = document.createElement('dialog'); d.className = 'loki-game';
    d.innerHTML = '<div class="lg-top"><h2>Fetch, Loki!</h2><p class="lg-stats"><span class="lg-score">0 caught</span><span class="lg-time">30s</span></p><button type="button" class="lg-close" aria-label="Close the game">✕</button></div>'
      + '<canvas width="640" height="420" aria-label="Game: steer Loki left and right to catch falling gear"></canvas>'
      + '<div class="lg-start"><p><strong>Catch the gear before it hits the floor.</strong> Drag, or use the arrow keys. 30 seconds. Best so far: <span class="lg-best">' + best() + '</span></p><button type="button" class="lg-go">Play</button></div>';
    document.body.appendChild(d); d.showModal();
    var cv = d.querySelector('canvas'), cx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var dog = new Image(); dog.src = 'dog/hero.png';
    var pics = [];   // real item photos when they load; coloured boxes otherwise
    try {
      var K = (window.lendingItems ? window.lendingItems() : []).filter(function (k) { return k.in; });
      K.slice().sort(function () { return Math.random() - .5; }).slice(0, 24).forEach(function (k) {
        var url = typeof window.photoFor === 'function' ? (window.photoFor(k) || {}).url : null;
        var img = null; if (url) { img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = url; }
        pics.push({ img: img, color: CAT[k.c] || '#888', name: k.n });
      });
    } catch (e) {}
    if (!pics.length) pics = Object.keys(CAT).map(function (c) { return { img: null, color: CAT[c], name: c }; });

    var x = W / 2, keys = {}, drops = [], score = 0, left = 30, running = false, raf = 0, last = 0, spawn = 0, pops = [];
    function reset() { x = W / 2; drops = []; score = 0; left = 30; spawn = 0; pops = []; }
    function stats() { d.querySelector('.lg-score').textContent = score + ' caught'; d.querySelector('.lg-time').textContent = Math.ceil(left) + 's'; }
    function drawDog() { var w = 96, h = 103; cx.save(); if (dog.complete && dog.naturalWidth) cx.drawImage(dog, x - w / 2, H - h - 6, w, h); else { cx.fillStyle = '#222'; cx.beginPath(); cx.arc(x, H - 50, 40, 0, 7); cx.fill(); } cx.restore(); }
    function rr(a, b, w, h, r) { cx.beginPath(); cx.moveTo(a + r, b); cx.arcTo(a + w, b, a + w, b + h, r); cx.arcTo(a + w, b + h, a, b + h, r); cx.arcTo(a, b + h, a, b, r); cx.arcTo(a, b, a + w, b, r); cx.closePath(); }
    function frame(t) {
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      if (running) {
        left -= dt; if (left <= 0) { end(); return; }
        var speed = 360; if (keys.l) x -= speed * dt; if (keys.r) x += speed * dt; x = Math.max(48, Math.min(W - 48, x));
        spawn -= dt; if (spawn <= 0) { var p = pics[Math.floor(Math.random() * pics.length)]; drops.push({ x: 40 + Math.random() * (W - 80), y: -50, v: 120 + (30 - left) * 9 + Math.random() * 60, p: p, r: (Math.random() - .5) * 2 }); spawn = Math.max(0.35, 0.9 - (30 - left) * 0.02); }
        drops.forEach(function (o) { o.y += o.v * dt; });
        drops = drops.filter(function (o) {
          if (o.y > H - 100 && o.y < H - 30 && Math.abs(o.x - x) < 58) { score++; pops.push({ x: o.x, y: o.y, t: 0.6 }); navigator.vibrate && navigator.vibrate(15); return false; }
          return o.y < H + 40;
        });
        pops.forEach(function (p) { p.t -= dt; p.y -= 40 * dt; }); pops = pops.filter(function (p) { return p.t > 0; });
        stats();
      }
      // shelves along the top, floor along the bottom
      cx.clearRect(0, 0, W, H); cx.fillStyle = '#f5f5f2'; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#d9d3c6'; for (var i = 0; i < 6; i++) cx.fillRect(i * W / 6 + 6, 18, W / 6 - 12, 8);
      cx.fillStyle = '#e8e3d8'; cx.fillRect(0, H - 8, W, 8);
      drops.forEach(function (o) { cx.save(); cx.translate(o.x, o.y); if (!reduce) cx.rotate(o.r * o.y / 300);
        rr(-26, -26, 52, 52, 10); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = o.p.color; cx.stroke();
        if (o.p.img && o.p.img.complete && o.p.img.naturalWidth) { try { cx.drawImage(o.p.img, -20, -20, 40, 40); } catch (e) {} } else { cx.fillStyle = o.p.color; rr(-12, -12, 24, 24, 5); cx.fill(); }
        cx.restore(); });
      drawDog();
      cx.font = '700 22px system-ui, sans-serif'; cx.textAlign = 'center';
      pops.forEach(function (p) { cx.globalAlpha = Math.max(0, p.t / 0.6); cx.fillStyle = '#009647'; cx.fillText('+1', p.x, p.y); cx.globalAlpha = 1; });
      raf = requestAnimationFrame(frame);
    }
    function start() { reset(); running = true; d.querySelector('.lg-start').hidden = true; stats(); cv.focus(); }
    function end() {
      running = false; var b = best(), isBest = score > b; if (isBest) best(score);
      var s = d.querySelector('.lg-start'); s.hidden = false;
      s.innerHTML = '<p><strong>' + (score === 0 ? 'Loki got distracted.' : score + (score === 1 ? ' thing' : ' things') + ' fetched!') + '</strong> ' + (isBest ? 'New best.' : 'Best: ' + b + '.') + '</p><button type="button" class="lg-go">Play again</button>';
      s.querySelector('.lg-go').onclick = start; s.querySelector('.lg-go').focus(); raf = requestAnimationFrame(frame);
    }
    function close() { cancelAnimationFrame(raf); running = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku); d.close(); d.remove(); }
    function kd(e) { if (e.key === 'ArrowLeft' || e.key === 'a') { keys.l = true; e.preventDefault(); } if (e.key === 'ArrowRight' || e.key === 'd') { keys.r = true; e.preventDefault(); } }
    function ku(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; }
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function point(e) { var r = cv.getBoundingClientRect(); x = Math.max(48, Math.min(W - 48, (e.clientX - r.left) / r.width * W)); }
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); point(e); });
    cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'mouse') point(e); });
    cv.tabIndex = 0;
    d.querySelector('.lg-go').onclick = start; d.querySelector('.lg-close').onclick = close;
    d.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    raf = requestAnimationFrame(frame); d.querySelector('.lg-go').focus();
  }
  window.LokiGame = { open: open };
})();
