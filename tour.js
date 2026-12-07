// Walk-through tours: students (the public site), student staff and managers (the staff page). Each step can open a
// page and press a button first (so the tour shows the 3D room, then the flat map, then opens the code), then lights
// up one part of the page and says what it does. Steps whose part isn't on the page right now are skipped.
(function () {
  var typeQ = function (q) { return function () { var e = document.getElementById('query'); if (e && e.value !== q) { e.value = q; e.dispatchEvent(new Event('input', { bubbles: true })); } }; };
  var codeOpen = function (want) { return function () { var t = find('.pdp-code-toggle'); if (t && (t.getAttribute('aria-expanded') === 'true') !== want) t.click(); }; };
  var STUDENT = [
    { page: 'home', title: 'Welcome to Lending!', text: 'A one-minute look at the main things you can do here. Tap Next whenever you’re ready.' },
    { page: 'home', sel: '.catalog-search', title: 'Find anything', text: 'Search by name, or switch to By project or use and say what you’re making. Typos are fine. Holding something already? Scan its sticker.' },
    { page: 'home', sel: '.today-line', title: 'Is Lending open?', text: 'Open or closed right now, and when it opens next. The link has the week’s hours, loan lengths and late fees.' },
    { page: 'home', sel: '.catalog-list-heading', also: ['.home-categories'], title: 'Or just browse', text: 'Eight categories, from cameras to sewing machines. Switch to Every item to see them all at once.' },
    { page: 'item', sel: '.pdp-head', also: ['.pdp-top'], title: 'Every item has a page', text: 'A photo of the real thing, what it’s good for, and how to use it, sometimes with the maker’s manual.' },
    { page: 'item', act: function () { codeOpen(false)(); press('.pdp-seg button', /3D/); }, sel: '#where', title: 'Exactly where it lives', text: 'The flashing shelf is its home. Go ahead, drag to spin the room, or switch to the flat map.' },
    { page: 'item', act: codeOpen(false), sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in?', text: function () { var d = (typeof POLICY !== 'undefined' && POLICY.loanDays) || 3; return 'How many are on the shelf right now. Code and reminder gives you a code that lights its shelf on the console, and a calendar reminder: ' + d + ' days, due at 6 p.m.'; }, wideText: function () { var d = (typeof POLICY !== 'undefined' && POLICY.loanDays) || 3; return 'How many are on the shelf right now. Next to it: a code that lights its shelf on the console, and a calendar reminder: ' + d + ' days, due at 6 p.m.'; } },
    { page: 'item', staff: true, act: codeOpen(true), sel: '.pdp-staff', title: 'Staff tools', text: 'You’re signed in as staff, so every page has shortcuts to move, edit or take out the item.' },
    { page: 'item', act: codeOpen(false), sel: '.heart-row', title: 'Save it for later', text: 'Tap the heart to keep it, in folders for each class or project. Your saved items live behind the heart at the top.' },
    { page: '#kits', sel: '.kit-directory .kit-card', title: 'Project bundles', text: 'Making something bigger, like a podcast or a short film? A bundle lists every piece you need and lights all their shelves at once.' },
    { page: '#room', sel: '.room-units', title: 'The map', text: 'The whole room. Pick a unit to see what’s on each shelf.' },
    { sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'Tap him to say hi. And here’s a little Easter egg: pet him three times and he plays fetch with you!' },
    { title: 'You’re all set!', text: 'Something broken, or gear you wish Lending had? Tell Lending from any item page or the bottom of the site. Happy making!' }
  ];
  function isMgr() { try { return localStorage.getItem('rl-role') === 'manager'; } catch (e) { return false; } }
  var openGroup = function (g, fold) { return function () { var b = document.querySelector('.side-picks [data-group="' + g + '"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); var f = fold && document.getElementById(fold); if (f && f.tagName === 'DETAILS') f.open = true; }; };
  var task = function (t) { return function () { var b = document.querySelector('.staff-tasks [data-task="' + t + '"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }; };
  var STAFF = [
    { title: function () { return isMgr() ? 'Staff tools for managers' : 'Staff tools'; }, text: 'A quick look at what you can do here. Practise anything in demo mode first: nothing saves.' },
    { sel: '#connect:not([hidden]), #signed:not([hidden])', title: 'Signing in', text: 'Student staff scan the Staff page code in the console’s staff mode. Managers type their passcode. Your name goes next to every change.' },
    { sel: '.staff-tasks', title: 'Six buttons', text: 'Move, Add and Edit items. Audit shelves with your phone. Console keeps the console in step. More has project bundles and the wake-up lights.' },
    { act: task('move'), sel: '#move-kinds', title: 'Moving things', text: 'One item, a pile you’re putting away (scan each sticker), a whole shelf, several at once, or a unit or board. Pick where it goes on the map.' },
    { act: task('sync'), sel: '#tool-sync', title: 'Keep the console in step', text: 'Changes save to the website at once. Show this code at the console’s scanner and it catches up. The number by the title says how many are waiting.' },
    { sel: '.side-picks', title: 'Records, settings and help', text: function () { return 'Records: change history (with Undo), the repair list' + (isMgr() ? ', gear requests' : '') + ' and the inventory spreadsheet. Settings: demo mode, stand-ins' + (isMgr() ? ', student staff access' : '') + '. Plus the manuals.'; } },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-staff', title: 'On every item page too', text: 'While you’re signed in, every item page has these: move it, edit it, or take it out of Lending. Next takes you back.' },
    { act: task('move'), title: 'That’s it', text: 'The staff manual has every step. To show someone the console and the website together, use the showcase tour.' }
  ];

  // The showcase: the console and the website together, in the order a new person would use them. Console stops show
  // the console's own screen, so whoever is presenting can match it on the box.
  var SHOW = [
    { site: 'public', page: 'home', img: 'tour-img/room-locator.jpg', title: 'The Room Locator', text: 'Three parts that work together: a model of the room where every shelf has a light, the console on the desk, and this website.' },
    { site: 'public', page: 'home', img: 'tour-img/console-home.jpg', title: 'At the console: find anything', text: 'Scan a barcode, type a name or what you want to do, or pick a picture with Up, Down and Select. Go ahead, try one.' },
    { site: 'public', page: 'home', img: 'tour-img/console-item.jpg', title: 'At the console: its shelf lights up', text: 'The screen names the shelf and it lights up on the model. Scan the code on the screen with your phone to open its page.' },
    { site: 'public', page: 'item', sel: '.pdp-head', also: ['.pdp-top'], title: 'On the website: its page', text: 'The same item: a photo, where it lives in 3D, how many are in, and how to use it. Search works the same as the console.' },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-card .item-code, .item-code', title: 'Website to console', text: 'Go ahead: hold this code up to the console’s scanner and the real shelf lights up. Tap it to make it bigger.' },
    { site: 'public', page: 'item', img: 'tour-img/console-put-away.jpg', act: codeOpen(false), title: 'At the console: putting things away', text: 'Scan each thing that came back. Every shelf lights in its own color, listed on the screen.' },
    { site: 'public', page: 'kit', sel: '.kit-light', title: 'Project bundles', text: 'A bundle lists everything a project needs. Show its code at the console and every shelf lights up together.' },
    { site: 'public', page: 'home', img: 'tour-img/console-staff-mode.jpg', title: 'At the console: staff mode', text: 'Down past the last picture, Select, then the staff PIN. Scan the Staff page code with your phone and the staff page opens, signed in.' },
    { site: 'staff', sel: '.staff-tasks', title: 'The staff page', text: 'Move, add or edit items, audit shelves, and keep the console in step. Demo mode lets anyone practise.' },
    { site: 'staff', act: task('move'), sel: '#move-kinds', title: 'Move something', text: 'Pick what’s moving and tap where it goes on the map. Or the same on the console: open the item, press Down, pick the shelf.' },
    { site: 'staff', act: task('sync'), sel: '#tool-sync', title: 'Keep them in step', text: 'Website changes reach the console when you show this code at the scanner. Console changes come back with Send to website in staff mode.' },
    { site: 'staff', sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'He walks along the top of the website and lives on the console’s screen. Pet him three times on the website and he plays fetch!' },
    { site: 'staff', act: task('move'), title: 'That’s the Room Locator', text: 'The manuals have every step. Start this showcase again from the staff page anytime.' }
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
    card.innerHTML = '<img class="tour-img" alt="The console screen for this step" hidden><h2 class="tour-title"></h2><p class="tour-text"></p><div class="tour-row"><button type="button" class="link-button tour-end">End tour</button><span class="tour-count"></span><button type="button" class="link-button tour-back">Back</button><button type="button" class="tour-next">Next</button></div>';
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
      card.querySelector('.tour-title').textContent = typeof s.title === 'function' ? s.title() : s.title;
      var im = card.querySelector('.tour-img'); if (s.img) { im.src = s.img; im.hidden = false; card.setAttribute('data-img', ''); } else { im.hidden = true; im.removeAttribute('src'); card.removeAttribute('data-img'); }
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
    steps = w === 'showcase' ? SHOW : w === 'staff' ? STAFF.filter(function (x) { return !x.mgr || mgr; }) : STUDENT;
    steps = steps.filter(function (x) { return (!x.staff || signedIn()) && (!x.phoneOnly || innerWidth <= 640); });   // students don't see staff-only stops; laptops skip the home-screen one
    build(); document.documentElement.classList.add('touring'); show(at || 0, dir || 1);
  };
  if (/[?&]tour=showcase/.test(location.search)) { try { sessionStorage.setItem('rl-tour', JSON.stringify({ which: 'showcase', at: 0, dir: 1 })); } catch (e) {} history.replaceState(null, '', location.pathname + location.hash); }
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
