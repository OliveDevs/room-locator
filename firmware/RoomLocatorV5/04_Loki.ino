// 04 Loki
// Loki on the screen: drawing his pictures from dog.h, walking, sitting, sleeping, waving,
// and the start-up and wake-up shows.

// ============================== The dog ==============================
// One picture from dog.h onto the screen, at its own size (scale 1) or twice as big (scale 2). A picture is stored as
// runs of one colour (see dog.h). A whole row is sent to the screen at once, which is far quicker than single pixels.
// A little open pant below the nose. The walk also lifts the catchlights
// one pixel so the eyes read as open when drawn at actual screen size.
const char WALK_SMILE[4][8] PROGMEM = {
  "0000010", "1100110", "0122210", "0011100"
};
const byte SMILE_X = 52, SMILE_Y = 27, SMILE_W = 7, SMILE_H = 4;
static_assert(SMILE_X + SMILE_W <= WALK_W && SMILE_Y + SMILE_H <= WALK_H, "Walk smile is outside the sprite");
void drawDog(int x, int y, farptr pic, byte w, byte h, byte scale, bool flip = false, bool happyWalk = false) {
  uint16_t color[16], rowOf[200];                                 // the widest picture drawn double size is 200 pixels
  for (byte i = 0; i < 16; i++) color[i] = pgm_read_word(&DOG_COLOR[i]);
  tft.setAddrWindow(x, y, x + w * scale - 1, y + h * scale - 1);
  byte left = 0; uint16_t c = 0; bool first = true;
  for (byte r = 0; r < h; r++) {
    byte n = 0;
    for (byte i = 0; i < w; i++) {
      if (!left) { byte run = pgm_read_byte_far(pic++); left = (run >> 4) + 1; c = color[run & 15]; }
      left--;
      uint16_t pixel = c;
      if (happyWalk) {
        if ((r == 19 && i == 49) || (r == 18 && i == 58)) pixel = color[0];
        else if ((r == 20 && i == 48) || (r == 19 && i == 57)) pixel = color[2];
      }
      if (happyWalk && r >= SMILE_Y && r < SMILE_Y + SMILE_H && i >= SMILE_X && i < SMILE_X + SMILE_W) {
        char mouth = pgm_read_byte(&WALK_SMILE[r - SMILE_Y][i - SMILE_X]);
        if (mouth == '1') pixel = RGB(22, 12, 17);
        else if (mouth == '2') pixel = RGB(235, 121, 131);
      }
      rowOf[n++] = pixel; if (scale == 2) rowOf[n++] = pixel;
    }
    if (flip) for (byte a = 0, b = n - 1; a < b; a++, b--) { uint16_t t = rowOf[a]; rowOf[a] = rowOf[b]; rowOf[b] = t; }
    for (byte k = 0; k < scale; k++) { tft.pushColors(rowOf, n, first); first = false; }
  }
  tft.setAddrWindow(0, 0, tft.width() - 1, tft.height() - 1);
}
static_assert(WAVE_W * 2 <= 200 && TILT_W <= 200 && SNIFF_W <= 200 && SLEEP_W * 2 <= 200 && WAKE_W * 2 <= 200 && WALK_W <= 200 && SIT_W <= 200 && BARK_W <= 200, "a dog picture is wider than the row buffer in drawDog");
bool somethingWaiting() { return keyCount || missedPress || Serial1.available() || Serial.available(); }   // the dog never makes a person wait

