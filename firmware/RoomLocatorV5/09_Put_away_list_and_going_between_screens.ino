// 09 Put away list and going between screens
// The put-away list (several returned things lit at once) and moving from one screen to
// the next.

// ============================== Put-away list ==============================
// a scanned thing: the first one shows where it lives; a second, different one starts the put-away list
void clearPutAway() { listCount = 0; rowCount = 0; listIsKit = false; }
void addToPutAway(long kind) {
  for (byte i = 0; i < listCount; i++) if (listKind[i] == kind) return;      // already on it
  if (listCount >= MAX_LIST) return;
  loadKind(kind);
  int led = atoi(field[K_COPIES]) == 0 ? -1 : ledFor(field[K_UNIT], atoi(field[K_SHELF]));   // taken out of Lending: no light (v5.51)
  byte color = listCount % 6;
  for (byte i = 0; i < listCount; i++) if (led >= 0 && listLed[i] == led) color = listColor[i];   // same shelf: same colour and blink
  listKind[listCount] = kind; listLed[listCount] = led; listSpan[listCount] = spanFor(field[K_UNIT], atoi(field[K_SHELF])); listColor[listCount] = color; listCount++;
}

// ============================== Going between screens ==============================
void go(byte next) {                            // open a screen, remembering where Back should return to
  if (backDepth < BACK_MAX) { backTo[backDepth] = mode; backCursor[backDepth] = cursor; backStage[backDepth] = stage; backView[backDepth] = viewUnit; backDepth++; }
  mode = next; cursor = 0;
}
void goHome() { staffUntil = 0; homeMessage = false; mode = HOME; backDepth = 0; stage = ST_FROM; cursor = 0; queryLen = 0; query[0] = '\0'; live = false; livePending = false; lightsOff(); draw(); }
void openItem(long kind, bool scanned) { queryLen = 0; live = false; livePending = false; currentKind = kind; itemWasScanned = scanned; go(ITEM); draw(); }
void openResults() { backDepth = 0; mode = HOME; go(RESULTS); }          // the search screen, as the first screen after Home

void back() {
  if (mode == HOME && backDepth == 0 && !queryLen && !live && !homeMessage && homeCursor == 0) return;   // already at the start: nothing to redraw
  if (live) { live = false; livePending = false; queryLen = 0; }            // leaving a live search: forget what was typed
  if (queryLen && mode != RESULTS) { queryLen = 0; query[0] = '\0'; draw(); return; }   // first Back just clears what was typed
  if (mode == PUTAWAY) { clearPutAway(); goHome(); return; }
  if (backDepth == 0) { goHome(); return; }
  backDepth--; mode = backTo[backDepth]; byte c = backCursor[backDepth]; stage = backStage[backDepth]; viewUnit = backView[backDepth];
  if (mode == PUTAWAY && listCount == 0) { goHome(); return; }
  if (mode == HOME) { goHome(); return; }
  lightsOff();
  reload(); cursor = c < rowCount ? c : 0;
  draw(); preview();
}
