// 02 What the console remembers
// The variables the console keeps while it runs: the screen it is on, the put-away list,
// the staff mode, the cursor positions. Every other tab reads and changes these.

// ============================== What the console remembers ==============================
MCUFRIEND_kbv tft;
Adafruit_NeoPixel strip(NUM_LEDS, LED_PIN, NEO_GRB + NEO_KHZ800);

// the screens (stored in a byte so the Arduino prototype maker is happy)
enum { HOME, TYPES, KINDS, RESULTS, SHELF, ITEM, PUTAWAY, MAP, UNITVIEW, ACTIONS, MOVEOK, PIN, ADDNEW, RECENT, SYNC, RESETASK, STICKER, IDEAS, RESETWORD, CHECK, AUDIT };
byte mode = HOME;                               // which screen is showing
const byte BACK_MAX = 10;
byte backTo[BACK_MAX], backCursor[BACK_MAX], backStage[BACK_MAX], backView[BACK_MAX]; byte backDepth = 0;     // where Back returns to
unsigned long lastActivity = 0;                 // last time anything was pressed, scanned or typed

// the list on screen
long row[MAX_ROWS];                             // what it holds: positions in TYPES.TSV or KINDS.TSV (or unit / shelf numbers when moving)
byte rowCount = 0, cursor = 0;
byte homeCursor = 0, currentCat = 0;
long currentType = 0, currentKind = 0;          // positions in TYPES.TSV / KINDS.TSV
char typeName[28];
char shelfUnit[5]; byte shelfNumber = 0;        // the shelf a scanned label points at

// typing
char query[32]; byte queryLen = 0;              // what is being typed
volatile byte missedPress = 0;                   // buttons pressed while the console was busy, one bit each (see readButtons)
byte keyQueue[16]; byte keyHead = 0, keyCount = 0;   // keys typed while the console was busy, oldest first
bool dogFree = false, dogLeft = false; byte dogStep = 0, dogBlink = 0, dogTrips = 0, dogScale = 1; int dogX = 0; unsigned long dogAt = 0;   // the dog on the item screen: dogStep 0 = not moving
// (the dog on the item screen stands on the line y = 290, just above the footer. Its code is further down.)
byte qrWanted = 0; unsigned long qrAt = 0;        // a QR is still to be drawn: 1 = the item page's (see drawItem), 2 = the staff page's on the map
bool live = false, livePending = false;         // live = the list on screen is a search that updates as you type
unsigned long liveAt = 0;

// the put-away list
long listKind[MAX_LIST]; int listLed[MAX_LIST]; byte listSpan[MAX_LIST]; byte listColor[MAX_LIST]; byte listCount = 0;
bool listIsKit = false;                         // the list on the put-away screen came from a kit code (only its title changes)
bool itemWasScanned = false;                    // the open item came from a scan (so a second scan starts the list)

