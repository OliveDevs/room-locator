// Fetch, Loki! Endless: gear falls faster and faster, steer Loki to catch it. Three lives: gear hitting the floor costs
// one, and so does catching the vacuum or the bath sponge (he hates both). Catches in a row build a multiplier, golden
// gear is worth five, and a treat slows everything down for a few seconds. The score has no ceiling: better play, higher score.
// Opens when someone taps Loki three times quickly. Arrow keys, A/D, or drag. The best score stays in this browser; the
// shared leaderboard (scores.json: a Google Form and its published sheet) only gets initials and a score.
(function () {
  if (window.LokiGame) return;
  var CAT = { 'Photo & Video': '#007bc0', Audio: '#009647', Lighting: '#fdb515', Computing: '#ec4096', 'Virtual Reality': '#ef3a47', 'Soft Tech': '#8c52e6', 'Shop & Tools': '#f56e14', 'Cables & More': '#008f91' };
  var BAD_WORDS = /^(ASS|FUK|FUC|FCK|SHT|SEX|CUM|DIK|DIC|COK|NIG|FAG|KKK|NAZ|PUS|TIT|WTF|STD|GAY|JIZ|POO|PEE)$/;
  function best(v) { try { if (v != null) localStorage.setItem('rl-loki-best', String(v)); return Number(localStorage.getItem('rl-loki-best') || 0); } catch (e) { return 0; } }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- shared leaderboard: initials and scores only, read from the sheet's published scores tab ----
  var LB = null, lbRows = null;
  function lbConfig() { return LB ? Promise.resolve(LB) : fetch('scores.json?v=' + Math.floor(Date.now() / 60000)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (c) { LB = c && c.formUrl ? c : null; return LB; }); }
  function csvRows(t) { var out = [], row = [], cell = '', q = false; for (var i = 0; i < t.length; i++) { var ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; } else cell += ch; } if (cell || row.length) { row.push(cell); out.push(row); } return out; }
  function lbLoad() {
    return lbConfig().then(function (c) {
      if (!c || !c.sheetCsv) return null;
      return fetch(c.sheetCsv + (c.sheetCsv.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now()).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (t) {
        var rows = csvRows(t).slice(1).map(function (r) { return { name: String(r[1] || '').trim().toUpperCase(), score: Math.floor(Number(r[2])) }; })
          .filter(function (r) { return /^[A-Z]{1,3}$/.test(r.name) && !BAD_WORDS.test(r.name) && r.score > 0 && r.score < 1e6; });
        rows.sort(function (a, b) { return b.score - a.score; });
        var seen = {}; lbRows = rows.filter(function (r) { var k = r.name + r.score; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 10);
        return lbRows;
      });
    });
  }
  function lbSend(name, score) {
    return lbConfig().then(function (c) {
      if (!c) return false;
      var f = new FormData(); f.append(c.nameField, name); f.append(c.scoreField, String(score));
      return fetch(c.formUrl, { method: 'POST', mode: 'no-cors', body: f }).then(function () { return true; }).catch(function () { return false; });
    });
  }
  function lbHtml(rows, mine) {
    if (!rows) return '';
    if (!rows.length) return '<div class="lg-board"><h3>Top fetchers</h3><p>No scores yet. Be the first!</p></div>';
    return '<div class="lg-board"><h3>Top fetchers</h3><ol>' + rows.map(function (r) { return '<li' + (mine && r.name === mine.name && r.score === mine.score ? ' class="lg-me"' : '') + '><span>' + esc(r.name) + '</span><b>' + r.score.toLocaleString() + '</b></li>'; }).join('') + '</ol></div>';
  }

  function open() {
    if (document.querySelector('.loki-game')) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var d = document.createElement('dialog'); d.className = 'loki-game';
    d.innerHTML = '<div class="lg-top"><h2>Fetch, Loki!</h2><p class="lg-stats"><span class="lg-score">0</span><span class="lg-mult"></span></p><button type="button" class="lg-close" aria-label="Close the game">✕</button></div>'
      + '<canvas width="640" height="420" aria-label="Game: steer Loki left and right to catch falling gear"></canvas>'
      + '<div class="lg-start"><p><strong>Catch the gear before it hits the floor.</strong> Drag, or use the arrow keys. You have three lives. Catch things in a row to build a multiplier, grab golden gear for extra, and stay away from the vacuum and the bath sponge. Catch bones to save them, then double-tap (or press Space) to slow everything down. Best so far: <span class="lg-best">' + best().toLocaleString() + '</span></p><button type="button" class="lg-go">Play</button></div>';
    document.body.appendChild(d); d.showModal();
    var cv = d.querySelector('canvas'), cx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var dog = new Image(); dog.src = 'dog/hero.png';
    var sad = new Image(); sad.src = 'dog/sad.png';
    var pics = [];   // real item photos when they load; coloured boxes otherwise
    try {
      var K = (window.lendingItems ? window.lendingItems() : []).filter(function (k) { return k.in; });
      K.slice().sort(function () { return Math.random() - .5; }).slice(0, 28).forEach(function (k) {
        var url = typeof window.photoFor === 'function' ? (window.photoFor(k) || {}).url : null;
        var img = null; if (url) { img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = url; }
        pics.push({ img: img, color: CAT[k.c] || '#888', name: k.n });
      });
    } catch (e) {}
    if (!pics.length) pics = Object.keys(CAT).map(function (c) { return { img: null, color: CAT[c], name: c }; });

    var x = W / 2, keys = {}, drops = [], pops = [], running = false, raf = 0, last = 0;
    var score, lives, streak, mult, t, spawn, slow, sadFor, flash, caught, bones;
    function reset() { x = W / 2; drops = []; pops = []; score = 0; lives = 3; streak = 0; mult = 1; t = 0; spawn = 0.6; slow = 0; sadFor = 0; flash = 0; caught = 0; bones = 0; }
    function useBone() { if (!running || bones <= 0 || slow > 0) return; bones--; slow = 5; pop(x, H - 150, 'Slow-mo!', '#3b6fd6', true); buzz(20); }
    function stats() {
      d.querySelector('.lg-score').textContent = score.toLocaleString();
      d.querySelector('.lg-mult').textContent = mult > 1 ? '×' + mult : '';
    }
    function pop(px, py, text, color, big) { pops.push({ x: Math.max(90, Math.min(W - 90, px)), y: py, t: 0.9, text: text, color: color, big: !!big }); }
    function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

    // what falls: mostly gear; hazards get likelier as it speeds up; golden gear and treats are rare
    function spawnOne() {
      var r = Math.random(), hazard = Math.min(0.24, 0.05 + t * 0.003), kind = 'gear';
      if (t > 8 && r < hazard) kind = Math.random() < 0.5 ? 'vacuum' : 'sponge';
      else if (r < hazard + 0.045) kind = 'gold';
      else if (t > 12 && r < hazard + 0.045 + 0.03 && !drops.some(function (o) { return o.kind === 'treat'; })) kind = 'treat';
      var v = Math.min(820, 150 + t * 7) * (0.85 + Math.random() * 0.3) * (kind === 'gold' ? 1.35 : kind === 'treat' ? 0.9 : 1);
      drops.push({ kind: kind, x: 40 + Math.random() * (W - 80), y: -50, v: v, p: pics[Math.floor(Math.random() * pics.length)], r: (Math.random() - .5) * 2, wob: Math.random() * 6 });
    }
    function lose(px, text) {
      lives--; streak = 0; mult = 1; flash = 0.35; buzz([30, 40, 30]);
      if (text) { sadFor = 0.9; pop(px, H - 140, text, '#c41230', true); }
      if (lives <= 0) end();
    }
    function catchIt(o) {
      if (o.kind === 'vacuum' || o.kind === 'sponge') { lose(o.x, o.kind === 'vacuum' ? 'Vacuum! No!' : 'Not the bath!'); return; }
      if (o.kind === 'treat') { if (bones < 3) { bones++; pop(o.x, o.y, 'Bone saved!', '#8a5a00', true); } else { score += 3 * mult; pop(o.x, o.y, '+' + 3 * mult, '#8a5a00', true); } buzz(20); return; }
      streak++; caught++; var before = mult; mult = Math.min(10, 1 + Math.floor(streak / 5));
      var base = o.kind === 'gold' ? 5 : 1, got = base * mult; score += got;
      pop(o.x, o.y, '+' + got, o.kind === 'gold' ? '#b8860b' : '#009647', o.kind === 'gold');
      if (mult > before) pop(x, H - 150, '×' + mult + '!', '#c41230', true);
      buzz(o.kind === 'gold' ? 30 : 12);
    }
    function frame(now) {
      var real = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (running) {
        var dt = real * (slow > 0 ? 0.5 : 1);   // the treat slows the world, not Loki
        t += dt; slow = Math.max(0, slow - real); sadFor = Math.max(0, sadFor - real); flash = Math.max(0, flash - real);
        var speed = 420 + Math.min(220, t * 3); if (keys.l) x -= speed * real; if (keys.r) x += speed * real; x = Math.max(48, Math.min(W - 48, x));
        spawn -= dt; if (spawn <= 0) { spawnOne(); spawn = Math.max(0.26, 0.95 - t * 0.012) * (0.8 + Math.random() * 0.4); }
        drops.forEach(function (o) { o.y += o.v * dt; o.wob += dt * 4; });
        drops = drops.filter(function (o) {
          if (!running) return false;
          if (o.y > H - 100 && o.y < H - 30 && Math.abs(o.x - x) < 56) { catchIt(o); return false; }
          if (o.y >= H + 30) { if (o.kind === 'gear' || o.kind === 'gold') lose(o.x); return false; }
          return true;
        });
        pops.forEach(function (p) { p.t -= real; p.y -= 40 * real; }); pops = pops.filter(function (p) { return p.t > 0; });
        if (running) stats();
      }
      draw();
      raf = requestAnimationFrame(frame);
    }
    function heart(hx, hy, s, on) { cx.save(); cx.translate(hx, hy); cx.scale(s, s); cx.beginPath(); cx.moveTo(0, 6); cx.bezierCurveTo(-12, -4, -6, -14, 0, -7); cx.bezierCurveTo(6, -14, 12, -4, 0, 6); cx.fillStyle = on ? '#c41230' : 'rgba(0,0,0,.12)'; cx.fill(); cx.restore(); }
    function rr(a, b, w, h, r) { cx.beginPath(); cx.moveTo(a + r, b); cx.arcTo(a + w, b, a + w, b + h, r); cx.arcTo(a + w, b + h, a, b + h, r); cx.arcTo(a, b + h, a, b, r); cx.arcTo(a, b, a + w, b, r); cx.closePath(); }
    function drawVacuum() {
      cx.fillStyle = '#5d6670'; rr(-24, -10, 40, 26, 8); cx.fill();                       // body
      cx.fillStyle = '#c41230'; rr(-24, -10, 40, 9, 6); cx.fill();                       // red top
      cx.strokeStyle = '#3a4047'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(14, -6); cx.quadraticCurveTo(30, -30, 22, -34); cx.stroke();   // hose
      cx.fillStyle = '#222'; cx.beginPath(); cx.arc(-14, 18, 6, 0, 7); cx.arc(8, 18, 6, 0, 7); cx.fill();           // wheels
      cx.fillStyle = '#fff'; cx.font = '700 11px system-ui, sans-serif'; cx.textAlign = 'center'; cx.fillText('VROOM', -4, 9);
    }
    function drawSponge() {
      cx.fillStyle = '#f7c948'; rr(-24, -16, 48, 32, 8); cx.fill();
      cx.fillStyle = '#d9a21b'; [[-12, -6, 4], [4, -8, 3], [12, 4, 4], [-4, 6, 3], [-16, 8, 2.5]].forEach(function (h) { cx.beginPath(); cx.arc(h[0], h[1], h[2], 0, 7); cx.fill(); });
      cx.strokeStyle = 'rgba(80,150,220,.7)'; cx.lineWidth = 2; [[-18, -24, 6], [-4, -28, 4], [10, -26, 7]].forEach(function (b) { cx.beginPath(); cx.arc(b[0], b[1], b[2], 0, 7); cx.stroke(); });   // bubbles
    }
    function drawTreat() {
      cx.fillStyle = '#e8c48a'; cx.strokeStyle = '#a5773a'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(-18, -6, 8, 0, 7); cx.arc(-18, 6, 8, 0, 7); cx.arc(18, -6, 8, 0, 7); cx.arc(18, 6, 8, 0, 7); cx.fill(); cx.stroke();
      rr(-18, -6, 36, 12, 4); cx.fill();
    }
    function draw() {
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = slow > 0 ? '#eef4ff' : '#f5f5f2'; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#d9d3c6'; for (var i = 0; i < 6; i++) cx.fillRect(i * W / 6 + 6, 18, W / 6 - 12, 8);
      cx.fillStyle = flash > 0 ? 'rgba(196,18,48,' + (flash * 2) + ')' : '#e8e3d8'; cx.fillRect(0, H - 8, W, 8);
      drops.forEach(function (o) {
        cx.save(); cx.translate(o.x, o.y); if (!reduce) cx.rotate(o.kind === 'gear' || o.kind === 'gold' ? o.r * o.y / 300 : Math.sin(o.wob) * 0.15);
        if (o.kind === 'vacuum') { cx.scale(1.35, 1.35); drawVacuum(); }
        else if (o.kind === 'sponge') { cx.scale(1.35, 1.35); drawSponge(); }
        else if (o.kind === 'treat') { cx.scale(1.2, 1.2); drawTreat(); }
        else {
          var gold = o.kind === 'gold';
          if (gold && !reduce) { cx.save(); cx.globalAlpha = 0.35 + 0.25 * Math.sin(o.wob * 2); cx.fillStyle = '#ffd34d'; rr(-34, -34, 68, 68, 16); cx.fill(); cx.restore(); }
          rr(-26, -26, 52, 52, 10); cx.fillStyle = gold ? '#fff6d6' : '#fff'; cx.fill(); cx.lineWidth = gold ? 6 : 4; cx.strokeStyle = gold ? '#d4a017' : o.p.color; cx.stroke();
          if (o.p.img && o.p.img.complete && o.p.img.naturalWidth) { try { cx.drawImage(o.p.img, -20, -20, 40, 40); } catch (e) {} } else { cx.fillStyle = gold ? '#d4a017' : o.p.color; rr(-12, -12, 24, 24, 5); cx.fill(); }
        }
        cx.restore();
      });
      // Loki: sad for a moment after a vacuum or a bath
      if (sadFor > 0 && sad.complete && sad.naturalWidth) cx.drawImage(sad, x - 62, H - 84, 124, 79);
      else if (dog.complete && dog.naturalWidth) cx.drawImage(dog, x - 48, H - 109, 96, 103);
      else { cx.fillStyle = '#222'; cx.beginPath(); cx.arc(x, H - 50, 40, 0, 7); cx.fill(); }
      // lives, top left; slow-mo, top right
      if (running) { for (var l = 0; l < 3; l++) heart(26 + l * 30, 46, 1.25, l < lives);
        for (var bn = 0; bn < 3; bn++) { cx.save(); cx.translate(28 + bn * 30, 78); cx.scale(0.55, 0.55); cx.globalAlpha = bn < bones ? 1 : 0.18; drawTreat(); cx.restore(); }
        if (bones > 0 && slow <= 0 && t < 40) { cx.fillStyle = '#8a5a00'; cx.font = '600 12px system-ui, sans-serif'; cx.textAlign = 'left'; cx.fillText('Double-tap or Space for slow-mo', 14, 104); } }
      if (slow > 0) { cx.fillStyle = '#3b6fd6'; cx.font = '700 15px system-ui, sans-serif'; cx.textAlign = 'right'; cx.fillText('Slow-mo ' + Math.ceil(slow) + 's', W - 14, 50); }
      cx.textAlign = 'center';
      pops.forEach(function (p) { cx.globalAlpha = Math.max(0, p.t / 0.9); cx.fillStyle = p.color; cx.font = (p.big ? '800 26px' : '700 20px') + ' system-ui, sans-serif'; cx.fillText(p.text, p.x, p.y); cx.globalAlpha = 1; });
    }
    function start() { reset(); running = true; d.querySelector('.lg-start').hidden = true; stats(); cv.focus(); }
    function end() {
      running = false; var b = best(), isBest = score > b; if (isBest) best(score);
      var s = d.querySelector('.lg-start'); s.hidden = false;
      s.innerHTML = '<p><strong>' + (score === 0 ? 'Loki got distracted.' : score.toLocaleString() + ' points!') + '</strong> ' + caught + (caught === 1 ? ' thing fetched. ' : ' things fetched. ') + (isBest ? 'New personal best!' : 'Your best: ' + b.toLocaleString() + '.') + '</p>'
        + (score > 0 ? '<form class="lg-name" hidden><label>Your initials for the leaderboard <input maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" pattern="[A-Za-z]{1,3}" required></label><button type="submit">Add my score</button></form>' : '')
        + '<button type="button" class="lg-go">Play again</button><div class="lg-lb"></div>';
      s.querySelector('.lg-go').onclick = start; s.querySelector('.lg-go').focus();
      var mine = score;
      Promise.all([lbConfig(), lbLoad()]).then(function (res) {
        var cfg = res[0], rows = res[1], el = s.querySelector('.lg-lb'); if (!el || !cfg) return;
        if (rows) el.innerHTML = lbHtml(rows); else rows = [];   // the board shows once its sheet is published; scores can be sent already
        var form = s.querySelector('.lg-name'); if (!form) return;
        var makes = rows.length < 10 || mine > rows[rows.length - 1].score; if (!makes) return;
        form.hidden = false; var inp = form.querySelector('input'); inp.focus();
        inp.addEventListener('input', function () { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); });
        form.onsubmit = function (e) {
          e.preventDefault(); var n = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
          if (!n || BAD_WORDS.test(n)) { inp.setCustomValidity('Pick other initials'); inp.reportValidity(); inp.setCustomValidity(''); return; }
          form.querySelector('button').disabled = true;
          lbSend(n, mine).then(function () {
            var me = { name: n, score: mine }, list = rows.concat([me]).sort(function (a, c) { return c.score - a.score; }).slice(0, 10);
            if (res[1]) el.innerHTML = lbHtml(list, me); form.outerHTML = '<p class="lg-sent">You’re on the board! It can take a minute to show for everyone.</p>';
          });
        };
      });
    }
    function close() { cancelAnimationFrame(raf); running = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku); d.close(); d.remove(); }
    function kd(e) { if (e.target && e.target.tagName === 'INPUT') return; if (e.key === ' ' || e.key === 'b') { useBone(); e.preventDefault(); return; } if (e.key === 'ArrowLeft' || e.key === 'a') { keys.l = true; e.preventDefault(); } if (e.key === 'ArrowRight' || e.key === 'd') { keys.r = true; e.preventDefault(); } }
    function ku(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; }
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function point(e) { var r = cv.getBoundingClientRect(); x = Math.max(48, Math.min(W - 48, (e.clientX - r.left) / r.width * W)); }
    var lastTap = 0;
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); point(e); var now = Date.now(); if (now - lastTap < 320) { useBone(); lastTap = 0; } else lastTap = now; });
    cv.addEventListener('dblclick', function (e) { e.preventDefault(); });
    cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'mouse') point(e); });
    cv.tabIndex = 0;
    d.querySelector('.lg-go').onclick = start; d.querySelector('.lg-close').onclick = close;
    d.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    raf = requestAnimationFrame(frame); d.querySelector('.lg-go').focus();
  }
  window.LokiGame = { open: open };
})();
