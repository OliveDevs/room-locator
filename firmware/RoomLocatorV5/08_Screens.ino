// 08 Screens
// Every screen the console draws: Home, lists, an item, the map, "Move it?", the PIN boxes,
// and adding a new item.

// ============================== Screens ==============================
byte firstVisibleRow() { return cursor < ROWS_ON_SCREEN ? 0 : cursor - ROWS_ON_SCREEN + 1; }    // the list scrolls so the cursor stays on screen

void drawTyping() {                             // the bottom bar while someone types
  tft.fillRect(0, 294, 480, 26, PANEL);
  char buf[48]; snprintf_P(buf, sizeof(buf), PSTR("Find: %s_   Enter = open"), query);
  text(14, 312, buf, ACCENT, SMALL);
}

void doneFooter() {                              // after a change: say it is saved, and what to do by hand
  if (doneNote == 2) doneBar(F("Done. Now swap the two unit bodies."));
  else if (doneNote == 3) doneBar(F("Undone. Saved on the card."));
  else doneBar(F("Done. Saved on the card."));
  doneNote = 0;
}
void drawHomeBar() {                            // the grey bar; Down past the last picture lands on it and it opens the move screens
  if (homeCursor < 8) { footer(F("Pick a picture, scan, or type a name or what it is for")); return; }
  tft.fillRect(0, 294, 480, 26, PICKED); tft.fillRect(0, 294, 5, 26, ACCENT);
  textF(14, 312, F("Select: move things or change shelves"), WHITE, SMALL);
}
void drawHomeTile(byte i) {                     // one of the 8 pictures
  int x = 12 + (i % 4) * 116, y = 46 + (i / 4) * 120;
  bool on = i == homeCursor;
  tft.fillRect(x, y, 108, 112, on ? PICKED : PANEL);
  tft.fillRect(x, y, 108, 6, CAT_COLOR[i]);
  if (on) { tft.drawRect(x, y, 108, 112, ACCENT); tft.drawRect(x + 1, y + 1, 106, 110, ACCENT); }
  icon(i, x + 54, y + 50, CAT_COLOR[i]);
  char name[12]; strcpy_P(name, CAT_NAME[i]);
  useFont(SMALL); text(x + 54 - textWidth(name) / 2, y + 98, name, WHITE, SMALL);
}
void drawHome() {
  header("IDeATe Lending", webDirty ? "Website needs an update" : "What do you need?");
  for (byte i = 0; i < 8; i++) drawHomeTile(i);
  drawHomeBar();
}

