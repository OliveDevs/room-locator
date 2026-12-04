// 07 Lists and search
// Building the lists you scroll through (categories, types, items) and searching by name
// or barcode, including close matches for a misspelled word.

// ============================== Lists and search ==============================
// each loader fills row[] for its screen
void loadTypes() {
  File f = cardOpen("TYPES.TSV");
  long pos = 0, next;
  rowCount = 0;
  while (f && rowCount < MAX_ROWS && (next = readLine(f, pos)) >= 0) { if (atoi(field[0]) == currentCat && field[1][0]) row[rowCount++] = pos; pos = next; }
  if (f) f.close();
}
void loadKinds() {
  File f = cardOpen("TYPES.TSV"); readLine(f, currentType); f.close();
  copyText(typeName, field[1], sizeof(typeName));
  int cat = atoi(field[0]), n = atoi(field[2]); long pos = atol(field[3]);
  rowCount = 0;
  while (n-- > 0 && rowCount < MAX_ROWS) { long next = readLine(kindsFile, pos); if (next < 0) break; row[rowCount++] = pos; pos = next; }
  for (pos = addedFrom; addedFrom > 0 && rowCount < MAX_ROWS; ) {              // items added at the console sit at the end of the file
    long next = readLine(kindsFile, pos); if (next < 0) break;
    if (atoi(field[K_CAT]) == cat && strcasecmp(field[K_TYPE], typeName) == 0) row[rowCount++] = pos;
    pos = next;
  }
}
void findAddedFrom() {                           // the end of the last type's block in KINDS.TSV = where added items start
  File f = cardOpen("TYPES.TSV");
  long pos = 0, last = -1; int n = 0;
  while (f && (pos = readLine(f, pos)) >= 0) if (atol(field[3]) > last) { last = atol(field[3]); n = atoi(field[2]); }
  if (f) f.close();
  addedFrom = 0;
  if (last < 0) return;
  long p = last;
  while (n-- > 0) { long next = readLine(kindsFile, p); if (next < 0) return; p = next; }
  addedFrom = p;
}
long findName(const char* name) {               // the kind with exactly this name. -1 = none
  long pos = 0, next;
  while ((next = readLine(kindsFile, pos)) >= 0) { if (strcasecmp(field[K_NAME], name) == 0) return pos; pos = next; }
  return -1;
}
long findNameCode(unsigned long code) {          // the kind whose 6-letter page code matches. -1 = none
  long pos = 0, next;
  while ((next = readLine(kindsFile, pos)) >= 0) { if (nameCode(field[K_NAME]) == code) return pos; pos = next; }
  return -1;
}
void loadShelf() {                              // everything on one shelf (shelfNumber is the board it sits on)
  long pos = 0, next;
  rowCount = 0;
  int u = findUnit(shelfUnit); if (u < 0) return;
  while (rowCount < MAX_ROWS && (next = readLine(kindsFile, pos)) >= 0) {
    if (strcasecmp(field[K_UNIT], shelfUnit) == 0 && (unitCount[u] ? spaceLo(u, atoi(field[K_SHELF])) : atoi(field[K_SHELF])) == shelfNumber) row[rowCount++] = pos;
    pos = next;
  }
}
// does `word` start a word in `hay`?  exact = it must be the whole word ("mic" is the word "Mic"), otherwise any start of a word counts ("mic" starts "Microphone").
// A typed plural also works: "tripods" finds Tripod, "cables" finds Cable
bool startsWord(const char* hay, const char* word, byte n, bool exact) {
  for (const char* p = hay; *p; p++) {
    if (p != hay && isalnum(*(p - 1))) continue;                 // only look at the starts of words
    if (strncasecmp(p, word, n) != 0) continue;
    if (!exact) return true;
    char after = p[n];
    if (!isalnum(after) || ((after == 's' || after == 'S') && !isalnum(p[n + 1]))) return true;
  }
  return false;
}
bool hasWord(const char* hay, const char* word, bool exact) {
  byte n = strlen(word);
  if (startsWord(hay, word, n, exact)) return true;
  if (n >= 5 && tolower(word[n - 1]) == 's' && startsWord(hay, word, n - 1, exact)) return true;                    // "tripods"
  if (n >= 6 && tolower(word[n - 1]) == 's' && tolower(word[n - 2]) == 'e' && startsWord(hay, word, n - 2, exact)) return true;   // "lenses"
  return false;
}
// 3 = every typed word is a whole word in the name, 2 = every word starts a word in the name, 1 = every word is somewhere in name/type/good for/what it is, 0 = no
// A typed word that is one slip away from the start of a word: one wrong letter, one missing, one extra, or two swapped
// ("lighy" is close to "Light", "tirpod" to "Tripod"). Only words of 4 letters or more, and the first letter has to be right.
bool restStarts(const char* p, const char* w) { while (*w) { if (tolower(*p) != tolower(*w)) return false; p++; w++; } return true; }
bool nearWord(const char* hay, const char* word) {
  byte n = strlen(word); if (n < 4) return false;
  for (const char* p = hay; *p; p++) {
    if (p != hay && isalnum(*(p - 1))) continue;
    byte i = 0; while (i < n && p[i] && tolower(p[i]) == tolower(word[i])) i++;
    if (i == n) return true;
    if (i == 0 || !p[i]) continue;
    if (restStarts(p + i + 1, word + i + 1)) return true;                       // one wrong letter
    if (restStarts(p + i + 1, word + i)) return true;                           // one letter missing from what was typed
    if (restStarts(p + i, word + i + 1)) return true;                           // one extra letter typed
    if (i + 1 < n && p[i + 1] && tolower(p[i]) == tolower(word[i + 1]) && tolower(p[i + 1]) == tolower(word[i]) && restStarts(p + i + 2, word + i + 2)) return true;   // two swapped
  }
  return false;
}
bool nearKind(char words[4][12], byte count) {
  for (byte w = 0; w < count; w++) if (!nearWord(field[K_NAME], words[w]) && !nearWord(field[K_TYPE], words[w]) && !nearWord(field[K_GOOD], words[w]) && !nearWord(field[K_WHAT], words[w])) return false;
  return true;
}
bool closeOnly = false;                          // the list on screen holds close matches, because nothing matched exactly
byte matchKind(char words[4][12], byte count) {
  bool allInName = true, allWhole = true;
  for (byte w = 0; w < count; w++) {
    bool whole = hasWord(field[K_NAME], words[w], true);
    bool inName = whole || hasWord(field[K_NAME], words[w], false);
    if (!whole) allWhole = false;
    if (!inName) allInName = false;
    if (!inName && !hasWord(field[K_TYPE], words[w], false) && !hasWord(field[K_GOOD], words[w], false) && !hasWord(field[K_WHAT], words[w], false)) return 0;
  }
  return allInName ? (allWhole ? 3 : 2) : 1;
}
void loadResults() {
  char words[4][12]; byte count = 0;
  char copy[32]; copyText(copy, query, sizeof(copy));
  for (char* w = strtok(copy, " "); w && count < 4; w = strtok(NULL, " ")) { copyText(words[count], w, sizeof(words[0])); count++; }
  rowCount = 0;
  if (!count) return;
  // one pass over the file (it used to take three). Best matches first: whole words in the name, then starts of
  // words, then everything else; same-score matches keep their file order. If the list is full, a better match
  // pushes out the last of the weakest ones.
  byte score[MAX_ROWS];
  long pos = 0, next;
  searching = true;                                              // where things are does not matter for matching: skip the change replay
  while ((next = readLine(kindsFile, pos)) >= 0) {
    if (live && keyCount) break;                                 // another letter was typed: stop, the search starts again with it
    byte sc = matchKind(words, count);
    if (sc && goneKind()) sc = 0;                                 // taken out of Lending (v5.51)
    if (sc) {
      if (rowCount < MAX_ROWS) { row[rowCount] = pos; score[rowCount++] = sc; }
      else {
        byte weakest = 0;
        for (byte i = 1; i < rowCount; i++) if (score[i] <= score[weakest]) weakest = i;   // lowest score, latest in the file
        if (score[weakest] < sc) { for (byte i = weakest; i + 1 < rowCount; i++) { row[i] = row[i + 1]; score[i] = score[i + 1]; } row[rowCount - 1] = pos; score[rowCount - 1] = sc; }
      }
    }
    pos = next;
  }
  closeOnly = false;
  if (rowCount == 0 && !(live && keyCount) && pos != 0) {          // nothing fits exactly: look again for names one slip away
    pos = 0;
    while (rowCount < MAX_ROWS && (next = readLine(kindsFile, pos)) >= 0) {
      if (live && keyCount) break;
      if (nearKind(words, count) && !goneKind()) { row[rowCount] = pos; score[rowCount++] = 1; }
      pos = next;
    }
    closeOnly = rowCount > 0;
  }
  searching = false;
  for (byte i = 1; i < rowCount; i++) {                          // order by score, keeping file order inside a score
    long r = row[i]; byte sc = score[i]; byte j = i;
    while (j > 0 && score[j - 1] < sc) { row[j] = row[j - 1]; score[j] = score[j - 1]; j--; }
    row[j] = r; score[j] = sc;
  }
}
// ---- the move and shelf screens
enum { A_OPEN, A_MOVEALL, A_REMOVE, A_TOGETHER, A_SWAP, A_CHECK };   // the choices on the ACTIONS screen (A_CHECK: shelf check, v5.51)
// rows on the side view of a unit: n = board n, 100 + n = empty groove n, 0 = "swap this whole unit"
const byte ROW_SWAP_UNIT = 0, ROW_UNIT_AUDIT = 99, ROW_GROOVE = 100;   // (ROW_UNIT_AUDIT: audit this unit, v5.51)
// the last three spots on the map are not units
const byte ROW_AUDIT = 248, ROW_IDEAS = 249, ROW_RESET = 250, ROW_PHONE = 251, ROW_RECENT = 252, ROW_SYNC = 253, ROW_PIN = 254;   // (ROW_IDEAS: shelf ideas, v5.50)
const char BACKUP_NAME[] PROGMEM = "Nov 16 setup";   // what "Start over" goes back to: the files the laptop last sent, with no changes
const long ROW_UNDO = -1;                        // the first row of Recent changes
long undoArmed = -2;                             // the change (its place in MOVES.TSV) that the next Select would take back. -2 = none
void undoLine(long at);                          // (further down)
void loadRecent(); byte countSyncPages(); void drawSync();      // (further down)
void describeChange(long pos, char* top, byte topSize, char* under, byte underSize);
bool mapListed(byte u) {                         // which units the map walks through right now
  if (stage == ST_TO && moveWhat == W_ITEM) return true;                        // a thing can also go to a place with no lights
  if (!unitCount[u]) return false;
  if (stage == ST_TO && moveWhat == W_UNIT) return u != fromUnit && unitCount[u] == unitCount[fromUnit];   // a unit only swaps with one its size
  return true;
}
void loadMapUnits() {
  rowCount = 0;
  if (stage == ST_FROM) row[rowCount++] = ROW_PHONE;
  for (byte u = 0; u < unitTotal && rowCount < MAX_ROWS; u++) if (mapListed(u)) row[rowCount++] = u;
  if (stage == ST_FROM && rowCount + 5 <= MAX_ROWS) { row[rowCount++] = ROW_IDEAS; row[rowCount++] = ROW_RECENT; row[rowCount++] = ROW_SYNC; row[rowCount++] = ROW_PIN; row[rowCount++] = ROW_RESET; }
}
void countThings(byte u) {                       // how many kinds sit on each shelf of unit u
  memset(thingCount, 0, sizeof(thingCount));
  long pos = 0, next;
  while ((next = readLine(kindsFile, pos)) >= 0) { if (findUnit(field[K_UNIT]) == u && atoi(field[K_COPIES]) != 0) { byte lo = spaceLo(u, atoi(field[K_SHELF])); if (lo <= 16) thingCount[lo]++; } pos = next; }
}
void loadUnitRows() {                            // the unit from the side, top first: boards and empty grooves
  rowCount = 0;
  for (byte n = unitCount[viewUnit]; n >= 1 && rowCount < MAX_ROWS; n--) row[rowCount++] = hasBoard(viewUnit, n) ? n : ROW_GROOVE + n;
  if (stage == ST_FROM) { row[rowCount++] = ROW_UNIT_AUDIT; row[rowCount++] = ROW_SWAP_UNIT; }   // last: the big change sits at the bottom
}
void loadActions() {
  rowCount = 0;
  if (stage == ST_TO) { row[rowCount++] = A_TOGETHER; row[rowCount++] = A_SWAP; return; }
  row[rowCount++] = A_CHECK;                                     // first: the quickest way to set what is on a shelf
  if (thingCount[fromLo]) { row[rowCount++] = A_OPEN; row[rowCount++] = A_MOVEALL; }
  if (fromLo > 1) row[rowCount++] = A_REMOVE;
}
// the lights while choosing: green = what is being moved, blue = where the cursor is, orange = an empty groove
void preview() {
  if (mode == IDEAS) { strip.clear(); if (rowCount) { byte i = cursor; addSpace(ideaU[i], ideaA[i], LIGHT_ITEM); if (!ideaKind[i]) addSpace(ideaU[i], ideaB[i], LIGHT_NEW_SPOT); } strip.show(); return; }
  if (mode != MAP && mode != UNITVIEW && mode != ACTIONS) return;
  strip.clear();
  bool moving = stage == ST_TO;
  if (moving && moveWhat == W_SHELF) addSpace(fromUnit, fromLo, LIGHT_ITEM);
  if (moving && moveWhat == W_UNIT) addLights(unitFirst[fromUnit], unitCount[fromUnit], LIGHT_ITEM);
  if (moving && moveWhat == W_ITEM) { loadKind(currentKind); addPlace(field[K_UNIT], atoi(field[K_SHELF]), LIGHT_ITEM); }
  if (mode == MAP && rowCount && row[cursor] < ROW_AUDIT) { byte u = row[cursor]; addLights(unitFirst[u], unitCount[u], moving ? LIGHT_NEW_SPOT : LIGHT_UNIT); }
  if (mode == UNITVIEW && rowCount) {
    byte r = row[cursor];
    if (r == ROW_SWAP_UNIT || r == ROW_UNIT_AUDIT) addLights(unitFirst[viewUnit], unitCount[viewUnit], LIGHT_UNIT);
    else if (r > ROW_GROOVE) addLights(unitFirst[viewUnit] + r - ROW_GROOVE - 1, 1, LIGHT_GROOVE);
    else addSpace(viewUnit, r, moving ? LIGHT_NEW_SPOT : LIGHT_SHELF);
  }
  if (mode == ACTIONS) { if (stage == ST_FROM) addSpace(fromUnit, fromLo, LIGHT_SHELF); else addSpace(moveToUnit, moveToShelf, LIGHT_NEW_SPOT); }
  strip.show();
}
void reload() {                                 // rebuild the list for the screen we are (back) on
  if (mode == TYPES) loadTypes();
  else if (mode == KINDS) loadKinds();
  else if (mode == RESULTS) loadResults();
  else if (mode == SHELF) loadShelf();
  else if (mode == PUTAWAY) rowCount = listCount;
  else if (mode == MAP) loadMapUnits();
  else if (mode == RECENT) loadRecent();
  else if (mode == IDEAS) { findIdeas(); rowCount = ideaCount; }
  else if (mode == SYNC) syncPages = countSyncPages();
  else if (mode == UNITVIEW) { countThings(viewUnit); loadUnitRows(); }
  else if (mode == ACTIONS) { countThings(stage == ST_FROM ? fromUnit : moveToUnit); loadActions(); }
}
bool looksLikeCode(const char* s) {             // a scan nobody knows: no spaces and at least 5 letters/digits with a digit in it
  byte n = 0; bool digit = false;
  for (; *s; s++) { if (*s == ' ') return false; if (isdigit(*s)) digit = true; n++; }
  return n >= 5 && digit;
}
