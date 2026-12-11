// Walk-through tours: students (the public site), student staff and managers (the staff page). Each step can open a
// page and press a button first (so the tour shows the 3D room, then the flat map, then opens the code), then lights
// up one part of the page and says what it does. Steps whose part isn't on the page right now are skipped.
(function () {
  var typeQ = function (q) { return function () { var e = document.getElementById('query'); if (e && e.value !== q) { e.value = q; e.dispatchEvent(new Event('input', { bubbles: true })); } }; };
  var codeOpen = function (want) { return function () { var t = find('.pdp-code-toggle'); if (t && (t.getAttribute('aria-expanded') === 'true') !== want) t.click(); }; };
  var dueText = function () { var d = (typeof POLICY !== 'undefined' && POLICY.loanDays) || 3; return d + ' days, due back at 6 p.m.'; };
  var STUDENT = [
    { page: 'home', title: 'Welcome to Lending!', text: 'A quick look at everything you can do here, from finding gear to getting it checked out. Tap Next whenever you’re ready.' },
    { page: 'home', sel: '.catalog-search', title: 'Find anything', text: 'Search by name, or switch to By project or use and say what you’re making, like film an interview. Typos are fine. Holding something already? Scan its sticker.' },
    { page: 'home', sel: '.today-line', title: 'Is Lending open?', text: 'Open or closed right now, and when it opens next. The link has the week’s hours, loan lengths and late fees.' },
    { page: 'home', sel: '.catalog-list-heading', also: ['.home-categories'], title: 'Or just browse', text: 'Eight categories, from cameras to sewing machines. Switch to Every item to see them all at once.' },
    { page: 'item', sel: '.pdp-head', also: ['.pdp-top'], title: 'Every item has a page', text: 'Here’s one. A photo of the real thing and what it’s good for, with everything else below.' },
    { page: 'item', act: function () { codeOpen(false)(); press('.pdp-seg button', /3D/); }, sel: '#where', title: 'Exactly where it lives', text: 'The flashing shelf is its home. Go ahead, drag to spin the room, or switch to the flat map.' },
    { page: 'item', act: codeOpen(false), sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in?', text: 'How many are on the shelf right now, straight from the library catalog.' },
    { page: 'item', act: codeOpen(true), sel: '.pdp-card .item-code, .item-code', title: 'Light up its shelf', text: 'Tap the code to make it bigger. In Lending? Hold it up to the console’s scanner and its shelf lights up in the room.' },
    { page: 'item', act: codeOpen(true), sel: '.pdp-card .pdp-card-remind, .pdp-card-remind, .pdp-card .reminder-top', title: 'Never miss a due date', text: function () { return 'Put the due date in your calendar in one tap. Loans are ' + dueText(); } },
    { page: 'item', staff: true, act: codeOpen(true), sel: '.pdp-staff', title: 'Staff tools', text: 'You’re signed in as staff, so every page has shortcuts to move, edit or take out the item.' },
    { page: 'item', act: codeOpen(false), sel: '.pdp-section-title', also: ['.pdp-guides > .guide-section:not(.pdp-g-more)'], title: 'How to use it', text: 'What to grab before you start and the first steps, written for someone who has never touched one.' },
    { page: 'item', sel: '.pdp-g-more', title: 'The maker’s manual', text: 'Some items link the maker’s own manual, like this one. Others have a Good to know section with the tips people usually learn the hard way.' },
    { page: 'item', sel: byHeading(/^Often used with/, '.side-block'), title: 'Often used with', text: 'What people usually borrow alongside it, so you don’t get to your shoot without the memory card.' },
    { page: 'item', sel: '.pdp-more .side-block:has(.problem-form)', title: 'Something off?', text: 'Broken, missing a part, or this page is wrong? Tell Lending here. It goes straight onto the staff repair list.' },
    { page: 'item', sel: '.heart-row', title: 'Save it for later', text: 'Tap the heart to keep it, in folders for each class or project. Your saved items live behind the heart at the top.' },
    { page: 'out', sel: '.avail-alts', title: 'All checked out?', text: 'This one is out right now, so its page suggests similar things that are in instead. No wasted trip to Hunt.' },
    { page: '#kits', sel: '.kit-directory .kit-card', title: 'Project bundles', text: 'Making something bigger, like a podcast or a short film? Pick a bundle and get every piece you need.' },
    { page: 'kit', sel: { phone: '.kit-follow', wide: '.kit-map, .kit-side' }, title: 'Where every piece lives', text: 'As you scroll the list, this little map follows along and lights the shelf for the piece you’re looking at.', wideText: 'Every piece’s shelf lights up on the map, in the color of its number in the list.' },
    { page: 'kit', sel: '.kit-list', title: 'Everything on the list', text: 'Each piece with its shelf. An “or” means something else works just as well. Show the code at the console and every shelf lights up at once.' },
    { page: '#room', act: roomWhole, sel: busyUnit, wait: true, title: 'The map', text: function () { return 'The whole room, the way it really is. Try it: tap ' + unitName() + ' to walk over to it.'; } },
    { page: '#room', act: openBusy, sel: busyRow, wait: true, title: 'Shelf by shelf', text: 'That unit from the side: the top shelf at the top, shelf 1 at the bottom. Tap the lit-up shelf to zoom in on it.' },
    { page: '#room', act: pickBusy, sel: '#shelf-zoom .shelf-zoom', title: 'Up close', text: 'A picture of everything on that shelf. Tap any of them to open its page.' },
    { page: '#room', act: pickBusy, sel: '#room-3d:not([hidden])', title: 'Right in front of it', text: 'The 3D room zoomed in on that shelf and lit it up, just like the real one. Drag to look around, or tap another shelf in the room. Whole room steps back out.' },
    { sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'Tap him to say hi. And here’s a little Easter egg: pet him three times and he plays fetch with you. See how high you can get on the leaderboard!' },
    { title: 'You’re all set!', text: 'Gear you wish Lending had? Ask from the bottom of any page. You can take this tour again from the home page. Happy making!' }
  ];
  function isMgr() { try { return localStorage.getItem('rl-role') === 'manager'; } catch (e) { return false; } }
  var openGroup = function (g, fold) { return function () { var b = document.querySelector('.side-picks [data-group="' + g + '"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); var f = fold && document.getElementById(fold); if (f && f.tagName === 'DETAILS') f.open = true; }; };
  var task = function (t) { return function () { var b = document.querySelector('.staff-tasks [data-task="' + t + '"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }; };
  var STAFF = [
    { title: function () { return isMgr() ? 'Staff tools for managers' : 'Staff tools'; }, text: 'A quick look at what you can do here. Practise anything in demo mode first: nothing saves.' },
    { sel: '#connect:not([hidden]), #signed:not([hidden])', title: 'Signing in', text: 'Student staff scan the Staff page code in the console’s staff mode. Managers type their passcode. Your name goes next to every change.' },
    { act: task('byshelf'), sel: '.staff-tasks', title: 'Four buttons', text: 'Shelves is where items get moved, added and edited. Audit checks shelves with your phone. Console keeps the console in step. More has adding an item, project bundles, the wake-up lights, records, settings and manuals.' },
    { act: task('byshelf'), sel: '.bs-find', title: 'Find anything', text: 'Type part of a name and tap Go to it. Its shelf opens with the item marked, and the room map zooms in on it.' },
    { act: task('byshelf'), sel: '#tool-byshelf', title: 'Shelf by shelf', text: 'Or tap a shelf on the room map. Tap an item’s name to edit it, Move to send it somewhere else, and + to put something here by typing or scanning. New catalog items show up ready to add.' },
    { act: task('sync'), sel: '#tool-sync', title: 'Keep the console in step', text: 'Changes save to the website at once. The bar at the bottom counts what’s waiting. When you’re at the console, show it the code and it catches up.' },
    { act: function () { var m = document.getElementById('task-more'); if (m && m.hidden) { var b = document.querySelector('.staff-tasks [data-task=more]'); if (b) b.click(); } }, sel: '#task-more', title: 'Everything else', text: function () { return 'Records: change history (with Undo), the repair list' + (isMgr() ? ', gear requests' : '') + ' and the inventory spreadsheet. Settings: demo mode, stand-ins' + (isMgr() ? ', student staff access' : '') + '. Plus the manuals.'; } },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-staff', title: 'On every item page too', text: 'While you’re signed in, every item page has these: move it, edit it, or take it out of Lending. Next takes you back.' },
    { act: task('byshelf'), title: 'That’s it', text: 'The staff manual has every step. To show someone the console and the website together, use the showcase tour.' }
  ];

  // The showcase: the console and the website together, in the order a new person would use them. Console stops show
  // the console's own screen, so whoever is presenting can match it on the box.
  var SHOW = [
    { site: 'public', page: 'home', img: 'tour-img/room-locator.jpg', title: 'The Room Locator', text: 'Three parts that work together: a model of the room where every shelf has its own light, the console on the desk, and this website. Let’s use all three.' },
    { site: 'public', page: 'home', img: 'tour-img/console-home.jpg', title: 'At the console: find anything', text: 'Scan an item’s barcode, type part of its name (or what you want to do, like podcast), or pick a picture with Up and Down and press Select. Go ahead, try one.' },
    { site: 'public', page: 'home', img: 'tour-img/console-item.jpg', title: 'At the console: its shelf lights up', text: 'The screen names the unit and shelf, and that shelf lights up on the model in the color of its kind. Scan the code on the screen with your phone to open its page.' },
    { site: 'public', page: 'home', sel: '.catalog-search', title: 'On the website: the same search', text: 'From any phone or laptop. Type a name, or switch to By project or use and say what you’re making. Typos are fine.' },
    { site: 'public', page: 'home', sel: '.today-line', title: 'Open or closed', text: 'Straight from IDeATe’s own calendar, including breaks and due-back days.' },
    { site: 'public', page: 'item', sel: '.pdp-head', also: ['.pdp-top'], title: 'Every item has a page', text: 'A photo of the real thing, what it’s good for, and how to use it.' },
    { site: 'public', page: 'item', act: function () { codeOpen(false)(); press('.pdp-seg button', /3D/); }, sel: '#where', title: 'Where it lives', text: 'The same room as the model, in 3D. The flashing shelf is its home. Drag to spin it.' },
    { site: 'public', page: 'item', act: codeOpen(false), sel: { phone: '.pdp-card', wide: '#avail, .pdp-card' }, title: 'Is it in?', text: 'How many are on the shelf right now, live from the library catalog.' },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-card .item-code, .item-code', title: 'Website to console', text: 'Go ahead: hold this code up to the console’s scanner. The real shelf lights up on the model. Tap the code to make it bigger.' },
    { site: 'public', page: 'item', act: codeOpen(true), sel: '.pdp-card .pdp-card-remind, .pdp-card-remind, .pdp-card .reminder-top', title: 'Never miss a due date', text: function () { return 'A calendar reminder in one tap: ' + dueText(); } },
    { site: 'public', page: 'item', act: codeOpen(false), sel: '.pdp-section-title', also: ['.pdp-guides > .guide-section'], title: 'How to use it', text: 'What to grab first, the first steps, tips, and the maker’s manual when there is one.' },
    { site: 'public', page: 'item', sel: byHeading(/^Often used with/, '.side-block'), title: 'Often used with', text: 'What people usually borrow alongside it.' },
    { site: 'public', page: 'item', sel: '.pdp-more .side-block:has(.problem-form)', title: 'Something off?', text: 'Students report broken or missing parts here. It lands on the staff repair list.' },
    { site: 'public', page: 'out', sel: '.avail-alts', title: 'All checked out?', text: 'When everything of an item is out, its page suggests similar things that are in right now.' },
    { site: 'public', page: 'item', img: 'tour-img/console-put-away.jpg', act: codeOpen(false), title: 'At the console: putting things away', text: 'Try it: grab three things off the shelves and scan them at the console, one after another. Each one’s shelf lights up in its own color, listed on the screen. Back turns the lights off.' },
    { site: 'public', page: 'kit', sel: { phone: '.kit-follow', wide: '.kit-map, .kit-side' }, title: 'Project bundles', text: 'Everything a project needs, like an interview or a short film, with where each piece lives.' },
    { site: 'public', page: 'kit', sel: '.kit-light', title: 'Light a whole bundle', text: 'Show the code for the console and hold it to the scanner.' },
    { site: 'public', page: 'kit', img: 'tour-img/console-bundle.jpg', title: 'At the console: every piece lit', text: 'Every piece lights up at once, each in its own color. Up and Down pick one and its shelf blinks.' },
    { site: 'public', page: '#room', act: roomWhole, sel: busyUnit, wait: true, title: 'The map', text: function () { return 'The whole room, the way it really is. Try it: tap ' + unitName() + ' to walk over to it.'; } },
    { site: 'public', page: '#room', act: openBusy, sel: busyRow, wait: true, title: 'Shelf by shelf', text: 'That unit from the side: the top shelf at the top, shelf 1 at the bottom. Tap the lit-up shelf to zoom in on it.' },
    { site: 'public', page: '#room', act: pickBusy, sel: '#shelf-zoom .shelf-zoom', title: 'Up close', text: 'A picture of everything on that shelf. Tap any of them to open its page.' },
    { site: 'public', page: '#room', act: pickBusy, sel: '#room-3d:not([hidden])', title: 'Right in front of it', text: 'The 3D room zoomed in on that shelf and lit it up, just like the real one. Drag to look around, or tap another shelf in the room. Whole room steps back out.' },
    { site: 'public', page: 'home', img: 'tour-img/console-staff-mode.jpg', title: 'At the console: staff mode', text: 'Press Down past the last picture, then Select, and type the staff PIN. The first screen is the Staff page code: scan it with your phone and the staff page opens, signed in.' },
    { site: 'staff', sel: '#connect:not([hidden]), #signed:not([hidden])', title: 'The staff page', text: 'Signed in from the console’s code, or with the manager passcode. Your name goes next to every change you make.' },
    { site: 'staff', sel: '.staff-tasks', title: 'What staff do here', text: 'Move, add or edit items, audit shelves, and keep the console in step. Demo mode lets anyone practise without saving.' },
    { site: 'staff', act: task('move'), sel: '#move-kinds', title: 'Move something', text: 'Pick what’s moving and tap where it goes on the map. Or Put away a pile: scan a shelf label, then each sticker going there.' },
    { site: 'staff', img: 'tour-img/console-move.jpg', title: 'At the console: move it there too', text: 'Open the item, press Down, type the PIN, and pick the new unit and shelf. Green is where it is, blue where it’s going. Select saves.' },
    { site: 'staff', act: task('sync'), sel: '#tool-sync', title: 'Keep them in step', text: 'Changes made on the website wait for the console: show this code at the scanner and it catches up. A number by the title says how many are waiting.' },
    { site: 'staff', img: 'tour-img/console-to-website.jpg', title: 'At the console: and the other way', text: 'Changes made on the console go to the website the same way: Send to website in staff mode shows a code. Scan it with a signed-in phone.' },
    { site: 'staff', act: task('audit'), sel: '#audit-panel .tool-note, #audit-panel', title: 'Audit with a phone', text: 'Walk a unit shelf by shelf scanning what’s there. At the end: what’s missing and what’s on the wrong shelf.' },
    { site: 'staff', act: function () { task('more')(); var b = document.querySelector('#task-more [data-tab="lights"]'); if (b) b.click(); var d = document.getElementById('lights'); if (d && !d.open) d.open = true; }, sel: '#lights', title: 'Wake-up lights', text: 'The light show the model plays when the console wakes up. Design one here, then scan its code at the console.' },
    { site: 'staff', act: openGroup('g-records', 'repairs'), sel: '#repairs', title: 'Students talk back', text: 'Problems students report from an item’s page land on this repair list, and gear they wish Lending had lands in Gear requests.' },
    { site: 'staff', act: openGroup('g-settings', 'this-device'), sel: '#this-device', title: 'Practise first', text: 'Demo mode: everything looks real, but nothing goes to the website or the console.' },
    { site: 'staff', sel: '.loki-sprite, .loki-run', follow: true, title: 'Meet Loki!', text: 'He walks along the top of the website and lives on the console’s screen. When nobody’s around, the console naps. Pet him three times on the website and he plays fetch!' },
    { site: 'staff', act: task('move'), title: 'That’s the Room Locator', text: 'The manuals under Manuals have every step. Start this showcase again from the staff page anytime.' }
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
  // the map stops: the unit with the most things in it, then its fullest shelf
  function busyUnit() {
    var c = {}; (typeof K !== 'undefined' ? K : []).forEach(function (k) { var u = k.u === 'DOO' ? 'UND' : k.u; c[u] = (c[u] || 0) + 1; });
    var best = null, bn = -1; document.querySelectorAll('.room-unit-pick').forEach(function (b) { var v = c[b.dataset.unit] || 0; if (v > bn && visible(b)) { bn = v; best = b; } });
    return best;
  }
  function unitName() { var b = busyUnit(); return b ? b.textContent.trim() : 'a unit'; }
  function busyRow() {
    var best = null, bn = 0; document.querySelectorAll('#room-detail .case-row').forEach(function (r) { var v = r.querySelectorAll('a').length; if (v > 5) v = 1 / v;   /* a shelf that fits on a phone screen */ if (v > bn && visible(r)) { bn = v; best = r; } });
    return best;
  }
  function roomWhole() { var w = document.querySelector('#room-detail .room-whole'); if (w) w.click(); }
  function openBusy() { var b = busyUnit(); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); var z = document.querySelector('#shelf-zoom'); if (z) z.innerHTML = ''; document.querySelectorAll('#room-detail .case-row.picked').forEach(function (r) { r.classList.remove('picked'); }); }
  function pickBusy() { if (!document.querySelector('#room-detail .case-row')) openBusy(); var r = document.querySelector('#room-detail .case-row.picked') || busyRow(); if (r && !document.querySelector('#shelf-zoom .shelf-zoom')) r.querySelector('.case-n').click(); }
  var waitH = null;   // a "try it" stop moves on by itself once they tap the lit-up part
  function unwait() { if (waitH) document.removeEventListener('click', waitH, true); waitH = null; if (box) box.classList.remove('tour-tap'); }
  var outHash;   // an item that's all checked out right now (found once, when its stop comes up); false if none is
  function findOut(done) {
    try {
      if (typeof RLAvail === 'undefined' || !RLAvail.on || typeof catalogId !== 'function') return done(false);
      var pool = (typeof K !== 'undefined' ? K : []).filter(function (k) { return k.h && catalogId(k) && !/\breserve\b/i.test(k.n); }).sort(function (a, b) { var pa = typeof photoFor === 'function' && photoFor(a) ? 0 : 1, pb = typeof photoFor === 'function' && photoFor(b) ? 0 : 1; return pa - pb; }).slice(0, 120);
      RLAvail.get(pool.map(catalogId)).then(function (m) {
        var hit = pool.find(function (k) { return RLAvail.level(m[catalogId(k)]) === 'none'; });
        done(hit ? '#i' + hit.h : false);
      }, function () { done(false); });
    } catch (e) { done(false); }
  }
  function pageHash(p) {
    if (!p) return null; if (p === 'home') return ''; if (p === 'out') return outHash || null;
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
    if (!card) return; cancelAnimationFrame(raf); unwait();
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
    unwait(); i = n; var s = steps[n];
    if (s.page === 'out' && outHash === undefined) { card.style.visibility = 'hidden'; return findOut(function (h) { outHash = h; show(n, dir); }); }
    if (s.page === 'out' && !outHash) return show(n + (dir || 1), dir || 1);   // nothing is all out right now: skip it
    var h = pageHash(s.page);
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
      if (s.wait && target) {
        var w = target; box.classList.add('tour-tap');
        waitH = function (e) { if (w.contains(e.target)) { unwait(); setTimeout(function () { if (card && i === n) show(n + 1, 1); }, 650); } };
        document.addEventListener('click', waitH, true);
      }
    }
    function go(moved) { if (s.act) try { s.act(); } catch (e) {} setTimeout(function () { waitFor(s.sel, render, s.page === 'out' ? 40 : moved || s.act ? 14 : 3); }, s.act ? 350 : 0); }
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