// one row of a list: a bold line and a grey line under it
void drawRow(byte slot, bool on, const char* top, const char* under, int dotColor, int maxRight = 470) {
  int y = 44 + slot * 50;
  tft.fillRect(0, y, 480, 48, on ? PICKED : BG);
  if (on) tft.fillRect(0, y, 5, 48, ACCENT);
  int x = 18;
  if (dotColor >= 0) { uint32_t c = LIST_RGB[dotColor]; tft.fillCircle(30, y + 24, 10, RGB((c >> 16) & 255, (c >> 8) & 255, c & 255)); x = 52; }
  text(x, y + 20, top, WHITE, BOLD, maxRight - x);
  text(x, y + 40, under, DIM, SMALL, maxRight - x);
}
const int BLINK_DOT_X = 356;                       // put-away list: the white dot that shows how the light blinks, right of the words
void blinkDot(byte slot, bool lit) { tft.fillCircle(BLINK_DOT_X, 44 + slot * 50 + 24, 7, lit ? WHITE : RGB(48, 48, 50)); }
// the rows of whichever list is showing, 5 at a time, keeping the cursor on screen
void drawRows(int onlyA = -1, int onlyB = -1) {   // with two row numbers: just those two (the cursor moved from one to the other)
  byte first = firstVisibleRow();
  for (byte s = 0; s < ROWS_ON_SCREEN; s++) {
    byte i = first + s;
    if (onlyA >= 0 && i != onlyA && i != onlyB) continue;
    if (live && keyCount) return;                                // typing carries on: this list is about to be replaced anyway
    if (i >= rowCount) { tft.fillRect(0, 44 + s * 50, 480, 48, BG); continue; }
    char top[60], under[60];
    if (mode == TYPES) {
      File f = cardOpen("TYPES.TSV"); readLine(f, row[i]); f.close();
      copyText(top, field[1], sizeof(top));
      int n = atoi(field[2]); snprintf_P(under, sizeof(under), n == 1 ? PSTR("1 kind") : PSTR("%d kinds"), n);
      drawRow(s, i == cursor, top, under, -1);
    } else if (mode == UNITVIEW) {
      byte r = row[i];
      if (r == ROW_SWAP_UNIT) { strcpy_P(top, PSTR("Swap this whole unit")); strcpy_P(under, PSTR("its things trade places with a unit its size")); }
      else if (r == ROW_UNIT_AUDIT) {
        bool going = auditOpen && auditUnit == viewUnit;
        strcpy_P(top, going ? PSTR("Continue the audit") : PSTR("Audit this unit")); strcpy_P(under, going ? PSTR("the shelves not checked yet, top first") : PSTR("scan every shelf: what is missing gets listed"));
      }
      else if (r > ROW_GROOVE) {
        byte n = r - ROW_GROOVE;
        snprintf_P(top, sizeof(top), stage == ST_TO ? PSTR("+ New shelf here (groove %d)") : PSTR("+ Add a shelf board at groove %d"), n);
        snprintf_P(under, sizeof(under), PSTR("now part of shelf %d's tall space"), spaceLo(viewUnit, n));
      } else {
        byte hi = spaceHi(viewUnit, r);
        if (hi > r) snprintf_P(top, sizeof(top), PSTR("Shelf %d   (tall: lights %d to %d)"), r, r, hi); else snprintf_P(top, sizeof(top), PSTR("Shelf %d"), r);
        byte n = r <= 16 ? thingCount[r] : 0;
        if (!n) strcpy_P(under, PSTR("empty")); else snprintf_P(under, sizeof(under), n == 1 ? PSTR("1 thing") : PSTR("%d things"), n);
        if (auditOpen && auditUnit == viewUnit && stage == ST_FROM) strcat_P(under, r <= 16 && (auditShelves[viewUnit] & (1 << (r - 1))) ? PSTR("   - checked in the audit") : PSTR("   - not checked yet"));
      }
      drawRow(s, i == cursor, top, under, -1);
    } else if (mode == RECENT) {
      if (row[i] == ROW_UNDO) { strcpy_P(top, PSTR("Undo the last change")); strcpy_P(under, PSTR("or pick any change below. Each one asks for the PIN")); }
      else describeChange(row[i], top, sizeof(top), under, sizeof(under));
      drawRow(s, i == cursor, top, under, -1);
    } else if (mode == ACTIONS) {
      byte a = row[i];
      if (a == A_CHECK) { strcpy_P(top, PSTR("Check this shelf")); strcpy_P(under, PSTR("scan what is on it to update the list")); }
      else if (a == A_OPEN) { strcpy_P(top, PSTR("See what is on it")); strcpy_P(under, PSTR("open one thing to move just that")); }
      else if (a == A_MOVEALL) { strcpy_P(top, PSTR("Move everything on it")); snprintf_P(under, sizeof(under), PSTR("%d things go to another shelf together"), thingCount[fromLo]); }
      else if (a == A_REMOVE) { strcpy_P(top, PSTR("Take this shelf board out")); snprintf_P(under, sizeof(under), PSTR("for something tall: it joins shelf %d below"), spaceLo(fromUnit, fromLo - 1)); }
      else if (a == A_TOGETHER) { snprintf_P(top, sizeof(top), PSTR("Put them together on shelf %d"), moveToShelf); strcpy_P(under, PSTR("both groups share that shelf")); }
      else { strcpy_P(top, PSTR("Swap the two shelves")); strcpy_P(under, PSTR("each group goes where the other one was")); }
      drawRow(s, i == cursor, top, under, -1);
    } else if (mode == PUTAWAY) {
      loadKind(listKind[i]);
      copyText(top, field[K_NAME], sizeof(top));
      char where[40], blink[16]; if (atoi(field[K_COPIES]) == 0) strcpy_P(where, PSTR("Not in Lending: taken out")); else whereText(where, sizeof(where)); strcpy_P(blink, BLINK_NAME[listColor[i]]);
      strcpy(under, where);
      bool blinks = listLed[i] >= 0 && LIST_BLINKS;
      drawRow(s, i == cursor, top, under, listLed[i] >= 0 ? listColor[i] : -1, blinks ? BLINK_DOT_X - 16 : 470);
      if (blinks) { blinkDot(s, true); strcat_P(blink, PSTR(" light")); text(BLINK_DOT_X + 14, 44 + s * 50 + 29, blink, DIM, SMALL, 466 - BLINK_DOT_X - 14); }
    } else {
      loadKind(row[i]);
      copyText(top, field[K_NAME], sizeof(top));
      if (mode == KINDS && field[K_WHAT][0]) copyText(under, field[K_WHAT], sizeof(under));
      else whereText(under, sizeof(under));
      drawRow(s, i == cursor, top, under, -1);
    }
  }
}
void drawList() {
  char right[16]; snprintf_P(right, sizeof(right), PSTR("%d of %d"), rowCount ? cursor + 1 : 0, rowCount);
  char title[40];
  if (mode == TYPES) strcpy_P(title, CAT_NAME[currentCat]);
  else if (mode == KINDS) copyText(title, typeName, sizeof(title));
  else if (mode == RESULTS) snprintf_P(title, sizeof(title), closeOnly ? PSTR("Close to \"%s\"") : PSTR("\"%s\""), query);
  else if (mode == UNITVIEW) { if (stage == ST_TO) snprintf_P(title, sizeof(title), PSTR("%s: which shelf?"), unitName[viewUnit]); else copyText(title, unitName[viewUnit], sizeof(title)); }
  else if (mode == RECENT) strcpy_P(title, PSTR("Recent changes"));
  else if (mode == ACTIONS) { if (stage == ST_TO) snprintf_P(title, sizeof(title), PSTR("Shelf %d has things on it"), moveToShelf); else snprintf_P(title, sizeof(title), PSTR("%s, shelf %d"), unitName[fromUnit], fromLo); }
  else if (mode == SHELF) { int u = findUnit(shelfUnit); snprintf_P(title, sizeof(title), PSTR("%s, shelf %d"), u >= 0 ? unitName[u] : shelfUnit, shelfNumber); }
  else if (listIsKit) snprintf_P(title, sizeof(title), PSTR("Kit: %d to collect"), listCount);
  else strcpy_P(title, PSTR("Put these away"));
  if (rowCount == 0) right[0] = '\0';
  header(title, right);
  drawRows();                                    // (first, so the "nothing here" line is not painted over)
  if (rowCount == 0) {
    if (mode == RESULTS && looksLikeCode(query)) textF(18, 90, F("This barcode is not in the list. Ask at the desk."), DIM, SMALL);
    else if (mode == ACTIONS) textF(18, 90, F("The bottom shelf is empty. Nothing to change here."), DIM, SMALL);
    else if (mode == RECENT) textF(18, 90, tidyEpoch ? F("No changes since the last tidy-up.") : F("No changes yet."), DIM, SMALL);
    else textF(18, 90, mode == RESULTS ? F("Nothing matches. Try another word.") : F("Nothing here."), DIM, SMALL);
    if (mode == RESULTS) startShow(TILT, TILT_N, TILT_W, TILT_H, 2, 1, 1);             // nothing found: the dog tilts its head
  }
  if (mode == PUTAWAY && rowCount > 0 && rowCount <= 3) startShow(SNIFF, SNIFF_N, SNIFF_W, SNIFF_H, 3, 1, 2);   // a short list leaves the corner free: the dog sniffs along
  if (mode == PUTAWAY) footer(listIsKit ? F("Each piece has its own light.  Back = lights off") : F("Scan the next thing.  Back = done, lights off"));
  else if (justChanged) { justChanged = false; doneFooter(); }
  else if (mode == UNITVIEW && stage == ST_TO) footer(F("Up / Down, Select = put it here"));
  else if (mode == UNITVIEW) footer(F("Select a shelf, or a groove to add a board"));
  else if (mode == ACTIONS) footer(F("Up / Down, Select.   Back"));
  else if (mode == RECENT) { char used[48]; snprintf_P(used, sizeof(used), PSTR("Newest first.   Room for %d more changes"), MAX_MOVES - moveTotal); tft.fillRect(0, 294, 480, 26, PANEL); text(14, 312, used, moveTotal > MAX_MOVES - 20 ? ACCENT : DIM, SMALL); }
  else footer(F("Up / Down to move    Select to open    Back"));
}