// moving and changing shelves
enum { W_ITEM, W_SHELF, W_UNIT, W_ADDBOARD, W_DELBOARD };      // what is being changed
enum { ST_FROM, ST_TO };                                         // picking what to change, or where it goes
byte moveWhat = W_ITEM, stage = ST_FROM, viewUnit = 0;          // viewUnit = the unit on the side-view screen
byte fromUnit = 0, fromLo = 0, fromHi = 0;                      // the shelf (or unit) being moved
byte moveToUnit = 0, moveToShelf = 0;           // where it goes
bool toNewBoard = false, swapShelves = false;   // a new board goes in first / the two shelves trade places
byte fromCount = 0;                             // things on the shelf being moved or taken out
byte moveFromDepth = 0;                         // where Back returns once an item move is done
byte doneNote = 0;                               // what the "Done" footer adds: 1 = move the label card, 2 = swap the bodies, 3 = undone
byte syncPage = 0, syncPages = 1;                 // the QR pages for the website
bool justFound = false;    // the thing just scanned was on an audit's not-found list (v5.51)
byte justCounted = 0;     // 1 = changed, 2 = it was that number already                        // the next item screen says "Count changed"
bool justMoved = false, justChanged = false, justAdded = false;    // the next screen says "Moved" / "Done" / "Added" once
// the staff PIN
const unsigned long STAFF_MS = 300000UL;        // once the PIN is right, changes are open for 5 minutes at most...
// ...and they lock again the moment the Home screen shows, or after 2 minutes with nobody touching the console
const byte PIN_TRIES = 5;                       // this many wrong PINs in a row and the PIN screen rests for a while
const unsigned long PIN_REST_MS = 60000UL;      // how long it rests: guessing all 10,000 PINs by hand would take days
uint32_t staffHash = 0;                          // the staff PIN, scrambled (v5.30). The PIN itself is never kept, on the card or in memory.
// (pinHash(), the scramble, sits just above loadStaff() further down: the Arduino builder needs the first function
// in the file to come after the type definitions.)
unsigned long staffUntil = 0;
enum { P_ENTER, P_NEW1, P_NEW2 };               // typing the PIN / a new PIN / the new PIN again
enum { AFTER_ORGANIZE, AFTER_MOVE, AFTER_CODE, AFTER_DOMOVE, AFTER_NEWPIN, AFTER_RESET, AFTER_UNDO, AFTER_NOTHING, AFTER_STICKER };   // what happens once the PIN is right
byte pinStep = P_ENTER, pinAfter = AFTER_NOTHING, pinLen = 0, pinDigit = 0;
char pinIn[5], pinNew[5];
bool pinWrong = false, pinMismatch = false;
byte pinMisses = 0;                             // wrong PINs in a row
unsigned long pinRestUntil = 0;                 // 0 = the PIN screen is not resting
const int BIG_CODE = 264;                       // the longest code the scanner may hand over (one RL:Q with ~12 changes)
bool pendingInScan = false;                     // a staff code is waiting in scanBuf for the PIN
extern char scanBuf[]; extern int scanLen; extern bool scanDone, scanInUse;                           // a phone QR code waiting for the PIN
bool webDirty = false;                           // the website is behind the console (v5.26). Worked out by webCheck() since v5.45
long webSentBytes = 0;                           // how much of MOVES.TSV the website code has already carried (v5.45)
bool webExtra = false;                           // a change that WAS sent has since been undone, so the website has one too many
bool webShown = false;                           // a website code has been on screen since the website last answered (v5.47)
bool offerSync = false;                          // the screen says "Select = update the website": the next Select opens that code
bool homeMessage = false;                        // a message is on the screen in place of Home: the next button just shows Home
// a new item from the phone (RL:ADD), set up in 3 steps
byte addStep = 1, addCat = 0, addUnit = 0, addShelf = 0, addCopies = 1;
char addName[40], addType[28], addCode[40], addProblem[48];   // (the sticker screen uses addCode and addProblem too: the two never run at once)
byte resetLen = 0, resetPick = 0; bool resetWrong = false;   // Start over: RESET typed letter by letter before the PIN (v5.50)
byte ideaU[5], ideaA[5], ideaB[5], ideaN[5], ideaKind[5], ideaCount = 0;   // shelf ideas: unit, the two shelves (or the shelf and the groove), things, 0 share / 1 split
byte stickerAsk = 0, stickerDone = 0;              // the sticker screen: 0 the list, 1 add, 2 move from another item, 3 take off; what was just saved
long stickerOther = -1;                          // the item a scanned sticker is on now
long addedFrom = 0;                             // where the original KINDS.TSV ends: items added at the console come after this
Change changes[MAX_MOVES]; byte moveTotal = 0;
char movedUnit[5], movedShelf[4], movedCopies[5];
byte thingCount[17];                            // things on each shelf of the unit on screen (by its bottom groove)

// the data files
File kindsFile;                                 // KINDS.TSV stays open: every screen reads from it
char unitCode[MAX_UNITS][5];
char unitName[MAX_UNITS][15];
byte unitFirst[MAX_UNITS], unitCount[MAX_UNITS];
uint16_t unitBoards[MAX_UNITS];                 // bit n-1 set = groove n has a board (groove 1, the floor, always counts)
byte unitMap[MAX_UNITS][4];                     // its box on the map (room mm / 2), 255 = not on the map
byte unitTotal = 0;
char line[200];                                 // the one line being looked at right now
char* field[8];                                 // where each of its fields starts
enum { K_CAT, K_TYPE, K_NAME, K_UNIT, K_SHELF, K_COPIES, K_GOOD, K_WHAT };    // the fields of a KINDS.TSV line

const byte SYNC_QR_MAX = 192;                    // letters a version 8 QR holds at the lightest error correction
const byte SYNC_QR = 8;                         // the website QR: version 8 = 49 x 49 dots, holds 192 letters
uint8_t qrData[304];                            // room for a QR's dots: the item QR (33 x 33) and the website QR (49 x 49) share it
