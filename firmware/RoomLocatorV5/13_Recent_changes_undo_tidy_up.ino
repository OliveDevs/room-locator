// 13 Recent changes undo tidy up
// Recent changes, Undo and Start over, the tidy-up that keeps the change list from filling
// the card, and the QR pages that send changes to the website.

// ============================== Recent changes, Undo, and the website QR pages ==============================
// every change is one line of MOVES.TSV (see the top). Recent changes lists them newest first; Undo takes the last line back.
long lastLine(long* before) {                    // where the last line of MOVES.TSV starts (-1 = empty); *before = the one before it
  File f = cardOpen("MOVES.TSV"); long pos = 0, next, last = -1; *before = -1;
  while (f && (next = readLine(f, pos)) >= 0) { if (field[0][0]) { *before = last; last = pos; } pos = next; }
  if (f) f.close();
  return last;
}
void loadRecent() {                              // newest first, after the Undo row
  rowCount = 0;
  long before, last = lastLine(&before);
  if (last >= 0) row[rowCount++] = ROW_UNDO;
  File f = cardOpen("MOVES.TSV"); long pos = 0, next; byte n = 0;
  long ring[MAX_ROWS - 1];
  while (f && (next = readLine(f, pos)) >= 0) { if (field[0][0]) { ring[n % (MAX_ROWS - 1)] = pos; n++; } pos = next; }
  if (f) f.close();
  byte have = n < MAX_ROWS - 1 ? n : MAX_ROWS - 1;
  for (byte i = 0; i < have; i++) row[rowCount++] = ring[(n - 1 - i) % (MAX_ROWS - 1)];
}
void describeChange(long pos, char* top, byte topSize, char* under, byte underSize) {   // one MOVES.TSV line in plain words
  File f = cardOpen("MOVES.TSV"); readLine(f, pos); f.close();
  char t = field[0][1] ? 'I' : toupper(field[0][0]);
  int u1 = findUnit(field[1]);
  const char* n1 = u1 >= 0 ? unitName[u1] : field[1];
  under[0] = '\0';
  if (t == 'B') { snprintf_P(top, topSize, atoi(field[3]) ? PSTR("Board put in: %s, groove %s") : PSTR("Board taken out: %s, groove %s"), n1, field[2]); if (field[4][0]) strcpy_P(under, PSTR("its things went to the shelf below")); }
  else if (t == 'A') { snprintf_P(top, topSize, PSTR("Added: %s"), field[3]); int u = findUnit(field[4]); snprintf_P(under, underSize, PSTR("%s, shelf %s"), u >= 0 ? unitName[u] : field[4], field[5]); }
  else if (t == 'C') {
    char n[4]; copyText(n, field[2], sizeof(n));
    long k = findNameCode(strtoul(field[1], NULL, 16));
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    if (atoi(n) == 0) strcpy_P(under, PSTR("taken out of Lending")); else snprintf_P(under, underSize, PSTR("Lending now has %s"), n);
  }
  else if (t == 'N') {
    bool lost = atoi(field[2]) != 0; long k = field[1][0] == '*' ? -2 : findNameCode(strtoul(field[1], NULL, 16));
    if (k == -2) { strcpy_P(top, PSTR("Not-found list")); strcpy_P(under, PSTR("cleared from the website")); return; }
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    strcpy_P(under, lost ? PSTR("not found in the audit") : PSTR("found again"));
  }
  else if (t == 'U') { int u2 = findUnit(field[2]); snprintf_P(top, topSize, PSTR("%s and %s traded places"), n1, u2 >= 0 ? unitName[u2] : field[2]); }
  else if (t == 'S' || t == 'X') {
    char a[24], b[24]; int u2 = findUnit(field[4]);
    snprintf_P(a, sizeof(a), PSTR("%s %s"), n1, field[2]); snprintf_P(b, sizeof(b), PSTR("%s %s"), u2 >= 0 ? unitName[u2] : field[4], field[5]);
    snprintf_P(top, topSize, t == 'X' ? PSTR("Shelves swapped: %s, %s") : PSTR("Shelf moved: %s to %s"), a, b);
  } else {
    char where[28]; int u = findUnit(field[1]);
    if (u >= 0 && unitCount[u]) snprintf_P(where, sizeof(where), PSTR("%s, shelf %s"), unitName[u], field[2]); else copyText(where, u >= 0 ? unitName[u] : field[1], sizeof(where));
    long k = findNameCode(strtoul(field[0], NULL, 16));
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    snprintf_P(under, underSize, PSTR("moved to %s"), where);
  }
}
bool copyFile(const char* from, const char* to, long upTo) {     // the first upTo bytes of one file into another (Arduino SD has no rename)
  File a = cardOpen(from); cardRemove(to); File b = cardOpen(to, FILE_WRITE);
  if (!a || !b) { if (a) a.close(); if (b) b.close(); return false; }
  byte buf[64];                                                   // 64 letters at a time: a whole item list copies in seconds, not minutes
  for (long i = 0; i < upTo; ) { int want = upTo - i < (long)sizeof(buf) ? (int)(upTo - i) : (int)sizeof(buf); int got = a.read(buf, want); if (got <= 0) break; if (b.write(buf, got) != (size_t)got) { a.close(); b.close(); return false; } i += got; }
  a.close(); b.close(); return true;
}
// ---------- Tidy-up (v5.51): the console makes room in its change list by itself
// The console keeps at most MAX_MOVES changes in memory. When the list is nearly full (TIDY_AT) and the website has
// every change (it answered RL:GOT for all of MOVES.TSV), the console folds the changes into its own files:
// KINDS.TSV gets every thing's new shelf and count, UNITS.TSV the units that traded places, CODES.TSV and TYPES.TSV
// the new places of the lines in KINDS.TSV. MOVES.TSV starts empty again. From then on Start over goes back to this
// point (the "last tidy-up"), and the website code says so (the tidy-up number), so the website moves its own starting
// point at the same moment. Things still on an audit's not-found list are kept in NFOUND.TSV.
// A line of KINDS.TSV keeps its length when it gets shorter (spaces at the end), so the lines after it do not move;
// only lines that grow push the rest along. Each shift is noted in BRK.TMP (8 bytes: where, and by how much in all),
// and CODES.TSV and TYPES.TSV look their places up there (a binary search on the card, so any number of shifts works).
// Every new file is written first (*.NEW), then TIDY.GO is written, then they are copied over the old ones. A power
// cut in the middle: at start-up TIDY.GO is still there and the copying is done again.
int tidyEpoch = 0; long tidyBaseEnd = -1;        // how many tidy-ups so far; where KINDS.TSV ended at the last one (-1 = never)
void loadTidy() {
  tidyEpoch = 0; tidyBaseEnd = -1;
  File f = cardOpen("TIDY.TSV"); if (!f) return;
  if (readLine(f, 0) >= 0) { tidyEpoch = atoi(field[0]); tidyBaseEnd = atol(field[1]); }
  f.close();
}
bool writeText(File& f, const char* s) { size_t n = strlen(s); return f.write((const uint8_t*)s, n) == n; }
// where a line that started at old position pos starts now: pos plus the last shift noted at or before it
void putLong(byte* b, long v) { for (byte i = 0; i < 4; i++) b[i] = (v >> (8 * i)) & 255; }
long getLong(const byte* b) { long v = 0; for (byte i = 0; i < 4; i++) v |= (long)b[i] << (8 * i); return v; }
long movedPos(File& brk, long pos) {
  long lo = 0, hi = (long)(brk.size() / 8) - 1, by = 0; byte r[8];
  while (lo <= hi) { long mid = (lo + hi) / 2; brk.seek(mid * 8); brk.read(r, 8); if (getLong(r) <= pos) { by = getLong(r + 4); lo = mid + 1; } else hi = mid - 1; }
  return pos + by;
}
// the not-found marks still open after the marks in MOVES.TSV: kept in NFOUND.TSV, one 6-letter code a line
bool stillNotFound(const char* code, long after) {  // no later N line in MOVES.TSV for this code
  File m = cardOpen("MOVES.TSV"); long pos = after, next; bool later = false;
  while (m && (next = readLine(m, pos)) >= 0 && !later) { if (field[0][0] == 'N' && !field[0][1] && (field[1][0] == '*' || strcasecmp(field[1], code) == 0)) later = true; pos = next; }
  if (m) m.close(); return !later;
}
bool writeNotFound() {
  cardRemove("NFOUND.NEW"); File o = cardOpen("NFOUND.NEW", FILE_WRITE); if (!o) return false;
  char code[8];
  File n = cardOpen("NFOUND.TSV"); long pos = 0, next;            // the ones kept from before, unless a mark since says otherwise
  while (n && (next = readLine(n, pos)) >= 0) { copyText(code, field[0], sizeof(code)); long here = next; n.close(); if (code[0] && stillNotFound(code, 0)) { o.write((const uint8_t*)code, strlen(code)); o.write((byte)'\n'); } n = cardOpen("NFOUND.TSV"); pos = here; }
  if (n) n.close();
  File m = cardOpen("MOVES.TSV"); pos = 0;                         // the marks in MOVES.TSV that are the last one for their thing
  while (m && (next = readLine(m, pos)) >= 0) {
    if (field[0][0] == 'N' && !field[0][1] && field[2][0] == '1') { copyText(code, field[1], sizeof(code)); m.close(); if (stillNotFound(code, next)) { o.write((const uint8_t*)code, strlen(code)); o.write((byte)'\n'); } m = cardOpen("MOVES.TSV"); }
    pos = next;
  }
  if (m) m.close(); o.close(); return true;
}
bool inNotFoundFile(const char* code) {
  File n = cardOpen("NFOUND.TSV"); long pos = 0, next; bool in = false;
  while (n && !in && (next = readLine(n, pos)) >= 0) { if (strcasecmp(field[0], code) == 0) in = true; pos = next; }
  if (n) n.close(); return in;
}
bool copyOver(const char* from, const char* to) { File a = cardOpen(from); long n = a ? (long)a.size() : -1; if (a) a.close(); return n >= 0 && copyFile(from, to, n); }
void finishTidy() {                              // TIDY.GO is there: the new files are complete. Put them in place
  File g = cardOpen("TIDY.GO"); if (!g) return;
  int epoch = 0; long end = -1; if (readLine(g, 0) >= 0) { epoch = atoi(field[0]); end = atol(field[1]); } g.close();
  kindsFile.close();
  copyOver("KINDS.NEW", "KINDS.TSV"); copyOver("CODES.NEW", "CODES.TSV"); copyOver("TYPES.NEW", "TYPES.TSV"); copyOver("UNITS.NEW", "UNITS.TSV");
  copyOver("BOARDS.TSV", "BASEBRD.TSV"); copyOver("NFOUND.NEW", "NFOUND.TSV");
  cardRemove("MOVES.TSV");
  cardRemove("TIDY.TSV"); File t = cardOpen("TIDY.TSV", FILE_WRITE); if (t) { char buf[24]; snprintf_P(buf, sizeof(buf), PSTR("%d\t%ld"), epoch, end); t.println(buf); t.close(); }
  webSentBytes = 0; webExtra = false; webShown = false; syncTag = -1; saveSent();       // the website has all of it: nothing to send
  cardRemove("KINDS.NEW"); cardRemove("CODES.NEW"); cardRemove("TYPES.NEW"); cardRemove("UNITS.NEW"); cardRemove("NFOUND.NEW"); cardRemove("BRK.TMP");
  cardRemove("TIDY.GO");
  kindsFile = cardOpen("KINDS.TSV");
  loadTidy(); loadUnits(); loadBoards(); loadMoves(); findAddedFrom();
}
// Returns 0 when it tidied up, or why not: 1 the website does not have everything yet, 3 the card would not write
byte tidyUp() {
  if (webDirty || webExtra) return 1;
  header("Making room", NULL);
  textF(18, 90, F("The website has every change, so the console is"), WHITE, SMALL);
  textF(18, 114, F("folding them into its own item list. Please do"), WHITE, SMALL);
  textF(18, 138, F("not turn it off: this takes about a minute."), WHITE, SMALL);
  cardRemove("KINDS.NEW"); cardRemove("BRK.TMP");
  File out = cardOpen("KINDS.NEW", FILE_WRITE), brk = cardOpen("BRK.TMP", FILE_WRITE);
  if (!out || !brk) { if (out) out.close(); if (brk) brk.close(); return 3; }
  long pos = 0, next, by = 0, written = 0; bool ok = true;
  while (ok && (next = readLine(kindsFile, pos)) >= 0) {             // each line with its changes played in (readLine does that)
    long oldBody = next - pos - 1;                                  // (the line and its \n; KINDS.TSV has no \r)
    byte n = 8; while (n > 6 && !field[n - 1][0]) n--;              // leave empty fields off the end
    long len = 0;
    for (byte i = 0; i < n && ok; i++) { if (i) ok = out.write((byte)'\t') == 1; ok = ok && writeText(out, field[i]); len += (i ? 1 : 0) + strlen(field[i]); }
    for (; len < oldBody && ok; len++) ok = out.write((byte)' ') == 1;   // shorter: pad, so nothing after it moves
    ok = ok && out.write((byte)'\n') == 1; written += len + 1;
    if (len > oldBody) { by += len - oldBody; byte r[8]; putLong(r, next); putLong(r + 4, by); ok = ok && brk.write(r, 8) == 8; }
    pos = next;
  }
  out.close(); brk.close();
  if (!ok) return 3;
  brk = cardOpen("BRK.TMP"); if (!brk) return 3;
  cardRemove("CODES.NEW"); out = cardOpen("CODES.NEW", FILE_WRITE); File in = cardOpen("CODES.TSV"); pos = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) { if (field[0][0]) { char b2[60]; snprintf_P(b2, sizeof(b2), PSTR("%s\t%ld"), field[0], movedPos(brk, atol(field[1]))); ok = writeText(out, b2) && out.write((byte)'\n') == 1; } pos = next; }
  if (in) in.close(); if (out) out.close(); else ok = false;
  cardRemove("TYPES.NEW"); out = cardOpen("TYPES.NEW", FILE_WRITE); in = cardOpen("TYPES.TSV"); pos = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) { if (field[1][0]) { char b2[80]; snprintf_P(b2, sizeof(b2), PSTR("%s\t%s\t%s\t%ld"), field[0], field[1], field[2], movedPos(brk, atol(field[3]))); ok = writeText(out, b2) && out.write((byte)'\n') == 1; } pos = next; }
  if (in) in.close(); if (out) out.close(); else ok = false;
  cardRemove("UNITS.NEW"); out = cardOpen("UNITS.NEW", FILE_WRITE); in = cardOpen("UNITS.TSV"); pos = 0; byte u = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) {        // each unit's line, with the code and name now at that spot
    if (field[0][0] && u < unitTotal) { ok = writeText(out, unitCode[u]) && out.write((byte)'\t') == 1 && writeText(out, unitName[u]); for (byte i = 2; i < 8 && field[i][0] && ok; i++) ok = out.write((byte)'\t') == 1 && writeText(out, field[i]); ok = ok && out.write((byte)'\n') == 1; u++; }
    pos = next;
  }
  if (in) in.close(); if (out) out.close(); else ok = false;
  brk.close();
  ok = ok && writeNotFound();
  if (!ok) return 3;                                               // nothing was replaced: everything stays as it was
  File g = cardOpen("TIDY.GO", FILE_WRITE);
  if (!g) return 3;
  { char b2[24]; snprintf_P(b2, sizeof(b2), PSTR("%d\t%ld"), tidyEpoch + 1, written); g.println(b2); g.close(); }
  finishTidy();
  return 0;
}