// the item's name: big if it fits, then smaller, then on two lines (some names are long)
void drawItemName(const char* name) {
  const int W = 452;
  useFont(TITLE); if (textWidth(name) <= W) { text(14, 62, name, WHITE, TITLE, W); return; }
  useFont(BOLD);  if (textWidth(name) <= W) { text(14, 62, name, WHITE, BOLD, W); return; }
  char first[60]; copyText(first, name, sizeof(first));
  int cut = -1;                                                  // the last space that keeps the first line inside the width
  for (int i = 0; first[i]; i++) if (first[i] == ' ') { first[i] = '\0'; if (textWidth(first) <= W) cut = i; first[i] = ' '; }
  if (cut < 0) { text(14, 62, name, WHITE, BOLD, W); return; }
  first[cut] = '\0';
  text(14, 50, first, WHITE, BOLD, W); text(14, 71, name + cut + 1, WHITE, BOLD, W);
}
// the QR on the item page: nameCode() turns the item's name into the 6 letters the website looks for
void drawQRDots(QRCode* qr, int x, int y) {        // a worked-out QR on the screen: 4 screen pixels a dot, white border
  const int PX = 4, QUIET = 3, SIDE = (33 + 2 * QUIET) * PX;
  tft.fillRect(x, y, SIDE, SIDE, WHITE);
  for (byte dotY = 0; dotY < qr->size; dotY++) {
    byte dotX = 0;
    while (dotX < qr->size) {                                       // draw each run of dark dots as one rectangle: much faster
      if (!qrcode_getModule(qr, dotX, dotY)) { dotX++; continue; }
      byte run = dotX; while (run < qr->size && qrcode_getModule(qr, run, dotY)) run++;
      tft.fillRect(x + (QUIET + dotX) * PX, y + (QUIET + dotY) * PX, (run - dotX) * PX, PX, BLACK);
      dotX = run;
    }
  }
}
bool drawQRText(int x, int y, const char* url) {   // works out a version-4 QR (up to 62 letters) and draws it. Slow: over a second
  QRCode qr;
  if (qrcode_initText(&qr, qrData, 4, ECC_MEDIUM, url) != 0) return false;
  drawQRDots(&qr, x, y);
  return true;
}
const int MAP_X = 14, MAP_Y = 48;                 // where the map sits on the screen
// The staff page's QR on the map is always the same, so it is worked out once and its dots are kept (137 bytes):
// after the first time it appears at once instead of holding the map up for a second and a half.
char webPass[24] = "";                             // the website pass (see "the website pass" further down). Empty = not linked
uint8_t staffDots[137]; QRCode staffQR; bool staffQRReady = false;
void drawStaffQR() {
  if (!staffQRReady) {
    char url[84]; strcpy_P(url, STAFF_URL);
    if (webPass[0]) { strcat_P(url, PSTR("#k=")); strcat(url, webPass); }      // (74 letters at most: fits this size of QR at the lighter error correction, 78)
    if (qrcode_initText(&staffQR, qrData, 4, webPass[0] ? ECC_LOW : ECC_MEDIUM, url) != 0) return;
    memcpy(staffDots, qrData, sizeof(staffDots)); staffQR.modules = staffDots; staffQRReady = true;
  }
  drawQRDots(&staffQR, MAP_X + 66, MAP_Y + 30);
}
void drawQR(int x, int y) {                     // the item's guide page
  char url[80]; strcpy_P(url, MANUAL_URL);
  byte n = strlen(url);
  // ...and "&w=AUD-3": where this console says the thing is right now, so the page shows the same shelf as the lights
  // even when the website's own list has not caught up with a move yet (62 letters fit in this QR; this is 60 at most)
  snprintf_P(url + n, sizeof(url) - n, PSTR("%06lx&w=%.4s-%d"), nameCode(field[K_NAME]), field[K_UNIT], atoi(field[K_SHELF]));
  if (!drawQRText(x, y, url)) { textF(x, y + 40, F("Ask at the desk"), WHITE, SMALL); return; }
  textF(x + 2, y + 156 + 18, F("Scan: guide, and a"), DIM, SMALL);
  textF(x + 2, y + 156 + 38, F("return reminder"), DIM, SMALL);
}
void drawItem() {
  loadKind(currentKind);
  byte cat = constrain(atoi(field[K_CAT]), 0, 7);
  bool gone = atoi(field[K_COPIES]) == 0;                         // taken out of Lending: no light (v5.51)
  strip.clear(); if (!gone) addPlace(field[K_UNIT], atoi(field[K_SHELF]), itemLight(cat)); strip.show();   // the shelf lights up first: the screen takes a moment to draw
  char buf[64];
  const int LEFT_W = 286;                                         // the left column; the QR takes the right
  tft.fillScreen(BG);
  uint16_t onCat = cat == 5 ? WHITE : BLACK;                      // black words on the colour, white on purple
  tft.fillRect(0, 0, 480, 37, CAT_COLOR[cat]);                    // the banner is the colour the shelf lights in (v5.25)
  char catName[12]; strcpy_P(catName, CAT_NAME[cat]);
  snprintf_P(buf, sizeof(buf), PSTR("%s  -  %s"), catName, field[K_TYPE]);
  text(14, 25, buf, onCat, SMALL, 280);
  int copies = atoi(field[K_COPIES]);
  if (copies > 1) { snprintf_P(buf, sizeof(buf), PSTR("Lending has %d"), copies); useFont(SMALL); text(466 - textWidth(buf), 25, buf, onCat, SMALL); }
  drawItemName(field[K_NAME]);
  int led = ledFor(field[K_UNIT], atoi(field[K_SHELF]));
  whereText(buf, sizeof(buf));
  if (gone) {
    tft.fillRect(14, 82, LEFT_W, 70, PANEL);
    textF(28, 116, F("Not in Lending"), ACCENT, TITLE);
    textF(28, 142, F("Staff took it off the list"), DIM, SMALL);
    led = -2;                                                     // (the shelf box below is skipped)
  }
  char kept[40] = "";                                             // no light: "Ask at the desk" big, the place it is kept under it
  if (led == -1) { char* open = strchr(buf, '('); if (open) { snprintf_P(kept, sizeof(kept), PSTR("Kept in: %s"), open + 1); kept[strlen(kept) - 1] = '\0'; *(open - 1) = '\0'; } }
  if (led != -2) {
  tft.fillRect(14, 82, LEFT_W, 70, led >= 0 ? CAT_COLOR[cat] : PANEL);
  uint16_t onBox = led >= 0 ? onCat : WHITE;
  Font f = HUGE_FONT;                                             // the biggest letters that fit
  useFont(f); if (textWidth(buf) > LEFT_W - 28) { f = TITLE; useFont(f); }
  if (textWidth(buf) > LEFT_W - 28) f = BOLD;
  text(28, 116, buf, onBox, f, LEFT_W - 28);
  if (led >= 0) { char colour[11]; strcpy_P(colour, CAT_LIGHT_NAME[cat]); snprintf_P(buf, sizeof(buf), PSTR("Its shelf is lit %s in the room"), colour); text(28, 142, buf, onBox, SMALL, LEFT_W - 28); }
  else if (kept[0]) text(28, 142, kept, DIM, SMALL, LEFT_W - 28);
  else textF(28, 142, F("Not on the shelves in this room"), DIM, SMALL);
  }
  int y = 180;                                                    // the two notes stack under the shelf, each as long as it needs
  if (field[K_WHAT][0]) { textF(14, y, F("What it is"), DIM, SMALL); y += 22; y += 20 * paragraph(14, y, field[K_WHAT], WHITE, LEFT_W, 3) + 16; }
  if (field[K_GOOD][0]) { textF(14, y, F("Good for"), DIM, SMALL); y += 22; y += 20 * paragraph(14, y, field[K_GOOD], WHITE, LEFT_W, (284 - y) / 20 + 1); }
  dogFree = y <= 226; dogScale = 1; dogStep = 0;      // room for the dog only when the notes end above his strip
  // Working out a QR takes the Mega over a second, and nothing else can happen meanwhile. So the page is drawn
  // without it, and loop() adds the QR once nobody has pressed anything for a moment: flicking through items stays quick.
  tft.fillRect(312, 82, 156, 156, PANEL); qrWanted = 1; qrAt = millis();
  if (justCounted) { if (justCounted == 2) footer(F("It already says that. Nothing was changed.")); else doneBar(justCounted == 4 ? F("Marked found.   Select = update the website") : justCounted == 3 ? F("Taken out.   Select = update the website") : F("Count changed.   Select = update the website")); offerSync = justCounted != 2; justCounted = 0; }
  else if (justMoved) { justMoved = false; doneBar(F("Moved and saved.   Select = update the website")); offerSync = true; }
  else if (justAdded) { justAdded = false; footer(F("Added. It is saved on the card.")); }
  else if (justFound) { justFound = false; footer(F("Found: it was on the audit's not-found list")); }
  else if (staffOK()) footer(itemWasScanned ? F("Down: move   Up: its stickers   Scan more: a list") : F("Down: move it     Up: its stickers"));
  else footer(itemWasScanned ? F("Down: move it     Scan more: a list") : F("Down: move it     Back"));
}

