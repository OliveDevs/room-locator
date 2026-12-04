// 14 Buttons
// What Up, Down, Select and Back do on each screen.

// ============================== Buttons ==============================
void moveCursor(byte b) {                       // Up or Down in a list
  byte firstBefore = firstVisibleRow(), was = cursor;
  cursor = b == B_UP ? (cursor + rowCount - 1) % rowCount : (cursor + 1) % rowCount;
  if (mode == MAP) { preview(); drawMapBody(was); return; }    // lights first: they are what people look at
  if (firstVisibleRow() != firstBefore) { preview(); draw(); return; }
  preview();
  drawRows(was, cursor);                                       // same page: only the two rows that changed are drawn again
  char right[16]; snprintf_P(right, sizeof(right), PSTR("%d of %d"), cursor + 1, rowCount);
  headRight(right);
}
void pressed(byte b) {                          // Up, Down, Select or Back, from a button, the keyboard or the laptop
  lastActivity = millis();
  if (asleep) { wakeUp(true); return; }                           // the first press only wakes the dog
  if (b == B_BACK && mode == HOME && !backDepth && !queryLen && !live && !homeMessage) {
    if (lastActivity - lastSleepTap > 800) sleepTaps = 0;
    lastSleepTap = lastActivity;
    if (++sleepTaps == 4) { homeCursor = 0; drawSleep(); }
    return;
  }
  sleepTaps = 0;
  if (mode == ADDNEW && b == B_BACK && addStep > 1) { addStep--; addProblem[0] = '\0'; draw(); return; }
  if (mode == STICKER) {                                           // Select says yes to what the screen asks; Back says no, then leaves
    if (b == B_BACK && (stickerAsk || addProblem[0])) { stickerAsk = 0; addProblem[0] = '\0'; draw(); return; }
    if (b == B_SELECT && stickerAsk) { saveSticker(); return; }
    if (b != B_BACK) return;
  }
  if (mode == PIN && b == B_BACK && pinLen > 0) { pinLen--; pinDigit = 0; drawPinStep(); return; }
  if (mode == RESETWORD && b == B_BACK && resetLen > 0) { resetLen--; resetWrong = false; draw(); return; }
  if (mode == RESETWORD && b != B_BACK) {                           // Up / Down pick a letter, Select adds it
    if (b == B_UP) resetPick = (resetPick + 1) % 26; else if (b == B_DOWN) resetPick = (resetPick + 25) % 26; else { resetLetter('A' + resetPick); return; }
    draw(); return;
  }
  if (mode == CHECK) {                                              // Back: this shelf is done. In a unit audit that goes on to the next shelf, and Select stops for now
    if (auditRun) { if (b == B_BACK) auditNextShelf(); else if (b == B_SELECT) { auditRun = false; lightsOff(); back(); } }
    else if (b == B_BACK) finishCheck();
    return;
  }
  if (b == B_BACK) { back(); return; }
  if (mode == PIN) {
    if (b == B_UP) pinDigit = (pinDigit + 1) % 10;
    if (b == B_DOWN) pinDigit = (pinDigit + 9) % 10;
    if (b == B_SELECT) { pinKey('0' + pinDigit); return; }
    drawPinStep(); return;
  }
  if (mode == RESETASK) {
    if (b == B_UP || b == B_DOWN) { resetYes = !resetYes; draw(); }
    else if (b == B_SELECT) { if (resetYes) { resetYes = false; popScreen(); resetLen = 0; resetPick = 0; resetWrong = false; go(RESETWORD); draw(); } else back(); }
    return;
  }
  if (mode == SYNC) { if (b == B_DOWN && syncPage + 1 < syncPages) syncPage++; else if (b == B_UP && syncPage > 0) syncPage--; else return; draw(); return; }
  if (mode == ADDNEW) { if (b == B_SELECT) { if (addStep < 3) { addStep++; addProblem[0] = '\0'; draw(); } else saveNewItem(); } return; }
  if (mode == HOME) {
    if (homeMessage) {
      if (b == B_SELECT && offerSync && staffOK()) { offerSync = false; homeMessage = false; go(SYNC); syncPage = 0; syncPages = countSyncPages(); draw(); lightsOff(); return; }
      offerSync = false; homeMessage = false; staffUntil = 0; draw(); return;
    }
    byte was = homeCursor;
    if (b == B_UP) homeCursor = (homeCursor + 8) % 9;              // 9 spots: the 8 pictures, then the grey bar
    if (b == B_DOWN) homeCursor = (homeCursor + 1) % 9;
    if (b == B_SELECT) { if (homeCursor == 8) { if (staffOK()) startOrganize(); else askPin(AFTER_ORGANIZE); return; } currentCat = homeCursor; go(TYPES); loadTypes(); draw(); return; }
    if (was < 8) drawHomeTile(was);                                // only the two spots that changed are drawn again: no flicker, no wait
    if (homeCursor < 8) drawHomeTile(homeCursor);
    if (was == 8 || homeCursor == 8) drawHomeBar();
    if (queryLen) drawTyping();
    return;
  }
  if (mode == ITEM) {
    if (b == B_SELECT && offerSync && staffOK()) { offerSync = false; go(SYNC); syncPage = 0; syncPages = countSyncPages(); draw(); lightsOff(); return; }   // straight to the code that updates the website
    offerSync = false;
    if (b == B_DOWN) { if (staffOK()) startMove(); else askPin(AFTER_MOVE); }
    if (b == B_UP) { if (staffOK()) openStickers(); else askPin(AFTER_STICKER); }
    return;
  }   // Down: move it, Up: its stickers (staff PIN first)
  if (mode == MOVEOK) { if (b == B_SELECT) { if (atMoveTarget()) back(); else doMove(); } return; }
  if (mode == IDEAS) {
    if (!rowCount) return;
    if (b == B_UP && cursor > 0) cursor--; else if (b == B_DOWN && cursor + 1 < rowCount) cursor++; else if (b == B_SELECT) { openIdea(); return; } else return;
    draw(); preview(); return;
  }
  if (rowCount == 0) return;
  if (b == B_UP || b == B_DOWN) { moveCursor(b); return; }
  if (mode == TYPES) { currentType = row[cursor]; go(KINDS); loadKinds(); draw(); }
  else if (mode == MAP) pickedUnit(row[cursor]);
  else if (mode == UNITVIEW) pickedRow(row[cursor]);
  else if (mode == ACTIONS) pickedAction(row[cursor]);
  else if (mode == RECENT) {
    undoArmed = row[cursor]; askPin(AFTER_UNDO);                              // taking a change back always asks for the PIN, even if staff just typed it
  }
  else if (mode == PUTAWAY) openItem(listKind[cursor], false);
  else openItem(row[cursor], false);
}
