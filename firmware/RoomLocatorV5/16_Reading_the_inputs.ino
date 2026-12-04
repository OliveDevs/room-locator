// 16 Reading the inputs
// Reading the four buttons, the keyboard, the scanner and the laptop (Serial Monitor),
// including the @ commands.

// ============================== Reading the inputs ==============================
// A button pressed AND let go while the console is busy (reading the card, drawing a QR) would never be seen by
// readButtons(), because loop() is not running then. The timer that already ticks about 1000 times a second for
// millis() gets a second job: every 8th tick it looks at the 4 buttons, and one that is down for 3 looks in a row
// (about 25 ms, so a bounce does not count) is noted in missedPress. readButtons() uses the note only when it never
// saw that press itself, so with this part taken out the buttons work exactly as before.
#ifdef __AVR__
ISR(TIMER0_COMPA_vect) {
  static byte tick = 0, lows[BUTTON_COUNT];
  if (++tick & 7) return;
  for (byte b = 0; b < BUTTON_COUNT; b++) {
    if (digitalRead(BUTTON_PIN[b]) == LOW) { if (lows[b] < 3 && ++lows[b] == 3) missedPress |= (1 << b); }
    else lows[b] = 0;
  }
}
#endif
void readButtons() {
  static byte last[BUTTON_COUNT] = {HIGH, HIGH, HIGH, HIGH};
  static unsigned long repeatAt[BUTTON_COUNT];
  static byte heldOn[BUTTON_COUNT];                                          // the screen a button was first pressed on
  noInterrupts(); byte missed = missedPress; missedPress = 0; interrupts();
  for (byte b = 0; b < BUTTON_COUNT; b++) {
    byte now = digitalRead(BUTTON_PIN[b]);
    if (now != last[b]) { delay(15); now = digitalRead(BUTTON_PIN[b]); }      // wait out the bounce
    if (last[b] == HIGH && now == HIGH && (missed & (1 << b))) { pressed(b); continue; }   // pressed and let go while the console was busy
    if (last[b] == HIGH && now == LOW) { heldOn[b] = mode; repeatAt[b] = millis() + HOLD_DELAY; pressed(b); }
    else if (now == LOW && (b == B_UP || b == B_DOWN) && mode == heldOn[b] && millis() >= repeatAt[b]) {
      repeatAt[b] = millis() + HOLD_REPEAT; pressed(b);                       // held down: Up and Down keep scrolling
    }
    last[b] = now;
  }
}
// The scanner sends a long code (RL:Q, up to BIG_CODE characters) faster than the Mega's own 64-character serial
// buffer can hold if a slow job is running, so drainScanner() is also called from pollKeyboard(), which the slow jobs call.
char scanBuf[BIG_CODE]; int scanLen = 0; bool scanDone = false, scanInUse = false; unsigned long scanLast = 0;
void drainScanner() {
  // scanBuf is being read (a code is being carried out), or holds the code the PIN is being typed for: leave it alone.
  // What the scanner sends meanwhile is dropped; it sends a code again for as long as the phone is held there.
  if (scanInUse || (pendingInScan && mode == PIN && pinAfter == AFTER_CODE)) { while (Serial1.available()) Serial1.read(); scanLen = 0; scanDone = false; return; }
  while (!scanDone && Serial1.available()) {
    char c = Serial1.read(); scanLast = millis();
    if (c == '\r' || c == '\n') { if (scanLen) scanDone = true; }
    else if (scanLen < BIG_CODE - 1) scanBuf[scanLen++] = c;
  }
}
void readScanner() {
  static unsigned long lastHash = 0, lastCodeAt = 0;
  drainScanner();
  if (scanLen > 40 && !scanDone) {                                 // a long code is arriving: stay with it until it ends
    unsigned long began = millis();
    while (!scanDone && millis() - scanLast <= 80 && millis() - began < 1500) drainScanner();
  }
  if (scanLen && (scanDone || millis() - scanLast > 80)) {
    scanBuf[scanLen] = '\0'; scanLen = 0; scanDone = false;
    unsigned long h = 2166136261UL; for (const char* p = scanBuf; *p; p++) h = (h ^ (byte)*p) * 16777619UL;
    if (h == lastHash && millis() - lastCodeAt < 2000) { lastCodeAt = millis(); return; }   // the same code held in view
    lastHash = h; lastCodeAt = millis();
    Serial.print(F("@SCAN ")); Serial.println(scanBuf);            // so a laptop on USB can see exactly what the scanner read
    scanInUse = true; entered(scanBuf); scanInUse = false;
  }
}
// The keyboard only remembers the last key pressed, so it has to be asked often. pollKeyboard() is also called from
// inside the slow jobs (reading the card, drawing text): keys typed meanwhile wait in keyQueue and nothing is lost.
void pollKeyboard() {
  static unsigned long lastPoll = 0;
  drainScanner();
  if (millis() - lastPoll < 20) return;
  lastPoll = millis();
  if (Wire.requestFrom(KEYBOARD_ADDR, (byte)1) != 1) return;
  byte c = Wire.read();
  if (c && keyCount < sizeof(keyQueue)) { keyQueue[(keyHead + keyCount) % sizeof(keyQueue)] = c; keyCount++; }
}
void readKeyboard() {
  pollKeyboard();
  while (keyCount) { byte c = keyQueue[keyHead]; keyHead = (keyHead + 1) % sizeof(keyQueue); keyCount--; typed(c); }
}
// the laptop can send a file for the SD card:  @PUT NAME SIZE  then the bytes, 60 at a time, waiting for K each time
void receiveFile(char* args) {
  char* sp = strchr(args, ' ');
  if (!sp) { Serial.println(F("@ERR usage")); return; }
  *sp = '\0'; long size = atol(sp + 1);
  if (!strstr_P(args, PSTR(".TSV")) || strlen(args) > 12) { Serial.println(F("@ERR only .TSV files")); return; }
  if (strcasecmp_P(args, PSTR("STAFF.TSV")) == 0 || strcasecmp_P(args, PSTR("WEB.TSV")) == 0) { Serial.println(F("@ERR the PIN and the website link are only changed on the console")); return; }
  bool wasKinds = strcasecmp_P(args, PSTR("KINDS.TSV")) == 0;
  if (wasKinds) kindsFile.close();
  header("Receiving from laptop", NULL); text(18, 90, args, WHITE, BOLD);
  File f = cardOpen(args, O_WRITE | O_CREAT | O_TRUNC);
  if (!f) { Serial.println(F("@ERR cannot write")); return; }
  long got = 0; byte sinceAck = 0; unsigned long lastByte = millis();
  Serial.println(F("K"));
  while (got < size && millis() - lastByte < 5000) {
    if (!Serial.available()) continue;
    f.write((byte)Serial.read()); got++; lastByte = millis();
    if (++sinceAck >= 60 && got < size) { sinceAck = 0; Serial.println(F("K")); }
  }
  f.close();
  if (wasKinds) kindsFile = cardOpen("KINDS.TSV");
  if (got == size) { Serial.print(F("@OK ")); Serial.println(got); } else Serial.println(F("@ERR timeout"));
  loadUnits(); loadBoards(); loadMoves(); loadSent(); loadStaff(); loadWeb(); findAddedFrom(); goHome();
}
void readLaptop() {                              // a line of text from the Serial Monitor or the laptop tools
  static char buf[64]; static byte len = 0;
  while (Serial.available()) {
    char c = Serial.read();
    if (c != '\n' && c != '\r') { if (len < sizeof(buf) - 1) buf[len++] = c; continue; }
    buf[len] = '\0'; len = 0;
    if (!buf[0]) continue;
    // (v5.30) Anything from the laptop that changes the card needs the staff PIN typed on the console first, so a cable
    // alone is not enough. A card with no data files yet is the one exception: there is nothing to protect and no way in.
    bool mayWrite = staffOK() || !kindsFile || unitTotal == 0;
    if ((strncasecmp_P(buf, PSTR("@PUT "), 5) == 0 || strcasecmp_P(buf, PSTR("@CLEARMOVES")) == 0 || strcasecmp_P(buf, PSTR("@RESET")) == 0) && !mayWrite) { Serial.println(F("@LOCKED type the staff PIN on the console first")); continue; }
    if (strncasecmp_P(buf, PSTR("@PUT "), 5) == 0) { receiveFile(buf + 5); return; }
    if (strcasecmp_P(buf, PSTR("@MOVES")) == 0) {                    // print every move done at the desk, for the spreadsheet
      File f = cardOpen("MOVES.TSV"); while (f && f.available()) Serial.write(f.read()); if (f) f.close();
      Serial.println(F("@END")); continue;
    }
#ifdef __AVR__
    if (strcasecmp_P(buf, PSTR("@FILES")) == 0) {                    // what is on the card: name, tab, size
      File root = SD.open("/");
      for (File e = root.openNextFile(); e; e = root.openNextFile()) { Serial.print(e.name()); Serial.print('\t'); Serial.println(e.size()); e.close(); }
      root.close(); Serial.println(F("@END")); return;
    }
#endif
    if (strcasecmp_P(buf, PSTR("@ADDED")) == 0) {                    // items added at the console, then their barcodes
      long pos = addedFrom, next;
      while (addedFrom > 0 && (next = readLine(kindsFile, pos)) >= 0) {
        kindsFile.seek(pos); for (long i = pos; i < next; i++) Serial.write(kindsFile.read()); pos = next;
      }
      Serial.println(F("@CODES"));
      File f = cardOpen("CODES.TSV"); long p = 0;
      while (f && (p = readLine(f, p)) >= 0) if (addedFrom > 0 && atol(field[1]) >= addedFrom) { Serial.print(field[0]); Serial.print('\t'); Serial.println(field[1]); }
      if (f) f.close();
      Serial.println(F("@END")); continue;
    }
    if (strcasecmp_P(buf, PSTR("@CLEARMOVES")) == 0) { cardRemove("MOVES.TSV"); sentCleared(); loadUnits(); loadBoards(); loadMoves(); Serial.println(F("@OK")); goHome(); continue; }   // units that traded places go back too
    if (strcasecmp_P(buf, PSTR("@LIGHTS")) == 0) {                   // light check: every light red, then green, then blue, then all stay green until a button
      const uint32_t test[3] = {0xFF0000, 0x00FF00, 0x0000FF};
      for (byte t = 0; t < 3; t++) { strip.fill(test[t]); strip.show(); delay(1500); }
      strip.fill(0x00FF00); strip.show(); Serial.println(F("@OK")); continue;
    }
    if (strncasecmp_P(buf, PSTR("@LED "), 5) == 0) {                 // @LED first count: only those lights, green (finds a bad joint)
      int first = atoi(buf + 5); const char* sp = strchr(buf + 5, ' '); int count = sp ? atoi(sp + 1) : 1;
      strip.clear(); for (int i = first; i < first + count && i < NUM_LEDS; i++) if (i >= 0) strip.setPixelColor(i, 0x00FF00);
      strip.show(); Serial.println(F("@OK")); continue;
    }
    if (strcasecmp_P(buf, PSTR("@RESET")) == 0) { startOver(); Serial.println(F("@OK")); continue; }
    if (strcasecmp_P(buf, PSTR("@STATUS")) == 0) {
      Serial.print(F("@STATUS changes=")); Serial.print(moveTotal);
      Serial.print(F(" pin=")); Serial.print(staffHash == pinHash("1234") ? F("starting") : F("changed"));
      Serial.print(F(" web=")); Serial.print(webPass[0] ? F("linked") : F("no"));
      Serial.print(F(" staff=")); Serial.print(staffOK() ? F("open") : F("locked"));
      Serial.print(F(" asleep=")); Serial.print(asleep ? 1 : 0);
      if (mode == MAP && rowCount) Serial.print(row[cursor] == ROW_PHONE ? F(" map=staff-qr") : row[cursor] < ROW_AUDIT ? F(" map=unit") : F(" map=action"));
      Serial.print(F(" screen=")); Serial.println(mode); continue;
    }
    if (buf[0] == '@') { Serial.print(F("@ROOMLOCATOR ")); Serial.println((const __FlashStringHelper*)VERSION); continue; }
    if (buf[0] == '!' && buf[1] && !buf[2]) {                    // !U !D !S !B press a button from the laptop
      const char* keys = "UDSB"; const char* k = strchr(keys, toupper(buf[1]));
      if (k) pressed(k - keys);
      continue;
    }
    entered(buf);
  }
}