// ---- the map: the room from above, the unit under the cursor filled in
const uint16_t NEW_BLUE = RGB(0, 80, 255);
void mapBox(byte u, uint16_t fill, uint16_t edge) {
  if (unitMap[u][0] == 255) return;
  int x0 = MAP_X + unitMap[u][0] * 36 / 25, y0 = MAP_Y + unitMap[u][1] * 36 / 25;          // room mm / 2, times 1.44 = screen pixels
  int x1 = MAP_X + unitMap[u][2] * 36 / 25, y1 = MAP_Y + unitMap[u][3] * 36 / 25;
  int w = x1 - x0 < 8 ? 8 : x1 - x0, h = y1 - y0 < 8 ? 8 : y1 - y0;
  tft.fillRect(x0, y0, w, h, fill);
  if (edge != fill) { tft.drawRect(x0, y0, w, h, edge); tft.drawRect(x0 + 1, y0 + 1, w - 2, h - 2, edge); }
}
bool boxesTouch(byte a, byte b) {                // do two units overlap on the map? (Doodads sits inside Under the Desk)
  if (unitMap[a][0] == 255 || unitMap[b][0] == 255) return false;
  return unitMap[a][0] < unitMap[b][2] && unitMap[b][0] < unitMap[a][2] && unitMap[a][1] < unitMap[b][3] && unitMap[b][1] < unitMap[a][3];
}
void drawMapBody(int was = -1) {                 // was = the row the cursor just left: then only that unit and the new one are drawn again
  const uint16_t WOOD = RGB(205, 178, 130), OFF = RGB(80, 86, 100);
  int h = -1;                                                              // the unit shown green: where the thing being moved is now
  if (stage == ST_TO) { h = fromUnit; if (moveWhat == W_ITEM) { loadKind(currentKind); h = findUnit(field[K_UNIT]); } }
  bool quick = was >= 0 && was < rowCount && row[was] < ROW_AUDIT && rowCount && row[cursor] < ROW_AUDIT;
  for (byte u = 0; u < unitTotal; u++) {
    if (quick && u != row[was] && !(u > row[was] && boxesTouch(u, row[was]))) continue;
    if (!quick && u == 0) tft.fillRect(MAP_X, MAP_Y, 288, 216, RGB(36, 52, 98));   // the blue floor, 400 x 300 mm
    if ((int)u == h) mapBox(u, GREEN, GREEN); else mapBox(u, mapListed(u) ? WOOD : OFF, RGB(120, 100, 70));
  }
  if (!quick && h >= 0) mapBox(h, GREEN, GREEN);                           // on top of anything that overlaps it
  tft.fillRect(310, 44, 170, 240, BG);
  if (!rowCount) { textF(316, 72, F("No unit fits"), DIM, SMALL); return; }
  byte u = row[cursor];
  char right[16]; snprintf_P(right, sizeof(right), PSTR("%d of %d"), cursor + 1, rowCount);
  headRight(right);
  if (u == ROW_PHONE) {                                         // the staff page as a QR: scan it with a phone to make move codes
    tft.fillRect(MAP_X, MAP_Y, 288, 216, PANEL);
    if (staffQRReady) drawStaffQR();                            // (the first time it is worked out a moment later, by loop())
    else { tft.fillRect(MAP_X + 66, MAP_Y + 30, 156, 156, WHITE); qrWanted = 2; qrAt = millis(); }
    textF(316, 72, F("Staff page"), WHITE, BOLD);
    textF(316, 100, F("Scan with a phone"), DIM, SMALL); textF(316, 124, F("to open staff tools"), DIM, SMALL);
    textF(316, 148, F("and save online."), DIM, SMALL);
    textF(316, 196, F("Down or Select:"), WHITE, SMALL); textF(316, 220, F("change things"), DIM, SMALL);
    return;
  }
  if (u >= ROW_RECENT || u == ROW_RESET || u == ROW_IDEAS || u == ROW_AUDIT) {                      // the last spots are not units: a card over the map says what Select does
    tft.fillRect(MAP_X, MAP_Y, 288, 216, PANEL);
    const __FlashStringHelper *title, *l1, *l2, *l3;
    if (u == ROW_IDEAS) { title = F("Shelf ideas"); l1 = F("Shelves that could share"); l2 = F("a board, or need one back."); l3 = F("Nothing changes by itself."); }
    else if (u == ROW_RECENT) { title = F("Recent changes"); l1 = F("Every change made here,"); l2 = F("newest first."); l3 = F("Undo any of them here."); }
    else if (u == ROW_RESET) { title = F("Start over"); l1 = F("Takes back every change"); l2 = F("and every item added here."); l3 = tidyEpoch ? F("Back to the last tidy-up.") : F("Back to the Nov 16 setup."); }
    else if (u == ROW_SYNC) { title = F("Send to website"); l1 = F("Shows the changes as QR"); l2 = F("codes. Scan them on the"); l3 = F("website's staff page."); }
    else { title = F("Change staff PIN"); l1 = F("Pick a new 4-digit PIN."); l2 = F("It is asked before every"); l3 = F("change to the room."); }
    textF(MAP_X + 16, MAP_Y + 44, title, WHITE, BOLD);
    if (u == ROW_SYNC) {                                         // how much there is to send
      File f = cardOpen("MOVES.TSV"); long pos = 0; int n = 0; while (f && (pos = readLine(f, pos)) >= 0) if (field[0][0]) n++; if (f) f.close();
      char buf[40]; snprintf_P(buf, sizeof(buf), n == 1 ? PSTR("%d change to send") : PSTR("%d changes to send"), n);
      text(MAP_X + 16, MAP_Y + 176, buf, ACCENT, SMALL, 260);
    }
    textF(MAP_X + 16, MAP_Y + 86, l1, DIM, SMALL); textF(MAP_X + 16, MAP_Y + 110, l2, DIM, SMALL); textF(MAP_X + 16, MAP_Y + 134, l3, DIM, SMALL);
    textF(316, 72, F("Select:"), WHITE, BOLD); textF(316, 96, u == ROW_IDEAS ? F("see the ideas") : u == ROW_RECENT ? F("see the list") : u == ROW_SYNC ? F("show the codes") : u == ROW_RESET ? F("asks for the PIN") : F("set a new PIN"), DIM, SMALL);
    return;
  }
  mapBox(u, ACCENT, WHITE);
  text(316, 72, unitName[u], WHITE, BOLD, 156);
  char buf[32];
  if (unitCount[u]) {
    byte shelves = 0; for (byte n = 1; n <= unitCount[u]; n++) if (hasBoard(u, n)) shelves++;
    snprintf_P(buf, sizeof(buf), shelves == 1 ? PSTR("%d shelf, %d light%s") : PSTR("%d shelves, %d light%s"), shelves, unitCount[u], unitCount[u] == 1 ? "" : "s"); text(316, 96, buf, DIM, SMALL, 156);
  } else textF(316, 96, F("No lights"), DIM, SMALL);
  if (unitMap[u][0] == 255) { textF(316, 120, F("Not on the map:"), DIM, SMALL); textF(316, 140, F("a room or area"), DIM, SMALL); }
  int ly = unitMap[u][0] == 255 ? 190 : 150;                     // below the "not on the map" lines when they are there
  if (stage == ST_TO) { tft.fillRect(316, ly, 12, 12, GREEN); textF(334, ly + 11, F("now"), DIM, SMALL); tft.fillRect(316, ly + 22, 12, 12, ACCENT); textF(334, ly + 33, F("goes here"), DIM, SMALL); }
  else if (unitCount[u]) textF(316, ly + 11, F("Its lights are on"), DIM, SMALL);
  if (auditOpen && auditUnit == u && stage == ST_FROM && unitCount[u]) {   // how far the audit has got on this unit
    byte all = 0, done = 0; for (byte n = 1; n <= unitCount[u] && n <= 16; n++) if (hasBoard(u, n)) { all++; if (auditShelves[u] & (1 << (n - 1))) done++; }
    snprintf_P(buf, sizeof(buf), PSTR("Audit: %d of %d shelves"), done, all); text(316, ly + 40, buf, done == all ? GREEN : ACCENT, SMALL, 156);
  }
}
void drawMap() {
  const char* t = "Staff tools";
  if (stage == ST_TO) t = moveWhat == W_UNIT ? "Swap with which unit?" : moveWhat == W_SHELF ? "Move the shelf to which unit?" : "Move it to which unit?";
  header(t, NULL);
  textF(MAP_X, 284, F("console side"), DIM, SMALL);
  drawMapBody();
  if (justChanged) { justChanged = false; doneFooter(); }
  else if (stage == ST_TO) footer(F("Up / Down = next unit, Select = this one"));
  else footer(F("Up / Down = next option   Select = open   Back"));
}

