// 06 SD card files
// Reading and writing the files on the SD card (the item list, the changes, the boards,
// the audit), and keeping track of what the website already has.

// ============================== Data files on the SD card ==============================
// cuts `line` into fields at the tabs. Returns how many there are
byte splitLine() {
  byte n = 0; field[n++] = line;
  for (char* p = line; *p; p++) {
    if (*p == '\r' || *p == '\n') { *p = '\0'; break; }
    if (*p == '\t' && n < 8) { *p = '\0'; field[n++] = p + 1; }
  }
  for (byte i = n; i < 8; i++) field[i] = line + strlen(line);   // missing fields read as empty text
  return n;
}
unsigned long nameCode(const char* s) {          // a short code made from a name (the website and the QR use the same one)
  unsigned long h = 2166136261UL;                                // FNV-1a: mix each letter into one number
  while (*s) { h ^= (byte)*s++; h *= 16777619UL; }
  return h & 0xFFFFFFUL;
}
int findUnit(const char* code) {                // -1 = no such unit
  for (byte i = 0; i < unitTotal; i++) if (strcasecmp(unitCode[i], code) == 0) return i;
  return -1;
}
// changes done at the console live in MOVES.TSV and are played back, in order, over KINDS.TSV every time a kind is read
bool moveListHasRoom(char type, unsigned long key) {   // a thing already on the list can always be moved again
  if (moveTotal < MAX_MOVES) return true;
  if (type == 'I' || type == 'C') for (byte i = 0; i < moveTotal; i++) if (changes[i].type == type && changes[i].a[0] == ((key >> 16) & 255) && changes[i].a[1] == ((key >> 8) & 255) && changes[i].a[2] == (key & 255)) return true;
  return false;
}
void rememberChange(char type, const byte* a) {          // call moveListHasRoom() first. A thing moved again: its old line goes, the new one is last
  if (type == 'I' || type == 'C') {                          // (a new count for a thing replaces its older new count the same way)
    for (byte i = 0; i < moveTotal; i++) if (changes[i].type == type && changes[i].a[0] == a[0] && changes[i].a[1] == a[1] && changes[i].a[2] == a[2]) {
      for (byte j = i; j + 1 < moveTotal; j++) changes[j] = changes[j + 1];
      moveTotal--; break;
    }
  }
  if (moveTotal >= MAX_MOVES) return;
  changes[moveTotal].type = type; memcpy(changes[moveTotal].a, a, 6); moveTotal++;
}
bool inRange(byte s, byte lo, byte hi) { return s >= lo && s <= hi; }
bool goneKind() {                                // the kind in `line` was taken out of Lending (its count is 0). Works while searching too
  if (!moveTotal) return false;
  unsigned long k = nameCode(field[K_NAME]);
  for (byte i = 0; i < moveTotal; i++) if (changes[i].type == 'C' && changes[i].a[3] == 0 && changes[i].a[0] == ((k >> 16) & 255) && changes[i].a[1] == ((k >> 8) & 255) && changes[i].a[2] == (k & 255)) return true;
  return false;
}
void applyMove() {                               // play every change back over the kind in `line`
  if (!moveTotal) return;
  int u = findUnit(field[K_UNIT]); int s = atoi(field[K_SHELF]);
  int u0 = u, s0 = s, copies = -1;
  unsigned long k = nameCode(field[K_NAME]);
  byte k0 = (k >> 16) & 255, k1 = (k >> 8) & 255, k2 = k & 255;
  for (byte i = 0; i < moveTotal; i++) {
    const byte* a = changes[i].a;
    switch (changes[i].type) {
      case 'I': if (a[0] == k0 && a[1] == k1 && a[2] == k2) { u = a[3]; s = a[4]; } break;
      case 'C': if (a[0] == k0 && a[1] == k1 && a[2] == k2) copies = a[3]; break;      // how many Lending has was changed (0 = taken out of Lending)
      case 'S': if (u == a[0] && inRange(s, a[1], a[2])) { u = a[3]; s = a[4]; } break;
      case 'X': if (u == a[0] && inRange(s, a[1], a[2])) { u = a[3]; s = a[4]; }
                else if (u == a[3] && inRange(s, a[4], a[5])) { u = a[0]; s = a[1]; }
                break;
    }
  }
  if (copies >= 0) { itoa(copies, movedCopies, 10); field[K_COPIES] = movedCopies; }
  if (u == u0 && s == s0) return;
  if (u >= 0 && u < unitTotal) { strcpy(movedUnit, unitCode[u]); field[K_UNIT] = movedUnit; }
  itoa(s, movedShelf, 10); field[K_SHELF] = movedShelf;
}
// The card is slow when asked for one letter at a time (v5.6 did that: looking through the item list took over a
// second, and keys typed meanwhile were lost). So the card is read 256 letters at a time into `block`, and lines are
// cut out of that. `blockOf` remembers which file the block came from; anything that opens, writes or deletes a file
// goes through cardOpen() / cardRemove(), which throw the block away so a stale one is never used.
char block[256]; File* blockOf = NULL; long blockAt = 0; int blockLen = 0; unsigned long blockSize = 0;
File cardOpen(const char* name, uint8_t how = FILE_READ) { blockOf = NULL; return SD.open(name, how); }
bool cardRemove(const char* name) { blockOf = NULL; return SD.remove(name); }
// Files earlier versions left on the card. Nothing reads them now; the start-up removes them (v5.49). Copies of the old
// data are in "SD CARD - full room 81 LEDs" on Diana's Desktop.
const char OLD_0[] PROGMEM = "ITEMS.CSV";    const char OLD_1[] PROGMEM = "UPLOAD.TMP";   const char OLD_2[] PROGMEM = "SHELFMAP.CSV";
const char OLD_3[] PROGMEM = "README.TXT";   const char OLD_4[] PROGMEM = "SHELVES.CSV";  const char OLD_5[] PROGMEM = "SECTIONS.CSV";
const char OLD_6[] PROGMEM = "BAYS.CSV";     const char OLD_7[] PROGMEM = "BAYS_MAP.CSV"; const char OLD_8[] PROGMEM = "WRITE.BAK";
const char OLD_9[] PROGMEM = "WRITE.NEW";    const char OLD_10[] PROGMEM = "CART.CSV";    const char OLD_11[] PROGMEM = "SENT.TSV";
const char* const OLD_FILES[] PROGMEM = { OLD_0, OLD_1, OLD_2, OLD_3, OLD_4, OLD_5, OLD_6, OLD_7, OLD_8, OLD_9, OLD_10, OLD_11 };
// reads one line starting at `pos` into `line`. Returns where the next line starts, or -1 at the end of the file
bool searching = false;                          // true while the search reads every line: no need to replay changes
long readLine(File& f, long pos) {
  if (blockOf != &f) { blockOf = &f; blockLen = 0; blockSize = f.size(); }
  if (pos < 0 || (unsigned long)pos >= blockSize) return -1;
  pollKeyboard();
  byte n = 0;
  for (;;) {
    if (pos < blockAt || pos >= blockAt + blockLen) {            // this letter is not in the block: fetch the block that starts with it
      f.seek(pos); blockAt = pos; blockLen = f.read(block, sizeof(block));
      if (blockLen <= 0) { blockLen = 0; break; }
    }
    const char* from = block + (pos - blockAt); const char* stop = block + blockLen; const char* q = from;
    while (q < stop && *q != '\n') { if (n < sizeof(line) - 1) line[n++] = *q; q++; }
    pos += q - from;
    if (q < stop) { pos++; break; }                              // found the end of the line (step over the \n)
  }
  line[n] = '\0';
  splitLine();
  if (&f == &kindsFile && !searching) applyMove();
  return pos;
}
bool loadKind(long pos) { return readLine(kindsFile, pos) >= 0; }