// On an item's screen: once the QR is up the dog walks in from the left and sits by the QR. There it does one small
// thing (pants, bounces, waves, tilts its head or sniffs: a different one each time), blinks, then walks back to the
// left edge (the same pictures, mirrored), does the next thing, and comes back again, for as long as the screen stays up.
// On item screens Loki stays at his native size. He stops if the screen changes.
// dogStep: 0 = not there, 1..200 = walking, DOG_REST = sitting until it is time to turn round.
#define MAX2(a, b) ((a) > (b) ? (a) : (b))
const byte REST_W = MAX2(MAX2(SIT_W, BARK_W), MAX2(MAX2(WAVE_W, TILT_W), SNIFF_W)), REST_LIFT = 6;   // the widest sitting picture; how high a bounce goes
static_assert(REST_W * 2 <= 200 && WALK_W * 2 <= 200, "a dog picture drawn double is wider than the row buffer in drawDog");
const byte DOG_REST = 255; const unsigned int DOG_REST_MS = 4200;
int dogStopX() { return 300 - WALK_W * dogScale - 2 * dogScale; }           // the walk ends here, short of the QR
int dogRestX() { return dogLeft ? 2 : 300 - REST_W * dogScale; }
void dogRestDraw(byte pics, byte i, byte w, byte h, byte lift) {   // one sitting picture, standing on the ground line
  const int x = dogRestX(), y = 290 - (SIT_H + REST_LIFT) * dogScale;
  const int spriteW = w * dogScale, spriteH = h * dogScale;
  const int left = x + (REST_W * dogScale - spriteW) / 2, top = 290 - (h + lift) * dogScale;
  const int right = x + REST_W * dogScale;
  // Erase only the exposed edges so the dog's body never flashes black.
  if (top > y) tft.fillRect(x, y, right - x, top - y, BG);
  if (left > x) tft.fillRect(x, top, left - x, spriteH, BG);
  if (left + spriteW < right) tft.fillRect(left + spriteW, top, right - left - spriteW, spriteH, BG);
  if (top + spriteH < 290) tft.fillRect(x, top + spriteH, right - x, lift * dogScale, BG);
  drawDog(left, top, dogPic(pics, i), w, h, dogScale);
}
byte headMotionFrame(byte tick, byte frames) {
  const byte step = tick / 2;
  return step < frames ? step : 2 * (frames - 1) - step;
}
void dogTick() {
  if (!dogStep) return;
  if (mode != ITEM) { dogStep = 0; return; }
  if (somethingWaiting()) return;
  // Small screen movements between poses keep the body from jumping a stride at once.
  const unsigned int stepMs = dogScale == 2 ? 56 : 42;
  const byte stepPx = 3 * dogScale;
  if (dogStep == DOG_REST) {                                       // sitting
    unsigned long sat = millis() - dogAt;
    byte want = 0;                                                 // which picture should be up right now: 0 = sitting still
    if (sat >= 500 && sat < 2300) want = 1 + (sat - 500) / 150;    // 12 short frames of this rest's small thing
    else if (sat >= 3100 && sat < 3350) want = 100;                // then one blink
    if (want != dogBlink) {
      dogBlink = want;
      if (want == 0) dogRestDraw(SIT, 0, SIT_W, SIT_H, 0);
      else if (want == 100) dogRestDraw(SIT, 1, SIT_W, SIT_H, 0);
      else { byte fr = want - 1;
        switch (dogTrips % 5) {
          case 0: dogRestDraw(BARK, 1 + (fr & 1), BARK_W, BARK_H, 0); break;                          // panting: mouth open, tongue out
          case 1: dogRestDraw(SIT, 0, SIT_W, SIT_H, (fr % 4 == 1 || fr % 4 == 2) ? REST_LIFT : 0); break;   // a bounce, three times
          case 2: dogRestDraw(WAVE, fr % WAVE_N, WAVE_W, WAVE_H, 0); break;
          case 3: dogRestDraw(TILT, headMotionFrame(fr, TILT_N), TILT_W, TILT_H, 0); break;
          default: dogRestDraw(SNIFF, headMotionFrame(fr, SNIFF_N), SNIFF_W, SNIFF_H, 0); break;
        }
      }
    }
    if (sat < DOG_REST_MS) return;
    { int x = dogRestX(), boxH = (SIT_H + REST_LIFT) * dogScale; tft.fillRect(x, 290 - boxH, REST_W * dogScale, boxH, BG); }
    dogLeft = !dogLeft; dogX = dogLeft ? dogStopX() : 2; dogStep = 1; dogAt = millis() - stepMs;
  }
  if (millis() - dogAt < stepMs) return;
  dogAt = millis();
  if (dogLeft ? dogX < 2 : dogX >= dogStopX()) {                   // arrived: wipe the last step and sit
    tft.fillRect(dogLeft ? dogX + stepPx : dogX - stepPx, 290 - WALK_H * dogScale, WALK_W * dogScale, WALK_H * dogScale, BG);
    dogStep = DOG_REST; dogBlink = 0; dogTrips++; dogRestDraw(SIT, 0, SIT_W, SIT_H, 0); return;
  }
  int walkY = 290 - WALK_H * dogScale;
  if (dogStep > 1) {
    int trailX = dogLeft ? dogX + WALK_W * dogScale : dogX - stepPx;
    tft.fillRect(trailX, walkY, stepPx, WALK_H * dogScale, BG);
  }
  const byte pose = (((dogStep - 1) * stepMs) / 115) % WALK_N;
  drawDog(dogX, walkY, dogPic(WALK, pose), WALK_W, WALK_H, dogScale, dogLeft, true);
  dogX += dogLeft ? -stepPx : stepPx; dogStep++;
}