// ---- "Move it?": what changes, the old spot lit green and the new one blue
bool atMoveTarget() {                           // is the change already true? (the thing or shelf is already there)
  if (moveWhat == W_SHELF) return moveToUnit == fromUnit && moveToShelf == fromLo && !toNewBoard;
  if (moveWhat != W_ITEM) return false;
  loadKind(currentKind);
  int u = findUnit(field[K_UNIT]); if (u != moveToUnit) return false;
  if (!unitCount[u]) return true;
  return !toNewBoard && spaceLo(u, atoi(field[K_SHELF])) == moveToShelf;
}
void placeText(char* out, byte size, byte u, byte shelf) {
  if (!unitCount[u]) snprintf_P(out, size, PSTR("Ask at the desk (%s)"), unitName[u]);
  else if (toNewBoard) snprintf_P(out, size, PSTR("%s, new shelf %d"), unitName[u], shelf);
  else snprintf_P(out, size, PSTR("%s, shelf %d"), unitName[u], shelf);
}
void drawMoveOK() {
  char from[48], to[48], note[64];
  bool same = atMoveTarget();
  strip.clear();
  const char* title = "Move it?";
  if (moveWhat == W_ITEM) {
    loadKind(currentKind); whereText(from, sizeof(from)); addPlace(field[K_UNIT], atoi(field[K_SHELF]), LIGHT_ITEM);
    placeText(to, sizeof(to), moveToUnit, moveToShelf);
    strcpy_P(note, PSTR("Every copy moves."));
  } else if (moveWhat == W_SHELF) {
    title = swapShelves ? "Swap the two shelves?" : "Move the whole shelf?";
    snprintf_P(from, sizeof(from), PSTR("%s, shelf %d"), unitName[fromUnit], fromLo); addSpace(fromUnit, fromLo, LIGHT_ITEM);
    placeText(to, sizeof(to), moveToUnit, moveToShelf);
    snprintf_P(note, sizeof(note), swapShelves ? PSTR("Its %d things go there, the things there come here.") : PSTR("All %d things on it move."), fromCount);
  } else if (moveWhat == W_UNIT) {
    title = "Swap the two units?";
    copyText(from, unitName[fromUnit], sizeof(from)); copyText(to, unitName[moveToUnit], sizeof(to));
    addLights(unitFirst[fromUnit], unitCount[fromUnit], LIGHT_ITEM);
    strcpy_P(note, PSTR("Each keeps its name and things. Swap the bodies too."));
  } else if (moveWhat == W_ADDBOARD) {
    title = "Add a shelf board?";
    byte lo = spaceLo(fromUnit, fromLo);
    snprintf_P(from, sizeof(from), PSTR("%s, shelf %d (tall)"), unitName[fromUnit], lo); addSpace(fromUnit, lo, LIGHT_ITEM);
    snprintf_P(to, sizeof(to), PSTR("a board at groove %d"), fromLo);
    strcpy_P(note, PSTR("Slide the board in first. Things below it stay put."));
  } else {
    title = "Take this board out?";
    byte below = spaceLo(fromUnit, fromLo - 1);
    snprintf_P(from, sizeof(from), PSTR("%s, shelf %d"), unitName[fromUnit], fromLo); addSpace(fromUnit, fromLo, LIGHT_ITEM);
    snprintf_P(to, sizeof(to), PSTR("joins shelf %d below"), below);
    if (fromCount) snprintf_P(note, sizeof(note), PSTR("Its %d things will be on shelf %d."), fromCount, below);
    else snprintf_P(note, sizeof(note), PSTR("Shelf %d becomes one tall space."), below);
  }
  header(same ? "Already here" : title, NULL);
  if (moveWhat == W_ITEM) { loadKind(currentKind); text(14, 70, field[K_NAME], WHITE, BOLD, 452); }
  if (same) {
    tft.fillRect(14, 96, 452, 60, GREEN); text(28, 134, to, BLACK, BOLD, 424);
    textF(14, 190, F("This is already its spot. Nothing to change."), DIM, SMALL);
    footer(F("Back"));
  } else {
    tft.fillRect(14, 86, 452, 56, PANEL); tft.fillRect(14, 86, 6, 56, GREEN);
    textF(30, 106, F("Now"), DIM, SMALL); text(30, 130, from, WHITE, BOLD, 430);
    tft.fillRect(14, 150, 452, 56, PANEL); tft.fillRect(14, 150, 6, 56, NEW_BLUE);
    textF(30, 170, moveWhat == W_UNIT ? F("Swaps with") : F("New"), DIM, SMALL); text(30, 194, to, ACCENT, BOLD, 430);
    text(14, 232, note, DIM, SMALL, 452);
    textF(14, 256, F("Green = now. Blue = new."), DIM, SMALL);
    footer(F("Select = do it      Back = cancel"));
  }
  if (moveWhat == W_UNIT) addLights(unitFirst[moveToUnit], unitCount[moveToUnit], LIGHT_NEW_SPOT);
  else if (moveWhat == W_ADDBOARD) addLights(unitFirst[fromUnit] + fromLo - 1, 1, LIGHT_NEW_SPOT);
  else if (moveWhat == W_DELBOARD) addSpace(fromUnit, spaceLo(fromUnit, fromLo - 1), LIGHT_NEW_SPOT);
  else if (unitCount[moveToUnit] && !same) {
    if (toNewBoard) addLights(unitFirst[moveToUnit] + moveToShelf - 1, 1, LIGHT_NEW_SPOT);
    else addSpace(moveToUnit, moveToShelf, LIGHT_NEW_SPOT);
  } else if (same && unitCount[moveToUnit]) addSpace(moveToUnit, moveToShelf, LIGHT_ITEM);
  strip.show();
}

