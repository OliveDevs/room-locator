// Walk-through tours: one for students (the public site) and one for staff. Each step lights up one part of the page and
// says what it does. Steps whose part isn't on the page (not signed in, nothing waiting) are skipped.
(function () {
  var STUDENT = [
    { title: 'Welcome to Lending', text: 'A quick look at how to find gear, see where it lives and check it out. About a minute. Use Next, or the arrow keys.' },
    { sel: '.catalog-search', title: 'Search', text: 'Type an item’s name, like tripod or HDMI. Or switch to By project or use and say what you’re making, like “film an interview”.' },
    { sel: '.scan-link', title: 'Scan a sticker', text: 'Every item has a sticker. Scan it with your phone to open that item’s page.' },
    { sel: '.today-line', title: 'Open or closed', text: 'Whether Lending is open right now, and when it opens next. The link has this week’s hours and the borrowing rules.' },
    { sel: '.catalog-list-heading', title: 'Browse by category', text: 'Photo and video, audio, lighting, computing and more. Each category splits into kinds.' },
    { sel: '.site-header .nav-drop', title: 'Browse from anywhere', text: 'The same categories, from the top of every page.' },
    { sel: '.site-header a[href$="#kits"]', title: 'Project bundles', text: 'Everything you need for one kind of project in a single list, like a podcast or a short film.' },
    { sel: '.site-header a[href$="#room"]', title: 'Map', text: 'The whole room. Tap a unit to see what’s on each shelf.' },
    { sel: '.site-header a[href$="#saved"]', title: 'Saved items', text: 'Tap the heart on any item or bundle to save it. Sort them into folders, like one for each class.' },
    { go: 'item', sel: '.pdp-head', title: 'An item’s page', text: 'Here’s one. It has a photo, what it’s good for, and the heart to save it.' },
    { sel: '#where .pdp-view, #where', title: 'Where it is', text: 'The shelf that flashes is where it lives. Turn the 3D room with your finger, or switch to the flat map.' },
    { sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in?', text: 'How many are in Lending right now. Code and reminder gives you the item code for the desk and a reminder of when it’s due back.', wideText: 'How many are in Lending right now. Next to it: the code that lights its shelf on the console, and a reminder for your calendar of when it’s due back.' },
    { sel: '.pdp-section-title, .pdp-guides', title: 'How to use it', text: 'What it is, its parts, how to set it up, and what to watch out for.' },
    { sel: '.pdp-more > .side-block, .pdp-more', title: 'Something wrong with it?', text: 'Tell Lending if it’s broken or missing a part. Staff see it on their repair list.' },
    { sel: '.loki-sprite, .loki-run', title: 'Loki', text: 'Tap Loki to say hi. Tap him three times fast to play fetch.' },
    { title: 'That’s it', text: 'You can take this tour again from the home page or the bottom of any page.' }
  ];
  var STAFF = [
    { title: 'Staff tools', text: 'A quick look at the staff page. Steps for things you can’t see yet are skipped.' },
    { sel: '#signed:not([hidden])', title: 'Who’s signed in', text: 'Your name goes in Change history next to everything you save. Sign out here on a shared computer.' },
    { sel: '.staff-banner h1', title: 'Numbers by the title', text: 'When something needs you, a number shows here: changes still waiting for the console, new gear requests, or things to fix. Tap it to jump there.' },
    { sel: '.staff-tasks', title: 'What to do', text: 'Move an item, add or edit one, audit shelves, update the console. More has project bundles and the wake-up lights.' },
    { sel: '.room3d-card:not([hidden]), .staff-main .room3d-wrap, .staff-main canvas', title: 'The room', text: 'Open the room map, then tap a shelf to see what’s on it. While moving something, tap the shelf it’s going to.', wideText: 'Tap a shelf to see what’s on it. While moving something, tap the shelf it’s going to.' },
    { sel: '.side-picks', title: 'Manuals, records, settings, help', text: 'Records has Change history, the repair list, gear requests and the inventory spreadsheet. Settings has demo mode, hours and stand-ins. One opens at a time, below.' },
    { title: 'That’s it', text: 'Try anything in demo mode first (Settings, This device). Take this tour again from Help.' }
  ];

  var steps, i, box, card, onKey, onMove;
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function find(sel) { if (!sel) return null; if (typeof sel === 'object') sel = innerWidth <= 640 ? sel.phone : sel.wide; var parts = sel.split(/,\s*(?![^()]*\))/); for (var p = 0; p < parts.length; p++) { var all = document.querySelectorAll(parts[p]); for (var k = 0; k < all.length; k++) if (visible(all[k])) return all[k]; } return null; }
  function sampleItem() {
    var list = typeof K !== 'undefined' ? K : []; if (!list.length) return null;
    var pick = list.find(function (k) { return /zoom h4|socket set|tripod/i.test(k.n) && k.h; }) || list.find(function (k) { return k.h; });
    return pick ? '#i' + pick.h : null;
  }
  function pinnedTop() {
    var y = 0, all = document.querySelectorAll('body *');
    for (var k = 0; k < all.length; k++) { var e = all[k], p = getComputedStyle(e).position; if ((p === 'fixed' || p === 'sticky') && !e.closest('.tour-card,.tour-light')) { var r = e.getBoundingClientRect(); if (r.top <= 1 && r.height < innerHeight / 3 && r.width > innerWidth / 2) y = Math.max(y, r.bottom); } }
    return y;
  }
  function waitFor(sel, then, tries) {
    var el = find(sel); if (el || tries <= 0) return then(el);
    setTimeout(function () { waitFor(sel, then, tries - 1); }, 150);
  }

  function build() {
    box = document.createElement('div'); box.className = 'tour-light'; box.setAttribute('aria-hidden', 'true');
    card = document.createElement('div'); card.className = 'tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite'); card.tabIndex = -1;
    card.innerHTML = '<h2 class="tour-title"></h2><p class="tour-text"></p><div class="tour-row"><button type="button" class="link-button tour-end">End tour</button><span class="tour-count"></span><button type="button" class="link-button tour-back">Back</button><button type="button" class="tour-next">Next</button></div>';
    document.body.appendChild(box); document.body.appendChild(card);
    card.querySelector('.tour-end').onclick = end;
    card.querySelector('.tour-back').onclick = function () { show(i - 1, -1); };
    card.querySelector('.tour-next').onclick = function () { i >= steps.length - 1 ? end() : show(i + 1, 1); };
    onKey = function (e) { if (e.key === 'Escape') end(); else if (e.key === 'ArrowRight') card.querySelector('.tour-next').click(); else if (e.key === 'ArrowLeft' && i > 0) show(i - 1, -1); };
    onMove = function () { place(); };
    document.addEventListener('keydown', onKey); addEventListener('resize', onMove); addEventListener('scroll', onMove, true);
  }
  function end() {
    if (!card) return;
    document.removeEventListener('keydown', onKey); removeEventListener('resize', onMove); removeEventListener('scroll', onMove, true);
    box.remove(); card.remove(); box = card = null; document.documentElement.classList.remove('touring');
  }

  var target = null;
  function place() {
    if (!card) return;
    var phone = innerWidth <= 640, pad = 8;
    if (!target) {
      box.style.cssText = 'left:50%;top:50%;width:0;height:0';
      card.className = 'tour-card tour-middle'; card.style.left = card.style.top = ''; return;
    }
    var r = target.getBoundingClientRect();
    box.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px';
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
    if (top < 12) {   // no room above or below: beside it, on whichever side has more space
      top = Math.min(innerHeight - h - 12, Math.max(12, r.top));
      left = r.left > innerWidth - r.right ? r.left - pad - gap - w : r.right + pad + gap;
      if (left < 16 || left + w > innerWidth - 16) { left = innerWidth - w - 16; top = innerHeight - h - 16; }
    }
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  function show(n, dir) {
    if (n < 0 || n >= steps.length) return end();
    i = n; var s = steps[n];
    function render(el) {
      if (s.sel && !el) return show(n + (dir || 1), dir || 1);   // not on this page right now: skip it
      target = el || null;
      card.querySelector('.tour-title').textContent = s.title;
      card.querySelector('.tour-text').textContent = (innerWidth > 640 && s.wideText) || s.text;
      card.querySelector('.tour-count').textContent = (n + 1) + ' of ' + steps.length;
      card.querySelector('.tour-back').hidden = n === 0;
      card.querySelector('.tour-next').textContent = n === steps.length - 1 ? 'Done' : 'Next';
      if (target && getComputedStyle(target).position !== 'fixed') {
        var rr = target.getBoundingClientRect(), smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        var tall = rr.height > innerHeight * (innerWidth <= 640 ? 0.3 : 0.45);
        var top0 = pinnedTop() + (innerWidth <= 640 ? 16 : 24);
        if (tall || innerWidth <= 640) scrollBy({ top: rr.top - top0, behavior: smooth });
        else if (rr.top < top0 || rr.bottom > innerHeight - 24) scrollBy({ top: rr.top - Math.max(top0, (innerHeight - rr.height) / 3), behavior: smooth });
      }
      place(); setTimeout(place, 380); setTimeout(place, 800);
      card.focus({ preventScroll: true });
    }
    if (s.go === 'item' && dir !== -1) {
      var h = sampleItem();
      if (h && location.hash !== h) { location.hash = h; return waitFor(s.sel, render, 30); }
    }
    if (dir === -1 && n < steps.length && steps[n + 1] && steps[n + 1].go === 'item') {   // backing out of the item page
      if (/^#i/.test(location.hash)) { location.hash = ''; return waitFor(s.sel, render, 30); }
    }
    render(find(s.sel));
  }
  window.startTour = function (which) {
    end(); steps = which === 'staff' ? STAFF : STUDENT; build(); document.documentElement.classList.add('touring');
    if (which !== 'staff' && location.hash && !/^#?$/.test(location.hash)) { location.hash = ''; return waitFor(STUDENT[1].sel, function () { show(0, 1); }, 30); }
    show(0, 1);
  };
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tour]');
    if (t) { e.preventDefault(); window.startTour(t.getAttribute('data-tour')); }
  });
})();
