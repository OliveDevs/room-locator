// 03 Drawing helpers
// Small functions every screen uses: text, boxes, the title band, the category icons.

// ============================== Drawing helpers ==============================
void pollKeyboard();                             // (further down) keeps typed keys safe while a long job runs
void useFont(Font f) {
  tft.setFont(f == SMALL ? &FreeSans9pt7b : f == BOLD ? &FreeSansBold9pt7b : f == TITLE ? &FreeSansBold12pt7b : &FreeSansBold18pt7b);
  tft.setTextSize(1);
}
int textWidth(const char* s) { int16_t x, y; uint16_t w, h; tft.getTextBounds(s, 0, 0, &x, &y, &w, &h); return w; }
void copyText(char* to, const char* from, size_t size) { strncpy(to, from, size - 1); to[size - 1] = '\0'; }   // copy that never overruns

// draws text with its baseline at y. Cuts it with ".." if it is wider than maxW
void text(int x, int y, const char* s, uint16_t color, Font f, int maxW = 460) {
  char buf[64];
  pollKeyboard();
  copyText(buf, s, sizeof(buf));
  useFont(f);
  int n = strlen(buf);
  while (n > 3 && textWidth(buf) > maxW) { n--; buf[n] = '\0'; buf[n - 1] = '.'; buf[n - 2] = '.'; }
  tft.setTextColor(color); tft.setCursor(x, y); tft.print(buf);
}
void textF(int x, int y, const __FlashStringHelper* s, uint16_t color, Font f) {     // the same for text kept in flash: F("...")
  char buf[64]; strncpy_P(buf, (const char*)s, sizeof(buf) - 1); buf[sizeof(buf) - 1] = '\0';
  text(x, y, buf, color, f);
}
void headRight(const char* s) { tft.fillRect(330, 0, 150, 40, CMU_RED); useFont(SMALL); text(466 - textWidth(s), 27, s, WHITE, SMALL); }   // the "3 of 31" on the red title band, drawn again as the cursor moves
// a paragraph: breaks at spaces, at most maxLines lines. Returns how many lines it used
byte paragraph(int x, int y, const char* s, uint16_t color, int maxW, byte maxLines) {
  char lineBuf[64]; byte len = 0, lines = 0;
  useFont(SMALL);
  const char* p = s;
  while (*p && lines < maxLines) {
    const char* wordEnd = p; while (*wordEnd && *wordEnd != ' ') wordEnd++;
    byte wlen = wordEnd - p;
    if (len + wlen + 1 >= (int)sizeof(lineBuf)) wlen = sizeof(lineBuf) - len - 2;
    byte before = len;
    if (len) lineBuf[len++] = ' ';
    memcpy(lineBuf + len, p, wlen); len += wlen; lineBuf[len] = '\0';
    if (before && textWidth(lineBuf) > maxW) {            // the word does not fit: print the line without it
      lineBuf[before] = '\0';
      text(x, y + lines * 20, lineBuf, color, SMALL, maxW); lines++;
      len = 0; continue;                                   // and start the next line with the same word
    }
    p = wordEnd; while (*p == ' ') p++;
  }
  if (len && lines < maxLines) { text(x, y + lines * 20, lineBuf, color, SMALL, maxW); lines++; }
  return lines;
}
void header(const char* title, const char* right) {       // clears the screen and draws the title (and a grey note on the right)
  tft.fillScreen(BG);
  tft.fillRect(0, 0, 480, 40, CMU_RED);                    // the title sits on a Carnegie Red band
  text(14, 29, title, WHITE, TITLE, right ? 330 : 450);
  if (right) { useFont(SMALL); text(466 - textWidth(right), 27, right, WHITE, SMALL); }
}
void footer(const __FlashStringHelper* hint) {            // the grey bar at the bottom
  tft.fillRect(0, 294, 480, 26, PANEL);
  textF(14, 312, hint, DIM, SMALL);
}
void doneBar(const __FlashStringHelper* words) {          // the same bar in green with black words: something was just saved, and it should be seen (v5.28)
  tft.fillRect(0, 288, 480, 32, GREEN);
  textF(14, 310, words, BLACK, BOLD);
}
// the little picture for each category, drawn from simple shapes
void icon(byte cat, int cx, int cy, uint16_t c) {
  switch (cat) {
    case 0: tft.fillRoundRect(cx - 20, cy - 10, 40, 26, 4, c); tft.fillRect(cx - 8, cy - 16, 16, 7, c); tft.fillCircle(cx, cy + 3, 8, PANEL); tft.fillCircle(cx, cy + 3, 4, c); break;   // camera
    case 1: tft.fillRoundRect(cx - 7, cy - 18, 14, 24, 7, c); tft.drawCircle(cx, cy - 2, 13, c); tft.fillRect(cx - 14, cy - 16, 28, 14, PANEL); tft.fillRoundRect(cx - 7, cy - 18, 14, 24, 7, c);
            tft.drawFastVLine(cx, cy + 11, 7, c); tft.drawFastHLine(cx - 8, cy + 18, 17, c); break;                                                                             // microphone
    case 2: tft.fillCircle(cx, cy - 4, 13, c); tft.fillRect(cx - 6, cy + 8, 12, 9, c); tft.drawFastHLine(cx - 6, cy + 12, 12, PANEL); break;                                      // light bulb
    case 3: tft.drawRoundRect(cx - 17, cy - 15, 34, 23, 3, c); tft.drawRoundRect(cx - 16, cy - 14, 32, 21, 2, c); tft.fillRoundRect(cx - 23, cy + 10, 46, 6, 2, c); break;          // laptop
    case 4: tft.fillRoundRect(cx - 21, cy - 9, 42, 22, 8, c); tft.fillCircle(cx - 9, cy + 2, 5, PANEL); tft.fillCircle(cx + 9, cy + 2, 5, PANEL); tft.drawFastHLine(cx - 21, cy - 14, 42, c); break;   // headset
    case 5: tft.fillRect(cx - 14, cy - 16, 28, 5, c); tft.fillRect(cx - 14, cy + 12, 28, 5, c); tft.fillRect(cx - 9, cy - 11, 18, 23, c);
            for (int i = -7; i < 12; i += 5) { tft.drawFastHLine(cx - 9, cy + i, 18, PANEL); }
            break;                                                                               // spool of thread
    case 6: tft.fillRoundRect(cx - 18, cy - 16, 36, 12, 3, c); tft.fillRect(cx - 3, cy - 4, 7, 22, c); break;                                                                    // hammer
    default: tft.drawCircle(cx, cy, 16, c); tft.drawCircle(cx, cy, 15, c); tft.drawCircle(cx, cy, 10, c); tft.drawCircle(cx, cy, 9, c); tft.fillRect(cx + 12, cy - 3, 12, 6, c); break;  // coil of cable
  }
}