// ---- the staff PIN: 4 boxes. Type the digits, or Up / Down to change a digit and Select for the next one
bool pinResting();                               // (further down)
bool pinNote = false;                            // a red line ("Wrong PIN" ...) is on the PIN screen
void drawPinBoxes() {                            // the 4 boxes: a dot for each digit typed, the digit being picked in the next one
  for (byte i = 0; i < 4; i++) {
    int x = 120 + i * 64;
    bool now = i == pinLen;
    tft.fillRect(x, 100, 52, 64, now ? PICKED : PANEL);
    if (now) tft.fillRect(x, 160, 52, 4, ACCENT);
    char d[2] = {0, 0};
    if (i < pinLen) { tft.fillCircle(x + 26, 132, 8, WHITE); }
    else if (now) { d[0] = '0' + pinDigit; text(x + 18, 144, d, ACCENT, BOLD); }
  }
}
void drawPin();
void drawPinStep() { if (pinNote) drawPin(); else drawPinBoxes(); }   // after one digit: only the boxes, unless a red line has to go away
void drawPin() {
  header(pinStep == P_ENTER ? "Staff PIN" : pinStep == P_NEW1 ? "New staff PIN" : "New PIN again", NULL);
  if (pinStep == P_ENTER) textF(14, 72, pinAfter == AFTER_NEWPIN ? F("First the PIN that is in use now.") : pinAfter == AFTER_RESET ? F("The PIN takes back EVERY change. Back = cancel.") : pinAfter == AFTER_UNDO ? F("The PIN takes this change back. Back = cancel.") : F("Changes to the room need the staff PIN."), DIM, SMALL);
  else textF(14, 72, pinStep == P_NEW1 ? F("Pick 4 digits. Faculty can change it any time.") : F("Type the same 4 digits again."), DIM, SMALL);
  drawPinBoxes();
  pinNote = true;
  if (pinStep == P_ENTER && pinResting()) textF(14, 200, F("Too many wrong tries. Wait a minute."), RGB(255, 110, 100), BOLD);
  else if (pinWrong) textF(14, 200, F("Wrong PIN. Try again."), RGB(255, 110, 100), BOLD);
  else if (pinMismatch) textF(14, 200, F("Those were not the same. Start again."), RGB(255, 110, 100), BOLD);
  else pinNote = false;
  textF(14, 240, F("Keyboard: type the digits.  Buttons: Up / Down"), DIM, SMALL);
  textF(14, 262, F("change the digit, Select takes it."), DIM, SMALL);
  footer(F("Back = cancel"));
}

