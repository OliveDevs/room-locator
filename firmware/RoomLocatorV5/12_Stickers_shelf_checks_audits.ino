// 12 Stickers shelf checks audits
// Staff tools on the console: fixing an item's stickers, checking one shelf, auditing a
// whole unit, and shelf ideas.

// ---- an item's stickers (v5.50): staff open an item, press Up, and scan. A new sticker goes on this item; one that is on
// another item moves here (it asks first); one this item already has comes off (it asks first). Each copy of a thing can
// have its own sticker, so a thing can have several. CODES.TSV is written again without the sticker, then gets it back.
void openStickers() { stickerAsk = 0; stickerDone = 0; addCode[0] = '\0'; addProblem[0] = '\0'; go(STICKER); draw(); }
void drawStickers() {
  loadKind(currentKind);
  header("Its stickers", NULL);
  text(14, 66, field[K_NAME], WHITE, BOLD, 452);
  char buf[64];
  if (stickerAsk) {
    tft.fillRect(14, 86, 452, 44, PANEL); text(26, 114, addCode, WHITE, BOLD, 428);
    if (stickerAsk == 1) { textF(14, 162, F("Put this sticker on it?"), WHITE, BOLD); textF(14, 186, F("Scanning it will open this item."), DIM, SMALL); }
    else if (stickerAsk == 2) { loadKind(stickerOther); textF(14, 162, F("This sticker is on another item now:"), WHITE, BOLD); text(14, 186, field[K_NAME], ACCENT, SMALL, 452); textF(14, 210, F("Move it to this one?"), WHITE, SMALL); }
    else { textF(14, 162, F("Take this sticker off it?"), WHITE, BOLD); textF(14, 186, F("Scanning it will find nothing after that."), DIM, SMALL); }
    footer(F("Select = yes      Back = no"));
    return;
  }
  File f = cardOpen("CODES.TSV"); long pos = 0, next; int n = 0;
  while (f && (next = readLine(f, pos)) >= 0) { if (atol(field[1]) == currentKind) { if (n < 4) text(14, 102 + n * 22, field[0], DIM, SMALL, 452); n++; } pos = next; }
  if (f) f.close();
  int y = 102 + (n < 4 ? n : 4) * 22;
  if (n > 4) { snprintf_P(buf, sizeof(buf), PSTR("and %d more"), n - 4); text(14, y, buf, DIM, SMALL); y += 22; }
  if (!n) { textF(14, y, F("No stickers yet."), DIM, SMALL); y += 22; }
  y += 18;
  if (addProblem[0]) { text(14, y, addProblem, RGB(255, 110, 100), SMALL, 452); y += 30; }
  textF(14, y, F("Scan a sticker to put it on this item."), WHITE, BOLD);
  textF(14, y + 26, F("Scan one it has already to take it off."), DIM, SMALL);
  if (stickerDone) doneBar(stickerDone == 1 ? F("Sticker added. Saved on the card.") : stickerDone == 2 ? F("Sticker moved here. Saved on the card.") : F("Sticker taken off. Saved on the card."));
  else footer(F("Back = done"));
  stickerDone = 0;
}
void stickerScanned(char* t) {
  stickerDone = 0; addProblem[0] = '\0';
  if (strncasecmp_P(t, PSTR("RL:"), 3) == 0 || strncasecmp_P(t, PSTR("LOC:"), 4) == 0 || strchr(t, '\t')) { strcpy_P(addProblem, PSTR("That is a console code, not a sticker.")); stickerAsk = 0; draw(); return; }
  if (strlen(t) >= sizeof(addCode)) { strcpy_P(addProblem, PSTR("That code is too long for a sticker.")); stickerAsk = 0; draw(); return; }
  copyText(addCode, t, sizeof(addCode));
  stickerOther = findCode(addCode);
  stickerAsk = stickerOther < 0 ? 1 : stickerOther == currentKind ? 3 : 2;
  draw();
}
void saveSticker() {
  if (!staffOK()) { askPin(AFTER_STICKER); return; }
  File c = cardOpen("CODES.TSV"); cardRemove("CUT.TMP"); File o = cardOpen("CUT.TMP", FILE_WRITE);
  long pos = 0, next, kept = 0; byte last = '\n'; bool ok = o;
  while (ok && c && (next = readLine(c, pos)) >= 0) {             // every sticker but this one, as it was
    if (strcasecmp(field[0], addCode) != 0) { c.seek(pos); for (long i = pos; i < next; i++) { last = c.read(); o.write(last); kept++; } }
    pos = next;
  }
  if (c) c.close();
  if (ok && stickerAsk != 3) {                                     // then this one, on this item
    if (last != '\n') { o.write((byte)'\n'); kept++; }
    char buf[56]; snprintf_P(buf, sizeof(buf), PSTR("%s\t%ld\n"), addCode, currentKind);
    for (char* q = buf; *q; q++) { o.write((byte)*q); kept++; }
  }
  if (o) o.close();
  ok = ok && copyFile("CUT.TMP", "CODES.TSV", kept);
  cardRemove("CUT.TMP");
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  staffUntil = millis() + STAFF_MS;
  stickerDone = stickerAsk; stickerAsk = 0; addCode[0] = '\0';
  draw();
}

