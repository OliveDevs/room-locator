// 17 Setup and loop
// setup() starts everything when the console turns on; loop() runs over and over and
// checks each input.

// ============================== setup() and loop() ==============================
void stopWith(const __FlashStringHelper* a, const __FlashStringHelper* b) {      // a problem nobody can use the console past
  header("Room Locator", NULL); textF(18, 90, a, WHITE, BOLD); textF(18, 120, b, DIM, SMALL);
}
void setup() {
  Serial.begin(115200);
  Serial1.begin(SCANNER_BAUD);
  Wire.begin(); Wire.setWireTimeout(3000, true);
  for (byte i = 0; i < BUTTON_COUNT; i++) pinMode(BUTTON_PIN[i], INPUT_PULLUP);
  strip.begin(); strip.setBrightness(LED_BRIGHTNESS); lightsOff();
#ifdef __AVR__
  OCR0A = 0x80; TIMSK0 |= _BV(OCIE0A);                             // the extra job for timer 0: watch the buttons (see readButtons)
#endif
  uint16_t id = tft.readID();                                      // ask the screen chip what it is
  if (id == 0 || id == 0xFFFF || id == 0xD3D3 || id == 0x0404) id = 0x9486;   // the read wire is not connected on this shield: it is an ILI9486
  tft.begin(id); tft.setRotation(3); tft.setTextWrap(false);
  pinMode(SD_CS_PIN, OUTPUT); digitalWrite(SD_CS_PIN, HIGH);
  if (!SD.begin(SD_CS_PIN)) { stopWith(F("No SD card"), F("Push the card in and press the reset button")); while (true) {} }
  kindsFile = cardOpen("KINDS.TSV");
  staffUntil = 0;                                                  // a restart locks changes again
  for (byte i = 0; i < sizeof(OLD_FILES) / sizeof(OLD_FILES[0]); i++) { char old[14]; strcpy_P(old, (const char*)pgm_read_ptr(&OLD_FILES[i])); cardRemove(old); }
  { File g = cardOpen("TIDY.GO"); bool cut = g; if (g) g.close(); if (cut) finishTidy(); }                         // a tidy-up was cut short by a power cut: finish it
  loadUnits(); loadBoards(); loadMoves(); loadSent(); loadStaff(); loadWeb(); findAddedFrom(); loadAudit(); loadTidy(); loadShow();
  if (!kindsFile || unitTotal == 0) {                              // card without the v5 files: wait for the laptop to send them
    stopWith(F("Waiting for the laptop"), F("The SD card needs the data files (push_card.py)"));
    while (!kindsFile || unitTotal == 0) readLaptop();
  }
  tft.fillScreen(BG);                                              // hello: the dog waves while the lights are checked
  for (int i = 0; i < NUM_LEDS || i < 96; i++) {                   // sweep: every light works (and at least three waves on a short strip)
    if (i % 8 == 0) drawDog(240 - WAVE_W, 160 - WAVE_H, dogPic(WAVE, (i / 8) % WAVE_N), WAVE_W, WAVE_H, 2);
    strip.clear(); if (i < NUM_LEDS) strip.setPixelColor(i, LIGHT_SWEEP); strip.show(); delay(12);
  }
  Serial.print(F("Room Locator ")); Serial.print((const __FlashStringHelper*)VERSION); Serial.println(F(" ready"));
  goHome();
}
void loop() {
  readButtons();
  readScanner();
  readKeyboard();
  readLaptop();
  blinkTick();
  if ((qrWanted == 1 && mode != ITEM) || (qrWanted == 2 && mode != MAP)) qrWanted = 0;
  if (qrWanted && millis() - qrAt > 350 && !keyCount && !missedPress && !Serial1.available() && !Serial.available()) {
    byte which = qrWanted; qrWanted = 0;
    if (which == 1) { loadKind(currentKind); drawQR(312, 82); if (dogFree) { dogStep = 1; dogX = 2; dogLeft = false; dogTrips = 255; dogAt = millis(); } }   // the QR is up: the dog comes in (v5.19: for any item, however it was opened)
    else if (rowCount && row[cursor] == ROW_PHONE) drawStaffQR();
  }
  dogTick(); sleepTick(); showTick(); helloTick();
  if (!asleep && mode == HOME && !homeMessage && !backDepth && !queryLen && !live && millis() - lastActivity > SLEEP_MS) drawSleep();
  if (livePending && millis() - liveAt > 250 && !Serial1.available()) { livePending = false; if (queryLen >= 2) liveSearch(); }
  if (staffUntil && millis() - lastActivity > IDLE_MS) staffUntil = 0;          // nobody touched it for 2 minutes: changes lock again
  if (mode == PIN && pinRestUntil && !pinResting()) draw();                     // the minute of rest is over: the message goes away
  if (millis() - lastActivity > IDLE_MS && (mode != HOME || homeCursor == 8)) {
    if (mode == CHECK && auditRun && checkN && checkLo >= 1 && checkLo <= 16) { auditShelves[checkU] |= 1 << (checkLo - 1); saveAudit(); }   // left in the middle of a unit audit: a shelf with scans counts as checked, and the audit can be continued
    auditRun = false;
    clearPutAway(); homeCursor = 0; goHome(); lastActivity = millis();
  }
}