// ---- a new item from the phone: 3 short steps
void drawAddNew() {
  char right[12]; snprintf_P(right, sizeof(right), PSTR("%d of 3"), addStep);
  header(addStep == 1 ? "New item" : addStep == 2 ? "Its barcode" : "Where it goes", right);
  char buf[64];
  strip.clear();
  if (addStep == 1) {
    text(14, 78, addName, WHITE, BOLD, 452);
    char cat[12]; strcpy_P(cat, CAT_NAME[addCat]);
    snprintf_P(buf, sizeof(buf), PSTR("%s - %s"), cat, addType); text(14, 108, buf, DIM, SMALL, 452);
    snprintf_P(buf, sizeof(buf), addCopies == 1 ? PSTR("%d copy") : PSTR("%d copies"), addCopies); text(14, 134, buf, DIM, SMALL, 452);
    placeText(buf, sizeof(buf), addUnit, addShelf); textF(14, 160, F("Goes to"), DIM, SMALL); text(80, 160, buf, WHITE, SMALL, 386);
    textF(14, 210, F("Check it matches the phone, then Select."), DIM, SMALL);
    footer(F("Select = next      Back = cancel"));
  } else if (addStep == 2) {
    textF(14, 80, F("Scan the barcode or QR sticker"), WHITE, BOLD);
    textF(14, 106, F("that is on the new item."), WHITE, BOLD);
    if (addProblem[0]) text(14, 160, addProblem, RGB(255, 110, 100), SMALL, 452);
    else if (addCode[0]) { tft.fillRect(14, 140, 452, 44, GREEN); snprintf_P(buf, sizeof(buf), PSTR("Got: %s"), addCode); text(26, 168, buf, BLACK, BOLD, 428); }
    else { textF(14, 160, F("No sticker yet? Select skips this step."), DIM, SMALL); textF(14, 184, F("Add it later: open the item, then Up."), DIM, SMALL); }
    footer(F("Select = next      Back"));
  } else {
    placeText(buf, sizeof(buf), addUnit, addShelf);
    tft.fillRect(14, 70, 452, 60, PANEL); tft.fillRect(14, 70, 6, 60, NEW_BLUE);
    text(30, 108, buf, ACCENT, BOLD, 430);
    textF(14, 160, F("Its spot is lit blue in the room."), DIM, SMALL);
    textF(14, 184, F("Another spot? Move it once it is added."), DIM, SMALL);
    footer(F("Select = save it      Back"));
    if (unitCount[addUnit]) addSpace(addUnit, addShelf, LIGHT_NEW_SPOT);
  }
  strip.show();
}

