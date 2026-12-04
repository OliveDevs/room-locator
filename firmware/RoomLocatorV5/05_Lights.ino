// 05 Lights
// Turning the 81 shelf lights on and off, and blinking the one picked on the screen.

// ============================== Lights ==============================
void lightsOff() { strip.clear(); strip.show(); }
void addLights(int first, byte span, uint32_t color) { if (first < 0) return; for (byte i = 0; i < span; i++) if (first + i < NUM_LEDS) strip.setPixelColor(first + i, color); }
// is this list light on at time t? Every light stays on; the one picked on the screen blinks, so it is easy to tell which
// shelf is which without telling colours apart: press Up or Down and watch which one blinks (v5.51; before, each light
// had its own blink pattern, six of them, which were hard to tell apart)
bool blinkOn(byte i, unsigned long t) {
  if (!LIST_BLINKS) return true;
  bool picked = i == cursor || (listLed[i] >= 0 && cursor < listCount && listLed[i] == listLed[cursor]);   // a shelf shared with the picked one blinks with it
  return !picked || (t % 1000) < 600;
}
// on the put-away and kit screens every list item shows its own colour; the picked one blinks
void blinkTick() {
  static int lastMask = -1;
  if (mode != PUTAWAY || listCount == 0) { lastMask = -1; return; }
  if (Serial1.available()) return;                                // never talk to the strip in the middle of a scan
  unsigned long t = millis();
  byte mask = 0;
  for (byte i = 0; i < listCount; i++) if (blinkOn(i, t)) mask |= (1 << i);
  if (mask == lastMask) return;
  lastMask = mask;
  strip.clear();
  for (byte i = 0; i < listCount; i++) if (mask & (1 << i)) addLights(listLed[i], listSpan[i], LIST_RGB[listColor[i]]);
  strip.show();
  byte first = firstVisibleRow();                                 // the dot beside each row goes on and off with its light (v5.26)
  for (byte sl = 0; sl < ROWS_ON_SCREEN; sl++) {
    byte i = first + sl; if (i >= listCount || listLed[i] < 0) continue;
    blinkDot(sl, mask & (1 << i));                               // (the colour dot on the left stays solid: it says which colour to look for)
  }
}