// Asleep: when the Home screen has not been touched for 5 minutes the dog curls up on it with z's
// floating up. A button wakes it with a stretch (that press does nothing else). A key or a scan wakes it at once
// and is used as normal, so nobody types or scans twice.
const unsigned long SLEEP_MS = 300000UL;
bool asleep = false; byte sleepStep = 0; unsigned long sleepAt = 0;
byte sleepTaps = 0;
unsigned long lastSleepTap = 0;
void drawIdeas(); void findIdeas(); void openIdea(); void drawResetWord(); void resetLetter(char c);   // (shelf ideas, v5.50)
void drawCheck(); void checkScanned(char* t); void finishCheck();   // (shelf check, v5.51)
byte tidyUp(); void finishTidy(); void loadTidy(); bool inNotFoundFile(const char* code); extern int tidyEpoch; extern long tidyBaseEnd;   // (tidy-up, v5.51)
void startUnitAudit(byte u); void auditNextShelf(); void saveTheAudit(); void saveAudit(); bool foundAgain(unsigned long key); bool clearNotFound(); extern bool auditOpen, auditRun; extern byte auditUnit; extern uint16_t auditShelves[MAX_UNITS];   // (unit audit, v5.51)
void drawStickers(); void stickerScanned(char* t); void saveSticker(); void openStickers(); bool copyFile(const char* from, const char* to, long upTo);   // (the sticker screen, v5.50)
void draw(); void lightsOff(); bool drawQRText(int x, int y, const char* url); byte firstVisibleRow(); void blinkDot(byte slot, bool lit);   // (written further down)
const int SLEEP_MID = 318, SLEEP_X = SLEEP_MID - SLEEP_W, SLEEP_Y = 150 - SLEEP_H;   // drawn double size, right of the website's code
void drawSleepingLoki() {
  drawDog(SLEEP_X, SLEEP_Y, dogPic(SLEEP, 0), SLEEP_W, SLEEP_H, 2);
  // Rounded bolsters cradle the sleeping sprite. Highlights suggest soft padding.
  const int floorY = SLEEP_Y + SLEEP_H * 2;
  const uint16_t seam = RGB(93, 36, 53), fabric = RGB(157, 62, 83), lining = RGB(243, 194, 178);
  tft.fillRoundRect(SLEEP_X - 17, floorY - 18, SLEEP_W * 2 + 34, 49, 24, seam);
  tft.fillRoundRect(SLEEP_X - 14, floorY - 17, SLEEP_W * 2 + 28, 40, 20, fabric);
  tft.fillCircle(SLEEP_X + 5, floorY - 13, 19, fabric);
  tft.fillCircle(SLEEP_X + SLEEP_W * 2 - 5, floorY - 13, 19, fabric);
  tft.fillRoundRect(SLEEP_X + 12, floorY - 11, SLEEP_W * 2 - 24, 16, 8, lining);
  tft.fillCircle(SLEEP_X + 5, floorY - 17, 10, lining);
  tft.fillCircle(SLEEP_X + SLEEP_W * 2 - 5, floorY - 17, 10, lining);
  tft.fillRoundRect(SLEEP_X + 14, floorY + 11, SLEEP_W * 2 - 28, 4, 2, RGB(194, 100, 111));
}
void drawSleepZs() {
  const int zx = SLEEP_X + SLEEP_W * 2 - 6, zy = SLEEP_Y - 8;
  switch (sleepStep % 4) {
    case 0: tft.fillRect(zx, zy - 62, 70, 70, BG); break;
    case 1: textF(zx + 4, zy, F("z"), DIM, SMALL); break;
    case 2: textF(zx + 20, zy - 20, F("z"), DIM, BOLD); break;
    case 3: textF(zx + 38, zy - 42, F("Z"), WHITE, TITLE); break;
  }
}
void drawSleep() {
  sleepTaps = 0; staffUntil = 0; lightsOff(); tft.fillScreen(BG);
  { char url[48]; strcpy_P(url, MANUAL_URL); char* q = strchr(url, '?'); if (q) *q = '\0';      // the website's front page, for anyone walking past
    if (drawQRText(10, 62, url)) textF(12, 244, F("The website: scan me"), DIM, SMALL); }
  textF(SLEEP_MID - 66, 300, F("Press any button"), DIM, SMALL);
  asleep = true; sleepStep = 0; sleepAt = millis(); drawSleepingLoki();
}
void sleepTick() {
  if (!asleep) return;
  if (millis() - sleepAt < 900 || somethingWaiting()) return;
  sleepAt = millis(); sleepStep++; drawSleepZs();
}
// ---- hello (v5.51): while the dog wakes up, a band of colour runs along the room's shelves, from the left of the map
// to the right and back, each unit in one of the category colours. Anything pressed or scanned stops it at once.
void addLights(int first, byte span, uint32_t color);            // (further down)
const bool HELLO_LIGHTS = true;
const unsigned int HELLO_MS = 2800;
bool helloOn = false; unsigned long helloAt = 0, helloFrom = 0, helloLast = 0;
void startHello() { if (!HELLO_LIGHTS) return; helloOn = true; helloAt = millis(); helloFrom = lastActivity; helloLast = 0; }
void stopHello(bool clearLights) { if (!helloOn) return; helloOn = false; if (clearLights) lightsOff(); }
// The wake-up show a manager drew on the website's light board (v5.53). It lives on the card as LIGHTS.DAT: how many
// pictures (1 to 4), the speed, twinkle or not, then each picture as 81 colour numbers, two to a byte. One picture is
// in memory at a time; the next is read from the card when its turn comes. No file = the usual wave.
const uint32_t SHOW_COLOR[16] PROGMEM = { 0x000000, 0xFF0000, 0xFF5A00, 0xFFC800, 0x00C800, 0x00B4A0, 0x0050FF, 0x7800FF,
                                          0xFF2896, 0xFFFFFF, 0xFFB46E, 0x64FF64, 0x64C8FF, 0x500000, 0x003C00, 0x000050 };
