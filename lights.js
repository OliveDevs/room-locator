// The light board: staff draw what the console's lights do when it wakes up, watch it play here, and send it to
// the console with one code (RL:LIGHTS). Up to 4 pictures of 81 lights, 16 colours. The console keeps it on its SD card.
(() => {
  const box = document.getElementById('lights'); if (!box) return;
  const $ = id => document.getElementById(id);
  // the same 16 colours the console has, in the same order (0 = off)
  const COLORS = ['#000000', '#ff0000', '#ff5a00', '#ffc800', '#00c800', '#00b4a0', '#0050ff', '#7800ff', '#ff2896', '#ffffff', '#ffb46e', '#64ff64', '#64c8ff', '#500000', '#003c00', '#000050'];
  const NAMES = ['Off', 'Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'White', 'Warm white', 'Light green', 'Light blue', 'Dim red', 'Dim green', 'Dim blue'];
  const SPEED_MS = { 1: 1200, 2: 700, 3: 350 };
  const N = 81, MAX = 4, HISTORY_LIMIT = 30;
  const undo = [], redo = [];
  let units = [], frames = [new Uint8Array(N)], at = 0, color = 1, speed = 2, twinkle = false, playing = null, cells = [], kind = '', view = null;

  const keep = { get() { try { return JSON.parse(localStorage.getItem('rl-lights') || 'null'); } catch (e) { return null; } },
                 set(v) { try { localStorage.setItem('rl-lights', JSON.stringify(v)); } catch (e) {} } };
  function snapshot() { return { frames: frames.map(f => Array.from(f)), speed, twinkle, at, kind }; }
  function remember() { keep.set(snapshot()); }
  function restore(v) {
    frames = v.frames.slice(0, MAX).map(f => {
      const frame = new Uint8Array(N);
      if (Array.isArray(f) || ArrayBuffer.isView(f)) f.slice(0, N).forEach((value, i) => { frame[i] = value & 15; });
      return frame;
    });
    speed = [1, 2, 3].includes(v.speed) ? v.speed : 2;
    twinkle = !!v.twinkle;
    at = Math.max(0, Math.min(Number.isInteger(v.at) ? v.at : 0, frames.length - 1));
    $('lights-speed').value = speed;
    $('lights-twinkle').checked = twinkle;
    if (typeof v.kind === 'string') kind = v.kind;
    $('lights-start').value = kind;   // the menu keeps naming the design it started from
  }
  function checkpoint(before) {
    if (JSON.stringify(before) === JSON.stringify(snapshot())) return;
    undo.push(before);
    if (undo.length > HISTORY_LIMIT) undo.shift();
    redo.length = 0;
    remember();
    show();
  }
  function edit(change) {
    if (playing) stop();
    const before = snapshot();
    change();
    checkpoint(before);
  }
  function step(from, to) {
    if (!from.length) return;
    if (playing) stop();
    to.push(snapshot());
    restore(from.pop());
    remember();
    show();
  }
  const duration = () => Math.max(4000, SPEED_MS[speed] * frames.length * 2);

  // ---- what the console will get ----
  function code() {
    const bytes = [];
    frames.forEach(f => { for (let i = 0; i < N; i += 2) bytes.push((f[i] << 4) | (i + 1 < N ? f[i + 1] : 0)); });
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let out = '', acc = 0, have = 0;
    bytes.forEach(b => { acc = (acc << 8) | b; have += 8; while (have >= 6) { have -= 6; out += A[(acc >> have) & 63]; } acc &= (1 << have) - 1; });
    if (have) out += A[(acc << (6 - have)) & 63];
    return 'RL:LIGHTS:' + frames.length + speed + (twinkle ? 1 : 0) + ':' + out;
  }
  const dim = hex => '#' + [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) >> 3).toString(16).padStart(2, '0')).join('');
  // a light on the page: off is a quiet grey so the board still reads as a board
  function paint(el, v, dipped) {
    el.style.background = v ? (dipped ? dim(COLORS[v]) : COLORS[v]) : '';
    el.classList.toggle('on', !!v);
  }

  // ---- the room in 3D, lit the way the console's lights will be ----
  function glowOf(f) {
    const m = new Map();
    units.forEach(u => { for (let n = 1; n <= u.shelves; n++) { const v = f[u.first + n - 1]; if (v) m.set(u.code + '-' + n, parseInt(COLORS[v].slice(1), 16)); } });
    return m;
  }
  const glow3d = f => { if (view) view.glow(glowOf(f)); };
  async function start3d() {
    if (view || !window.Room3D || !window.THREE) { $('lights-3d').hidden = !view; return; }
    let layout = null; try { layout = await fetch('layout.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null); } catch (e) { }
    const room = await fetch('room.json', { cache: 'no-cache' }).then(r => r.json());
    const unitBy = Object.fromEntries(units.map(u => [u.code, u]));
    view = Room3D.init($('lights-3d'), layout ? Room3D.measure(room, layout) : room, () => 0, (code, n) => {
      const u = unitBy[code]; if (!u || n < 1 || n > u.shelves) return;
      edit(() => setLight(u.first + n - 1));
    }, { idleTip: 'Drag to turn the room. Click a shelf to paint it.' });
    glow3d(frames[at]);
  }

  // ---- the board ----
  function drawBoard() {
    const board = $('lights-board'); board.innerHTML = ''; cells = new Array(N).fill(null);
    units.filter(u => u.shelves > 0).sort((a, b) => a.first - b.first).forEach(u => {
      const col = document.createElement('div'); col.className = 'lights-unit';
      const stack = document.createElement('div'); stack.className = 'lights-stack';
      for (let s = 0; s < u.shelves; s++) {
        const i = u.first + s; if (i >= N) break;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'lights-cell'; b.dataset.i = i;
        b.dataset.where = u.name + ', shelf ' + (s + 1);
        stack.appendChild(b); cells[i] = b;
      }
      const name = document.createElement('button'); name.type = 'button'; name.className = 'lights-name'; name.textContent = u.code; name.title = 'Colour all of ' + u.name;
      name.setAttribute('aria-label', 'Colour all of ' + u.name);
      name.addEventListener('click', () => edit(() => frames[at].fill(color, u.first, u.first + u.shelves)));
      col.appendChild(stack); col.appendChild(name); board.appendChild(col);
    });
    show();
  }
  function show() {
    cells.forEach((el, i) => { if (!el) return; const v = frames[at][i]; paint(el, v, false); el.setAttribute('aria-label', el.dataset.where + ': ' + NAMES[v]); el.title = el.dataset.where; });
    drawTabs();
    $('lights-undo').disabled = !undo.length;
    $('lights-redo').disabled = !redo.length;
    const lit = frames[at].filter(Boolean).length;
    $('lights-summary').textContent = 'Frame ' + (at + 1) + ' of ' + frames.length + ' · ' + lit + ' of ' + N + ' lights on · ' + (duration() / 1000) + ' s total';
    $('lights-code').hidden = true;
    glow3d(frames[at]);
  }
  function setLight(i) { if (i == null || isNaN(i) || frames[at][i] === color) return; frames[at][i] = color; paint(cells[i], color, false); cells[i].setAttribute('aria-label', cells[i].dataset.where + ': ' + NAMES[color]); $('lights-code').hidden = true; glow3d(frames[at]); }
  function wireBoard() {
    const board = $('lights-board');
    let stroke = null;
    const hit = event => {
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('.lights-cell');
      return cell && board.contains(cell) ? Number(cell.dataset.i) : null;
    };
    board.addEventListener('pointerdown', event => {
      const i = hit(event);
      if (i === null || stroke || !event.isPrimary || event.button !== 0) return;
      if (playing) stop();
      stroke = { id: event.pointerId, before: snapshot() };
      event.target.focus({ preventScroll: true });
      setLight(i);
      event.preventDefault();
    });
    window.addEventListener('pointermove', event => {
      if (stroke?.id === event.pointerId) setLight(hit(event));
    });
    const finish = event => {
      if (stroke?.id !== event.pointerId) return;
      const { before } = stroke;
      stroke = null;
      checkpoint(before);
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    board.addEventListener('click', event => {
      if (event.detail === 0 && event.target.classList.contains('lights-cell')) {
        edit(() => setLight(Number(event.target.dataset.i)));
      }
    });
  }

  // ---- colours, pictures, settings ----
  function drawPalette() {
    const p = $('lights-palette'); p.innerHTML = '';
    COLORS.forEach((c, v) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lights-swatch' + (v === color ? ' picked' : '') + (v ? '' : ' off');
      if (v) b.style.background = c; else b.textContent = 'Off'; b.title = NAMES[v]; b.setAttribute('aria-label', NAMES[v]); b.setAttribute('aria-pressed', v === color);
      b.addEventListener('click', () => { color = v; drawPalette(); p.children[v].focus(); });
      p.appendChild(b);
    });
    $('lights-picked').textContent = NAMES[color] + (color ? '' : ' (erase)');
  }
  function drawTabs() {
    const t = $('lights-pictures'); t.innerHTML = '';
    frames.forEach((f, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lights-tab' + (i === at ? ' picked' : ''); b.textContent = 'Frame ' + (i + 1); b.setAttribute('aria-pressed', i === at);
      b.addEventListener('click', () => { if (playing) stop(); at = i; show(); remember(); t.children[i].focus(); });
      t.appendChild(b);
    });
    $('lights-add').disabled = frames.length >= MAX; $('lights-drop').disabled = frames.length < 2;
    $('lights-speed-row').hidden = frames.length < 2;
  }
  function starters(kind) {
    const live = units.filter(u => u.shelves > 0).sort((a, b) => a.first - b.first);
    const make = fn => { const f = new Uint8Array(N); live.forEach((u, ui) => { for (let s = 0; s < u.shelves; s++) if (u.first + s < N) f[u.first + s] = fn(u.first + s, ui, s); }); return f; };
    if (kind === 'cmu-wave') {
      // sweeps across the map from left to right like the console's usual wave: each frame lights one quarter of the room
      const mid = u => u.rect ? (u.rect[0] + u.rect[2]) / 2 : u.first;
      const xs = live.map(mid), lo = Math.min(...xs), span = Math.max(...xs) - lo || 1;
      const band = u => Math.min(3, Math.floor((mid(u) - lo) / span * 4));
      return {
        frames: [0, 1, 2, 3].map(step => make((i, unit, shelf) => band(live[unit]) === step ? (shelf % 3 === 0 ? 10 : 1) : 13)),
        speed: 2, twinkle: false
      };
    }
    if (kind === 'christmas') return { frames: [make(i => i % 5 === 4 ? 9 : i % 2 ? 4 : 1), make(i => i % 5 === 4 ? 9 : i % 2 ? 1 : 4)], speed: 2, twinkle: true };
    if (kind === 'halloween') return { frames: [make((i, u) => u % 2 ? 7 : 2), make((i, u) => u % 2 ? 2 : 7)], speed: 2, twinkle: false };
    if (kind === 'cmu') return { frames: [make((i, u) => u % 2 ? 9 : 1), make((i, u) => u % 2 ? 1 : 9)], speed: 1, twinkle: false };
    if (kind === 'winter') return { frames: [make(i => [6, 12, 9][i % 3])], speed: 2, twinkle: true };
    if (kind === 'rainbow') { const r = [1, 2, 3, 4, 5, 6, 7, 8]; return { frames: [0, 2, 4, 6].map(k => make((i, u) => r[(u + k) % 8])), speed: 3, twinkle: false }; }
    return { frames: [new Uint8Array(N)], speed: 2, twinkle: false };
  }

  // ---- play it here the way the console will ----
  function stop() { if (playing) { clearInterval(playing); playing = null; } $('lights-play').textContent = 'Preview show'; show(); }
  function play() {
    if (playing) { stop(); return; }
    const each = SPEED_MS[speed], whole = duration(), began = performance.now();
    $('lights-play').textContent = 'Stop preview';
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shown3d = null;
    playing = setInterval(() => {
      const t = performance.now() - began; if (t >= whole) { stop(); return; }
      const f = frames[Math.floor(t / each) % frames.length], beat = Math.floor(t / 160) & 255;
      cells.forEach((el, i) => { if (el) paint(el, f[i], twinkle && !still && f[i] && ((i * 7 + beat * 13) & 255) % 5 === 0); });
      if (f !== shown3d) { shown3d = f; glow3d(f); }
    }, 40);
  }

  function showCode(text, note) {
    if (playing) stop();
    const target = $('lights-qr');
    target.replaceChildren();
    delete target.dataset.code;
    try {
      const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
      target.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
      target.dataset.code = text;
    } catch {
      note = 'The QR code could not load. Check your connection and reload the page. Your draft is saved here.';
    }
    $('lights-code-note').textContent = note;
    $('lights-code').hidden = false;
    $('lights-code').scrollIntoView({ block: 'nearest' });
  }

  function wire() {
    wireBoard();
    $('lights-add').addEventListener('click', () => edit(() => {
      if (frames.length >= MAX) return;
      frames.splice(at + 1, 0, new Uint8Array(frames[at]));
      at++;
    }));
    $('lights-drop').addEventListener('click', () => edit(() => {
      if (frames.length < 2) return;
      frames.splice(at, 1);
      at = Math.min(at, frames.length - 1);
    }));
    $('lights-undo').addEventListener('click', () => step(undo, redo));
    $('lights-redo').addEventListener('click', () => step(redo, undo));
    $('lights-fill').addEventListener('click', () => edit(() => frames[at].fill(color)));
    $('lights-speed').addEventListener('change', e => edit(() => { speed = +e.target.value; }));
    $('lights-twinkle').addEventListener('change', e => edit(() => { twinkle = e.target.checked; }));
    $('lights-start').addEventListener('change', e => {
      const picked = e.target.value;   // the design stays named in the menu after picking it, and after a reload
      if (picked) edit(() => restore({ ...starters(picked), kind: picked }));
    });
    $('lights-play').addEventListener('click', play);
    $('lights-make').addEventListener('click', () => {
      if (!frames.some(f => f.some(v => v))) {
        $('lights-code-note').textContent = 'Paint at least one light before making a code.';
        $('lights-qr').replaceChildren();
        delete $('lights-qr').dataset.code;
        $('lights-code').hidden = false;
        return;
      }
      showCode(code(), 'Hold this up to the scanner on the side of the console and type the staff PIN if it asks. The console says “Saved” and plays your design each time it wakes up.');
    });
    $('lights-usual').addEventListener('click', () => showCode('RL:LIGHTS:0', 'Scan this at the console to go back to the usual wave of light. Your drawing stays here on this device.'));
  }

  async function start() {
    $('lights-status').textContent = 'Loading the shelf lights…';
    try {
      const response = await fetch('room.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Room map unavailable');
      units = (await response.json()).units || [];
      const indices = units.filter(unit => unit.shelves > 0).flatMap(unit =>
        Array.from({ length: unit.shelves }, (_, index) => unit.first + index)
      );
      if (indices.length !== N || new Set(indices).size !== N ||
          indices.some(i => !Number.isInteger(i) || i < 0 || i >= N)) {
        throw new Error('The room map does not match the console’s 81 lights');
      }
    } catch {
      $('lights-status').textContent = 'Could not load the 81-light layout. Close and reopen this section to retry.';
      return false;
    }
    const draft = keep.get();
    if (draft && Array.isArray(draft.frames) && draft.frames.length) restore(draft);
    drawPalette(); drawBoard(); wire();
    $('lights-status').hidden = true;
    $('lights-editor').hidden = false;
    start3d().catch(() => { $('lights-3d').hidden = true; });
    return true;
  }

  let starting = false, started = false;
  box.addEventListener('toggle', async () => {
    if (!box.open && playing) stop();
    if (!box.open || started || starting) return;
    starting = true;
    started = await start();
    starting = false;
  });
})();
