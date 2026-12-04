// 10 Moving things and shelves
// Moving one thing, a whole shelf, swapping shelves or units, and taking a board out or
// putting one back. Each change is saved as a line in MOVES.TSV.

// ============================== Moving things and changing shelves ==============================
void askPin(byte after);                         // (below) the staff PIN screen
// two ways in: Down on a thing's page (move that thing), or the grey bar on Home (pick a unit on the map, then a shelf)
void openMap(byte focusUnit) {                   // the map screen, cursor on focusUnit if it is in the list
  go(MAP); loadMapUnits();
  for (byte i = 0; i < rowCount; i++) if (row[i] == focusUnit) cursor = i;
  draw(); preview();
}
void openUnit(byte u) {                          // the side view of one unit
  viewUnit = u; go(UNITVIEW); countThings(u); loadUnitRows();
  draw(); preview();
}
void startMove() {                              // from a thing's page: pick a unit on the map, then a shelf, then say yes
  loadKind(currentKind);
  int here = findUnit(field[K_UNIT]);
  moveFromDepth = backDepth; moveWhat = W_ITEM; stage = ST_TO; toNewBoard = false;
  openMap(here >= 0 ? here : 0);
}
void startOrganize() {
  moveWhat = W_ITEM; stage = ST_FROM; backDepth = 0; mode = HOME; openMap(ROW_PHONE);
}
void pickedUnit(byte u) {                       // Select on the map
  if (u == ROW_PHONE) {
    if (rowCount > 1 && row[1] < ROW_AUDIT) { cursor = 1; drawMapBody(); preview(); }
    return;
  }
  if (u == ROW_IDEAS) { header("Shelf ideas", NULL); textF(18, 90, F("Looking at every shelf..."), WHITE, SMALL); findIdeas(); go(IDEAS); rowCount = ideaCount; draw(); preview(); return; }
  if (u == ROW_RECENT) { go(RECENT); loadRecent(); draw(); lightsOff(); return; }
  if (u == ROW_SYNC) { go(SYNC); syncPage = 0; syncPages = countSyncPages(); draw(); lightsOff(); return; }
  if (u == ROW_PIN) { askPin(AFTER_NEWPIN); return; }
  if (u == ROW_RESET) { resetYes = false; go(RESETASK); draw(); lightsOff(); return; }   // first a screen that spells it out, then the PIN                           // the PIN that is in use now is always asked first, even if staff just typed it
  if (stage == ST_FROM) { openUnit(u); return; }
  moveToUnit = u; toNewBoard = false;
  if (moveWhat == W_UNIT) { go(MOVEOK); draw(); return; }
  if (unitCount[u] == 0) { moveToShelf = 0; go(MOVEOK); draw(); return; }      // a place with no lights has no shelves to pick
  openUnit(u);
  if (moveWhat == W_ITEM) {                                                     // start on the shelf it is on now, if it is this unit
    loadKind(currentKind);
    if (findUnit(field[K_UNIT]) == u) { byte lo = spaceLo(u, atoi(field[K_SHELF])); for (byte i = 0; i < rowCount; i++) if (row[i] == lo) cursor = i; }
    draw(); preview();
  }
}
void pickedRow(byte r) {                         // Select on the side view
  if (stage == ST_FROM) {
    fromUnit = viewUnit;
    if (r == ROW_UNIT_AUDIT) { startUnitAudit(viewUnit); return; }
    if (r == ROW_SWAP_UNIT) { moveWhat = W_UNIT; stage = ST_TO; openMap(viewUnit); return; }
    if (r > ROW_GROOVE) { moveWhat = W_ADDBOARD; fromLo = r - ROW_GROOVE; go(MOVEOK); draw(); return; }
    fromLo = r; fromHi = spaceHi(viewUnit, r); fromCount = thingCount[r];
    go(ACTIONS); loadActions(); draw(); preview(); return;
  }
  moveToUnit = viewUnit; toNewBoard = r > ROW_GROOVE; moveToShelf = toNewBoard ? r - ROW_GROOVE : r; swapShelves = false;
  if (moveWhat == W_SHELF && !toNewBoard && !atMoveTarget() && thingCount[moveToShelf]) { go(ACTIONS); loadActions(); draw(); preview(); return; }   // somebody lives there: together or swap?
  go(MOVEOK); draw();
}
void startCheck();                               // (shelf check, below)
void pickedAction(byte a) {
  if (a == A_CHECK) { startCheck(); return; }
  if (a == A_OPEN) { strcpy(shelfUnit, unitCode[fromUnit]); shelfNumber = fromLo; go(SHELF); loadShelf(); draw(); lightsOff(); addSpace(fromUnit, fromLo, LIGHT_SHELF); strip.show(); return; }
  if (a == A_MOVEALL) { moveWhat = W_SHELF; stage = ST_TO; openMap(fromUnit); return; }
  if (a == A_REMOVE) { moveWhat = W_DELBOARD; go(MOVEOK); draw(); return; }
  swapShelves = a == A_SWAP; go(MOVEOK); draw();
}
bool saveOrSay(char type, const byte* a, unsigned long key) {     // writes one change, or says why it could not
  if (!moveListHasRoom(type, key)) { header("Change list is full", NULL); textF(18, 90, F("Update the website: Send to website, then scan"), WHITE, SMALL); textF(18, 114, F("its answer here. The console then makes room"), WHITE, SMALL); textF(18, 138, F("by itself."), WHITE, SMALL); footer(F("Back")); return false; }
  if (!saveChange(type, a)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return false; }
  rememberChange(type, a);
  return true;
}
bool setBoard(byte u, byte n, bool on, bool withS) {     // also adds a B line to MOVES.TSV (history, undo, website)
  uint16_t was = unitBoards[u];
  if (on) unitBoards[u] |= (1 << (n - 1)); else unitBoards[u] &= ~(1 << (n - 1));
  byte b[6] = {u, n, (byte)on, (byte)withS, 0, 0};
  if (saveBoards()) { saveChange('B', b); return true; }
  unitBoards[u] = was; header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back"));
  return false;
}
void showDone(byte u) {                          // after a change: the map, then the unit that changed, saying "Done"
  backDepth = 0; mode = HOME; stage = ST_FROM;
  go(MAP); loadMapUnits(); for (byte i = 0; i < rowCount; i++) if (row[i] == u) cursor = i;
  openUnit(u); justChanged = true; draw(); preview();
}
void doMove() {
  if (!staffOK()) { askPin(AFTER_DOMOVE); return; }
  staffUntil = millis() + STAFF_MS;
  if (moveWhat == W_ITEM) {
    loadKind(currentKind);
    unsigned long key = nameCode(field[K_NAME]);
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), moveToUnit, moveToShelf, 0};
    if (!moveListHasRoom('I', key)) { saveOrSay('I', a, key); return; }
    if (toNewBoard && !setBoard(moveToUnit, moveToShelf, true, false)) return;
    if (!saveOrSay('I', a, key)) return;
    backDepth = moveFromDepth; mode = ITEM; stage = ST_FROM; justMoved = true; draw(); return;
  }
  byte a[6] = {fromUnit, fromLo, fromHi, moveToUnit, moveToShelf, 0};
  if (moveWhat == W_SHELF) {
    if (!moveListHasRoom('S', 0)) { saveOrSay('S', a, 0); return; }
    if (toNewBoard && !setBoard(moveToUnit, moveToShelf, true, false)) return;
    fromHi = spaceHi(fromUnit, fromLo);                                          // the shelf being moved, as it is now
    a[2] = fromHi;
    if (swapShelves) { a[5] = spaceHi(moveToUnit, moveToShelf); if (!saveOrSay('X', a, 0)) return; }
    else if (!saveOrSay('S', a, 0)) return;
    doneNote = 1; showDone(moveToUnit); return;
  }
  if (moveWhat == W_UNIT) {                                                     // only a line in the file: units are swapped when the file is read
    a[1] = moveToUnit;
    if (auditOpen) { auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditShelves, 0, sizeof(auditShelves)); }   // the units are trading places: an unfinished audit is dropped
    if (!saveChange('U', a)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
    swapUnits(fromUnit, moveToUnit); doneNote = 2; showDone(moveToUnit); return;
  }
  if (moveWhat == W_ADDBOARD) { if (setBoard(fromUnit, fromLo, true, false)) showDone(fromUnit); return; }
  // W_DELBOARD: the things on it now sit on the shelf below
  byte below = spaceLo(fromUnit, fromLo - 1);
  if (fromCount) { a[1] = fromLo; a[2] = spaceHi(fromUnit, fromLo); a[3] = fromUnit; a[4] = below; if (!saveOrSay('S', a, 0)) return; }
  if (!setBoard(fromUnit, fromLo, false, fromCount > 0)) return;
  showDone(fromUnit);
}
