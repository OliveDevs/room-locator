// Fetch, Loki! Catch falling Lending gear and dodge the things Loki hates.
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
      return fetch(c.sheetCsv + (c.sheetCsv.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now()).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }).then(function (t) {
        if (t === null || /^\s*</.test(t)) return null;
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
  function boardHtml(rows, submitted, retry) {
    var heading = '<section class="lg-board" aria-labelledby="lg-board-heading"><h3 id="lg-board-heading">Top fetchers</h3>';
    if (rows === null) {
      return heading + '<div class="lg-board-empty"><p>Scores couldn’t load.</p>'
        + (retry ? '<button type="button" class="lg-link lg-retry">Try again</button>' : '') + '</div></section>';
    }
    if (!rows.length) return heading + '<div class="lg-board-empty"><p>No scores yet. Play a round to put your name on the board.</p></div></section>';

    var entries = rows.map(function (row, index) {
      var place = index + 1;
      var player = esc(row.name === '???' ? 'Guest' : row.name);
      var you = row === submitted ? ' <span class="lg-board-you">You</span>' : '';
      var points = '<span class="lg-board-score"><strong>' + fmt(row.score) + '</strong><span>pts</span></span>';
      if (place === 1) {
        return '<li class="lg-leader"><div class="lg-leader-info"><span class="lg-leader-place">1st place</span>'
          + '<span class="lg-leader-name">' + player + you + '</span>' + points + '</div>'
          + '<img src="dog/thanks.png" width="108" height="96" alt=""></li>';
      }
      return '<li class="lg-board-row' + (you ? ' lg-board-current' : '') + '"><span class="lg-board-place">#' + place
        + '</span><span class="lg-board-player">' + player + you + '</span>' + points + '</li>';
    });
    return heading + '<ol class="lg-board-list" role="list">' + entries.join('') + '</ol></section>';
  }

  function open(opts) {
    opts = opts || {};
    if (document.querySelector('.loki-game')) return;
    var opener = document.activeElement;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var d = document.createElement('dialog'); d.className = 'loki-game'; d.setAttribute('aria-labelledby', 'lg-title');
    d.innerHTML = '<div class="lg-top"><h2 id="lg-title">Fetch, Loki!</h2><p class="lg-stats">Your best <b class="lg-best">' + (best() ? fmt(best()) : '—') + '</b></p><button type="button" class="lg-close" aria-label="Close the game">✕</button></div>'
      + '<div class="lg-arena"><canvas width="640" height="420" tabindex="-1" aria-label="Fetch game. Use the arrows to move, Up to jump, and Space to use a bone."></canvas>'
      + '<div class="lg-start"></div></div>'
      + '<div class="lg-controls" hidden><button type="button" class="lg-pause">Pause</button><button type="button" class="lg-bone" disabled>Slow-mo</button><button type="button" class="lg-jump">Jump</button></div>';
    document.body.appendChild(d); d.showModal();
    var cv = d.querySelector('canvas'), panel = d.querySelector('.lg-start'), controls = d.querySelector('.lg-controls');
    var boneButton = d.querySelector('.lg-bone');
    if (innerWidth < 560 && innerHeight > 520) { cv.width = 400; cv.height = 510; }
    var cx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var dog = new Image(); dog.src = 'dog/hero.png';
    var walkArt = new Image(); walkArt.src = 'loki-header-atlas-v2.png';
    var poseArt = new Image(); poseArt.src = 'loki-hero-atlas-v2.png';
    walkArt.onload = poseArt.onload = dog.onload = function () { if (d.isConnected && !running) draw(); };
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
    var board = null, boardRequest;
    function loadBoard() {
      if (!boardRequest) {
        boardRequest = lbLoad().then(function (rows) { board = rows; return rows; })
          .finally(function () { boardRequest = null; });
      }
      return boardRequest;
    }
    if (!opts.board) loadBoard();

    var x = W / 2, aim = null, keys = new Set(), drops = [], pops = [], running = false, paused = false;
    var raf = 0, last = 0, facing = 1, stride = 0, pace = 0, airtime = -1, lift = 0, reaction = 0;
    var score = 0, lives, streak, mult = 1, t = 0, spawn, slow = 0, sadFor = 0, flash = 0, caught, bones = 0, passedBest, nextMile, bestAtStart;
    function reset() {
      x = W / 2; aim = null; keys.clear(); facing = 1; stride = 0; pace = 0; airtime = -1; lift = 0; reaction = 0;
      drops = []; pops = []; score = 0; lives = 3; streak = 0; mult = 1; t = 0; spawn = 0.6; slow = 0; sadFor = 0; flash = 0;
      caught = 0; bones = 0; passedBest = false; nextMile = 100; bestAtStart = best(); boneButton.disabled = true;
    }
    function jump() {
      if (!running || airtime >= 0) return;
      airtime = 0;
    }
    function updateLoki(dt) {
      var oldX = x;
      var direction = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a'));
      var speed = (420 + Math.min(230, t * 5)) * (airtime >= 0 ? 1.2 : 1);
      if (direction) { aim = null; x += direction * speed * dt; }
      else if (aim !== null) { x += Math.sign(aim - x) * Math.min(Math.abs(aim - x), speed * 1.65 * dt); }
      x = Math.max(48, Math.min(W - 48, x));
      pace = Math.abs(x - oldX);
      if (pace > .02) { facing = Math.sign(x - oldX); stride += pace; }
      reaction = Math.max(0, reaction - dt);
      if (airtime >= 0) {
        airtime += dt;
        var p = Math.max(0, Math.min(1, (airtime - .06) / .40));
        lift = 4 * p * (1 - p) * 62;
        if (airtime >= .53) airtime = -1;
      }
    }
    function schedule() {
      if (!raf && running) raf = requestAnimationFrame(frame);
    }
    function pop(px, py, text, color, big) { pops.push({ x: Math.max(90, Math.min(W - 90, px)), y: py, t: big ? 1.1 : 0.9, life: big ? 1.1 : 0.9, text: text, color: color, big: !!big }); }
    function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
    function useBone() { if (!running || bones <= 0 || slow > 0) return; bones--; boneButton.disabled = true; slow = 5; pop(x, H - 150, 'Slow-mo!', '#3b6fd6', true); buzz(20); }
    // who to beat next: the board entry just above you, else your own best
    function target() {
      var above = (board || []).filter(function (r) { return r.score > score; }).pop();
      if (above) return 'Next: ' + above.name + ' · ' + fmt(above.score);
      if (bestAtStart > 0 && score <= bestAtStart) return 'Your best · ' + fmt(bestAtStart);
      return board && board.length ? 'Top of the board!' : '';
    }

    function spawnOne() {
      var r = Math.random(), hazard = Math.min(0.24, 0.05 + t * 0.003), kind = 'gear';
      if (t > 8 && r < hazard) kind = Math.random() < 0.5 ? 'vacuum' : 'sponge';
      else if (r < hazard + 0.045) kind = 'gold';
      else if (t > 12 && r < hazard + 0.045 + 0.03 && !drops.some(function (o) { return o.kind === 'treat'; })) kind = 'treat';
      var v = Math.min(820, 142 + t * 7) * (0.85 + Math.random() * 0.3) * (kind === 'gold' ? 1.35 : kind === 'treat' ? 0.9 : 1);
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
      if (o.kind === 'treat') { if (bones < 3) { bones++; boneButton.disabled = slow > 0; reaction = .26; pop(o.x, o.y, 'Bone saved!', '#8a5a00', true); } else { addScore(3 * mult); pop(o.x, o.y, '+' + 3 * mult, '#8a5a00', true); } buzz(20); return; }
      reaction = o.kind === 'gold' ? .46 : .22;
      streak++; caught++; var before = mult; mult = Math.min(10, 1 + Math.floor(streak / 5));
      var got = (o.kind === 'gold' ? 5 : 1) * mult; addScore(got);
      pop(o.x, o.y, '+' + got, o.kind === 'gold' ? '#b8860b' : '#009647', o.kind === 'gold');
      if (mult > before) pop(x, H - 150, '×' + mult + '!', '#c41230', true);
      buzz(o.kind === 'gold' ? 30 : 12);
    }
    function frame(now) {
      raf = 0;
      var real = Math.min(.04, (now - (last || now)) / 1000); last = now;
      var dt = real * (slow > 0 ? .5 : 1);
      t += dt; slow = Math.max(0, slow - real); sadFor = Math.max(0, sadFor - real); flash = Math.max(0, flash - real);
      boneButton.disabled = bones === 0 || slow > 0;
      updateLoki(real);
      spawn -= dt;
      if (spawn <= 0) { spawnOne(); spawn = Math.max(.30, 1.04 - t * .012) * (.85 + Math.random() * .3); }
      // Jumping reaches gear early and clears a hazard that has already fallen to the floor.
      drops = drops.filter(function (o) {
        if (!running) return false;
        var before = o.y;
        o.y += o.v * dt; o.wob += dt * 4;
        var hazard = o.kind === 'vacuum' || o.kind === 'sponge';
        var zone = H - 92 - lift - (hazard ? 0 : 6);
        if (o.y >= zone && before <= zone + 47 && Math.abs(o.x - x) < (hazard ? 44 : 54)) {
          catchIt(o); return false;
        }
        if (o.y >= H + 30) { if (o.kind === 'gear' || o.kind === 'gold') lose(o.x); return false; }
        return true;
      });
      pops = pops.filter(function (p) { p.t -= real; if (!reduce) p.y -= 40 * real; return p.t > 0; });
      draw(); schedule();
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
    function drawLoki() {
      var sheet = walkArt, rows = 3, pose = 6;
      var width = 124, height = 103;
      if (sadFor > 0) pose = 7;
      else if (airtime >= 0) {
        sheet = poseArt; rows = 2;
        pose = airtime < .06 ? 5 : airtime < .46 ? 6 : 7;
      } else if (reaction > 0) pose = reaction > .22 ? 11 : 10;
      else if (running && pace > .02) pose = Math.floor(stride / 10) % 6;
      else if (running && t % 3.4 > 3.28) pose = 7;
      else if (running && drops.length && Math.abs(drops[0].x - x) > 35) {
        facing = Math.sign(drops[0].x - x); pose = 8;
      }
      if (reduce && (pose < 6 || pose === 7 && sheet === poseArt)) pose = sheet === walkArt ? 0 : 6;
      var bob = !reduce && sheet === walkArt && pose < 6 ? Math.abs(Math.sin(stride / 12)) * 3 : 0;
      cx.save();
      cx.globalAlpha = .25 - lift / 400;
      cx.fillStyle = '#172827'; cx.beginPath(); cx.ellipse(x, H - 13, 41 - lift / 4, 6, 0, 0, Math.PI * 2); cx.fill();
      cx.restore();
      cx.save(); cx.translate(x, H - 7 - lift - bob); cx.scale(facing, 1);
      if (sheet.naturalWidth) {
        var cellW = sheet.naturalWidth / 4, cellH = sheet.naturalHeight / rows;
        cx.drawImage(sheet, (pose % 4) * cellW, Math.floor(pose / 4) * cellH,
          cellW, cellH, -width / 2, -height, width, height);
      } else if (dog.naturalWidth) cx.drawImage(dog, -47, -101, 94, 101);
      else { cx.fillStyle = '#20272c'; cx.beginPath(); cx.arc(0, -43, 28, 0, Math.PI * 2); cx.fill(); }
      cx.restore();
    }
    function draw() {
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = slow > 0 ? '#edf4ff' : '#f4f3ed'; cx.fillRect(0, 0, W, H);
      // Shelf bays and a marked floor make it easier to judge where each drop will land.
      for (var i = 0; i < 5; i++) {
        var bay = W / 5, a = i * bay;
        cx.fillStyle = i % 2 ? '#eeece4' : '#e9e8df'; cx.fillRect(a + 1, 0, bay - 2, H - 25);
        cx.fillStyle = '#d6d4c8'; cx.fillRect(a + 1, 12, bay - 2, 3);
      }
      cx.fillStyle = '#ded9ca'; cx.fillRect(0, H - 25, W, 25);
      cx.fillStyle = '#ad9f88'; cx.fillRect(0, H - 25, W, 2);
      if (flash > 0) { cx.fillStyle = 'rgba(196,18,48,' + flash * .52 + ')'; cx.fillRect(0, H - 25, W, 25); }
      drops.forEach(function (o) {
        cx.save(); cx.translate(o.x, o.y); if (!reduce) cx.rotate(o.kind === 'gear' || o.kind === 'gold' ? o.r * o.y / 300 : Math.sin(o.wob) * 0.15);
        if (o.kind === 'vacuum') { cx.scale(1.35, 1.35); drawVacuum(cx); }
        else if (o.kind === 'sponge') { cx.scale(1.35, 1.35); drawSponge(cx); }
        else if (o.kind === 'treat') { cx.scale(1.2, 1.2); drawTreat(cx); }
        else drawGear(cx, o, o.kind === 'gold', o.wob);
        cx.restore();
      });
      drawLoki();
      if (running) {
        // the score, big, top centre, with the multiplier beside it and who to beat next underneath
        cx.textAlign = 'center'; cx.font = '800 48px system-ui, sans-serif'; cx.lineJoin = 'round'; cx.lineWidth = 8; cx.strokeStyle = 'rgba(245,245,242,.92)'; cx.strokeText(fmt(score), W / 2, 84); cx.fillStyle = '#1d1d1b'; cx.fillText(fmt(score), W / 2, 84);
        if (mult > 1) { var sw = cx.measureText(fmt(score)).width; cx.fillStyle = '#c41230'; cx.font = '800 24px system-ui, sans-serif'; cx.textAlign = 'left'; cx.fillText('×' + mult, W / 2 + sw / 2 + 10, 80); }
        var tg = target(); if (tg) { cx.textAlign = 'center'; cx.font = '600 14px system-ui, sans-serif'; cx.lineWidth = 5; cx.strokeText(tg, W / 2, 106); cx.fillStyle = '#55554f'; cx.fillText(tg, W / 2, 106); }
        for (var l = 0; l < 3; l++) heart(cx, 26 + l * 30, 50, 1.25, l < lives);
        for (var bn = 0; bn < 3; bn++) { cx.save(); cx.translate(28 + bn * 30, 82); cx.scale(0.55, 0.55); cx.globalAlpha = bn < bones ? 1 : 0.18; drawTreat(cx); cx.restore(); }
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
      return '<div class="lg-rules"><h3>How to play</h3><p class="lg-lede">Drag or use ← and → to run. Press ↑ or tap Jump to reach gear sooner.</p><ul>'
        + row(pic('gear'), '<strong>Gear</strong> earns 1 point. Every 5 catches in a row raises your multiplier.')
        + row(pic('gold'), '<strong>Gold gear</strong> earns 5 points and falls faster.')
        + row(pic('vacuum') + pic('sponge'), 'Dodge the <strong>vacuum and sponge</strong>. Each costs a heart.')
        + row(pic('bone'), 'Save up to 3 <strong>bones</strong>. Tap Slow-mo or press Space to spend one.')
        + row(pic('heart'), 'You have <strong>3 hearts</strong>. Missing gear costs a heart.')
        + '</ul></div>';
    }
    function showStart() {
      delete d.dataset.screen;
      panel.hidden = false;
      panel.innerHTML = rulesHtml() + '<div class="lg-actions"><button type="button" class="lg-go">Play</button><button type="button" class="lg-link lg-show-board">See the leaderboard</button></div>';
      panel.querySelector('.lg-go').onclick = start; panel.querySelector('.lg-show-board').onclick = function () { showBoard(); };
      panel.querySelector('.lg-go').focus();
    }
    function showBoard() {
      d.dataset.screen = 'leaderboard';
      panel.hidden = false;
      panel.innerHTML = '<div class="lg-lb" tabindex="0" role="region" aria-label="Leaderboard scores"></div>'
        + '<div class="lg-actions"><button type="button" class="lg-go">Play</button>'
        + '<button type="button" class="lg-link lg-show-rules">How to play</button></div>';
      var results = panel.querySelector('.lg-lb'), playButton = panel.querySelector('.lg-go');
      playButton.onclick = start;
      panel.querySelector('.lg-show-rules').onclick = showStart;
      d.querySelector('.lg-close').focus();
      function refresh() {
        results.innerHTML = '<section class="lg-board"><h3>Top fetchers</h3><p class="lg-board-empty" role="status">Loading scores…</p></section>';
        loadBoard().then(function (rows) {
          if (!results.isConnected || !panel.contains(results) || panel.hidden) return;
          results.innerHTML = boardHtml(rows, null, true);
          var retry = results.querySelector('.lg-retry');
          if (retry) retry.onclick = function () { results.focus(); refresh(); };
        });
      }
      refresh();
    }
    function resume() {
      delete d.dataset.screen;
      cv.tabIndex = 0;
      running = true; paused = false; last = 0; panel.hidden = true; controls.hidden = false;
      cv.focus(); draw(); schedule();
    }
    function start() { reset(); resume(); }
    function pause() {
      if (!running) return;
      cv.tabIndex = -1;
      running = false; paused = true; keys.clear(); aim = null;
      cancelAnimationFrame(raf); raf = 0; last = 0; controls.hidden = true;
      panel.hidden = false;
      panel.innerHTML = '<h3>Taking a breather</h3><div class="lg-actions"><button type="button" class="lg-go">Resume</button><button type="button" class="lg-link">Restart</button></div>';
      var resumeButton = panel.querySelector('.lg-go');
      resumeButton.onclick = resume; panel.querySelector('.lg-link').onclick = start; resumeButton.focus();
    }
    function end() {
      cv.tabIndex = -1;
      running = false; controls.hidden = true; var b = best(), isBest = score > b; if (isBest) best(score);
      d.querySelector('.lg-best').textContent = fmt(best());
      var mine = score, saved = myName();
      panel.hidden = false;
      panel.innerHTML = '<p class="lg-final"><span class="lg-final-score">' + fmt(score) + '</span><span>' + (score === 0 ? 'Loki got distracted.' : caught + (caught === 1 ? ' thing fetched' : ' things fetched') + (isBest && b > 0 ? '. New personal best!' : '.')) + '</span></p>'
        + '<p class="lg-rank"></p>'
        + (score > 0 ? '<form class="lg-name" hidden><label>Your initials for the leaderboard <input maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(saved) + '"></label><button type="submit">Add my score</button></form>' : '')
        + '<div class="lg-actions"><button type="button" class="lg-go">Play again</button></div><div class="lg-lb"></div>';
      var form = panel.querySelector('.lg-name'), rank = panel.querySelector('.lg-rank'), lb = panel.querySelector('.lg-lb');
      panel.querySelector('.lg-go').onclick = start;
      panel.querySelector('.lg-go').focus();
      loadBoard().then(function (rows) {
        if (!panel.contains(lb) || !d.isConnected) return;
        if (!rows) { lb.innerHTML = boardHtml(null); return; }
        var place = rows.filter(function (r) { return r.score >= mine; }).length + 1, makes = mine > 0 && place <= 10;
        var me = { name: saved, score: mine }, submitted = false;
        function show() {
          var list = rows;
          if (submitted) {
            list = rows.filter(function (row) { return row.name !== me.name || row.score !== mine; })
              .concat(me).sort(function (a, b) { return b.score - a.score; }).slice(0, 10);
          }
          lb.innerHTML = boardHtml(list, submitted ? me : null);
        }
        if (makes) rank.innerHTML = '<strong>This score could take #' + place + ' on the leaderboard.</strong>';
        else if (mine > 0 && rows.length) { var need = rows[rows.length - 1].score - mine + 1; rank.textContent = fmt(need) + (need === 1 ? ' more point' : ' more points') + ' to make the top 10.'; }
        show();
        if (!form || !makes) return;
        form.hidden = false; var inp = form.querySelector('input'), btn = form.querySelector('button');
        inp.addEventListener('input', function () { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); });
        form.onsubmit = async function (e) {
          e.preventDefault();
          var n = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
          if (!n || BAD_WORDS.test(n)) { inp.setCustomValidity('Enter up to three different initials.'); inp.reportValidity(); inp.setCustomValidity(''); return; }
          btn.disabled = true; inp.readOnly = true; btn.textContent = 'Sending…';
          if (await lbSend(n, mine)) { myName(n); me.name = n; submitted = true; rank.textContent = ''; btn.textContent = 'Submitted'; show(); }
          else { btn.disabled = false; inp.readOnly = false; btn.textContent = 'Try again'; }
        };
      });
    }
    function close() {
      cancelAnimationFrame(raf); running = false; removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      removeEventListener('blur', pause); document.removeEventListener('visibilitychange', hide);
      d.close(); d.remove();
      if (opener && opener.isConnected) opener.focus();
    }
    function hide() { if (document.hidden) pause(); }
    function kd(e) {
      if (e.target.closest('input, textarea')) return;
      var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if ((running || paused) && key === 'p' && !e.repeat) { if (running) pause(); else resume(); e.preventDefault(); return; }
      if (!running || e.target.closest('button')) return;
      if (key === ' ' || key === 'b') { if (!e.repeat) useBone(); e.preventDefault(); }
      if (key === 'ArrowUp' || key === 'w') { if (!e.repeat) jump(); e.preventDefault(); }
      if (['ArrowLeft', 'a', 'ArrowRight', 'd'].includes(key)) { keys.add(key); e.preventDefault(); }
    }
    function ku(e) { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); }
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    addEventListener('blur', pause); document.addEventListener('visibilitychange', hide);
    function point(e) {
      if (!running) return;
      var r = cv.getBoundingClientRect();
      aim = Math.max(48, Math.min(W - 48, (e.clientX - r.left) / r.width * W));
    }
    cv.addEventListener('pointerdown', function (e) {
      if (!running) return;
      cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); point(e);
    });
    cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || cv.hasPointerCapture(e.pointerId)) point(e); });
    controls.querySelector('.lg-jump').onclick = function () { jump(); cv.focus({ preventScroll: true }); };
    controls.querySelector('.lg-pause').onclick = pause;
    boneButton.onclick = function () { useBone(); cv.focus({ preventScroll: true }); };
    d.querySelector('.lg-close').onclick = close;
    d.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    reset(); draw();
    if (opts.board) showBoard(); else showStart();
  }
  window.LokiGame = { open: open };
})();