void loadUnits() {
  File f = cardOpen("UNITS.TSV");
  long pos = 0;
  unitTotal = 0;
  while (f && unitTotal < MAX_UNITS && (pos = readLine(f, pos)) >= 0) {
    if (!field[0][0]) continue;
    copyText(unitCode[unitTotal], field[0], sizeof(unitCode[0]));
    copyText(unitName[unitTotal], field[1], sizeof(unitName[0]));
    unitFirst[unitTotal] = atoi(field[2]); unitCount[unitTotal] = atoi(field[3]) > 16 ? 16 : atoi(field[3]);
    unitBoards[unitTotal] = 0xFFFF;
    for (byte i = 0; i < 4; i++) unitMap[unitTotal][i] = field[4][0] ? atoi(field[4 + i]) : 255;
    unitTotal++;
  }
  if (f) f.close();
}
// the staff PIN: STAFF.TSV, one line with 4 digits
// The scramble: the letters of "Loki" stirred together with the four digits, 1500 times over. The card holds only the
// result, so nobody can read the PIN off the card or over the USB cable. (It is still only a 4-digit PIN: a program
// could try all 10,000. What this stops is someone simply reading it or typing a new one in from a laptop.)
uint32_t pinHash(const char* pin) {
  uint32_t h = 2166136261UL;
  for (int r = 0; r < 1500; r++) {
    for (const char* p = "Loki"; *p; p++) { h ^= (byte)*p; h *= 16777619UL; }
    for (byte i = 0; i < 4 && pin[i]; i++) { h ^= (byte)pin[i]; h *= 16777619UL; }
    h ^= (uint32_t)r;
  }
  return h;
}
bool saveStaff() {
  File f = cardOpen("STAFF.TSV", O_WRITE | O_CREAT | O_TRUNC);
  if (!f) return false;
  char line[12]; snprintf_P(line, sizeof(line), PSTR("L%08lx"), (unsigned long)staffHash);
  f.println(line); f.close(); return true;
}
void loadStaff() {
  staffHash = pinHash("1234");
  File f = cardOpen("STAFF.TSV");
  if (!f) return;
  long pos = readLine(f, 0); f.close();
  if (pos < 0) return;
  if (field[0][0] == 'L' && strlen(field[0]) == 9) { staffHash = strtoul(field[0] + 1, NULL, 16); return; }
  if (strlen(field[0]) == 4) {                                     // a card from before v5.30 holds the 4 digits: scramble them and write that back
    for (byte i = 0; i < 4; i++) if (!isdigit(field[0][i])) return;
    staffHash = pinHash(field[0]); saveStaff();
  }
}
bool staffOK() { return staffUntil != 0 && (long)(staffUntil - millis()) > 0; }
// which grooves have a board: BOARDS.TSV, one line per unit like  AUD<tab>1,2,3,5
void loadBoards() {
  File f = cardOpen("BOARDS.TSV");
  long pos = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {
    int u = findUnit(field[0]);
    if (u < 0 || !field[1][0]) continue;
    unitBoards[u] = 0;
    for (char* p = field[1]; *p; ) { int n = atoi(p); if (n >= 1 && n <= 16) unitBoards[u] |= (1 << (n - 1)); while (*p && *p != ',') p++; if (*p) p++; }
  }
  if (f) f.close();
}
bool saveBoards() {                              // writes the whole file again (it is tiny)
  File f = cardOpen("BOARDS.TSV", O_WRITE | O_CREAT | O_TRUNC);
  if (!f) return false;
  for (byte u = 0; u < unitTotal; u++) {
    if (!unitCount[u]) continue;
    char buf[48]; byte len = snprintf_P(buf, sizeof(buf), PSTR("%s\t1"), unitCode[u]);
    for (byte n = 2; n <= unitCount[u]; n++) if ((unitBoards[u] >> (n - 1)) & 1) len += snprintf_P(buf + len, sizeof(buf) - len, PSTR(",%d"), n);
    f.println(buf);
  }
  f.close();
  return true;
}
bool hasBoard(byte u, byte n) { return n == 1 || ((unitBoards[u] >> (n - 1)) & 1); }
byte spaceLo(byte u, int s) {                    // the board a thing at groove s really sits on
  if (s < 1) return 0;
  byte n = s > unitCount[u] ? unitCount[u] : s;
  while (n > 1 && !hasBoard(u, n)) n--;
  return n;
}
byte spaceHi(byte u, byte lo) {                  // the top groove of the space that starts at board lo
  byte n = lo;
  while (n < unitCount[u] && !hasBoard(u, n + 1)) n++;
  return n;
}
byte unitIndex(const char* code) { int u = findUnit(code); return u < 0 ? 255 : u; }
void swapUnits(byte a, byte b) {                 // two units trade places in the room: name, code and boards go with the unit; lights and map spot stay
  char t[15];
  strcpy(t, unitCode[a]); strcpy(unitCode[a], unitCode[b]); strcpy(unitCode[b], t);
  strcpy(t, unitName[a]); strcpy(unitName[a], unitName[b]); strcpy(unitName[b], t);
  uint16_t w = unitBoards[a]; unitBoards[a] = unitBoards[b]; unitBoards[b] = w;
  for (byte i = 0; i < moveTotal; i++) {         // changes already kept point at units by number: keep them pointing at the same unit
    byte* c = changes[i].a; char ty = changes[i].type;
    byte* slot[2] = {ty == 'I' ? &c[3] : &c[0], &c[3]};
    for (byte k = 0; k < (ty == 'I' ? 1 : 2); k++) { if (*slot[k] == a) *slot[k] = b; else if (*slot[k] == b) *slot[k] = a; }
  }
}
void loadMoves() {
  File f = cardOpen("MOVES.TSV");
  long pos = 0;
  moveTotal = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {                     // first: units that traded places (everything else is by unit code)
    if (field[0][1] || toupper(field[0][0]) != 'U') continue;
    byte a[6] = {unitIndex(field[1]), unitIndex(field[2]), 0, 0, 0, 0};
    if (a[0] == 255 || a[1] == 255) continue;
    swapUnits(a[0], a[1]);
  }
  pos = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {
    if (!field[0][0] || !field[1][0]) continue;
    byte a[6] = {0, 0, 0, 0, 0, 0};
    char t = field[0][1] ? 'I' : toupper(field[0][0]);
    if (t == 'U' || t == 'B' || t == 'A' || t == 'N') continue;     // units were done above; boards, new items and not-found marks are history only
    if (t == 'C') { unsigned long k = strtoul(field[1], NULL, 16); a[0] = (k >> 16) & 255; a[1] = (k >> 8) & 255; a[2] = k & 255; a[3] = atoi(field[2]); }
    else if (t == 'S' || t == 'X') { a[0] = unitIndex(field[1]); a[1] = atoi(field[2]); a[2] = atoi(field[3]); a[3] = unitIndex(field[4]); a[4] = atoi(field[5]); a[5] = atoi(field[6]); if (a[0] == 255 || a[3] == 255) continue; }
    else { t = 'I'; unsigned long k = strtoul(field[0], NULL, 16); a[0] = (k >> 16) & 255; a[1] = (k >> 8) & 255; a[2] = k & 255; a[3] = unitIndex(field[1]); a[4] = atoi(field[2]); if (a[3] == 255) continue; }
    rememberChange(t, a);
  }
  if (f) f.close();
}
// ---------- What the website already has (v5.46)
// The website code carries only the changes the website does not have yet. The console cannot see a phone, so it does
// not guess: after the staff page has saved, it shows an answer-back code, RL:GOT:<n>, and only when the console scans
// that does it count those changes as on the website. <n> is how long MOVES.TSV was when the website code was made.
// webSentBytes = how much of MOVES.TSV the website is known to have (kept in ACKED.TSV, so a power cut does not forget).
// webExtra = a change the website HAS was undone here (or the list was cleared): the next code sends everything again
// from the start, and the staff page rebuilds the website from the Nov 16 setup.
long syncTag = -1;                              // the length MOVES.TSV had when the website code now on show was made
long movesSize() { File m = cardOpen("MOVES.TSV"); long n = m ? (long)m.size() : 0; if (m) m.close(); return n; }
long syncFrom() { return webExtra ? 0 : webSentBytes; }           // where in MOVES.TSV the next website code starts
void webCheck() { webDirty = webExtra || webSentBytes < movesSize(); }
void saveSent() {
  cardRemove("ACKED.TSV"); File f = cardOpen("ACKED.TSV", FILE_WRITE);
  if (f) { char buf[20]; snprintf_P(buf, sizeof(buf), PSTR("%ld\t%d\t%d"), webSentBytes, webExtra ? 1 : 0, webShown ? 1 : 0); f.println(buf); f.close(); }
  webCheck();
}
void loadSent() {
  webSentBytes = 0; webExtra = false; webShown = false;
  File f = cardOpen("ACKED.TSV");
  if (f) { if (readLine(f, 0) >= 0) { webSentBytes = atol(field[0]); webExtra = atoi(field[1]) != 0; webShown = atoi(field[2]) != 0; } f.close(); }
  long size = movesSize(); if (webSentBytes < 0 || webSentBytes > size) { webSentBytes = 0; webExtra = true; }
  webCheck();
}
void sentCut(long from, long to) {                                                    // the letters from..to left MOVES.TSV (an undo)
  syncTag = -1;                                                                       // a code made before this no longer counts
  // The website may hold the line that just went: for certain if it is before webSentBytes, and possibly if a website
  // code has been shown since (a phone can save and never bring the answer back). Either way: everything again.
  if (from < webSentBytes || webShown) { webSentBytes = 0; webExtra = true; }
  saveSent();
}
void sentCleared() { syncTag = -1; webExtra = webExtra || webSentBytes > 0 || webShown; webSentBytes = 0; saveSent(); }   // the whole list went (Start over)
bool saveChange(char type, const byte* a) {     // adds one line to MOVES.TSV
  File f = cardOpen("MOVES.TSV", FILE_WRITE);                      // FILE_WRITE adds to the end
  if (!f) return false;
  char buf[48];
  if (type == 'I') snprintf_P(buf, sizeof(buf), PSTR("%02x%02x%02x\t%s\t%d"), a[0], a[1], a[2], unitCode[a[3]], a[4]);
  else if (type == 'C') snprintf_P(buf, sizeof(buf), PSTR("C\t%02x%02x%02x\t%d"), a[0], a[1], a[2], a[3]);
  else if (type == 'N') snprintf_P(buf, sizeof(buf), PSTR("N\t%02x%02x%02x\t%d"), a[0], a[1], a[2], a[3]);   // not found in an audit (1), or found again (0)
  else if (type == 'S') snprintf_P(buf, sizeof(buf), PSTR("S\t%s\t%d\t%d\t%s\t%d"), unitCode[a[0]], a[1], a[2], unitCode[a[3]], a[4]);
  else if (type == 'X') snprintf_P(buf, sizeof(buf), PSTR("X\t%s\t%d\t%d\t%s\t%d\t%d"), unitCode[a[0]], a[1], a[2], unitCode[a[3]], a[4], a[5]);
  else if (type == 'B') snprintf_P(buf, sizeof(buf), a[3] ? PSTR("B\t%s\t%d\t%d\tS") : PSTR("B\t%s\t%d\t%d"), unitCode[a[0]], a[1], a[2]);
  else snprintf_P(buf, sizeof(buf), PSTR("U\t%s\t%s"), unitCode[a[0]], unitCode[a[1]]);
  f.println(buf); f.close(); webDirty = true;
  return true;
}
int ledFor(const char* code, int shelf) {       // the first light of the shelf a thing sits on. -1 = this place has no light
  int u = findUnit(code);
  if (u < 0 || shelf < 1 || shelf > unitCount[u]) return -1;
  return unitFirst[u] + spaceLo(u, shelf) - 1;
}
byte spanFor(const char* code, int shelf) {      // how many lights that shelf has (2 or more = a tall space with a board taken out)
  int u = findUnit(code);
  if (u < 0 || shelf < 1 || shelf > unitCount[u]) return 1;
  byte lo = spaceLo(u, shelf); return spaceHi(u, lo) - lo + 1;
}
void addPlace(const char* code, int shelf, uint32_t color) { addLights(ledFor(code, shelf), spanFor(code, shelf), color); }
void addSpace(byte u, byte lo, uint32_t color) { addLights(unitFirst[u] + lo - 1, spaceHi(u, lo) - lo + 1, color); }
long findCode(const char* code) {               // looks a barcode up in CODES.TSV. -1 = not there
  File f = cardOpen("CODES.TSV");
  long pos = 0, found = -1;
  while (f && (pos = readLine(f, pos)) >= 0) if (strcasecmp(field[0], code) == 0) { found = atol(field[1]); break; }
  if (f) f.close();
  return found;
}
// "Audio, shelf 3" or "Ask at the desk (A3 Storage)" for the kind in `line`
void whereText(char* out, byte size) {
  int u = findUnit(field[K_UNIT]), shelf = atoi(field[K_SHELF]);
  const char* name = u >= 0 ? unitName[u] : field[K_UNIT];
  if (ledFor(field[K_UNIT], shelf) >= 0) snprintf_P(out, size, PSTR("%s, shelf %d"), name, spaceLo(u, shelf));
  else snprintf_P(out, size, PSTR("Ask at the desk (%s)"), name);
}
