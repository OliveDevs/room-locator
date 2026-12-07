// Walk-through tours: students (the public site), student staff and managers (the staff page). Each step can open a
// page and press a button first (so the tour shows the 3D room, then the flat map, then opens the code), then lights
// up one part of the page and says what it does. Steps whose part isn't on the page right now are skipped.
(function () {
  var STUDENT = [
    { page: 'home', title: 'Welcome to Lending', text: 'A quick look around: finding gear, seeing where it lives, and checking it out. Use Next, or the arrow keys.' },
    { page: 'home', sel: '.catalog-search', title: 'Search', text: 'Type an item’s name, like tripod or HDMI. Or switch to By project or use and say what you’re making, like “film an interview”.' },
    { page: 'home', sel: '.scan-link', title: 'Scan a sticker', text: 'Every item has a sticker. Scan it with your phone to open that item’s page.' },
    { page: 'home', sel: '.today-line', title: 'Open or closed', text: 'Whether Lending is open right now and when it opens next. The link has this week’s hours and the borrowing rules.' },
    { page: 'home', sel: '.catalog-list-heading', title: 'Browse by category', text: 'Photo and video, audio, lighting, computing and more. Each category splits into kinds.' },
    { page: 'item', sel: '.pdp-head', title: 'An item’s page', text: 'Here’s one. A photo, what it’s good for, and everything below.' },
    { page: 'item', act: function () { press('.pdp-seg button', /3D/); }, sel: '#where', title: 'Where it is: the room in 3D', text: 'The shelf that flashes is where it lives. Drag to turn the room.' },
    { page: 'item', act: function () { press('.pdp-seg button', /flat/i); }, sel: '#where', title: 'Or the flat map', text: 'The same room from above, with the shelf lit up. Pick whichever is easier.' },
    { page: 'item', act: function () { var t = find('.pdp-code-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); }, sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in?', text: 'How many are in Lending right now. The code lights its shelf on the console in Lending, and the reminder puts the due date in your calendar.' },
    { page: 'item', act: function () { var t = find('.pdp-code-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); }, sel: '.pdp-section-title, .pdp-guides', title: 'How to use it', text: 'What it is, its parts, how to set it up, and what to watch out for.' },
    { page: 'item', sel: '.pdp-more .side-block:has(a[href^="#kit"])', title: 'Part of a project bundle', text: 'The bundles this item belongs to. More on bundles in a moment.' },
    { page: 'item', sel: '.pdp-more .side-block:has(.problem-form)', title: 'Something wrong with it?', text: 'Tell Lending if it’s broken or missing a part. Staff see it on their repair list.' },
    { page: 'item', sel: '.heart-row', title: 'Save it', text: 'Tap the heart to save it. Everything you save is behind the heart at the top, sorted into folders if you like, one for each class.' },
    { page: '#kits', sel: '.kit-directory .kit-card', title: 'Project bundles', text: 'Pick what you’re making, like an interview, a short film or a photo shoot.' },
    { page: 'kit', sel: '.kit-list', title: 'Everything for it', text: 'Each piece you need, with the shelf it’s on. “Or” lines are things that work just as well.' },
    { page: 'kit', sel: '.kit-light, #kit-code-go', title: 'Light every shelf at once', text: 'Show the code at the console and all the shelves for this bundle light up.' },
    { page: '#room', sel: '.room-units', title: 'The map', text: 'Every shelving unit in Lending. Pick one to see what’s on each shelf.' },
    { page: '#room', act: function () { press('.room-unit-pick', /tripod/i) || press('.room-unit-pick'); }, sel: '#room-detail', title: 'What’s on each shelf', text: 'Shelves are numbered from the bottom. Tap anything to open its page.' },
    { sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'He walks along the top of every page. Tap him to say hi. And here’s a little Easter egg: pet him three times and he plays fetch with you!' },
    { title: 'That’s it', text: 'You can take this tour again from the home page or the bottom of any page.' }
  ];
  var openGroup = function (g, fold) { return function () { var b = document.querySelector('.side-picks [data-group="' + g + '"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); var f = fold && document.getElementById(fold); if (f && f.tagName === 'DETAILS') f.open = true; }; };
  var task = function (t) { return function () { var b = document.querySelector('.staff-tasks [data-task="' + t + '"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }; };
  var STAFF = [
    { title: 'Staff tools', text: 'What you’ll use on a shift. Try anything in demo mode first: nothing saves.' },
    { sel: '#signed:not([hidden])', title: 'Who’s signed in', text: 'Your name goes in Change history next to everything you save. Sign out here on a shared computer.' },
    { sel: '#wait-badge:not([hidden]), .staff-banner h1', title: 'Waiting for the console', text: 'When changes are waiting for the console, a number shows by the title. Tap it to see them.' },
    { sel: '.staff-tasks', title: 'What to do', text: 'Move, add or edit an item, audit shelves, or update the console. More has project bundles and the wake-up lights.' },
    { act: task('move'), sel: '#move-kinds', title: 'Moving things', text: 'One item, a pile you’re putting away (scan each sticker), a whole shelf, several from one shelf, or a unit or shelf board.' },
    { sel: '.room3d-card:not([hidden]), .staff-main .room3d-wrap', title: 'The room', text: 'Open the room map, then tap the shelf something is going to.', wideText: 'Tap a shelf to see what’s on it. While moving something, tap the shelf it’s going to.' },
    { act: task('audit'), sel: '#audit-panel .tool-note, #audit-panel', title: 'Audit', text: 'Walk a unit shelf by shelf and scan what’s on each one. At the end you see what’s missing or on the wrong shelf.' },
    { act: task('sync'), sel: '#tool-sync', title: 'Update the console', text: 'Changes go to the website at once. This is how they reach the console in the room.' },
    { act: openGroup('g-records', 'repairs'), sel: '#repairs', title: 'Repair list', text: 'Problems students report from an item’s page. Mark each one fixed when it is.' },
    { act: openGroup('g-settings', 'this-device'), sel: '#this-device', title: 'Demo mode', text: 'Turn it on to practise. Everything looks real but nothing goes to the website or the console.' },
    { act: task('move'), title: 'That’s it', text: 'The staff manual is under Manuals. Take this tour again from Help.' }
  ];
  var MANAGER = [
    { title: 'Staff tools for managers', text: 'Everything student staff do, plus gear requests, student staff access and checks.' },
    STAFF[1],
    { sel: '.staff-banner h1', title: 'Numbers by the title', text: 'Changes waiting for the console, new gear requests and things to fix. Tap one to jump there.' },
    STAFF[3], STAFF[4], STAFF[5], STAFF[6], STAFF[7],
    { act: openGroup('g-records', 'requests'), sel: '#requests:not([hidden])', title: 'Gear requests', text: 'What students wish Lending had, from the Google Form. The same request from several people is counted together.' },
    STAFF[8],
    { act: openGroup('g-records', 'inventory'), sel: '#inventory', title: 'Inventory spreadsheet', text: 'The full list, a sheet for checking shelves by hand, or a photo list. Opens in Excel, Numbers or Google Sheets.' },
    { act: openGroup('g-settings', 'access'), sel: '#access', title: 'Student staff access', text: 'Choose what student staff can do. Taking items out of Lending stays off until you turn it on.' },
    { act: openGroup('g-settings', 'loan-rules'), sel: '#loan-rules', title: 'Hours', text: 'Read from IDeATe’s calendar twice a day. To change hours or breaks, change that calendar.' },
    { act: openGroup('g-settings', 'checks'), sel: '#checks', title: 'Check everything', text: 'Looks for mistakes across the inventory, the room and the console in one go.' },
    STAFF[9],
    { act: task('move'), title: 'That’s it', text: 'The staff manual is under Manuals. Take this tour again from Help.' }
  ];

  var steps, i, box, card, onKey, raf = 0, target = null, last = '';
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function find(sel) {
    if (!sel) return null; if (typeof sel === 'object') sel = innerWidth <= 640 ? sel.phone : sel.wide;
    var parts = sel.split(/,\s*(?![^()]*\))/);
    for (var p = 0; p < parts.length; p++) { var all; try { all = document.querySelectorAll(parts[p]); } catch (e) { continue; } for (var k = 0; k < all.length; k++) if (visible(all[k])) return all[k]; }
    return null;
  }
  function press(sel, label) { var all = document.querySelectorAll(sel); for (var k = 0; k < all.length; k++) if (!label || label.test(all[k].textContent)) { if (all[k].getAttribute('aria-pressed') !== 'true') all[k].click(); return true; } return false; }
  function pageHash(p) {
    if (!p) return null; if (p === 'home') return '';
    if (p === 'item') { var list = typeof K !== 'undefined' ? K : []; var pick = list.find(function (k) { return /compact action tripod|zoom h4|tripod/i.test(k.n) && k.h; }) || list.find(function (k) { return k.h; }); return pick ? '#i' + pick.h : null; }
    if (p === 'kit') { var kits = typeof KITS !== 'undefined' ? KITS : []; return kits[0] ? '#kit-' + kits[0].id : null; }
    return p;
  }
  function here(h) { return (location.hash || '').replace(/^#$/, '') === h; }
  function pinnedTop() {
    var y = 0, all = document.querySelectorAll('body *');
    for (var k = 0; k < all.length; k++) { var e = all[k], p = getComputedStyle(e).position; if ((p === 'fixed' || p === 'sticky') && !e.closest('.tour-card,.tour-light')) { var r = e.getBoundingClientRect(); if (r.top <= 1 && r.height < innerHeight / 3 && r.width > innerWidth / 2) y = Math.max(y, r.bottom); } }
    return y;
  }
  function waitFor(sel, then, tries) { var el = find(sel); if (el || !sel || tries <= 0) return then(el); setTimeout(function () { waitFor(sel, then, tries - 1); }, 150); }

  function build() {
    box = document.createElement('div'); box.className = 'tour-light'; box.setAttribute('aria-hidden', 'true');
    card = document.createElement('div'); card.className = 'tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite'); card.tabIndex = -1;
    card.innerHTML = '<h2 class="tour-title"></h2><p class="tour-text"></p><div class="tour-row"><button type="button" class="link-button tour-end">End tour</button><span class="tour-count"></span><button type="button" class="link-button tour-back">Back</button><button type="button" class="tour-next">Next</button></div>';
    document.body.appendChild(box); document.body.appendChild(card);
    card.querySelector('.tour-end').onclick = end;
    card.querySelector('.tour-back').onclick = function () { show(i - 1, -1); };
    card.querySelector('.tour-next').onclick = function () { i >= steps.length - 1 ? end() : show(i + 1, 1); };
    onKey = function (e) { if (e.key === 'Escape') end(); else if (e.key === 'ArrowRight') card.querySelector('.tour-next').click(); else if (e.key === 'ArrowLeft' && i > 0) show(i - 1, -1); };
    document.addEventListener('keydown', onKey);
    var loop = function () { if (!card) return; var r = target && target.getBoundingClientRect(), key = r ? [r.left, r.top, r.width, r.height, innerWidth, innerHeight].map(Math.round).join() : 'none'; if (key !== last) { last = key; place(); } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);   // keeps the light on its part while the page scrolls, resizes or Loki walks
  }
  function end() {
    if (!card) return; cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    box.remove(); card.remove(); box = card = null; target = null; document.documentElement.classList.remove('touring');
  }
  function place() {
    if (!card) return;
    var phone = innerWidth <= 640, pad = 8;
    if (!target) { box.style.cssText = 'left:50%;top:50%;width:0;height:0'; card.className = 'tour-card tour-middle'; card.style.left = card.style.top = ''; return; }
    var r = target.getBoundingClientRect();
    box.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px' + (steps[i] && steps[i].follow ? ';transition:none' : '');
    if (phone) {
      card.className = 'tour-card ' + (r.top + r.height / 2 > innerHeight * 0.55 ? 'tour-dock-top' : 'tour-dock-bottom');
      card.style.left = card.style.top = '';
      var c = card.getBoundingClientRect(), t = Math.max(r.top - pad, 4), btm = Math.min(r.bottom + pad, innerHeight - 4);
      if (/bottom/.test(card.className)) btm = Math.min(btm, c.top - 10); else t = Math.max(t, c.bottom + 10);
      box.style.top = t + 'px'; box.style.height = Math.max(0, btm - t) + 'px'; return;
    }
    card.className = 'tour-card';
    var w = card.offsetWidth, h = card.offsetHeight, gap = 18;
    var top = r.bottom + pad + gap, left = Math.min(innerWidth - w - 16, Math.max(16, r.left + r.width / 2 - w / 2));
    if (top + h > innerHeight - 12) top = r.top - pad - gap - h;
    if (top < 12) {
      top = Math.min(innerHeight - h - 12, Math.max(12, r.top));
      left = r.left > innerWidth - r.right ? r.left - pad - gap - w : r.right + pad + gap;
      if (left < 16 || left + w > innerWidth - 16) { left = innerWidth - w - 16; top = innerHeight - h - 16; }
    }
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  function show(n, dir) {
    if (!card) return;
    if (n < 0 || n >= steps.length) return end();
    i = n; var s = steps[n], h = pageHash(s.page);
    function render(el) {
      if (!card || i !== n) return;
      if (s.sel && !el) return show(n + (dir || 1), dir || 1);   // not on this page right now: skip it
      target = el || null; last = '';
      card.querySelector('.tour-title').textContent = s.title;
      card.querySelector('.tour-text').textContent = (innerWidth > 640 && s.wideText) || s.text;
      card.querySelector('.tour-count').textContent = (n + 1) + ' of ' + steps.length;
      card.querySelector('.tour-back').hidden = n === 0;
      card.querySelector('.tour-next').textContent = n === steps.length - 1 ? 'Done' : 'Next';
      if (target && !s.follow && getComputedStyle(target).position !== 'fixed') {
        var rr = target.getBoundingClientRect(), smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        var tall = rr.height > innerHeight * (innerWidth <= 640 ? 0.3 : 0.45), top0 = pinnedTop() + (innerWidth <= 640 ? 16 : 24);
        if (tall || innerWidth <= 640) scrollBy({ top: rr.top - top0, behavior: smooth });
        else if (rr.top < top0 || rr.bottom > innerHeight - 24) scrollBy({ top: rr.top - Math.max(top0, (innerHeight - rr.height) / 3), behavior: smooth });
      } else if (s.follow) scrollTo({ top: 0, behavior: 'auto' });
      place(); card.focus({ preventScroll: true });
    }
    function go() { if (s.act) try { s.act(); } catch (e) {} setTimeout(function () { waitFor(s.sel, render, 20); }, s.act ? 350 : 0); }
    if (h !== null && h !== undefined && !here(h)) { location.hash = h; return setTimeout(function () { waitFor(s.sel || 'main', function () { go(); }, 30); }, 200); }
    go();
  }
  window.startTour = function (which) {
    end();
    var mgr = false; try { mgr = localStorage.getItem('rl-role') === 'manager'; } catch (e) {}
    steps = which === 'staff' ? (mgr ? MANAGER : STAFF) : STUDENT;
    build(); document.documentElement.classList.add('touring'); show(0, 1);
  };
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tour]');
    if (t) { e.preventDefault(); window.startTour(t.getAttribute('data-tour')); }
  });
})();