bool resetYes = false;                           // which answer is picked on the "Start over?" screen. It always starts on No
void drawResetAsk() {
  header("Start over?", NULL);
  textF(14, 66, tidyEpoch ? F("This puts the console back to the last tidy-up:") : F("This puts the console back to the Nov 16 setup:"), WHITE, SMALL);
  textF(14, 92, F("- every move and shelf change is taken back"), DIM, SMALL);
  textF(14, 114, F("- every item added at the console is removed"), DIM, SMALL);
  textF(14, 136, F("- every shelf board goes back in, units to their spots"), DIM, SMALL);
  textF(14, 158, F("It cannot be undone. The staff PIN stays the same."), RGB(255, 110, 100), SMALL);
  for (byte i = 0; i < 2; i++) {
    bool on = (i == 1) == resetYes; int y = 184 + i * 52;
    tft.fillRect(14, y, 452, 46, on ? PICKED : PANEL); if (on) tft.fillRect(14, y, 5, 46, ACCENT);
    textF(30, y + 29, i == 0 ? F("No, keep everything") : F("Yes, erase the changes (asks for the PIN next)"), WHITE, BOLD);
  }
  footer(F("Up / Down to choose, Select.   Back = no"));
}
void draw() {
  asleep = false; showPics = NO_DOG; offerSync = false;      // (the item screen turns the offer back on when it has just saved something)
  if (mode == HOME) drawHome();
  else if (mode == RESETASK) drawResetAsk();
  else if (mode == ITEM) drawItem();
  else if (mode == MOVEOK) drawMoveOK();
  else if (mode == MAP) drawMap();
  else if (mode == PIN) drawPin();
  else if (mode == ADDNEW) drawAddNew();
  else if (mode == STICKER) drawStickers();
  else if (mode == IDEAS) drawIdeas();
  else if (mode == RESETWORD) drawResetWord();
  else if (mode == CHECK) drawCheck();
  else if (mode == SYNC) drawSync();
  else drawList();
  if (queryLen) drawTyping();
}
