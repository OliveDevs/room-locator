// 11 Staff PIN and phone codes
// The staff PIN, the website pass, and the QR codes from the staff page on a phone
// (one change, many changes in a row, or all of them in one big code).

// ============================== The staff PIN, phone QR codes, new items ==============================
void askPin(byte after) {                        // open the PIN screen; `after` runs once it is right
  pinAfter = after; pinStep = P_ENTER; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false;
  go(PIN); draw(); lightsOff();
}
void popScreen() {                               // leave the PIN screen without drawing (the next step draws)
  if (backDepth) { backDepth--; mode = backTo[backDepth]; cursor = backCursor[backDepth]; stage = backStage[backDepth]; viewUnit = backView[backDepth]; }
  else mode = HOME;
}
void runCode(char* c); void startOver(); void undoLast();
void askPinAgain() { pinStep = P_ENTER; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false; draw(); }
void pinDone() {                                 // 4 digits are in
  pinIn[4] = '\0';
  if (pinStep == P_ENTER) {
    if (pinHash(pinIn) != staffHash) {
      pinWrong = true; pinLen = 0; pinDigit = 0;
      if (++pinMisses >= PIN_TRIES) { pinMisses = 0; pinRestUntil = millis() + PIN_REST_MS; if (!pinRestUntil) pinRestUntil = 1; }
      draw(); return;
    }
    pinMisses = 0;
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    if (pinAfter == AFTER_RESET) { popScreen(); startOver(); return; }
    if (pinAfter == AFTER_UNDO) { popScreen(); long which = undoArmed; undoArmed = -2; if (which == ROW_UNDO) undoLast(); else undoLine(which); return; }
    if (pinAfter == AFTER_NEWPIN) { pinStep = P_NEW1; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false; draw(); return; }
    popScreen();
    if (pinAfter == AFTER_ORGANIZE) startOrganize();
    else if (pinAfter == AFTER_MOVE) startMove();
    else if (pinAfter == AFTER_STICKER) openStickers();
    else if (pinAfter == AFTER_CODE) { pendingInScan = false; scanInUse = true; runCode(scanBuf); scanInUse = false; }
    else if (pinAfter == AFTER_DOMOVE) doMove();
    else draw();
    return;
  }
  if (!staffOK()) { askPinAgain(); return; }                                   // the 5 minutes ran out half way: start over with the PIN in use
  if (pinStep == P_NEW1) { strcpy(pinNew, pinIn); pinStep = P_NEW2; pinLen = 0; pinDigit = 0; pinMismatch = false; draw(); return; }
  if (strcmp(pinIn, pinNew) != 0) { pinStep = P_NEW1; pinLen = 0; pinDigit = 0; pinMismatch = true; draw(); return; }
  uint32_t was = staffHash; staffHash = pinHash(pinNew);
  if (!saveStaff()) { staffHash = was; header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  popScreen(); justChanged = true; reload(); draw(); preview();
}
bool pinResting() {                              // too many wrong PINs: no digits are taken for a minute
  if (!pinRestUntil) return false;
  if ((long)(pinRestUntil - millis()) > 0) return true;
  pinRestUntil = 0; return false;
}
void pinKey(char d) {                            // one digit, from the keyboard or from Select
  if (pinLen >= 4 || pinResting()) return;
  pinWrong = false;
  pinIn[pinLen++] = d; pinDigit = 0;
  if (pinLen == 4) pinDone(); else drawPinStep();
}
// "AUD-3" -> unit and shelf. false = not a real place
bool parsePlace(const char* t, byte* u, byte* shelf) {
  const char* dash = strrchr(t, '-');
  if (!dash || dash - t > 4) return false;
  char code[5]; memcpy(code, t, dash - t); code[dash - t] = '\0';
  int i = findUnit(code); if (i < 0) return false;
  int n = atoi(dash + 1);
  if (unitCount[i] == 0) { *u = i; *shelf = 0; return true; }
  if (n < 1 || n > unitCount[i]) return false;
  *u = i; *shelf = n; return true;
}
// ---- the website pass
// So staff never type a key or a second passcode on a phone, the console carries a long random "website pass" on its
// card (WEB.TSV). The staff page makes it up, locks the site's key with it, and hands it to the console once as an
// RL:WEB code. From then on the console adds it to the two codes that open the staff page (the Staff page code on the
// map and the "To the website" pages), both of which sit behind the staff PIN. Whoever scans one of those gets a staff
// page that can already save. The item codes that borrowers scan never carry it.
bool passLooksRight(const char* p) { byte n = strlen(p); if (n < 8 || n > 20) return false; for (byte i = 0; i < n; i++) if (!isalnum(p[i])) return false; return true; }
void loadWeb() {
  webPass[0] = '\0';
  File f = cardOpen("WEB.TSV");
  if (f) { if (readLine(f, 0) >= 0 && passLooksRight(field[0])) strcpy(webPass, field[0]); f.close(); }
  staffQRReady = false;
}
void codeProblem(const __FlashStringHelper* what) {      // a phone code that cannot be used
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("Phone code not used", NULL); textF(18, 90, what, WHITE, SMALL);
  textF(18, 130, F("Nothing was changed. Make a new code on the"), DIM, SMALL); textF(18, 154, F("website and scan it again."), DIM, SMALL);
  footer(F("Any button = Home"));
  startShow(BARK, BARK_N, BARK_W, BARK_H, 2, 0);
  textF(464 - BARK_W - 74, 286 - BARK_H + 24, F("Bark!"), ACCENT, TITLE);   // (the word in the drawing was too small to read)
}
// RL:WEB:<pass>               (made once by the website's "Link the console": see "the website pass" above)
// RL:COUNT:<code6>:<copies>   (made by the website's "Edit an item" when the count changes)
// RL:MOVE:<code6>:<UNIT>-<shelf>    RL:SHELF:<UNIT>-<shelf>:<UNIT>-<shelf>[:SWAP]    RL:ADD:<type>|<UNIT>-<shelf>|<copies>|<name>
// ---------- Many changes in one go (v5.15)
// RL:B:<id>:<part>/<parts>:<the rest of a MOVE, SHELF or COUNT code>      for example RL:B:4f:3/12:MOVE:29c081:AUD-5
// The staff page shows the parts one after another, round and round, while the phone is held at the scanner. Each part
// is saved the moment it arrives, with no Select press (the list was checked on the staff page), and a part seen twice
// is not saved twice. <id> tells one batch from the next. Every change lands on Recent changes, where it can be undone.
byte batchId = 0, batchParts = 0, batchSeen[8], batchIn = 0, batchSaved = 0, batchSkipped = 0, batchUnchanged = 0;
const __FlashStringHelper* batchWhy = NULL;      // why the last skipped part was not used
bool quietSave(char type, const byte* a, unsigned long key, const __FlashStringHelper** why) {
  if (!moveListHasRoom(type, key)) { *why = F("The console's list of changes is full."); return false; }
  if (!saveChange(type, a)) { *why = F("The SD card would not write."); return false; }
  rememberChange(type, a); return true;
}
bool batchApply(char* c, const __FlashStringHelper** why) {
  if (strncasecmp_P(c, PSTR("MOVE:"), 5) == 0) {
    char* place = strchr(c + 5, ':'); if (!place) { *why = F("A part was not complete."); return false; }
    *place++ = '\0';
    long kind = findNameCode(strtoul(c + 5, NULL, 16)); byte u, sh;
    if (kind < 0) { *why = F("An item is not in this console's list."); return false; }
    if (!parsePlace(place, &u, &sh)) { *why = F("A unit or shelf does not exist here."); return false; }
    currentKind = kind; moveWhat = W_ITEM; toNewBoard = false; moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, sh) : 0;
    if (atMoveTarget()) { batchUnchanged++; return true; }
    unsigned long key = nameCode(field[K_NAME]);                   // atMoveTarget() loaded the kind
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), moveToUnit, moveToShelf, 0};
    return quietSave('I', a, key, why);
  }
  if (strncasecmp_P(c, PSTR("SHELF:"), 6) == 0) {
    char* from = c + 6; char* to = strchr(from, ':'); if (!to) { *why = F("A part was not complete."); return false; }
    *to++ = '\0'; char* swap = strchr(to, ':'); if (swap) *swap++ = '\0';
    byte u1, s1, u2, s2;
    if (!parsePlace(from, &u1, &s1) || !parsePlace(to, &u2, &s2) || !unitCount[u1] || !unitCount[u2]) { *why = F("A unit or shelf does not exist here."); return false; }
    byte lo = spaceLo(u1, s1), dest = spaceLo(u2, s2);
    if (u1 == u2 && lo == dest) { batchUnchanged++; return true; }
    countThings(u1); if (!thingCount[lo]) { *why = F("A shelf to move was empty."); return false; }
    bool swapping = swap && strcasecmp_P(swap, PSTR("SWAP")) == 0;
    byte a[6] = {u1, lo, spaceHi(u1, lo), u2, dest, (byte)(swapping ? spaceHi(u2, dest) : 0)};
    return quietSave(swapping ? 'X' : 'S', a, 0, why);
  }
  if (strncasecmp_P(c, PSTR("COUNT:"), 6) == 0) {
    char* num = strchr(c + 6, ':'); if (!num) { *why = F("A part was not complete."); return false; }
    *num++ = '\0';
    unsigned long key = strtoul(c + 6, NULL, 16); int n = atoi(num);
    long kind = findNameCode(key);
    if (kind < 0) { *why = F("An item is not in this console's list."); return false; }
    if (n < 0 || n > 250) { *why = F("A count was not between 0 and 250."); return false; }
    if (loadKind(kind) && atoi(field[K_COPIES]) == n) { batchUnchanged++; return true; }
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), (byte)n, 0, 0};
    return quietSave('C', a, key, why);
  }
  if (strcasecmp_P(c, PSTR("FOUND:ALL")) == 0) { if (!clearNotFound()) { *why = F("The SD card would not write."); return false; } return true; }
  if (strncasecmp_P(c, PSTR("FOUND:"), 6) == 0) {                 // the website's not-found list: it was there after all (v5.51)
    unsigned long key = strtoul(c + 6, NULL, 16);
    if (findNameCode(key) < 0) { *why = F("An item is not in this console's list."); return false; }
    if (!foundAgain(key)) batchUnchanged++;
    return true;
  }
  *why = F("Only moves and counts can be sent together."); return false;
}
void drawBatch() {
  char lineOut[48];
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header("From the staff page", NULL);
  snprintf_P(lineOut, sizeof(lineOut), PSTR("%d of %d changes received"), batchIn, batchParts); text(18, 84, lineOut, WHITE, TITLE);
  snprintf_P(lineOut, sizeof(lineOut), PSTR("%d saved, %d unchanged, %d skipped"), batchSaved - batchUnchanged, batchUnchanged, batchSkipped); text(18, 122, lineOut, batchSkipped ? ACCENT : GREEN, SMALL);
  if (batchWhy) textF(18, 146, batchWhy, DIM, SMALL);
  if (batchIn < batchParts) {
    strcpy_P(lineOut, PSTR("Still waiting for: ")); byte shown = 0;
    for (byte i = 0; i < batchParts && shown < 6; i++) if (!(batchSeen[i >> 3] & (1 << (i & 7)))) { char num[5]; itoa(i + 1, num, 10); if (shown++) strcat_P(lineOut, PSTR(", ")); strcat(lineOut, num); }
    if (batchParts - batchIn > 6) strcat_P(lineOut, PSTR(" ..."));
    text(18, 190, lineOut, WHITE, SMALL);
    footer(F("Keep the phone at the scanner"));
  } else {
    if (batchSaved > batchUnchanged) {
      textF(18, 190, F("Review saved entries under Recent changes."), WHITE, SMALL);
      doneBar(batchSkipped ? F("Some saved.   Select = update website") : F("All received.   Select = update website"));
      offerSync = true;
    } else {
      textF(18, 190, F("No changes from this batch were saved."), WHITE, SMALL);
      footer(F("Back = Home"));
    }
    startShow(WAVE, WAVE_N, WAVE_W, WAVE_H, 3, 0);              // every part is in: a wave (the hop pictures made way for same-size ones, v5.29)
  }
}
void batchCode(char* c) {
  char* part = strchr(c, ':'); char* total = part ? strchr(part, '/') : NULL; char* body = total ? strchr(total, ':') : NULL;
  byte id = (byte)strtoul(c, NULL, 16); int i = part ? atoi(part + 1) : 0, n = total ? atoi(total + 1) : 0;
  if (!body || i < 1 || n < 1 || n > 64 || i > n) { codeProblem(F("The code is not complete.")); return; }
  body++;
  if (!batchParts || id != batchId || n != batchParts) { batchId = id; batchParts = n; memset(batchSeen, 0, sizeof(batchSeen)); batchIn = batchSaved = batchSkipped = batchUnchanged = 0; batchWhy = NULL; }
  byte bit = i - 1;
  if (!(batchSeen[bit >> 3] & (1 << (bit & 7)))) {                 // a part seen before is only counted once
    batchSeen[bit >> 3] |= 1 << (bit & 7); batchIn++;
    const __FlashStringHelper* why = NULL;
    if (batchApply(body, &why)) batchSaved++; else { batchSkipped++; batchWhy = why; }
  }
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
  drawBatch();
}
// ---------- Many changes in ONE code (v5.44)
// RL:Q:<id>:<how many>:<check>:<change>*<change>*...     for example RL:Q:4F:2:1A2B:MOVE:29C081:AUD-5*COUNT:287819:3
// <check> is a 16-bit sum of everything after it, in hex: a code that was read badly never matches, so nothing is saved
// and the scanner simply reads it again. The same code seen twice is not saved twice. Each change goes through
// batchApply(), exactly like the parts of an RL:B slideshow, and the same result screen follows.
bool batchWhole = false;
void allCode(char* c) {
  char* p1 = strchr(c, ':'); char* p2 = p1 ? strchr(p1 + 1, ':') : NULL; char* body = p2 ? strchr(p2 + 1, ':') : NULL;
  byte id = (byte)strtoul(c, NULL, 16); int n = p1 ? atoi(p1 + 1) : 0; unsigned int want = p2 ? (unsigned int)strtoul(p2 + 1, NULL, 16) : 0;
  if (!body || n < 1 || n > 64) { codeProblem(F("The code is not complete.")); return; }
  body++;
  unsigned int a = 1, b = 0; int stars = 0;
  for (const char* p = body; *p; p++) { a = (a + (byte)*p) % 251; b = (b + a) % 251; if (*p == '*') stars++; }
  if (((b << 8) | a) != want || stars != n - 1) { codeProblem(F("The code did not read cleanly. Hold the phone still at the scanner.")); return; }
  if (!(batchWhole && id == batchId && n == batchParts)) {         // not the one that was just saved
    batchWhole = true; batchId = id; batchParts = n; batchIn = n; batchSaved = batchSkipped = batchUnchanged = 0; batchWhy = NULL;
    memset(batchSeen, 255, sizeof(batchSeen));
    for (char* part = body; part; ) {
      char* next = strchr(part, '*'); if (next) *next++ = '\0';
      const __FlashStringHelper* why = NULL;
      if (batchApply(part, &why)) batchSaved++; else { batchSkipped++; batchWhy = why; }
      part = next;
    }
  }
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
  drawBatch();
}
// RL:GOT:<n>  the staff page's answer after it saved: the website now has MOVES.TSV up to letter <n>.
// RL:RESEND   the staff page and the console have lost track of each other: send everything again from the start.
void gotCode(char* c) {
  if (strcasecmp_P(c, PSTR("RESEND")) == 0) {
    webSentBytes = 0; webExtra = true; saveSent();
    backDepth = 0; mode = SYNC; syncPages = countSyncPages(); syncPage = 0; draw(); return;        // the full list, straight away
  }
  long n = atol(c + 4);
  if (strncasecmp_P(c, PSTR("GOT:"), 4) != 0 || !isdigit(c[4]) || n < 0 || !(n == syncTag || n == movesSize())) {
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    header("Phone code not used", NULL); textF(18, 90, F("That answer is for an older website code."), WHITE, SMALL);   // (headers live in memory: reuse one)
    textF(18, 130, F("Open Send to website here and scan it again."), DIM, SMALL); footer(F("Any button = Home")); return;
  }
  webSentBytes = n; webExtra = false; webShown = false; saveSent();
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("To the website", NULL);
  textF(18, 100, webDirty ? F("The website has those changes.") : F("The website has every change."), WHITE, BOLD);
  if (webDirty) { textF(18, 150, F("Newer changes were made here since."), DIM, SMALL); textF(18, 174, F("Open Send to website for those."), DIM, SMALL); footer(F("Any button = Home")); }
  else if (moveTotal >= TIDY_AT || movesSize() > TIDY_BYTES) {        // nearly full, and the website has it all: make room now
    byte why = tidyUp();
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    if (!why) {
      header("Room made", NULL);
      textF(18, 90, F("The website has every change, so the console"), WHITE, SMALL); textF(18, 114, F("folded them into its item list. Its change"), WHITE, SMALL); textF(18, 138, F("list is empty again."), WHITE, SMALL);
      textF(18, 178, F("Start over now goes back to this point."), DIM, SMALL);
      doneBar(F("Done. Website up to date."));
    } else {
      header("To the website", NULL); textF(18, 100, F("The website has every change."), WHITE, BOLD);
      textF(18, 150, F("The SD card would not take the tidy-up."), ACCENT, SMALL);
      textF(18, 174, F("Nothing was lost. Ask whoever looks after it."), DIM, SMALL); footer(F("Any button = Home"));
    }
  }
  else { textF(18, 150, F("The console and the website match."), DIM, SMALL); doneBar(F("Done. Website up to date.")); }
}
// RL:LIGHTS:<pictures><speed><twinkle>:<the pictures, 6 bits to a letter>   or   RL:LIGHTS:0 = back to the usual wave
int sixBits(char c) { return c >= 'A' && c <= 'Z' ? c - 'A' : c >= 'a' && c <= 'z' ? c - 'a' + 26 : c >= '0' && c <= '9' ? c - '0' + 52 : c == '-' ? 62 : c == '_' ? 63 : -1; }
void lightsCode(char* p) {
  byte n = p[0] - '0';
  bool plain = p[0] == '0' && !p[1];
  if (!plain) {
    unsigned int bytes = (unsigned int)SHOW_BYTES * n, letters = (bytes * 4 + 2) / 3;
    if (n < 1 || n > 4 || p[1] < '1' || p[1] > '3' || (p[2] != '0' && p[2] != '1') || p[3] != ':' || strlen(p + 4) != letters) { codeProblem(F("That lights code is not complete. Scan it again.")); return; }
    for (unsigned int i = 0; i < letters; i++) if (sixBits(p[4 + i]) < 0) { codeProblem(F("That lights code is not complete. Scan it again.")); return; }
    cardRemove("LIGHTS.DAT"); File f = cardOpen("LIGHTS.DAT", FILE_WRITE);
    if (!f) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    f.write((byte)n); f.write((byte)(p[1] - '0')); f.write((byte)(p[2] - '0'));
    unsigned long acc = 0; byte have = 0; unsigned int out = 0;
    for (unsigned int i = 0; i < letters && out < bytes; i++) {
      acc = (acc << 6) | (byte)sixBits(p[4 + i]); have += 6;
      if (have >= 8) { have -= 8; f.write((byte)(acc >> have)); out++; }
    }
    f.close();
  } else cardRemove("LIGHTS.DAT");
  loadShow();
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("Wake-up lights", NULL);
  if (showFrames) { textF(18, 90, F("Saved. The lights play your design"), WHITE, SMALL); textF(18, 114, F("each time the console wakes up."), WHITE, SMALL); }
  else if (plain) textF(18, 90, F("Back to the usual wave."), WHITE, SMALL);
  else textF(18, 90, F("The SD card did not keep it. Scan it again."), WHITE, SMALL);
  footer(F("Any button = Home"));
}
void runCode(char* c) {
  c += 3;
  if (strncasecmp_P(c, PSTR("LIGHTS:"), 7) == 0) { lightsCode(c + 7); return; }
  if (strncasecmp_P(c, PSTR("GOT:"), 4) == 0 || strcasecmp_P(c, PSTR("RESEND")) == 0) { gotCode(c); return; }
  if (strncasecmp_P(c, PSTR("Q:"), 2) == 0) { allCode(c + 2); return; }
  if (strncasecmp_P(c, PSTR("B:"), 2) == 0) { batchWhole = false; batchCode(c + 2); return; }
  if (strncasecmp_P(c, PSTR("WEB:"), 4) == 0) {                  // the website pass, handed over once by the staff page
    if (!passLooksRight(c + 4)) { codeProblem(F("That website pass is not the right shape.")); return; }
    cardRemove("WEB.TSV"); File f = cardOpen("WEB.TSV", FILE_WRITE);
    if (!f) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    f.println(c + 4); f.close(); loadWeb();
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    header("Website linked", NULL);
    textF(18, 90, F("From now on, a phone that scans the Staff page"), WHITE, SMALL); textF(18, 114, F("code or a To the website code on this console"), WHITE, SMALL);
    textF(18, 138, F("can save to the website with nothing to type."), WHITE, SMALL);
    textF(18, 178, F("Both codes sit behind the staff PIN."), DIM, SMALL);
    footer(F("Any button = Home")); return;
  }
  if (strncasecmp_P(c, PSTR("COUNT:"), 6) == 0) {
    char* num = strchr(c + 6, ':'); if (!num) { codeProblem(F("The code is not complete.")); return; }
    *num++ = '\0';
    unsigned long key = strtoul(c + 6, NULL, 16); long kind = findNameCode(key); int n = atoi(num);
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    if (n < 0 || n > 250) { codeProblem(F("The count has to be between 0 and 250.")); return; }
    loadKind(kind);
    if (atoi(field[K_COPIES]) == n) { staffUntil = millis() + STAFF_MS; backDepth = 0; mode = HOME; justCounted = 2; openItem(kind, false); return; }   // the same code again: nothing to write, nothing new on Recent changes
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), (byte)n, 0, 0};
    if (!saveOrSay('C', a, key)) return;
    staffUntil = millis() + STAFF_MS;
    backDepth = 0; mode = HOME; justCounted = n ? 1 : 3; openItem(kind, false); return;
  }
  if (strcasecmp_P(c, PSTR("FOUND:ALL")) == 0) {                   // a manager cleared the whole not-seen list on the website
    if (!clearNotFound()) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    backDepth = 0; mode = HOME; homeMessage = true;
    header("List cleared", NULL); textF(18, 90, F("Nothing is marked as not found any more."), WHITE, SMALL); textF(18, 114, F("Everything keeps its shelf."), DIM, SMALL);
    doneBar(F("Saved.   Select = update the website")); offerSync = true; return;
  }
  if (strncasecmp_P(c, PSTR("FOUND:"), 6) == 0) {
    unsigned long key = strtoul(c + 6, NULL, 16); long kind = findNameCode(key);
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    bool changed = foundAgain(key);
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    backDepth = 0; mode = HOME; justCounted = changed ? 4 : 2; openItem(kind, false); return;
  }
  if (strncasecmp_P(c, PSTR("MOVE:"), 5) == 0) {
    char* place = strchr(c + 5, ':'); if (!place) { codeProblem(F("The code is not complete.")); return; }
    *place++ = '\0';
    long kind = findNameCode(strtoul(c + 5, NULL, 16));
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    byte u, sh; if (!parsePlace(place, &u, &sh)) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    backDepth = 0; mode = HOME; currentKind = kind; moveFromDepth = 0;
    moveWhat = W_ITEM; stage = ST_TO; toNewBoard = false; moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, sh) : 0;
    go(MOVEOK); draw(); return;
  }
  if (strncasecmp_P(c, PSTR("SHELF:"), 6) == 0) {
    char* a = c + 6; char* b = strchr(a, ':'); if (!b) { codeProblem(F("The code is not complete.")); return; }
    *b++ = '\0'; char* swap = strchr(b, ':'); if (swap) *swap++ = '\0';
    byte u1, s1, u2, s2;
    if (!parsePlace(a, &u1, &s1) || !parsePlace(b, &u2, &s2) || !unitCount[u1] || !unitCount[u2]) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    fromUnit = u1; fromLo = spaceLo(u1, s1); fromHi = spaceHi(u1, fromLo);
    countThings(u1); fromCount = thingCount[fromLo];
    if (!fromCount) { codeProblem(F("That shelf is empty: nothing to move.")); return; }
    moveToUnit = u2; moveToShelf = spaceLo(u2, s2); toNewBoard = false;
    swapShelves = swap && strcasecmp_P(swap, PSTR("SWAP")) == 0;
    backDepth = 0; mode = HOME; moveWhat = W_SHELF; stage = ST_TO;
    go(MOVEOK); draw(); return;
  }
  if (strncasecmp_P(c, PSTR("ADD:"), 4) == 0) {
    char* part[4]; byte n = 0; char* p = c + 4;
    while (n < 4) { part[n++] = p; if (n == 4) break; p = strchr(p, '|'); if (!p) break; *p++ = '\0'; }
    if (n < 4 || !part[3][0]) { codeProblem(F("The code is not complete.")); return; }
    int t = atoi(part[0]);
    File f = cardOpen("TYPES.TSV"); long pos = 0; bool found = false;
    for (int i = 0; f && (pos = readLine(f, pos)) >= 0; i++) if (i == t) { found = true; break; }
    if (f) f.close();
    if (!found || !field[1][0]) { codeProblem(F("That type is not in this console's list.")); return; }
    addCat = atoi(field[0]); copyText(addType, field[1], sizeof(addType));
    if (!parsePlace(part[1], &addUnit, &addShelf)) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    if (addShelf) addShelf = spaceLo(addUnit, addShelf);
    addCopies = atoi(part[2]) < 1 ? 1 : atoi(part[2]);
    copyText(addName, part[3], sizeof(addName));
    if (findName(addName) >= 0) { codeProblem(F("An item with that name is already in the list.")); return; }
    addCode[0] = '\0'; addProblem[0] = '\0'; addStep = 1; toNewBoard = false;
    backDepth = 0; mode = HOME; go(ADDNEW); draw(); return;
  }
  codeProblem(F("The console does not know this kind of code."));
}
// RL:KIT:<code6>,<code6>,...   (shown on a kit page of the website) lights the shelf of every piece at once, each in
// its own colour, by filling the put-away list. It changes nothing, so it does not ask for the PIN. Up to MAX_LIST pieces.
void kitCode(char* c) {
  long found[MAX_LIST]; byte n = 0;                               // look every piece up first, so the list is only replaced by a kit that works
  while (*c && n < MAX_LIST) {
    long kind = findNameCode(strtoul(c, NULL, 16));
    if (kind >= 0) found[n++] = kind;
    c = strchr(c, ','); if (!c) break; c++;
  }
  queryLen = 0; query[0] = '\0'; live = false; livePending = false;
  if (!n) { codeProblem(F("None of that kit is in this console's list.")); return; }
  clearPutAway();
  for (byte i = 0; i < n; i++) addToPutAway(found[i]);
  listIsKit = true; backDepth = 0; mode = PUTAWAY; rowCount = listCount; cursor = 0;
  draw();
}
void addScanned(char* t) {                       // a scan while a new item is being set up
  if (SHELF_LABELS && strncasecmp_P(t, PSTR("LOC:"), 4) == 0) {
    byte u, sh; if (!parsePlace(t + 4, &u, &sh)) return;
    addUnit = u; addShelf = unitCount[u] ? spaceLo(u, sh) : 0; addStep = 3; draw(); return;
  }
  if (addStep != 2) return;
  addProblem[0] = '\0';
  long k = findCode(t);
  if (k >= 0) { loadKind(k); snprintf_P(addProblem, sizeof(addProblem), PSTR("That code is already on: %s"), field[K_NAME]); draw(); return; }
  copyText(addCode, t, sizeof(addCode)); draw();
}
void saveNewItem() {                             // adds one line to the end of KINDS.TSV (and its barcode to CODES.TSV)
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  kindsFile.close();
  File f = cardOpen("KINDS.TSV", FILE_WRITE);
  long pos = f ? (long)f.size() : -1;
  bool ok = f;
  if (f) {
    char buf[110];
    snprintf_P(buf, sizeof(buf), PSTR("%d\t%s\t%s\t%s\t%d\t%d\t\t"), addCat, addType, addName, unitCode[addUnit], addShelf, addCopies);
    for (char* q = buf; *q; q++) f.write((byte)*q);
    f.write((byte)'\n'); f.close();
  }
  kindsFile = cardOpen("KINDS.TSV");
  if (ok && addCode[0]) {
    File c = cardOpen("CODES.TSV", FILE_WRITE);
    if (c) { char buf[56]; snprintf_P(buf, sizeof(buf), PSTR("%s\t%ld"), addCode, pos); for (char* q = buf; *q; q++) c.write((byte)*q); c.write((byte)'\n'); c.close(); } else ok = false;
  }
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  File m = cardOpen("MOVES.TSV", FILE_WRITE);                                   // history line: shows in Recent changes and goes to the website
  if (m) { char buf[110]; snprintf_P(buf, sizeof(buf), PSTR("A\t%d\t%s\t%s\t%s\t%d\t%d"), addCat, addType, addName, unitCode[addUnit], addShelf, addCopies); m.println(buf); m.close(); webDirty = true; }
  staffUntil = millis() + STAFF_MS;
  backDepth = 0; mode = HOME; justAdded = true; openItem(pos, false);
  strip.clear(); addPlace(unitCode[addUnit], addShelf, LIGHT_ITEM); strip.show();
}
