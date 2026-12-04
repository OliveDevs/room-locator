// 15 Scans and typing
// What happens when something is scanned or typed: a search, a barcode, or a staff code.

// ============================== Scans and typing ==============================
void scannedKind(long kind) {
  loadKind(kind); if (foundAgain(nameCode(field[K_NAME]))) justFound = true;     // it was on an audit's not-found list: here it is
  if (mode == PUTAWAY) { listIsKit = false; addToPutAway(kind); }
  else if (mode == ITEM && itemWasScanned && kind != currentKind) { clearPutAway(); addToPutAway(currentKind); addToPutAway(kind); backDepth = 0; mode = PUTAWAY; }
  else { backDepth = 0; mode = HOME; openItem(kind, true); return; }
  rowCount = listCount; cursor = listCount - 1;
  draw();
}
// a shelf label, like LOC:AUD-3. With an item open it says where the item goes; otherwise it shows what is on that shelf
void scannedShelf(char* label) {
  char* dash = strrchr(label, '-');
  if (!dash) return;
  *dash = '\0';
  char unit[5]; copyText(unit, label + 4, sizeof(unit)); byte shelf = atoi(dash + 1);
  int u = findUnit(unit);
  bool movingThing = mode == ITEM || ((mode == MAP || mode == UNITVIEW) && stage == ST_TO && moveWhat == W_ITEM);
  if (movingThing) {                                                            // a thing is open: the label says where it goes (or checks it)
    if (u < 0 || (unitCount[u] && (shelf < 1 || shelf > unitCount[u]))) return;   // not a real place: ignore it, the move carries on
    if (mode == ITEM) { moveFromDepth = backDepth; moveWhat = W_ITEM; }
    stage = ST_TO; toNewBoard = false;
    moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, shelf) : 0; go(MOVEOK); draw();
    return;
  }
  strcpy(shelfUnit, unit); shelfNumber = u >= 0 && shelf >= 1 && shelf <= unitCount[u] ? spaceLo(u, shelf) : shelf;
  backDepth = 0; mode = HOME; stage = ST_FROM; go(SHELF); loadShelf();
  draw(); strip.clear(); addPlace(shelfUnit, shelfNumber, LIGHT_SHELF); strip.show();
}
// everything that arrives as text ends up here: a scan, a typed search, or a line from the laptop
void entered(char* textIn) {
  sleepTaps = 0;
  lastActivity = millis();
  wakeUp(false);
  while (*textIn == ' ') textIn++;
  if (!*textIn) return;
  if (strcasecmp_P(textIn, PSTR("CLEAR")) == 0) { clearPutAway(); homeCursor = 0; goHome(); return; }
  if (mode == PIN) return;                                                      // scans wait while the PIN is typed
  if (mode == ADDNEW) { addScanned(textIn); return; }
  if (mode == STICKER) { stickerScanned(textIn); return; }
  if (mode == CHECK) { checkScanned(textIn); return; }
  if (strncasecmp_P(textIn, PSTR("RL:KIT:"), 7) == 0) { kitCode(textIn + 7); return; }      // a kit from the website: lights only, no PIN
  if (strncasecmp_P(textIn, PSTR("RL:"), 3) == 0) {                            // a code made on the website's staff page
    queryLen = 0; query[0] = '\0'; live = false; livePending = false;   // a staff code ends any search that was being typed
    if (staffOK() || strncasecmp_P(textIn, PSTR("RL:GOT:"), 7) == 0) runCode(textIn);   // the website's answer needs no PIN: it moves nothing and shows nothing
    else { if (textIn != scanBuf) { copyText(scanBuf, textIn, BIG_CODE); scanLen = 0; scanDone = false; } pendingInScan = true; askPin(AFTER_CODE); }   // it waits in scanBuf
    return;
  }
  if (SHELF_LABELS && strncasecmp_P(textIn, PSTR("LOC:"), 4) == 0 && strrchr(textIn, '-')) { scannedShelf(textIn); return; }
  long kind = findCode(textIn);
  if (kind >= 0) { queryLen = 0; query[0] = '\0'; scannedKind(kind); return; }
  copyText(query, textIn, sizeof(query)); queryLen = 0; live = false; livePending = false;      // not a barcode: search for it
  if (mode == PUTAWAY) clearPutAway();
  openResults(); loadResults();
  if (rowCount == 1) { mode = HOME; backDepth = 0; openItem(row[0], false); return; }
  draw();
}
void liveSearch() {                              // show what matches the letters typed so far
  if (mode == PUTAWAY) clearPutAway();
  if (!live || mode != RESULTS) { openResults(); live = true; }   // (also when a search was left open and another screen is up now)
  loadResults();
  if (keyCount) { livePending = true; liveAt = millis(); return; }   // more letters arrived while it searched: wait for them, then search once
  cursor = 0; draw();
  if (keyCount) { livePending = true; liveAt = millis(); }           // (same, if they arrived while the list was being drawn)
}
void typed(byte c) {                            // one key from the keyboard
  sleepTaps = 0;
  lastActivity = millis();
  wakeUp(false);
  if (c == 0x7F) c = 0x08;                                       // some keyboards send DEL (0x7F) for the delete key: treat it as backspace
  if (c == 0x1B) { pressed(B_BACK); return; }                    // Esc works like the Back button
  if (mode == ADDNEW || mode == STICKER) { if (c == 0x0D || c == 0x0A) pressed(B_SELECT); else if (c == 0x08) pressed(B_BACK); return; }
  if (mode == RESETWORD) { if (isalpha(c)) resetLetter(toupper(c)); else if (c == 0x08) pressed(B_BACK); return; }
  if (mode == PIN) {                                             // the keyboard types the PIN
    if (c >= '0' && c <= '9') pinKey(c);
    else if (c == 0x08) pressed(B_BACK);
    return;
  }
  if (c == 0x0D || c == 0x0A) {
    if (queryLen == 0) { pressed(B_SELECT); return; }
    if (live && !livePending && mode == RESULTS && rowCount > 0) { openItem(row[cursor], false); return; }   // Enter opens the highlighted result (if the list is up to date)
    char sent[32]; strcpy(sent, query); entered(sent); return;
  }
  if (c == 0x08) { if (!queryLen) { if (live) back(); return; }               // nothing typed: nothing to delete
    query[--queryLen] = '\0'; if (!queryLen) { if (live) back(); else draw(); return; } liveAt = millis(); livePending = true; }
  else if (c >= 32 && c < 127) {                                 // a letter, digit or symbol
    if (queryLen >= sizeof(query) - 1) return;                   // the search box is full
    query[queryLen++] = c; query[queryLen] = '\0'; liveAt = millis(); livePending = true;
  }
  else { Serial.print(F("Unknown key 0x")); Serial.println(c, HEX); return; }     // so a key's code can be looked up in the Serial Monitor
  if (!keyCount) drawTyping();                                   // several keys waiting: draw the bar once, after the last
}
