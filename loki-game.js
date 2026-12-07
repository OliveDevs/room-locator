// Fetch, Loki! Endless: gear falls faster and faster, steer Loki to catch it. Three lives: gear hitting the floor costs
// one, and so does catching the vacuum or the bath sponge (he hates both). Catches in a row build a multiplier, golden
// gear is worth five, and bones can be saved (up to three) and spent on slow-mo with a double-tap or Space.
// The score has no ceiling: better play, higher score. Opens when someone taps Loki three times quickly, or from the
// leaderboard link at the bottom of the site. The best score stays in this browser; the shared leaderboard
// (scores.json: a Google Form and its published sheet, in the staff folder) only gets initials and a score.
(function () {
  if (window.LokiGame) return;
  var CAT = { 'Photo & Video': '#007bc0', Audio: '#009647', Lighting: '#fdb515', Computing: '#ec4096', 'Virtual Reality': '#ef3a47', 'Soft Tech': '#8c52e6', 'Shop & Tools': '#f56e14', 'Cables & More': '#008f91' };
  var BAD_WORDS = /^(ASS|FUK|FUC|FCK|SHT|SEX|CUM|DIK|DIC|COK|NIG|FAG|KKK|NAZ|PUS|TIT|WTF|STD|GAY|JIZ|POO|PEE)$/;
  function store(k, v) { try { if (v !== undefined) localStorage.setItem(k, String(v)); return localStorage.getItem(k); } catch (e) { return null; } }
  function best(v) { return Number(store('rl-loki-best', v) || 0); }
  function myName(v) { var n = store('rl-loki-name', v); return n && /^[A-Z]{1,3}$/.test(n) ? n : ''; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString(); }

  // ---- shared leaderboard: initials and scores only, read from the sheet's published scores tab ----
  var LB = null;
  function lbConfig() { return LB ? Promise.resolve(LB) : fetch('scores.json?v=' + Math.floor(Date.now() / 60000)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (c) { LB = c && c.formUrl ? c : null; return LB; }); }
  function csvRows(t) { var out = [], row = [], cell = '', q = false; for (var i = 0; i < t.length; i++) { var ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; } else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; } else cell += ch; } if (cell || row.length) { row.push(cell); out.push(row); } return out; }
  function lbLoad() {
    return lbConfig().then(function (c) {
      if (!c || !c.sheetCsv) return null;
      return fetch(c.sheetCsv + (c.sheetCsv.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now()).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (t) {
        var rows = csvRows(t).slice(1).map(function (r) { return { name: String(r[1] || '').trim().toUpperCase(), score: Math.floor(Number(r[2])) }; })
          .filter(function (r) { return /^([A-Z]{1,3}|\?\?\?)$/.test(r.name) && !BAD_WORDS.test(r.name) && r.score > 0 && r.score < 1e6; });
        rows.sort(function (a, b) { return b.score - a.score; });
        var seen = {}; return rows.filter(function (r) { var k = r.name + r.score; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 10);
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
  // the top 10: a podium for the first three (Loki sits on first place), then the rest
  function boardHtml(rows, me) {
    if (!rows) return '<div class="lg-board"><p class="lg-board-empty">The leaderboard couldn’t load. Try again in a minute.</p></div>';
    if (!rows.length) return '<div class="lg-board"><h3>Top fetchers</h3><p class="lg-board-empty">No scores yet. Be the first!</p></div>';
    var isMe = function (r) { return me && r.name === me.name && r.score === me.score; };
    var spot = function (r, place) {
      if (!r) return '<div class="lg-pod lg-pod-' + place + ' lg-pod-open"><span class="lg-pod-name">–</span><span class="lg-pod-step"><b>' + place + '</b></span></div>';
      return '<div class="lg-pod lg-pod-' + place + (isMe(r) ? ' lg-me' : '') + '">' + (place === 1 ? '<img src="dog/thanks.png" alt="" width="66" height="60">' : '') + '<span class="lg-pod-name">' + esc(r.name) + '</span><span class="lg-pod-score">' + fmt(r.score) + '</span><span class="lg-pod-step"><b>' + place + '</b></span></div>';
    };
    return '<div class="lg-board"><h3>Top fetchers</h3><div class="lg-podium">' + spot(rows[1], 2) + spot(rows[0], 1) + spot(rows[2], 3) + '</div>'
      + (rows.length > 3 ? '<ol class="lg-rest" start="4">' + rows.slice(3).map(function (r) { return '<li' + (isMe(r) ? ' class="lg-me"' : '') + '><span>' + esc(r.name) + '</span><b>' + fmt(r.score) + '</b></li>'; }).join('') + '</ol>' : '') + '</div>';
  }

  function open(opts) {
    opts = opts || {};
    if (document.querySelector('.loki-game')) return;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var d = document.createElement('dialog'); d.className = 'loki-game';
    d.innerHTML = '<div class="lg-top"><h2>Fetch, Loki!</h2><p class="lg-stats"><span>Best <b class="lg-best">' + fmt(best()) + '</b></span></p><button type="button" class="lg-close" aria-label="Close the game">✕</button></div>'
      + '<canvas width="640" height="420" aria-label="Game: steer Loki left and right to catch falling gear"></canvas>'
      + '<div class="lg-start"></div>';
    document.body.appendChild(d); d.showModal();
    var cv = d.querySelector('canvas'), panel = d.querySelector('.lg-start');
    if (innerWidth < 560) { cv.width = 400; cv.height = Math.round(Math.min(640, Math.max(520, (innerHeight - 140) / ((innerWidth * 0.96) / 400)))); }   // phones: a tall, portrait play area
    var cx = cv.getContext('2d'), W = cv.width, H = cv.height;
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
    var board = null; lbLoad().then(function (r) { board = r; });   // for the "next to beat" target while playing

    var x = W / 2, keys = {}, drops = [], pops = [], running = false, raf = 0, last = 0;
    var score = 0, lives, streak, mult = 1, t = 0, spawn, slow = 0, sadFor = 0, flash = 0, caught, bones = 0, passedBest, nextMile, bestAtStart;
    function reset() { x = W / 2; drops = []; pops = []; score = 0; lives = 3; streak = 0; mult = 1; t = 0; spawn = 0.6; slow = 0; sadFor = 0; flash = 0; caught = 0; bones = 0; passedBest = false; nextMile = 100; bestAtStart = best(); }
    function pop(px, py, text, color, big) { pops.push({ x: Math.max(90, Math.min(W - 90, px)), y: py, t: big ? 1.1 : 0.9, life: big ? 1.1 : 0.9, text: text, color: color, big: !!big }); }
    function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
    function useBone() { if (!running || bones <= 0 || slow > 0) return; bones--; slow = 5; pop(x, H - 150, 'Slow-mo!', '#3b6fd6', true); buzz(20); }
    // who to beat next: the board entry just above you, else your own best
    function target() {
      var above = (board || []).filter(function (r) { return r.score > score; }).pop();
      if (above) return 'Next: ' + above.name + ' · ' + fmt(above.score);
      if (score <= bestAtStart) return 'Your best · ' + fmt(bestAtStart);
      return board && board.length ? 'Top of the board!' : '';
    }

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
    function addScore(n) {
      score += n;
      if (!passedBest && bestAtStart > 0 && score > bestAtStart) { passedBest = true; pop(W / 2, 160, 'New best!', '#c41230', true); buzz([20, 30, 20]); }
      if (score >= nextMile) { pop(W / 2, 200, fmt(nextMile) + '!', '#1d1d1b', true); nextMile = nextMile < 500 ? nextMile + 100 : nextMile + 250; }
    }
    function catchIt(o) {
      if (o.kind === 'vacuum' || o.kind === 'sponge') { lose(o.x, o.kind === 'vacuum' ? 'Vacuum! No!' : 'Not the bath!'); return; }
      if (o.kind === 'treat') { if (bones < 3) { bones++; pop(o.x, o.y, 'Bone saved!', '#8a5a00', true); } else { addScore(3 * mult); pop(o.x, o.y, '+' + 3 * mult, '#8a5a00', true); } buzz(20); return; }
      streak++; caught++; var before = mult; mult = Math.min(10, 1 + Math.floor(streak / 5));
      var got = (o.kind === 'gold' ? 5 : 1) * mult; addScore(got);
      pop(o.x, o.y, '+' + got, o.kind === 'gold' ? '#b8860b' : '#009647', o.kind === 'gold');
      if (mult > before) pop(x, H - 150, '×' + mult + '!', '#c41230', true);
      buzz(o.kind === 'gold' ? 30 : 12);
    }
    function frame(now) {
      var real = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (running) {
        var dt = real * (slow > 0 ? 0.5 : 1);   // slow-mo slows the world, not Loki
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
      }
      pops.forEach(function (p) { p.t -= real; p.y -= 40 * real; }); pops = pops.filter(function (p) { return p.t > 0; });
      draw();
      raf = requestAnimationFrame(frame);
    }
    function heart(c, hx, hy, s, on) { c.save(); c.translate(hx, hy); c.scale(s, s); c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-12, -4, -6, -14, 0, -7); c.bezierCurveTo(6, -14, 12, -4, 0, 6); c.fillStyle = on ? '#c41230' : 'rgba(0,0,0,.12)'; c.fill(); c.restore(); }
    function rr(c, a, b, w, h, r) { c.beginPath(); c.moveTo(a + r, b); c.arcTo(a + w, b, a + w, b + h, r); c.arcTo(a + w, b + h, a, b + h, r); c.arcTo(a, b + h, a, b, r); c.arcTo(a, b, a + w, b, r); c.closePath(); }
    function drawVacuum(c) {
      c.fillStyle = '#5d6670'; rr(c, -24, -10, 40, 26, 8); c.fill();
      c.fillStyle = '#c41230'; rr(c, -24, -10, 40, 9, 6); c.fill();
      c.strokeStyle = '#3a4047'; c.lineWidth = 4; c.beginPath(); c.moveTo(14, -6); c.quadraticCurveTo(30, -30, 22, -34); c.stroke();
      c.fillStyle = '#222'; c.beginPath(); c.arc(-14, 18, 6, 0, 7); c.arc(8, 18, 6, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('VROOM', -4, 9);
    }
    function drawSponge(c) {
      c.fillStyle = '#f7c948'; rr(c, -24, -16, 48, 32, 8); c.fill();
      c.fillStyle = '#d9a21b'; [[-12, -6, 4], [4, -8, 3], [12, 4, 4], [-4, 6, 3], [-16, 8, 2.5]].forEach(function (h) { c.beginPath(); c.arc(h[0], h[1], h[2], 0, 7); c.fill(); });
      c.strokeStyle = 'rgba(80,150,220,.7)'; c.lineWidth = 2; [[-18, -24, 6], [-4, -28, 4], [10, -26, 7]].forEach(function (b) { c.beginPath(); c.arc(b[0], b[1], b[2], 0, 7); c.stroke(); });
    }
    function drawTreat(c) {
      c.fillStyle = '#e8c48a'; c.strokeStyle = '#a5773a'; c.lineWidth = 2;
      c.beginPath(); c.arc(-18, -6, 8, 0, 7); c.arc(-18, 6, 8, 0, 7); c.arc(18, -6, 8, 0, 7); c.arc(18, 6, 8, 0, 7); c.fill(); c.stroke();
      rr(c, -18, -6, 36, 12, 4); c.fill();
    }
    function drawGear(c, o, gold, wob) {
      if (gold && !reduce) { c.save(); c.globalAlpha = 0.35 + 0.25 * Math.sin(wob * 2); c.fillStyle = '#ffd34d'; rr(c, -34, -34, 68, 68, 16); c.fill(); c.restore(); }
      rr(c, -26, -26, 52, 52, 10); c.fillStyle = gold ? '#fff6d6' : '#fff'; c.fill(); c.lineWidth = gold ? 6 : 4; c.strokeStyle = gold ? '#d4a017' : o.p.color; c.stroke();
      if (o.p.img && o.p.img.complete && o.p.img.naturalWidth) { try { c.drawImage(o.p.img, -20, -20, 40, 40); } catch (e) {} } else { c.fillStyle = gold ? '#d4a017' : o.p.color; rr(c, -12, -12, 24, 24, 5); c.fill(); }
    }
    function draw() {
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = slow > 0 ? '#eef4ff' : '#f5f5f2'; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#d9d3c6'; for (var i = 0; i < 6; i++) cx.fillRect(i * W / 6 + 6, 18, W / 6 - 12, 8);
      cx.fillStyle = flash > 0 ? 'rgba(196,18,48,' + (flash * 2) + ')' : '#e8e3d8'; cx.fillRect(0, H - 8, W, 8);
      drops.forEach(function (o) {
        cx.save(); cx.translate(o.x, o.y); if (!reduce) cx.rotate(o.kind === 'gear' || o.kind === 'gold' ? o.r * o.y / 300 : Math.sin(o.wob) * 0.15);
        if (o.kind === 'vacuum') { cx.scale(1.35, 1.35); drawVacuum(cx); }
        else if (o.kind === 'sponge') { cx.scale(1.35, 1.35); drawSponge(cx); }
        else if (o.kind === 'treat') { cx.scale(1.2, 1.2); drawTreat(cx); }
        else drawGear(cx, o, o.kind === 'gold', o.wob);
        cx.restore();
      });
      if (sadFor > 0 && sad.complete && sad.naturalWidth) cx.drawImage(sad, x - 62, H - 84, 124, 79);
      else if (dog.complete && dog.naturalWidth) cx.drawImage(dog, x - 48, H - 109, 96, 103);
      else { cx.fillStyle = '#222'; cx.beginPath(); cx.arc(x, H - 50, 40, 0, 7); cx.fill(); }
      if (running) {
        // the score, big, top centre, with the multiplier beside it and who to beat next underneath
        cx.textAlign = 'center'; cx.font = '800 48px system-ui, sans-serif'; cx.lineJoin = 'round'; cx.lineWidth = 8; cx.strokeStyle = 'rgba(245,245,242,.92)'; cx.strokeText(fmt(score), W / 2, 84); cx.fillStyle = '#1d1d1b'; cx.fillText(fmt(score), W / 2, 84);
        if (mult > 1) { var sw = cx.measureText(fmt(score)).width; cx.fillStyle = '#c41230'; cx.font = '800 24px system-ui, sans-serif'; cx.textAlign = 'left'; cx.fillText('×' + mult, W / 2 + sw / 2 + 10, 80); }
        var tg = target(); if (tg) { cx.textAlign = 'center'; cx.font = '600 14px system-ui, sans-serif'; cx.lineWidth = 5; cx.strokeText(tg, W / 2, 106); cx.fillStyle = '#55554f'; cx.fillText(tg, W / 2, 106); }
        for (var l = 0; l < 3; l++) heart(cx, 26 + l * 30, 50, 1.25, l < lives);
        for (var bn = 0; bn < 3; bn++) { cx.save(); cx.translate(28 + bn * 30, 82); cx.scale(0.55, 0.55); cx.globalAlpha = bn < bones ? 1 : 0.18; drawTreat(cx); cx.restore(); }
        if (bones > 0 && slow <= 0 && t < 40) { cx.fillStyle = '#8a5a00'; cx.font = '600 12px system-ui, sans-serif'; cx.textAlign = 'left'; cx.fillText('Double-tap or Space', 14, 108); }
        if (slow > 0) { cx.fillStyle = '#3b6fd6'; cx.font = '700 15px system-ui, sans-serif'; cx.textAlign = 'right'; cx.fillText('Slow-mo ' + Math.ceil(slow) + 's', W - 14, 54); }
      }
      cx.textAlign = 'center';
      pops.forEach(function (p) { cx.globalAlpha = Math.max(0, p.t / p.life); cx.fillStyle = p.color; cx.font = (p.big ? '800 26px' : '700 20px') + ' system-ui, sans-serif'; cx.fillText(p.text, p.x, p.y); cx.globalAlpha = 1; });
    }

    // little pictures for the rules, drawn with the same code as the game
    function icon(fn) { var c = document.createElement('canvas'); c.width = 80; c.height = 80; var g = c.getContext('2d'); g.translate(40, 42); fn(g); return c.toDataURL(); }
    var ICONS = {
      gear: icon(function (g) { drawGear(g, { p: { img: null, color: '#009647' } }, false, 0); }),
      gold: icon(function (g) { g.scale(0.9, 0.9); drawGear(g, { p: { img: null, color: '#d4a017' } }, true, 0.8); }),
      vacuum: icon(function (g) { g.scale(1.2, 1.2); drawVacuum(g); }),
      sponge: icon(function (g) { g.scale(1.2, 1.2); drawSponge(g); }),
      bone: icon(function (g) { g.scale(1.3, 1.3); drawTreat(g); }),
      heart: icon(function (g) { heart(g, 0, 0, 2.8, true); })
    };
    function rulesHtml() {
      var pic = function (k) { return '<img src="' + ICONS[k] + '" alt="" width="40" height="40">'; };
      var row = function (pics, text) { return '<li><span class="lg-pics">' + pics + '</span><span>' + text + '</span></li>'; };
      return '<div class="lg-rules"><h3>How to play</h3><p class="lg-lede">Steer Loki left and right to catch what falls. Drag, or use the arrow keys.</p><ul>'
        + row(pic('gear'), '<strong>Gear</strong> is 1 point. Catch 5 in a row and every catch counts double, then triple, and on up.')
        + row(pic('gold'), '<strong>Golden gear</strong> is 5 points, but it falls faster.')
        + row(pic('vacuum') + pic('sponge'), '<strong>The vacuum and the bath sponge:</strong> Loki hates them. Catching one costs a life.')
        + row(pic('bone'), '<strong>Bones:</strong> save up to 3. Double-tap or press Space for 5 seconds of slow-mo.')
        + row(pic('heart'), '<strong>3 lives.</strong> Gear hitting the floor costs one. It keeps getting faster, so there’s no top score.')
        + '</ul></div>';
    }
    function showStart() {
      panel.hidden = false;
      panel.innerHTML = rulesHtml() + '<div class="lg-actions"><button type="button" class="lg-go">Play</button><button type="button" class="lg-link lg-show-board">See the leaderboard</button></div>';
      panel.querySelector('.lg-go').onclick = start; panel.querySelector('.lg-show-board').onclick = function () { showBoard(); };
      panel.querySelector('.lg-go').focus();
    }
    function showBoard(me) {
      panel.hidden = false; panel.innerHTML = '<div class="lg-lb"><p class="lg-board-empty">Loading the leaderboard…</p></div><div class="lg-actions"><button type="button" class="lg-go">Play</button><button type="button" class="lg-link lg-show-rules">How to play</button></div>';
      panel.querySelector('.lg-go').onclick = start; panel.querySelector('.lg-show-rules').onclick = showStart; panel.querySelector('.lg-go').focus();
      lbLoad().then(function (rows) { board = rows; var el = panel.querySelector('.lg-lb'); if (el) el.innerHTML = boardHtml(rows, me); });
    }
    function start() { reset(); running = true; panel.hidden = true; d._beforeClose = null; cv.focus(); }
    function end() {
      running = false; var b = best(), isBest = score > b; if (isBest) best(score);
      d.querySelector('.lg-best').textContent = fmt(best());
      var mine = score, saved = myName(), posted = false;
      panel.hidden = false;
      panel.innerHTML = '<p class="lg-final"><span class="lg-final-score">' + fmt(score) + '</span><span>' + (score === 0 ? 'Loki got distracted.' : caught + (caught === 1 ? ' thing fetched' : ' things fetched') + (isBest && b > 0 ? '. New personal best!' : '.')) + '</span></p>'
        + '<p class="lg-rank"></p>'
        + (score > 0 ? '<form class="lg-name" hidden><label>' + (saved ? 'On the board as' : 'Your initials for the leaderboard') + ' <input maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(saved) + '"></label><button type="submit">' + (saved ? 'Change' : 'Add my score') + '</button></form>' : '')
        + '<div class="lg-actions"><button type="button" class="lg-go">Play again</button></div><div class="lg-lb"></div>';
      var form = panel.querySelector('.lg-name'), rank = panel.querySelector('.lg-rank'), lb = panel.querySelector('.lg-lb');
      // a top-10 score is never lost: it posts with your saved initials, or as ??? if you leave without typing any
      function post(name) { if (posted || !mine) return; posted = true; lbSend(name, mine); }
      d._beforeClose = function () { if (form && !form.hidden && !posted) post(myName() || '???'); };
      panel.querySelector('.lg-go').onclick = function () { if (d._beforeClose) d._beforeClose(); start(); };
      panel.querySelector('.lg-go').focus();
      Promise.all([lbConfig(), lbLoad()]).then(function (res) {
        var cfg = res[0], rows = res[1] || []; if (!cfg) return; board = res[1];
        var place = rows.filter(function (r) { return r.score >= mine; }).length + 1, makes = mine > 0 && place <= 10;
        var me = { name: saved || '???', score: mine };
        var show = function () { var list = makes ? rows.concat([me]).sort(function (a, c) { return c.score - a.score; }).slice(0, 10) : rows; lb.innerHTML = boardHtml(res[1] ? list : null, makes ? me : null); };
        if (makes) rank.innerHTML = '<strong>You’re #' + place + ' on the leaderboard!</strong>';
        else if (mine > 0 && rows.length) { var need = rows[rows.length - 1].score - mine + 1; rank.textContent = fmt(need) + (need === 1 ? ' more point' : ' more points') + ' to make the top 10.'; }
        show();
        if (!form || !makes) return;
        form.hidden = false; var inp = form.querySelector('input'), btn = form.querySelector('button');
        inp.addEventListener('input', function () { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); });
        if (saved) { post(saved); inp.readOnly = true; btn.onclick = function (e) { if (!inp.readOnly) return; e.preventDefault(); inp.readOnly = false; inp.select(); btn.textContent = 'Save'; }; }
        else inp.focus();
        form.onsubmit = function (e) {
          e.preventDefault(); var n = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
          if (!n || BAD_WORDS.test(n)) { inp.setCustomValidity('Pick other initials'); inp.reportValidity(); inp.setCustomValidity(''); return; }
          var again = posted && n !== me.name; myName(n); me.name = n;
          if (!posted) post(n); else if (again) lbSend(n, mine);   // a changed name posts again under the new initials
          inp.readOnly = true; btn.textContent = 'Saved'; btn.disabled = true; show();
        };
      });
    }
    function close() { if (d._beforeClose) d._beforeClose(); cancelAnimationFrame(raf); running = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku); d.close(); d.remove(); }
    function kd(e) {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (running && (e.key === ' ' || e.key === 'b')) { useBone(); e.preventDefault(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { keys.l = true; e.preventDefault(); } if (e.key === 'ArrowRight' || e.key === 'd') { keys.r = true; e.preventDefault(); }
    }
    function ku(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; }
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function point(e) { var r = cv.getBoundingClientRect(); x = Math.max(48, Math.min(W - 48, (e.clientX - r.left) / r.width * W)); }
    var lastTap = 0;
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); point(e); var now = Date.now(); if (now - lastTap < 320) { useBone(); lastTap = 0; } else lastTap = now; });
    cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'mouse') point(e); });
    cv.addEventListener('dblclick', function (e) { e.preventDefault(); });
    cv.tabIndex = 0;
    d.querySelector('.lg-close').onclick = close;
    d.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    if (opts.board) showBoard(); else showStart();
    raf = requestAnimationFrame(frame);
  }
  window.LokiGame = { open: open };
})();
