// Walk-through tours: students (the public site), student staff and managers (the staff page). Each step can open a
// page and press a button first (so the tour shows the 3D room, then the flat map, then opens the code), then lights
// up one part of the page and says what it does. Steps whose part isn't on the page right now are skipped.
(function () {
  var codeOpen = function (want) { return function () { var t = find('.pdp-code-toggle'); if (t && (t.getAttribute('aria-expanded') === 'true') !== want) t.click(); }; };
  var STUDENT = [
    { page: 'home', title: 'Hi! Let’s take a quick lap around Lending', text: 'In about two minutes you’ll know how to find any piece of gear, see exactly which shelf it’s on, and get it checked out. Tap Next whenever you’re ready.' },
    { page: 'home', sel: '.catalog-search', title: 'Search for anything', text: 'Know what you want? Type its name, like tripod or HDMI. Not sure what it’s called? Switch to By project or use and describe what you’re making, like “film an interview”.' },
    { page: 'home', sel: '.scan-link', title: 'Scan a sticker', text: 'Holding something from Lending? Every item wears a sticker. Scan it with your camera and its page pops right up.' },
    { page: 'home', sel: '.today-line', title: 'Is Lending open?', text: 'This line tells you if Lending is open right now and when it opens next. “Hours and borrowing rules” has the whole week, loan lengths and late fees.' },
    { page: 'home', sel: '.catalog-list-heading', also: ['.home-categories'], title: 'Or just browse', text: 'Eight categories, from cameras to sewing machines. Tap one and it splits into kinds, so you can wander until something catches your eye.' },
    { page: 'home', phoneOnly: true, sel: '.install-bar', title: 'Keep it on your phone', text: 'Add Lending to your home screen and it opens like an app, ready for your next trip to Hunt.' },
    { page: 'home', sel: '.site-header .nav-drop', title: 'Browse from any page', text: 'The same categories live up here, on every page.' },
    { page: 'home', sel: '.site-header a[href$="#scan"]', title: 'Scan from anywhere', text: 'This little barcode opens your camera from any page. Point it at a sticker and you’re on that item’s page.' },
    { page: 'home', sel: '.theme-toggle', title: 'Light or dark', text: 'Easier on the eyes at night. Your pick is remembered on this device.' },
    { page: '#tPhoto%20%26%20Video', sel: '.kind-links', title: 'Inside a category', text: 'Here’s Photo and video. These narrow it down to one kind, like cameras or lenses.' },
    { page: '#tPhoto%20%26%20Video', sel: '.item-grid .item-card', title: 'Every card shows its shelf', text: 'Each card tells you where it lives before you even open it. The heart saves it straight from the list.' },
    { page: 'item', sel: '.pdp-head', also: ['.pdp-top'], title: 'Every item has its own page', text: 'Like this one. You get a photo of the real thing, what it’s good for, and everything you need to use it.' },
    { page: 'item', act: function () { codeOpen(false)(); press('.pdp-seg button', /3D/); }, sel: '#where', title: 'Exactly where it lives', text: 'The flashing shelf is its home. Go ahead, try it: drag to spin the room around.' },
    { page: 'item', act: function () { press('.pdp-seg button', /flat/i); }, sel: '#where', title: 'Prefer it flat?', text: 'Same room from above, with its shelf lit up. Use whichever clicks for you.' },
    { page: 'item', act: codeOpen(false), sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in right now?', text: 'How many are on the shelf right now, straight from the library catalog. If they’re all checked out, this spot suggests similar things that are in instead.' },
    { page: 'item', act: codeOpen(true), sel: '.pdp-card .item-code, .item-code', title: 'Light up its shelf', text: 'Tap the code to make it bigger. In Lending right now? Go ahead: hold it up to the scanner on the console and watch its shelf light up. No hunting.' },
    { page: 'item', act: codeOpen(true), sel: '.pdp-card .pdp-card-remind, .pdp-card-remind, .pdp-card .reminder-top', title: 'Never miss a due date', text: function () { var d = (typeof POLICY !== 'undefined' && POLICY.loanDays) || 3; return 'Loans last ' + d + ' days and are due back at 6 p.m. Put the due date in your calendar in one tap.'; } },
    { page: 'item', staff: true, act: codeOpen(true), sel: '.pdp-staff', title: 'Staff tools', text: 'You’re signed in as staff, so every item page has shortcuts to move it, edit it, or take it out of Lending.' },
    { page: 'item', act: codeOpen(false), sel: '.pdp-section-title', also: ['.pdp-guides > .guide-section:not(.pdp-g-more)'], title: 'How to use it', text: 'What to grab before you start and the first steps, written for someone who has never touched one.' },
    { page: 'item', sel: '.pdp-g-more', title: 'The maker’s manual', text: 'Some items link the maker’s own manual, like this one. Others have a “Good to know” section with the tips people usually learn the hard way.' },
    { page: 'item', sel: byHeading(/^Often used with/, '.side-block'), title: 'Often used with', text: 'Things people usually borrow alongside it, so you don’t get to your shoot and realize you forgot the card.' },
    { page: 'item', sel: '.pdp-more .side-block:has(a[href^="#kit"])', title: 'Part of a project bundle', text: 'This item shows up in these bundles. We’ll peek inside one in a moment.' },
    { page: 'item', sel: '.pdp-more .side-block:has(.problem-form)', title: 'Something off?', text: 'Broken, missing a part, or this page is wrong? Tell Lending here. It goes straight onto the staff repair list.' },
    { page: 'item', sel: '.heart-row', title: 'Save it for later', text: 'Tap the heart to keep it. Make folders too, one for each class or project.' },
    { page: 'item', sel: '.site-header a[href$="#saved"]', title: 'Your saved items', text: 'Everything you heart lands up here, sorted into your folders.' },
    { page: 'item', sel: '.site-header a[href$="#kits"]', title: 'Project bundles', text: 'Making something bigger? Bundles list every piece a project needs. Let’s open them.' },
    { page: '#kits', sel: '.kit-directory .kit-card', title: 'Pick a project', text: 'Interview, short film, photo shoot, stop motion and more. Pick what you’re making. You can heart a whole bundle too.' },
    { page: 'kit', sel: { phone: '.kit-follow', wide: '.kit-map, .kit-side' }, title: 'Where everything is', text: 'As you scroll down the list, this little map follows along and lights up the shelf for the piece you’re looking at.', wideText: 'Every piece’s shelf lights up in the color of its number in the list.' },
    { page: 'kit', sel: '.kit-list', title: 'The whole list', text: 'Every piece you need, with the shelf it’s on. An “or” means something else works just as well.' },
    { page: 'kit', sel: '.kit-light', title: 'Light them all at once', text: 'Tap Show the code, then hold it up to the console: every shelf for the bundle lights up together. Go ahead and try it next time you’re in Lending.' },
    { page: 'kit', sel: '.site-header a[href$="#room"]', title: 'The map', text: 'Want the big picture? The map shows the whole room. Let’s go.' },
    { page: '#room', sel: '.room-units', title: 'Every shelving unit', text: 'Each one in Lending, by name. Pick one to look inside. Drag the room to spin it, or switch to the flat map.' },
    { page: '#room', act: function () { press('.room-unit-pick', /tripod/i) || press('.room-unit-pick'); }, sel: '#room-detail', title: 'What’s on each shelf', text: 'Shelves count up from the bottom. Tap anything to jump to its page.' },
    { sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'He patrols the top of every page. Tap him to say hi. And here’s a little Easter egg: pet him three times and he plays fetch with you!' },
    { title: 'You’re all set!', text: 'Take this tour again anytime from the home page or the bottom of any page. Happy making!' }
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
    { act: task('sync'), sel: '#tool-sync', title: 'Update the console', text: 'Changes go to the website at once. This is how they reach the console in the room. Standing at the console? Go ahead: scan the code and watch it catch up.' },
    { act: function () { task('more')(); var b = document.querySelector('#task-more [data-tab="lights"]'); if (b) b.click(); var d = document.getElementById('lights'); if (d && !d.open) d.open = true; }, sel: '#lights', title: 'Wake-up lights', text: 'Design the light show the console plays when it wakes up. Go ahead, try one: pick a design and watch it play on the 3D room. Near the console? Scan its code and see the real shelves do it.' },
    { act: openGroup('g-records', 'repairs'), sel: '#repairs', title: 'Repair list', text: 'Problems students report from an item’s page. Mark each one fixed when it is.' },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-staff', title: 'Staff tools on every item', text: 'While you’re signed in, every item page has these at the bottom: move it, edit its details or photo, or take it out of Lending. Next takes you back to the staff page.' },
    { act: openGroup('g-settings', 'this-device'), sel: '#this-device', title: 'Demo mode', text: 'Turn it on to practise. Everything looks real but nothing goes to the website or the console.' },
    { act: task('move'), title: 'That’s it', text: 'The staff manual is under Manuals. Take this tour again from Help.' }
  ];
  var MANAGER = [
    { title: 'Staff tools for managers', text: 'Everything student staff do, plus gear requests, student staff access and checks.' },
    STAFF[1],
    { sel: '.staff-banner h1', title: 'Numbers by the title', text: 'Changes waiting for the console, new gear requests and things to fix. Tap one to jump there.' },
    STAFF[3], STAFF[4], STAFF[5], STAFF[6], STAFF[7], STAFF[8],
    { act: openGroup('g-records', 'requests'), sel: '#requests:not([hidden])', title: 'Gear requests', text: 'What students wish Lending had, from the Google Form. The same request from several people is counted together.' },
    STAFF[9],
    { act: openGroup('g-records', 'inventory'), sel: '#inventory', title: 'Inventory spreadsheet', text: 'The full list, a sheet for checking shelves by hand, or a photo list. Opens in Excel, Numbers or Google Sheets.' },
    { act: openGroup('g-settings', 'access'), sel: '#access', title: 'Student staff access', text: 'Choose what student staff can do. Taking items out of Lending stays off until you turn it on.' },
    { act: openGroup('g-settings', 'loan-rules'), sel: '#loan-rules', title: 'Hours', text: 'Read from IDeATe’s calendar twice a day. To change hours or breaks, change that calendar.' },
    { act: openGroup('g-settings', 'checks'), sel: '#checks', title: 'Check everything', text: 'Looks for mistakes across the inventory, the room and the console in one go.' },
    STAFF[10], STAFF[11],
    { act: task('move'), title: 'That’s it', text: 'The staff manual is under Manuals. Take this tour again from Help.' }
  ];

  var steps, i, box, card, onKey, raf = 0, target = null, extra = [], last = '';
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function byHeading(re, box) { return function () { var hs = document.querySelectorAll('main h2'); for (var k = 0; k < hs.length; k++) if (re.test(hs[k].textContent) && visible(hs[k])) return box ? hs[k].closest(box) : hs[k]; return null; }; }
  function find(sel) {
    if (!sel) return null; if (typeof sel === 'function') return sel(); if (typeof sel === 'object') sel = innerWidth <= 640 ? sel.phone : sel.wide;
    var parts = sel.split(/,\s*(?![^()]*\))/);
    for (var p = 0; p < parts.length; p++) { var all; try { all = document.querySelectorAll(parts[p]); } catch (e) { continue; } for (var k = 0; k < all.length; k++) if (visible(all[k])) return all[k]; }
    return null;
  }
  function press(sel, label) { var all = document.querySelectorAll(sel); for (var k = 0; k < all.length; k++) if (!label || label.test(all[k].textContent)) { if (all[k].getAttribute('aria-pressed') !== 'true') all[k].click(); return true; } return false; }
  function pageHash(p) {
    if (!p) return null; if (p === 'home') return '';
    if (p === 'item') { var list = typeof K !== 'undefined' ? K : []; var pick = list.find(function (k) { return /zoom h4npro/i.test(k.n) && k.h; }) || list.find(function (k) { return k.h; }); return pick ? '#i' + pick.h : null; }
    if (p === 'kit') { var kits = typeof KITS !== 'undefined' ? KITS : []; return kits[0] ? '#kit-' + kits[0].id : null; }
    return p;
  }
  function signedIn() { try { return !!localStorage.getItem('rl-key'); } catch (e) { return false; } }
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
    card.style.visibility = 'hidden'; box.style.visibility = 'hidden';   // shown once the first stop is ready
    document.body.appendChild(box); document.body.appendChild(card);
    card.querySelector('.tour-end').onclick = end;
    card.querySelector('.tour-back').onclick = function () { show(i - 1, -1); };
    card.querySelector('.tour-next').onclick = function () { i >= steps.length - 1 ? end() : show(i + 1, 1); };
    onKey = function (e) { if (e.key === 'Escape') end(); else if (e.key === 'ArrowRight') card.querySelector('.tour-next').click(); else if (e.key === 'ArrowLeft' && i > 0) show(i - 1, -1); };
    document.addEventListener('keydown', onKey);
    var loop = function () { if (!card) return; var r = target && rect(), key = r ? [r.left, r.top, r.width, r.height, innerWidth, innerHeight].map(Math.round).join() : 'none'; if (key !== last) { last = key; place(); } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);   // keeps the light on its part while the page scrolls, resizes or Loki walks
  }
  function end() {
    if (!card) return; cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    box.remove(); card.remove(); box = card = null; target = null; document.documentElement.classList.remove('touring');
  }
  function rect() {   // the part being explained, plus any parts that go with it
    var r = target.getBoundingClientRect(), o = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    extra.forEach(function (e) { var q = e.getBoundingClientRect(); if (!q.width) return; o.left = Math.min(o.left, q.left); o.top = Math.min(o.top, q.top); o.right = Math.max(o.right, q.right); o.bottom = Math.max(o.bottom, q.bottom); });
    o.width = o.right - o.left; o.height = o.bottom - o.top; return o;
  }
  function inFixed(el) { for (var e = el.parentElement; e && e !== document.body; e = e.parentElement) { var cs = getComputedStyle(e); if (cs.position === 'fixed' || (cs.position === 'sticky' && /auto|scroll/.test(cs.overflowY))) return true; } return false; }
  function place() {
    if (!card) return;
    var phone = innerWidth <= 640, pad = 8;
    if (!target) { box.style.cssText = 'left:50%;top:50%;width:0;height:0'; card.className = 'tour-card tour-middle'; card.style.left = card.style.top = ''; return; }
    var r = rect();
    box.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px' ;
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
    var site = s.site || (which === 'staff' ? 'staff' : 'public'), onStaff = document.body.classList.contains('staff-page');
    if ((site === 'staff') !== onStaff) {   // the step is on the other page: go there and pick the tour up again
      try { sessionStorage.setItem('rl-tour', JSON.stringify({ which: which, at: n, dir: dir || 1 })); } catch (e) {}
      location.href = site === 'staff' ? 'staff.html' : './'; return;
    }
    function render(el) {
      if (!card || i !== n) return;
      if ((s.sel && !el) || (s.staff && !signedIn())) return show(n + (dir || 1), dir || 1);   // not here right now: skip it
      card.style.visibility = box.style.visibility = '';
      box.classList.add('tour-move'); clearTimeout(box._t); box._t = setTimeout(function () { if (box) box.classList.remove('tour-move'); }, 320);   // slide between stops, then follow instantly
      target = el || null; extra = (s.also || []).map(find).filter(Boolean); last = '';
      card.querySelector('.tour-title').textContent = s.title;
      var tx = (innerWidth > 640 && s.wideText) || s.text; card.querySelector('.tour-text').textContent = typeof tx === 'function' ? tx() : tx;
      card.querySelector('.tour-count').textContent = (n + 1) + ' of ' + steps.length;
      card.querySelector('.tour-back').hidden = n === 0;
      card.querySelector('.tour-next').textContent = n === steps.length - 1 ? 'Done' : 'Next';
      if (target && !s.follow && inFixed(target)) {
        target.scrollIntoView({ block: 'nearest' });   // a panel that scrolls on its own (the item's side card)
      } else if (target && !s.follow) {
        var rr = rect(), smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        var tall = rr.height > innerHeight * (innerWidth <= 640 ? 0.3 : 0.45), top0 = pinnedTop() + (innerWidth <= 640 ? 16 : 24);
        if (tall || innerWidth <= 640) scrollBy({ top: rr.top - top0, behavior: smooth });
        else if (rr.top < top0 || rr.bottom > innerHeight - 24) scrollBy({ top: rr.top - Math.max(top0, (innerHeight - rr.height) / 3), behavior: smooth });
      } else if (s.follow) scrollTo({ top: 0, behavior: 'auto' });
      place(); card.focus({ preventScroll: true });
    }
    function go(moved) { if (s.act) try { s.act(); } catch (e) {} setTimeout(function () { waitFor(s.sel, render, moved || s.act ? 14 : 3); }, s.act ? 350 : 0); }
    if (h !== null && h !== undefined && !here(h)) { location.hash = h; return setTimeout(function () { waitFor(s.act ? 'main h1' : (s.sel || 'main'), function () { go(true); }, 30); }, 200); }
    go(false);
  }
  var which = 'student';
  window.startTour = function (w, at, dir) {
    end(); which = w;
    var mgr = false; try { mgr = localStorage.getItem('rl-role') === 'manager'; } catch (e) {}
    steps = w === 'staff' ? (mgr ? MANAGER : STAFF) : STUDENT;
    steps = steps.filter(function (x) { return (!x.staff || signedIn()) && (!x.phoneOnly || innerWidth <= 640); });   // students don't see staff-only stops; laptops skip the home-screen one
    build(); document.documentElement.classList.add('touring'); show(at || 0, dir || 1);
  };
  // a tour that crossed from one page to the other carries on here, once the item list has loaded
  try {
    var carry = JSON.parse(sessionStorage.getItem('rl-tour') || 'null');
    if (carry) {
      sessionStorage.removeItem('rl-tour');
      var tries = 0, wait = function () { if ((typeof K !== 'undefined' && K && K.length) || (document.body.classList.contains('staff-page') && (document.querySelector('#signed:not([hidden])') || tries > 30) && tries > 4) || tries++ > 40) window.startTour(carry.which, carry.at, carry.dir); else { tries++; setTimeout(wait, 150); } };
      if (document.readyState === 'loading') addEventListener('DOMContentLoaded', function () { setTimeout(wait, 300); }); else setTimeout(wait, 300);
    }
  } catch (e) {}
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-tour]');
    if (t) { e.preventDefault(); window.startTour(t.getAttribute('data-tour')); }
  });
})();