File cardOpen(const char* name, uint8_t how);
const byte SHOW_BYTES = (NUM_LEDS + 1) / 2;
byte showFrames = 0, showSpeed = 2, showFx = 0, showNow = 255, showBuf[SHOW_BYTES];
void loadShow() {
  showFrames = 0; showNow = 255;
  File f = cardOpen("LIGHTS.DAT", FILE_READ); if (!f) return;
  int n = f.read(), sp = f.read(), fx = f.read();
  if (n >= 1 && n <= 4 && f.size() == 3 + (unsigned long)SHOW_BYTES * n) { showFrames = n; showSpeed = constrain(sp, 1, 3); showFx = fx == 1; }
  f.close();
}
bool showFrame(byte k) {                         // picture k into showBuf
  if (k == showNow) return true;
  File f = cardOpen("LIGHTS.DAT", FILE_READ); if (!f) return false;
  bool ok = f.seek(3 + (unsigned long)SHOW_BYTES * k) && f.read(showBuf, SHOW_BYTES) == SHOW_BYTES;
  f.close(); if (ok) showNow = k; return ok;
}
bool showTick(unsigned long t) {                 // false = the show is over
  unsigned int each = showSpeed == 1 ? 1200 : showSpeed == 2 ? 700 : 350;
  unsigned long whole = (unsigned long)each * showFrames * 2; if (whole < 4000) whole = 4000;
  if (t >= whole) return false;
  if (!showFrame((t / each) % showFrames)) { showFrames = 0; return false; }
  byte beat = (t / 160) & 255;
  for (int i = 0; i < NUM_LEDS; i++) {
    byte v = (i & 1) ? (showBuf[i / 2] & 15) : (showBuf[i / 2] >> 4);
    uint32_t col = pgm_read_dword(&SHOW_COLOR[v]);
    if (showFx && v && (byte)(i * 7 + beat * 13) % 5 == 0) col = (col >> 3) & 0x1F1F1FUL;   // twinkle: one light in five dips, a different one each beat
    strip.setPixelColor(i, col);
  }
  strip.show(); return true;
}
void helloTick() {
  if (!helloOn) return;
  if (lastActivity != helloFrom || mode != HOME || homeMessage) { stopHello(mode != ITEM && mode != PUTAWAY && mode != SHELF); return; }   // someone wants the console
  unsigned long t = millis() - helloAt;
  if (!showFrames && t >= HELLO_MS) { stopHello(true); return; }
  if (millis() - helloLast < 40 || Serial1.available()) return;  // (never talk to the strip in the middle of a scan)
  helloLast = millis();
  if (showFrames) { if (!showTick(t)) stopHello(true); return; }
  int lo = 1000, hi = 0;                                          // the map's left and right ends, by each unit's middle
  for (byte u = 0; u < unitTotal; u++) if (unitCount[u] && unitMap[u][0] != 255) { int c = (unitMap[u][0] + unitMap[u][2]) / 2; if (c < lo) lo = c; if (c > hi) hi = c; }
  if (hi <= lo) { stopHello(true); return; }
  unsigned long half = HELLO_MS / 2, k = t < half ? t : HELLO_MS - t;   // there and back
  int at = lo - (hi - lo) / 6 + (long)(hi - lo + (hi - lo) / 3) * k / half, band = (hi - lo) / 4;
  strip.clear();
  for (byte u = 0; u < unitTotal; u++) {
    if (!unitCount[u] || unitMap[u][0] == 255) continue;
    int c = (unitMap[u][0] + unitMap[u][2]) / 2;
    if (c >= at - band && c <= at + band) addLights(unitFirst[u], unitCount[u], itemLight(u));
  }
  strip.show();
}
void holdWakePose(unsigned int ms) {
  unsigned long started = millis();
  while (millis() - started < ms && !somethingWaiting()) {
    pollKeyboard();
    helloTick();
    delay(5);
  }
}
void wakeUp(bool stretch) {
  if (!asleep) return;
  asleep = false;
  if (stretch) {
    startHello();
    tft.fillRect(SLEEP_X - 18, SLEEP_Y - 72, 480 - (SLEEP_X - 18), SLEEP_H * 2 + 104, BG);
    for (byte i = 0; i < WAKE_N && !somethingWaiting(); i++) { drawDog(SLEEP_MID - WAKE_W, 246 - WAKE_H * 2, dogPic(WAKE, i), WAKE_W, WAKE_H, 2); holdWakePose(i == WAKE_N - 1 ? 700 : 450); }
    if (!somethingWaiting()) tft.fillRect(SLEEP_MID - WAKE_W, 246 - WAKE_H * 2, WAKE_W * 2, WAKE_H * 2, BG);   // awake: a wave hello before Home comes back (v5.24)
    for (byte i = 0; i < WAVE_N * 2 && !somethingWaiting(); i++) { drawDog(SLEEP_MID - WAVE_W, 246 - WAVE_H * 2, dogPic(WAVE, i % WAVE_N), WAVE_W, WAVE_H, 2); holdWakePose(260); }
  }
  draw();
}

// A short animation in the corner of a message screen: a bark at a code that cannot be used, a hop when a batch is in.
byte showPics = NO_DOG; byte showN = 0, showW = 0, showH = 0, showStep = 0, showSteps = 0, showLast = 0; unsigned long showAt = 0;
byte showWhere = 0;                                                // which screen the little show belongs to: 0 a Home message, 1 a search with no matches, 2 the put-away list
void startShow(byte pics, byte n, byte w, byte h, byte loops, byte last, byte where = 0) {
  showPics = pics; showN = n; showW = w; showH = h; showStep = 0; showSteps = n * loops; showLast = last; showWhere = where; showAt = millis() - 200;
}
void showTick() {
  if (!showPics) return;
  if (!(showWhere == 0 ? mode == HOME && homeMessage : showWhere == 1 ? mode == RESULTS && rowCount == 0 : mode == PUTAWAY)) { showPics = NO_DOG; return; }
  if (millis() - showAt < 160 || somethingWaiting()) return;
  showAt = millis();
  byte f = showStep < showSteps ? showStep % showN : showLast;
  drawDog(464 - showW, 286 - showH, dogPic(showPics, f), showW, showH, 1);
  if (showStep++ >= showSteps) showPics = NO_DOG;                    // the last picture stays
}