// ---- shelf check (v5.51): staff open a shelf, choose "Check this shelf" and scan everything sitting on it, once each.
// A thing that was listed somewhere else moves here (a move on Recent changes, like any other). A thing already listed
// here is ticked off. What is listed here but never scanned stays put: it may be checked out, or on another shelf, and
// the end screen says how many. A shelf whose board was taken out is one space, so its things are checked together.
byte checkU = 0, checkLo = 0, checkN = 0, checkMoved = 0, checkHere = 0; bool checkBad = false;
char checkMsg[46] = "";
// ---- unit audit (v5.51): "Audit this unit" on a unit's screen is a shelf check of every shelf of that unit, one after
// the other. When the last shelf is done, every thing listed on that unit that was never scanned goes on the not-found
// list: an N line in MOVES.TSV, which goes to the website with the next update like any change. Nothing moves for it;
// it keeps its shelf. It comes off the list by itself when it is scanned here again, or when the website says it was
// found (RL:FOUND) or moves it. An audit stopped half-way is kept on the card (AUDIT.TSV) and can be continued.
const int AUDIT_MAX = 512;                       // things, by their line in KINDS.TSV
bool auditOpen = false, auditRun = false;        // an audit is open (kept on the card) / its shelves are being walked through right now
byte auditUnit = 255;                            // the unit it is for
byte auditSeen[AUDIT_MAX / 8];                   // scanned (in this check, or in the whole audit)
uint16_t auditShelves[MAX_UNITS];                // the boards checked in the audit, one bit each
bool isSeen(int i) { return i >= AUDIT_MAX || (auditSeen[i >> 3] & (1 << (i & 7))); }   // (past the end: never called missing)
int kindIndex(long pos) {                        // which line of KINDS.TSV starts at pos
  long p = 0, next; int i = 0; bool was = searching; searching = true;
  while ((next = readLine(kindsFile, p)) >= 0 && p != pos) { p = next; i++; }
  searching = was; return i;
}
bool checkBelongs() {                            // the kind in `line` is listed on the shelf being checked, and is still in Lending
  int u = findUnit(field[K_UNIT]);
  return u == checkU && unitCount[u] && spaceLo(u, atoi(field[K_SHELF])) == checkLo && atoi(field[K_COPIES]) != 0;
}
bool auditMissing() {                            // the kind in `line` is on a checked shelf of the audit, and still in Lending
  int u = findUnit(field[K_UNIT]); if (u < 0 || !unitCount[u] || atoi(field[K_COPIES]) == 0) return false;
  byte lo = spaceLo(u, atoi(field[K_SHELF])); return lo >= 1 && lo <= 16 && (auditShelves[u] & (1 << (lo - 1)));
}
void saveAudit() {
  cardRemove("AUDIT.TSV"); if (!auditOpen) return;
  File f = cardOpen("AUDIT.TSV", FILE_WRITE); if (!f) return;
  char buf[96];                                                    // (three lines: two of things scanned, one of shelves checked)
  for (int part = 0; part < 2; part++) { strcpy_P(buf, PSTR("SEEN\t")); for (int i = part * 32; i < part * 32 + 32; i++) snprintf_P(buf + strlen(buf), 3, PSTR("%02x"), auditSeen[i]); f.println(buf); }
  snprintf_P(buf, sizeof(buf), PSTR("UNIT\t%s"), auditUnit < unitTotal ? unitCode[auditUnit] : ""); f.println(buf);
  strcpy_P(buf, PSTR("SHELVES\t")); for (byte u = 0; u < MAX_UNITS; u++) snprintf_P(buf + strlen(buf), 5, PSTR("%04x"), auditShelves[u]); f.println(buf);
  f.close();
}
void loadAudit() {
  auditOpen = false; auditRun = false; auditUnit = 255; memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));
  File f = cardOpen("AUDIT.TSV"); if (!f) return;
  long pos = 0; byte part = 0;
  while ((pos = readLine(f, pos)) >= 0) {
    if (strcmp_P(field[0], PSTR("UNIT")) == 0) { auditUnit = unitIndex(field[1]); continue; }
    if (strcmp_P(field[0], PSTR("SEEN")) == 0 && part < 2) { for (int i = 0; i < 32 && field[1][i * 2] && field[1][i * 2 + 1]; i++) { char h[3] = {field[1][i * 2], field[1][i * 2 + 1], 0}; auditSeen[part * 32 + i] = strtoul(h, NULL, 16); } part++; }
    else if (strcmp_P(field[0], PSTR("SHELVES")) == 0) for (byte u = 0; u < MAX_UNITS && field[1][u * 4]; u++) { char h[5]; memcpy(h, field[1] + u * 4, 4); h[4] = 0; auditShelves[u] = strtoul(h, NULL, 16); }
  }
  f.close();
  auditOpen = auditUnit != 255;                                    // (a file without its unit is from an older version: dropped)
  if (!auditOpen) { memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves)); }
}
bool clearNotFound() { File m = cardOpen("MOVES.TSV", FILE_WRITE); if (!m) return false; m.write((const uint8_t*)"N\t*\t0\r\n", 7); m.close(); webDirty = true; return true; }   // one line: every mark before it is off
// the latest not-found mark for this thing is "not found": write that it was found again. True when something was written
bool foundAgain(unsigned long key) {
  char want[7]; snprintf_P(want, 7, PSTR("%02x%02x%02x"), (byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255));
  File f = cardOpen("MOVES.TSV"); long pos = 0; char last = '0'; bool sawMark = false;
  while (f && (pos = readLine(f, pos)) >= 0) if (field[0][0] == 'N' && !field[0][1] && (field[1][0] == '*' || strcasecmp(field[1], want) == 0)) { last = field[2][0]; sawMark = true; }   // ("N * 0": the whole list was cleared)
  if (f) f.close();
  if (last == '0' && !sawMark && inNotFoundFile(want)) last = '1';   // kept from before the last tidy-up
  if (last != '1') return false;
  byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), 0, 0, 0};
  return saveChange('N', a);
}
void startCheck() {
  checkU = fromUnit; checkLo = fromLo; checkN = checkMoved = checkHere = 0; checkBad = false; checkMsg[0] = '\0';
  auditRun = false;
  if (auditOpen) { auditOpen = false; auditUnit = 255; saveAudit(); memset(auditShelves, 0, sizeof(auditShelves)); }   // a single shelf check ends an unfinished unit audit
  memset(auditSeen, 0, sizeof(auditSeen));
  go(CHECK); draw();
}
void checkLights() { strip.clear(); addSpace(checkU, checkLo, LIGHT_SHELF); strip.show(); }
// the things listed on this shelf that were not scanned: how many, and the first `show` names drawn from y down
byte checkMissing(byte show, int y) {
  byte n = 0; long pos = 0, next; int i = 0;
  while ((next = readLine(kindsFile, pos)) >= 0) {
    bool missing = checkBelongs() && !isSeen(i); i++;
    if (missing) { if (n < show) text(30, y + n * 22, field[K_NAME], WHITE, SMALL, 436); if (n < 255) n++; }
    pos = next;
  }
  return n;
}
void drawCheck() {
  char buf[60];
  if (auditRun) {
    byte all = 0, done = 0; for (byte n = 1; n <= unitCount[checkU] && n <= 16; n++) if (hasBoard(checkU, n)) { all++; if (auditShelves[checkU] & (1 << (n - 1))) done++; }
    snprintf_P(buf, sizeof(buf), PSTR("shelf %d of %d"), done + 1, all); header("Unit audit", buf);
  } else header("Shelf check", NULL);
  snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d"), unitName[checkU], checkLo); text(18, 76, buf, WHITE, TITLE, 450);
  snprintf_P(buf, sizeof(buf), PSTR("%d scanned: %d already here, %d moved here"), checkN, checkHere, checkMoved); text(18, 104, buf, checkMoved ? GREEN : DIM, SMALL, 450);
  if (checkMsg[0]) text(18, 136, checkMsg, checkBad ? ACCENT : WHITE, BOLD, 450);
  else textF(18, 136, F("Scan each thing on the shelf, once."), WHITE, BOLD);
  textF(18, 170, F("Listed here, not scanned yet"), DIM, SMALL);
  byte left = checkMissing(4, 194);
  if (!left) textF(30, 194, F("Nothing: every listed thing was scanned"), GREEN, SMALL);
  else if (left > 4) { snprintf_P(buf, sizeof(buf), PSTR("and %d more"), left - 4); text(30, 194 + 4 * 22, buf, DIM, SMALL); }
  footer(auditRun ? F("Back = next shelf     Select = stop for now") : F("Scan what is on the shelf.   Back = done"));
  checkLights();
}
void checkScanned(char* t) {
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;              // still working: staff mode stays open
  checkBad = true;
  long kind = (strncasecmp_P(t, PSTR("RL:"), 3) == 0 || strncasecmp_P(t, PSTR("LOC:"), 4) == 0) ? -1 : findCode(t);
  if (kind < 0) { strcpy_P(checkMsg, PSTR("That is not a sticker this console knows")); draw(); return; }
  int idx = kindIndex(kind);
  loadKind(kind);
  unsigned long key = nameCode(field[K_NAME]); char name[28]; copyText(name, field[K_NAME], sizeof(name));
  if (isSeen(idx)) { snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: scanned already"), name); draw(); return; }
  if (atoi(field[K_COPIES]) == 0) { snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: taken out of Lending"), name); draw(); return; }
  if (checkBelongs()) { checkHere++; snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: already here"), name); }
  else {
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), checkU, checkLo, 0};
    const __FlashStringHelper* why = NULL;
    if (!quietSave('I', a, key, &why)) { strncpy_P(checkMsg, (const char*)why, sizeof(checkMsg) - 1); checkMsg[sizeof(checkMsg) - 1] = '\0'; draw(); return; }
    checkMoved++; snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: moved here"), name);
  }
  auditSeen[idx >> 3] |= 1 << (idx & 7); if (checkN < 255) checkN++;
  foundAgain(key);                                                 // it was on a not-found list: not any more
  if (auditRun) saveAudit();
  checkBad = false; draw();
}
void finishCheck() {
  char buf[60];
  byte moved = checkMoved, here = checkHere;
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header("Shelf check done", NULL);
  snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d"), unitName[checkU], checkLo); text(18, 84, buf, WHITE, TITLE, 450);
  snprintf_P(buf, sizeof(buf), PSTR("%d moved here, %d already here"), moved, here); text(18, 122, buf, moved ? GREEN : WHITE, SMALL, 450);
  tft.fillRect(0, 150, 480, 140, BG);
  byte left = checkMissing(0, 0);
  if (left) {
    snprintf_P(buf, sizeof(buf), PSTR("%d listed here were not scanned."), left); text(18, 156, buf, WHITE, SMALL, 450);
    textF(18, 180, F("They may be checked out. Their shelf stays the same."), DIM, SMALL);
    textF(18, 204, F("To list them as not found, audit the whole unit."), DIM, SMALL);
  }
  if (moved) { textF(18, 240, F("Review the moves under Recent changes."), WHITE, SMALL); doneBar(F("Saved.   Select = update the website")); offerSync = true; }
  else footer(F("Any button = Home"));
}
void saveTheAudit() {
  int n = 0, i = 0; long pos = 0, next; bool ok = true;
  while ((next = readLine(kindsFile, pos)) >= 0) {
    if (auditMissing() && !isSeen(i)) {
      unsigned long key = nameCode(field[K_NAME]); byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), 1, 0, 0};
      if (saveChange('N', a)) n++; else ok = false;
    }
    i++; pos = next;
  }
  char buf[56]; copyText(buf, auditUnit < unitTotal ? unitName[auditUnit] : "", 20); strcat_P(buf, PSTR(": audit saved"));
  auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header(buf, NULL);
  snprintf_P(buf, sizeof(buf), n == 1 ? PSTR("%d thing was not found") : PSTR("%d things were not found"), n); text(18, 84, buf, WHITE, TITLE, 450);
  if (!ok) textF(18, 122, F("Some could not be written: is the SD card locked?"), ACCENT, SMALL);
  else if (n) { textF(18, 122, F("They keep their shelves. After the update they are"), WHITE, SMALL); textF(18, 146, F("on the staff page's Not found list. Scanning one"), WHITE, SMALL); textF(18, 170, F("here later takes it off."), WHITE, SMALL); }
  else textF(18, 122, F("Everything on the checked shelves was scanned."), GREEN, SMALL);
  if (n || webDirty) { doneBar(F("Saved.   Select = update the website")); offerSync = true; } else footer(F("Any button = Home"));
}
// One unit at a time: "Audit this unit" on a unit's screen walks through its shelves from the top. Back = this shelf is
// done, on to the next; Select = stop for now (the unit's screen then offers "Continue the audit"). After the last shelf
// the audit is saved by itself.
byte nextAuditShelf(byte u) { for (byte n = unitCount[u] > 16 ? 16 : unitCount[u]; n >= 1; n--) if (hasBoard(u, n) && !(auditShelves[u] & (1 << (n - 1)))) return n; return 0; }
void auditShelf(byte lo) { checkU = auditUnit; checkLo = lo; checkN = checkMoved = checkHere = 0; checkBad = false; checkMsg[0] = '\0'; }
void startUnitAudit(byte u) {
  if (!(auditOpen && auditUnit == u)) { auditOpen = true; auditUnit = u; memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves)); saveAudit(); }   // a new audit (one left unfinished on another unit is dropped)
  byte lo = nextAuditShelf(u);
  if (!lo) { saveTheAudit(); return; }
  auditRun = true; auditShelf(lo); go(CHECK); draw();
}
void auditNextShelf() {                          // Back during a unit audit
  if (checkLo >= 1 && checkLo <= 16) { auditShelves[auditUnit] |= 1 << (checkLo - 1); saveAudit(); }
  byte lo = nextAuditShelf(auditUnit);
  if (lo) { auditShelf(lo); draw(); return; }
  auditRun = false; header("Unit audit", NULL); textF(18, 90, F("Saving..."), WHITE, SMALL); saveTheAudit();
}
// ---- shelf ideas (v5.50): staff mode, between the units and Recent changes. The console counts what is on every shelf
// and suggests up to five changes: two neighbouring shelves that hold three things or fewer between them could share one
// space (take the board between them out), and a tall shelf with eight things or more could get its board back. It never
// changes anything itself: Select opens that unit, where the usual steps do it.
void findIdeas() {
  byte n[MAX_UNITS][17]; memset(n, 0, sizeof(n));               // things on each shelf, by the board they sit on
  long pos = 0, next;
  while ((next = readLine(kindsFile, pos)) >= 0) { int u = findUnit(field[K_UNIT]); if (u >= 0 && unitCount[u] && atoi(field[K_COPIES]) != 0) { byte lo = spaceLo(u, atoi(field[K_SHELF])); if (lo >= 1 && lo <= 16 && n[u][lo] < 255) n[u][lo]++; } pos = next; }
  ideaCount = 0;
  byte score[5];
  for (byte u = 0; u < unitTotal; u++) {
    if (unitCount[u] < 2 || unitCount[u] > 16) continue;
    bool peg = strcasecmp_P(unitCode[u], PSTR("CBL")) == 0;        // the Cables pegboard (shelf 4) has no board to take out
    for (byte lo = 1; lo <= unitCount[u]; ) {
      byte hi = spaceHi(u, lo), up = hi + 1, kind = 255, a = lo, b = 0, things = 0, sc = 0;
      if (hi > lo && n[u][lo] >= 8) { kind = 1; b = lo + (hi - lo + 1) / 2; things = n[u][lo]; sc = 0; }                              // crowded and tall: put a board back
      else if (up <= unitCount[u] && !(peg && up >= 4)) { byte t = n[u][lo] + n[u][up]; if (t <= 3) { kind = 0; b = up; things = t; sc = t ? t : 4; } }   // two quiet neighbours: share
      if (kind != 255) {
        byte at = ideaCount < 5 ? ideaCount : 5;
        while (at > 0 && score[at - 1] > sc) at--;
        if (at < 5) {
          for (byte j = (ideaCount < 5 ? ideaCount : 4); j > at; j--) { ideaU[j] = ideaU[j - 1]; ideaA[j] = ideaA[j - 1]; ideaB[j] = ideaB[j - 1]; ideaN[j] = ideaN[j - 1]; ideaKind[j] = ideaKind[j - 1]; score[j] = score[j - 1]; }
          ideaU[at] = u; ideaA[at] = a; ideaB[at] = b; ideaN[at] = things; ideaKind[at] = kind; score[at] = sc;
          if (ideaCount < 5) ideaCount++;
        }
      }
      lo = hi + 1;
    }
  }
}
// Start over asks for the word RESET, letter by letter, before the PIN: it erases every change, so it should take a
// moment of meaning it (v5.50). A wrong letter starts the word again.
void resetLetter(char c) {
  const char* word = "RESET";
  if (c == word[resetLen]) { resetLen++; resetPick = 0; resetWrong = false; if (resetLen == 5) { popScreen(); askPin(AFTER_RESET); return; } }
  else { resetLen = 0; resetPick = 0; resetWrong = true; }
  draw();
}
void drawResetWord() {
  header("Start over", NULL);
  textF(14, 70, F("To be sure, type RESET."), WHITE, BOLD);
  textF(14, 96, F("Up / Down picks a letter, Select adds it."), DIM, SMALL);
  for (byte i = 0; i < 5; i++) {
    int x = 14 + i * 64; bool now = i == resetLen;
    tft.fillRect(x, 120, 54, 66, now ? PICKED : PANEL); if (now) tft.drawRect(x, 120, 54, 66, ACCENT);
    char ch[2] = { i < resetLen ? "RESET"[i] : now ? (char)('A' + resetPick) : ' ', 0 };
    if (ch[0] != ' ') { useFont(TITLE); text(x + (54 - textWidth(ch)) / 2, 166, ch, i < resetLen ? WHITE : ACCENT, TITLE); }
  }
  if (resetWrong) textF(14, 222, F("That letter is not right. Start the word again."), RGB(255, 110, 100), SMALL);
  else textF(14, 222, F("Then the PIN. It erases every change."), DIM, SMALL);
  footer(F("Back = delete a letter, or cancel"));
}
void drawIdeas() {
  header("Shelf ideas", NULL);
  if (!ideaCount) { textF(18, 90, F("Every shelf looks fine."), WHITE, BOLD); textF(18, 116, F("Nothing to change right now."), DIM, SMALL); footer(F("Back")); return; }
  char buf[64];
  for (byte i = 0; i < ideaCount; i++) {
    int y = 46 + i * 49; bool on = i == cursor;
    tft.fillRect(10, y, 460, 45, on ? PICKED : PANEL); if (on) tft.fillRect(10, y, 5, 45, ACCENT);
    if (ideaKind[i]) snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d (tall)"), unitName[ideaU[i]], ideaA[i]);
    else snprintf_P(buf, sizeof(buf), PSTR("%s, shelves %d and %d"), unitName[ideaU[i]], ideaA[i], ideaB[i]);
    text(24, y + 19, buf, WHITE, BOLD, 440);
    if (ideaKind[i]) snprintf_P(buf, sizeof(buf), PSTR("%d things crowded. Put board %d back?"), ideaN[i], ideaB[i]);
    else if (ideaN[i] == 1) snprintf_P(buf, sizeof(buf), PSTR("1 thing on both. Take board %d out?"), ideaB[i]);
    else if (ideaN[i]) snprintf_P(buf, sizeof(buf), PSTR("%d things on both. Take board %d out?"), ideaN[i], ideaB[i]);
    else snprintf_P(buf, sizeof(buf), PSTR("Both empty. Take board %d out for something tall?"), ideaB[i]);
    text(24, y + 38, buf, DIM, SMALL, 440);
  }
  footer(F("Select: open that unit to do it     Back"));
}
void openIdea() {                                // the unit's side view, on the board to take out or the groove to fill
  byte i = cursor; if (i >= ideaCount) return;
  stage = ST_FROM; moveWhat = W_ITEM;
  openUnit(ideaU[i]);
  byte want = ideaKind[i] ? ROW_GROOVE + ideaB[i] : ideaB[i];
  for (byte r = 0; r < rowCount; r++) if (row[r] == want) cursor = r;
  draw(); preview();
}