void reloadData() { loadUnits(); loadBoards(); loadMoves(); }   // after an undo: everything as if the console had just started
bool cutBytes(const char* name, long from, long to) {            // takes the letters from..to out of a file (through a spare file: the card cannot cut)
  File a = cardOpen(name); cardRemove("CUT.TMP"); File b = cardOpen("CUT.TMP", FILE_WRITE);
  if (!a || !b) { if (a) a.close(); if (b) b.close(); return false; }
  long size = a.size();
  for (long i = 0; i < size; i++) { byte c = a.read(); if (i < from || i >= to) b.write(c); }
  a.close(); b.close();
  bool ok = to - from >= size ? cardRemove(name) : copyFile("CUT.TMP", name, size - (to - from));
  cardRemove("CUT.TMP");
  return ok;
}
void couldNot(const __FlashStringHelper* why) { header("Can't undo this one", NULL); textF(18, 90, why, WHITE, SMALL); footer(F("Back")); }
// takes back ANY change on the list, not only the newest: its line leaves MOVES.TSV and everything is worked out again
// from the lines that are left, exactly as after a restart.
void undoLine(long at) {
  undoArmed = -2;
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  File f = cardOpen("MOVES.TSV"); long pos = 0, next, before = -1, end = -1; char t = 0; char unit[5] = ""; byte groove = 0; bool was = false, withS = false, newer = false;
  while (f && (next = readLine(f, pos)) >= 0) {
    char lt = field[0][1] ? 'I' : toupper(field[0][0]);
    if (pos == at) { t = lt; end = next; copyText(unit, field[1], sizeof(unit)); groove = atoi(field[2]); was = atoi(field[3]); withS = field[4][0]; }
    else if (end < 0) before = pos;
    else if (t == 'B' && lt == 'B' && strcasecmp(field[1], unit) == 0 && atoi(field[2]) == groove) newer = true;   // the same board was changed again later
    pos = next;
  }
  if (f) f.close();
  if (end < 0) { loadRecent(); cursor = 0; draw(); return; }                   // not there any more
  if (t == 'A') { couldNot(F("A new item stays until the laptop removes it.")); return; }
  if (t == 'B' && newer) { couldNot(F("This board was changed again later. Undo that one first.")); return; }
  long from = at;
  if (t == 'B') {
    int u = findUnit(unit);
    if (u >= 0) { if (was) unitBoards[u] &= ~(1 << (groove - 1)); else unitBoards[u] |= (1 << (groove - 1)); saveBoards(); }
    if (withS && before >= 0) from = before;                       // the things that dropped down with the board go back up too
  }
  if (!cutBytes("MOVES.TSV", from, end)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  sentCut(from, end);
  staffUntil = millis() + STAFF_MS;
  reloadData(); loadRecent(); cursor = 0; justChanged = true; doneNote = 3; draw(); lightsOff();
}
// "Start over": back to the files the laptop last sent. Every change goes, every board is back in, and items added at
// the console (the lines after the laptop's own in KINDS.TSV, and their barcodes) are taken out. The staff PIN stays.
void startOver() {
  header("Starting over", NULL); textF(18, 90, F("Putting everything back. A few seconds..."), WHITE, SMALL);
  cardRemove("MOVES.TSV"); sentCleared();
  loadUnits();                                                     // unit names back in their own spots, every board in
  for (byte u = 0; u < unitTotal; u++) unitBoards[u] = 0xFFFF;
  saveBoards();
  if (tidyBaseEnd >= 0) copyFile("BASEBRD.TSV", "BOARDS.TSV", 4000);   // after a tidy-up: its boards, not every board
  auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));   // an audit open now would count changes that are gone
  long keepTo = tidyBaseEnd >= 0 ? tidyBaseEnd : addedFrom;        // items added since then go
  if (keepTo > 0 && (long)kindsFile.size() > keepTo) {
    long size = kindsFile.size(); long addedFrom = keepTo;
    kindsFile.close(); cutBytes("KINDS.TSV", addedFrom, size); kindsFile = cardOpen("KINDS.TSV");
    File c = cardOpen("CODES.TSV"); cardRemove("CUT.TMP"); File o = cardOpen("CUT.TMP", FILE_WRITE); long pos = 0, next, kept = 0;
    while (c && o && (next = readLine(c, pos)) >= 0) {             // keep only the barcodes of items that are still there
      if (atol(field[1]) < addedFrom) { c.seek(pos); for (long i = pos; i < next; i++) { o.write((byte)c.read()); kept++; } }
      pos = next;
    }
    if (c) c.close(); if (o) o.close();
    copyFile("CUT.TMP", "CODES.TSV", kept); cardRemove("CUT.TMP");
  }
  loadBoards(); loadMoves(); findAddedFrom();
  clearPutAway(); homeCursor = 0; goHome();
  go(SYNC); syncPage = 0; syncPages = 1; draw();                   // the code that puts the website back too
  char msg[64]; strcpy_P(msg, PSTR("Console is back to the ")); if (tidyEpoch) strcat_P(msg, PSTR("last tidy-up")); else strcat_P(msg, BACKUP_NAME); strcat_P(msg, PSTR(".  Back = Home"));
  tft.fillRect(0, 294, 480, 26, PANEL); text(14, 312, msg, ACCENT, SMALL);
}
void undoLast() {                                // takes the last change back
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  long before, last = lastLine(&before);
  if (last < 0) return;
  File f = cardOpen("MOVES.TSV"); readLine(f, last); f.close();
  char t = field[0][1] ? 'I' : toupper(field[0][0]);
  if (t == 'A') { header("Can't undo adding", NULL); textF(18, 90, F("A new item stays until the laptop removes it."), WHITE, SMALL); textF(18, 114, F("Move it, or ask the laptop to take it out."), DIM, SMALL); footer(F("Back")); return; }
  long cut = last;
  if (t == 'B') {
    int u = findUnit(field[1]); byte n = atoi(field[2]); bool was = atoi(field[3]), withS = field[4][0];
    if (u >= 0) { if (was) unitBoards[u] &= ~(1 << (n - 1)); else unitBoards[u] |= (1 << (n - 1)); saveBoards(); }
    if (withS && before >= 0) cut = before;                        // the things that dropped down go back up too
  }
  bool ok = cut == 0 ? cardRemove("MOVES.TSV") : (copyFile("MOVES.TSV", "MOVES.TMP", cut) && copyFile("MOVES.TMP", "MOVES.TSV", cut));
  cardRemove("MOVES.TMP");
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  sentCut(cut, 2147483647L);
  staffUntil = millis() + STAFF_MS;
  reloadData(); loadRecent(); cursor = 0; justChanged = true; doneNote = 3; draw(); lightsOff();
}
// ---- the website QR pages: the change list (MOVES.TSV), a few lines per QR.
// Each QR is a web address: the staff page, then # and one page of changes. A phone's own camera opens it and the
// staff page reads the changes straight out of the address, so nobody has to open the site first and scan from inside it.
// Only letters, digits, - and . are safe everywhere in an address, so: tab is written ~, end of line is written !,
// and anything else (a space in an item's name) as % and its two-digit code, like %20.
const byte SYNC_BYTES = 76;                    // letters of the change list per QR page, counted the way they are written in the address
bool syncPlain(char c) { return isalnum(c) || c == '-' || c == '.'; }
int syncLen(File& f, long pos, long next) {      // how long the line from pos to next gets in the address
  int n = 0; f.seek(pos);
  for (long i = pos; i < next; i++) { char c = f.read(); if (c == '\r') continue; n += (c == '\t' || c == '\n' || syncPlain(c)) ? 1 : 3; }
  return n;
}
byte countSyncPages() {
  File f = cardOpen("MOVES.TSV"); long pos = syncFrom(), next; int used = 0; byte pages = 1;
  while (f && (next = readLine(f, pos)) >= 0) { int len = syncLen(f, pos, next); if (used && used + len > SYNC_BYTES) { pages++; used = 0; } used += len; pos = next; }
  if (f) f.close();
  return pages;
}
// writes the address for page `page` (0 = the first) into out. Returns how many lines are in it; *first = the number of its first line, *total = all lines
bool syncNoPass = false;                         // this page is too long for its QR with the website pass in it: leave the pass out
int syncText(char* out, int size, byte page, byte pages, int* first, int* total) {
  int len = 0, lines = 0, used = 0, index = 0; byte at = 0; *first = -1; *total = 0;
  File f = cardOpen("MOVES.TSV"); const long from = syncFrom(); long pos = from, next;
  while (f && (next = readLine(f, pos)) >= 0) { (*total)++; pos = next; }
  syncTag = f ? (long)f.size() : 0;
  if (!webShown && (*total || webExtra)) { webShown = true; saveSent(); }   // from now on a phone may have it
  strcpy_P(out, STAFF_URL); len = strlen(out);
  out[len++] = '#'; out[len] = '\0';
  if (webPass[0] && !syncNoPass) len += snprintf_P(out + len, size - len, PSTR("k=%s&"), webPass);   // the website pass first, so the page can save
  len += snprintf_P(out + len, size - len, tidyEpoch ? PSTR("RLSYNC~%d~%d~%d~%ld~%ld~%d!") : PSTR("RLSYNC~%d~%d~%d~%ld~%ld!"), page + 1, pages, *total, from, syncTag, tidyEpoch);   // (v5.46: where these start, and where they end; v5.51: which tidy-up they follow)
  pos = from;
  while (f && (next = readLine(f, pos)) >= 0) {
    int n = syncLen(f, pos, next);
    if (used && used + n > SYNC_BYTES) { at++; used = 0; }
    used += n;
    if (at == page && len + n < size) {
      if (*first < 0) *first = index;
      f.seek(pos);
      for (long i = pos; i < next; i++) {
        char c = f.read();
        if (c == '\r') continue;
        if (c == '\t') out[len++] = '~'; else if (c == '\n') out[len++] = '!'; else if (syncPlain(c)) out[len++] = c;
        else len += snprintf_P(out + len, 4, PSTR("%%%02X"), (byte)c);
      }
      lines++;
    }
    pos = next; index++;
  }
  if (f) f.close();
  out[len] = '\0';
  return lines;
}
void drawSync() {
  char right[16]; snprintf_P(right, sizeof(right), PSTR("%d of %d"), syncPage + 1, syncPages);
  header("To the website", right);
  char qtext[SYNC_BYTES + 128]; int first, total;
  int lines = syncText(qtext, sizeof(qtext), syncPage, syncPages, &first, &total);
  // The QR holds 192 letters and the library does not say when it is given more (the code just comes out unreadable).
  // One long line (a new item with a long name) can go over: then the page goes without the website pass, which only
  // means a phone that is not signed in yet is asked to sign in.
  if (strlen(qtext) > SYNC_QR_MAX) { syncNoPass = true; lines = syncText(qtext, sizeof(qtext), syncPage, syncPages, &first, &total); syncNoPass = false; }
  textF(18, 90, F("Making the code. About 3 seconds..."), DIM, SMALL);     // this big QR takes the Mega a while: say so
  QRCode qr;
  bool made = strlen(qtext) <= SYNC_QR_MAX && qrcode_initText(&qr, qrData, SYNC_QR, ECC_LOW, qtext) == 0;
  tft.fillRect(0, 60, 480, 50, BG);
  if (!made) { textF(18, 90, F("Too much for one code."), WHITE, SMALL); footer(F("Back")); return; }
  const int PX = 4, QUIET = 4, SIDE = (qr.size + 2 * QUIET) * PX, X = 14, Y = 50;
  tft.fillRect(X, Y, SIDE, SIDE, WHITE);
  for (byte dy = 0; dy < qr.size; dy++) { byte dx = 0; while (dx < qr.size) { if (!qrcode_getModule(&qr, dx, dy)) { dx++; continue; } byte r = dx; while (r < qr.size && qrcode_getModule(&qr, r, dy)) r++; tft.fillRect(X + (QUIET + dx) * PX, Y + (QUIET + dy) * PX, (r - dx) * PX, PX, BLACK); dx = r; } }
  char buf[40];
  textF(276, 72, F("Point a phone's"), WHITE, SMALL); textF(276, 94, F("camera at this."), WHITE, SMALL); textF(276, 116, F("The staff page opens"), WHITE, SMALL); textF(276, 138, F("with these changes."), WHITE, SMALL);
  if (total) { snprintf_P(buf, sizeof(buf), PSTR("Changes %d to %d of %d"), first + 1, first + lines, total); text(276, 178, buf, DIM, SMALL, 196); }
  else if (syncFrom() == 0) { textF(276, 178, F("No changes here: this"), DIM, SMALL); textF(276, 200, F("puts the website back to"), DIM, SMALL); textF(276, 222, tidyEpoch ? F("the last tidy-up too.") : F("the Nov 16 setup too."), DIM, SMALL); }
  else { textF(276, 178, F("Nothing new to send."), DIM, SMALL); textF(276, 200, F("The website has every"), DIM, SMALL); textF(276, 222, F("change made here."), DIM, SMALL); }
  if (total) { textF(276, 212, F("Then show the phone's"), ACCENT, SMALL); textF(276, 234, F("code to the scanner."), ACCENT, SMALL); }
  footer(syncPages > 1 ? F("Up / Down = next page     Back") : F("Back"));
}
