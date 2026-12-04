/*
 60-223 Intro to Physical Computing, fall 2026

 Campus Client Project: Room Locator

 OVERVIEW:

 Our client was the IDeATe Lending office. It has hundreds of things packed into
 one small room, and unless you already know the room you cannot find anything.
 Even the managers forget where stuff is sometimes.

 So we built a little model of the room with a light on every shelf, and a
 console that sits on the desk. You pick a category, type a name, or scan a
 barcode, and the shelf that thing lives on lights up green on the model. The
 screen also shows a QR code that opens a how-to page for that item on our
 website.

 Staff can change things too: move one thing, move a whole shelf, swap two
 units, take a shelf board out, or add something new. They can do it with the
 buttons and keyboard, or set it up on the website and just show the code to the
 scanner. Every change asks for the staff PIN first and gets saved on the SD
 card.

 POWER:

 There are two power supplies and they share a ground.
 - The Arduino: a 9 V 1 A adapter in its barrel jack, OR a laptop over USB.
   One at a time, never both. We left that wiring normal so either one works.
 - The lights: their own 5 V 3 A supply, because 81 LEDs pull way more than the
   Arduino can give them.

 PIN MAPPING (Arduino Mega 2560):

 Arduino pin | Role         | Details
 ----------------------------------------------------------------
 A8          | Button       | Up
 A9          | Button       | Down
 A10         | Button       | Select
 A11         | Button       | Back
               (each button goes to GND, no resistor, internal pull-ups)

 A13         | Lights       | Data to the 81 WS2812 LEDs, through a 330 ohm resistor

 19 (RX1)    | Scanner      | Scanner TX, Serial1 at 9600 baud
 20 (SDA)    | Keyboard     | CardKB2, I2C address 0x5F
 21 (SCL)    | Keyboard     | CardKB2

 50 (MISO)   | SD card      | The slot on the screen shield
 51 (MOSI)   | SD card      |
 52 (SCK)    | SD card      |
 53 (CS)     | SD card      |

 (shield)    | Screen       | 3.5 inch ILI9486 TFT, plugs straight onto the Mega

 5V          | Scanner, keyboard | Power
 GND         | Everything   | Common ground, including the lights' supply

 USB         | Laptop       | Not needed to run. Only for uploading code and
                              sending the SD card files (115200 baud).

 LIBRARIES:

 Adafruit_GFX and MCUFRIEND_kbv:
     Draw on the screen. MCUFRIEND_kbv is by David Prentice.

 Adafruit_NeoPixel:
     Runs the 81 lights.

 SD and SPI:
     Read and write the item list and the changes on the SD card.

 Wire:
     I2C, for the keyboard.

 qrcode (Richard Moore):
     Works out the QR code that gets drawn on the screen.

 Disclosure:
 This code was written and edited with the assistance of generative AI.
 Model: Claude (Anthropic). Claude Opus 5.5 from Oct 27 to Nov 15, 2026, then Claude Fable 5.2
 for the later versions, through Dec 3, 2026. Every commit Claude made on GitHub also lists it as author
 or co-author.

 What Claude did: wrote nearly all of this Arduino code and its comments, including all the screens, from our
 descriptions, and helped us debug it. It also wrote the QR code generation, the website and staff pages on
 GitHub, and the laptop tools in firmware/tools.
 What we did: designed how the whole system works (a scale map of the real Lending office, which item lives on
 which shelf, the lights, the console with its scanner, keyboard and buttons, and the staff features for moving
 things), built and wired all the hardware, tested every version on it, found what did not work,
 and asked for each change.
  _____
 Some of the prompts we used (typos fixed):

 Prompt 1
 delete on the keyboard doesnt work can you troubleshoot that please

 Prompt 2
 Please help me design the Github pages so that staff can only access then with a PIN

 Prompt 3
 Help me debug the lights in the VR shelf, they are not lighting up properly

 Prompt 4
 How does the keyboard go together, and how do I wire it so it only has one
 connector like the LEDs?

 Prompt 5
 What do I use to power the Arduino by itself?

 Prompt 6
 How do I change the PIN, and where does that QR code appear on the console?

 Earlier requests, summarized: make the list easier to reset, make the screens clearer and nicer to read,
 blink patterns so colorblind users are not relying on color, let staff move items and shelves with a QR code behind a PIN.

 After the documentation was posted (v5.7, Nov 16, 2026): with the console set up in Lending we noticed typing was
 slow, and asked Claude (Fable 5.2 this time) to find out why, to check the staff PIN for ways around it, and to
 add a way to test single lights. It changed how the card is read (256 letters at a time), added the key queue,
 made the PIN lock again on the Home screen, and added @LED and @STATUS.
 Same day (v5.8): we wanted the website and the console to agree with less work. Claude made the item QR carry the
 shelf the console has for it, turned the "To the website" codes into web addresses a phone camera opens, and made
 the console print what the scanner reads (@SCAN) so scans can be checked from a laptop.
 (v5.9): testing on the real console showed the two other QR screens also made it wait, so the staff QR is now
 worked out once and kept, and the "To the website" screen says it is working.
 (v5.10): we asked for any change on the Recent list to be undoable, not only the newest, and for a "Start over"
 that puts the console back to the Nov 16 setup behind the PIN. Claude wrote undoLine() and startOver().
 (v5.11): our rules after trying it: every undo asks for the PIN, Start over first shows a screen that spells out
 what it does (and starts on No), and a misspelled search word ("lighy") shows close matches. Claude wrote those.
 (v5.12): the website can change an item's count with a new RL:COUNT code, Start over ends on a code that resets the
 website too, and the map says how many changes are waiting to be sent. Our design, Claude's code.
 (v5.13): we wanted staff to need only the console PIN. The console now keeps a "website pass" and adds it to the two
 staff codes it shows, so the phone that scans them can save. Claude proposed how; we chose it.
 (v5.14): we wanted the console to light every shelf of a kit at once. A kit page on the website shows an RL:KIT
 code; scanning it fills the put-away list, so each piece gets its own colour. No PIN: it changes nothing. Claude's code.
 Also v5.14: a small dog trots across an item's screen and sits, when there is room under the shelf box. The dog
 pictures are Diana's (made with ChatGPT's image tool, in dog.h); Claude shrank them for the screen and wrote dogTick().
 (v5.15): we wanted staff to line up many changes on the staff page and send them over in one go. The page shows the
 codes one after another as RL:B parts; the console saves each as it arrives and counts them. Claude's design and code.
 (v5.16): we wanted the dog to fall asleep when nobody has used the console for a while, and to show up only where
 it fits: asleep on an idle Home screen, barking at a code it cannot use, a hop when a batch is all in. New pictures
 are Diana's, made in ChatGPT's image tool from a request Claude wrote; Claude wrote the code and tools/mkdog.py.
 (v5.17): we asked Claude to hunt for bugs everywhere. It wrote a test that presses, types and scans at random in the
 simulator, which found one: a search left half typed when a staff code was scanned could later draw the map from the
 wrong list. Claude fixed it (two lines, in entered() and liveSearch()) and added a size check for the dog pictures.
 (v5.18): the dog is now Loki, Diana's own dog, from drawings she had made in ChatGPT's image tool. Claude ran them
 through tools/mkdog.py to make dog.h. No code changed.
 (v5.19): Diana wanted Loki on every item she opens, not only scanned ones. Claude changed the one condition in loop().
 (v5.20): Diana wanted him to walk back and forth. Claude rewrote dogTick() and gave drawDog() a mirrored mode.
 (v5.21): Diana said yes to all of Claude's ideas for her other Loki drawings: a wave while the console starts, a head
 tilt when a search finds nothing, sniffing beside a short put-away list, the "Bark!" pictures, and a blink while he
 sits. Claude added them (setup(), startShow()/showTick(), the list screen, dogTick()) and taught tools/mkdog.py to
 store a repeated picture once so they all fit.
 (v5.50): Diana asked that staff can fix an item's sticker later, for eight different colours (Computing and Tools
 both lit white, Soft Tech showed tan but lit orange) and for the console to suggest which shelves to combine. Claude:
 Up on an item in staff mode opens its stickers (scan to add one, move one from another item, or take one off; it asks
 first); every category has its own light colour and the screen shows the same one; Shelf ideas, in staff mode before
 Recent changes, suggests up to five boards to take out (two neighbours with three things or fewer) or put back (a tall
 shelf with eight or more). It only suggests: Select opens that unit, where the usual steps do the change.
 Start over now asks for the word RESET, letter by letter (Up / Down and Select, or a keyboard), before the PIN.
 (v5.49): Diana approved removing the files left on the card by the October and early November versions. Claude:
 the start-up removes those 12 names (OLD_FILES); nothing in this version reads them.
 (v5.48): Diana asked for a tidy-up and for nothing unneeded on the card. Claude: took out two functions nothing used,
 added @FILES so a laptop can see what is on the card, and the start-up removes SENT.TSV (v5.45 only).
 (v5.47): Diana asked for a hunt for loopholes. One found: a change saved by a phone whose answer never reached the
 console, then undone here and replaced by another of the same length, could be skipped by the website. Claude's fix:
 webShown, so an undo after a website code was shown sends the whole list again.
 (v5.45, v5.46): Diana sent two changes to the website, made a third, and the console still said "Changes 1 to 3 of 3".
 She wanted only the changes that are still outstanding, and wanted the console to really KNOW the website has them,
 not guess. Her question "how does it know that I scanned it?" is what led to the answer-back code. Claude's design and
 code: the website code carries only the lines after webSentBytes, the staff page shows RL:GOT after it has saved, and
 the console moves webSentBytes on only when it scans that (webSentBytes/webExtra, ACKED.TSV, gotCode()).
 (v5.44): Diana wanted every queued change in one big QR code instead of a slideshow of small ones. Claude's design
 and code: the RL:Q code (allCode()), a scanner buffer long enough for it, and a checksum so a bad read changes nothing.
 The slideshow (RL:B) still works.
 (v5.22): Diana noticed every item lit green and wanted different colours. Claude's suggestion, which she can change:
 the shelf lights in the item's category colour (the Home picture's colour), and the box and its line say that colour.
 (v5.23): Diana asked for CMU's colours. Claude looked them up on brand.cmu.edu and swapped the screen colours: a Carnegie
 Red title band, black background, and the tartan and campus colours for the eight categories.
 (v5.24): the console is rarely switched off, so the start-up wave would hardly be seen. Diana pointed that out; Claude
 added the same wave to the end of the wake-up stretch in wakeUp().
 (v5.25): Diana wanted the banner of an item's screen to be the colour its shelf lights in. Claude changed drawItem(),
 and made Tools light white so that its grey banner and its light agree.
 (v5.26): Diana tested it on the real console and sent a list. Claude made the changes: Loki walks slower, hops every
 other time he reaches the QR, stretches and waves slower, and "Bark!" is drawn in the console's own letters; the
 "3 of 31" counter no longer flashes black; the dots on a put-away or kit list blink with their lights; the same count
 code scanned twice no longer adds to Recent changes; after a phone change Select opens the To the website code, and
 Home says "Website needs an update" until that code has been shown; the sleeping screen shows the website's QR.
 (v5.27): Diana said Loki looked bored and small. Claude rewrote dogTick(): on a screen with no notes he is drawn
 double size, and each time he sits he does a different small thing (pants, bounces, waves, tilts his head, sniffs).
 (v5.28): more from Diana's testing. A saved change now shows a green bar, not a grey line. On the put-away list the
 colour dot stays solid and a white dot on the right blinks the way the light does, with its name beside it. After
 the PIN on Home the map opens on the Staff page code, so staff only need the PIN and their own phone. Claude wrote these.
 (v5.29): Diana said some animations did not look right. Claude measured the drawings: the wave, head tilt and sniff
 were being shrunk more than the others, so Loki changed size between them. tools/mkdog.py now draws him the same size
 in all of them. The hop pictures were dropped to make room; a finished batch gets a wave.
 (v5.30): Diana asked whether the PIN could be changed from a laptop. It could, with one command, and Claude showed
 her. Claude then closed it: the card now holds a scramble of the PIN mixed with the name Loki (her idea), never the
 PIN; commands from the laptop that change the card are refused until the PIN is typed on the console; and the PIN
 and website-link files cannot be sent from the laptop at all.
 (v5.51, Nov 22): we asked for the console to tidy up by itself and for a simpler staff page. Claude: when the
 change list nears full and the website has everything, the console folds the changes into its own files and starts
 an empty list (power-cut safe); shelf-label scanning switched off; RL:FOUND:ALL clears the not-found list.
 (v5.52, Nov 24): 5.51 did not fit on the real Mega (the screen stayed blank). Claude found why and moved the dog
 pictures to far flash.
 (v5.53, Nov 25): Diana wanted staff to choose the console's wake-up lights on the website. Claude wrote the light
 board on the staff page and the console side that reads it from the SD card.
  _____

 Diana Caballero and Gauri Sharma
*/

// The file is in this order. Each part only uses the parts above it.
//   Settings and pins
//   What the console remembers
//   Drawing helpers
//   Lights
//   Data files on the SD card
//   Lists and search
//   Screens
//   Put-away list
//   Going between screens
//   Moving things and changing shelves
//   The staff PIN, phone QR codes, new items
//   Recent changes, Undo, and the website QR pages
//   Buttons
//   Scans and typing
//   Reading the inputs
//   setup() and loop()
//
// Files on the SD card (made on the laptop, sent with push_card.py):
//   UNITS.TSV   code, name, first light, how many lights, then (optional) its box on the map: x0 y0 x1 y1 in room mm / 2
//   STAFF.TSV   the staff PIN, scrambled since v5.30 (no file = 1234). Changed on the console: grey bar on Home, the last spot on the map
//   BOARDS.TSV  made by the laptop, changed by the console: unit code, the grooves that have a board (like 1,2,3,5)
//               no line for a unit = a board in every groove
//   KINDS.TSV   category, type, name, unit, shelf, copies, good for, what it is
//   TYPES.TSV   category, type, how many kinds, where its first kind starts in KINDS.TSV
//   CODES.TSV   barcode, where its kind starts in KINDS.TSV
//   MOVES.TSV   made by the console, one line per change, played back in order over KINDS.TSV:
//                 name code, unit, shelf            one thing (every copy) moved
//                 S, unit, low, high, unit, shelf   everything on one shelf put on another shelf
//                 X, unit, low, high, unit, low, high   two shelves swapped
//                 B, unit, groove, 1 or 0[, S]      a board put in (1) or taken out (0); S = the line before moved its things down
//                 A, category, type, name, unit, shelf, copies   a new item was added (history only)
//                 C, name code, copies              how many Lending has of one thing was changed (0 = taken out of Lending)
//                 N, name code, 1 or 0              not found in an audit (1), or found again (0): history only
//   AUDIT.TSV   an audit that is open: the things scanned and the shelves checked so far
//   TIDY.TSV    how many times the console has tidied up, and where KINDS.TSV ended then (see "Tidy-up")
//   NFOUND.TSV  things still on an audit's not-found list from before the last tidy-up
//   BASEBRD.TSV the boards as they were at the last tidy-up (Start over goes back to them)
//                 U, unit, unit                     two whole units traded places in the room (each keeps its name, things
//                                                   and boards; the lights at each spot now belong to the other one)
// Shelf 1 is the BOTTOM shelf of a unit. The light for groove n is (first light + n - 1).
//
// Things you can type in the Serial Monitor (115200 baud, Newline), or that a scanner / the laptop can send:
//   CLEAR         back to the start
//   !U !D !S !B   press Up, Down, Select or Back
//   @             says hello (the laptop tools use this)
//   @LIGHTS       light check: every light red, green, then blue, then all green until a button is pressed
//   @LED 79 2     lights 2 lights green starting at light 79 and nothing else (to find a bad joint in the chain)
//   (the console also prints  @SCAN text  for everything the scanner reads)
//   @RESET        the same as "Start over" on the map: every change and added item goes (the laptop needs no PIN)
//   @STATUS       how many changes are waiting, and whether the staff PIN is still the starting one (never the PIN itself)
//   @MOVES        prints MOVES.TSV, then @END
//   @CLEARMOVES   deletes MOVES.TSV (for repairs: the console empties its list by itself, see "Tidy-up")
//   @ADDED        prints the items added at the console (and their barcodes), then @END
//   @FILES        prints every file on the card and its size, then @END (v5.48)
//   @PUT NAME N   the laptop sends a .TSV file of N bytes for the card
//   anything else is a barcode or a search word

#include <Wire.h>
#include <SPI.h>
#include <SD.h>
#include <Adafruit_GFX.h>
#include <MCUFRIEND_kbv.h>
#include <Adafruit_NeoPixel.h>
#include <qrcode.h>
#include "dog.h"                                // the dog's pictures (a second tab, next to this file)
#include <Fonts/FreeSans9pt7b.h>
#include <Fonts/FreeSansBold9pt7b.h>
#include <Fonts/FreeSansBold12pt7b.h>
#include <Fonts/FreeSansBold18pt7b.h>

// ============================== Settings and pins ==============================
const char VERSION[] PROGMEM = "5.53";
const int LED_PIN = A13;                       // data wire of the light chain (through the 330 ohm resistor)
const int NUM_LEDS = 81;
const byte LED_BRIGHTNESS = 50;                // out of 255. Keeps the power supply cool
const int SD_CS_PIN = 53;                      // the card slot on the back of the screen
enum Button { B_UP, B_DOWN, B_SELECT, B_BACK, BUTTON_COUNT };
const int BUTTON_PIN[BUTTON_COUNT] = {A8, A9, A10, A11};   // each red button goes from its pin to GND
const byte KEYBOARD_ADDR = 0x5F;               // CardKB2 on I2C (pins 20 and 21)
const long SCANNER_BAUD = 9600;                // scanner on Serial1 (pin 19)
const unsigned long HOLD_DELAY = 450;          // hold Up or Down this long and it starts to repeat
const unsigned long HOLD_REPEAT = 110;         // then one step this often
const unsigned long IDLE_MS = 120000;          // 2 minutes with nobody touching it: lights off, back to the start
const byte MAX_ROWS = 40;                      // longest list a screen can hold
const byte MAX_LIST = 8;                       // most things on the put-away list
const byte MAX_UNITS = 20;
const byte MAX_MOVES = 128;                    // most changes the console keeps in memory (it tidies up before that: TIDY_AT)
const byte TIDY_AT = 100;                        // changes in memory before the console tidies up (of MAX_MOVES)
const long TIDY_BYTES = 4000;                    // or this much in MOVES.TSV (not-found marks and added items count here)
const byte ROWS_ON_SCREEN = 5;
// the QR on an item opens its page: this address plus 6 letters/digits worked out from the item's name
const char MANUAL_URL[] PROGMEM = "https://olivedevs.github.io/room-locator/?i=";
const char STAFF_URL[] PROGMEM = "https://olivedevs.github.io/room-locator/staff.html";   // the staff page, shown as a QR on the map

// colours: RGB() turns red, green, blue (0 to 255) into the screen's format
#define RGB(r, g, b) ((uint16_t)((((r) & 0xF8) << 8) | (((g) & 0xFC) << 3) | ((b) >> 3)))
// Carnegie Mellon's colours (brand.cmu.edu/visual-identity/colors), v5.23. Core: Carnegie Red C41230, black, Iron Gray
// 6D6E71, Steel Gray E0E0E0. The eight categories use the tartan threads and two campus colours.
const uint16_t BG = RGB(0, 0, 0), PANEL = RGB(40, 40, 42), PICKED = RGB(74, 74, 78), WHITE = 0xFFFF,
               DIM = RGB(176, 177, 180), ACCENT = RGB(253, 181, 21), BLACK = 0x0000, GREEN = RGB(0, 150, 71),
               CMU_RED = RGB(196, 18, 48);
// v5.53: the wake-up lights can be drawn on the website (the light board) and sent over with one code: RL:LIGHTS.
// v5.52: the dog pictures moved past the first 64 KB of memory (see dog.h). 5.51 had grown past that line, and on a real Mega
// the screen stayed blank. Nothing else changed.
// v5.51: an item can be taken out of Lending (a count of 0: RL:COUNT:<code6>:0). It comes from the website's Edit an
// item and waits on its list like a move. A removed item no longer comes up in a search or counts on its shelf, and
// scanning its sticker says it was removed. A new count puts it back.
// v5.50: every category has its own colour, and the screen shows the same colour its shelf lights in (before, Computing
// and Tools both lit white and Soft Tech showed tan but lit orange)
//                             blue                green              yellow              pink
const uint16_t CAT_COLOR[8] = {RGB(0, 123, 192),   RGB(0, 150, 71),   RGB(253, 181, 21),  RGB(236, 64, 150),
//                             red                 purple              orange              teal
                               RGB(239, 58, 71),   RGB(140, 82, 230),  RGB(245, 110, 20),  RGB(0, 143, 145)};
const char CAT_NAME[8][12] PROGMEM = {"Photo/Video", "Audio", "Lighting", "Computing", "VR", "Soft Tech", "Tools", "Cables"};

// light colours (0xRRGGBB)
const uint32_t LIGHT_ITEM = 0x00FF00;          // where a thing is now, on the move screens (old spot green, new spot blue)
// On an item's own screen the shelf lights in its category's colour, the same colour as the category's picture on Home
// and the box on the screen (v5.22). Bright, plain colours, because the lights cannot show soft ones.
const uint32_t CAT_LIGHT[8] PROGMEM = {0x0050FF, 0x00FF00, 0xFFB000, 0xFF0090, 0xFF0000, 0x7000FF, 0xFF3C00, 0x00E0A0};
const char CAT_LIGHT_NAME[8][11] PROGMEM = {"blue", "green", "yellow", "pink", "red", "purple", "orange", "teal"};
#define itemLight(cat) ((uint32_t)pgm_read_dword(&CAT_LIGHT[(cat) & 7]))   // (not a function: the Arduino builder puts its list of functions before the first one, and it must stay below the type definitions)
const uint32_t LIGHT_SHELF = 0xFFFFFF;         // the shelf being looked at or checked
// Shelf labels (a sticker on a shelf that says LOC:AUD-3) were never put up in the room, so reading them is switched
// off (v5.51). The console's own tests still switch it on, as a quick way to say "this shelf".
#ifndef SHELF_LABELS
#define SHELF_LABELS 0
#endif
const uint32_t LIGHT_NEW_SPOT = 0x0050FF;      // where a moved item will go
const uint32_t LIGHT_SWEEP = 0x8000FF;         // the start-up check
const uint32_t LIGHT_UNIT = 0x909090;          // a whole unit, picked on the map (soft white, but bright enough to see on a 2-light unit)
const uint32_t LIGHT_GROOVE = 0xFF8000;        // an empty groove where a board could go
// one light colour and one blink per thing on the put-away list, so nobody has to tell colours apart
const uint32_t LIST_RGB[6] = {0x00FF00, 0x0050FF, 0xFF8000, 0xFF00A0, 0x00E0E0, 0xFFE000};
const bool LIST_BLINKS = true;                // put-away list and kits: every light stays on in its colour, and the one picked on the screen blinks (v5.51)
const char BLINK_NAME[6][8] PROGMEM = {"green", "blue", "orange", "pink", "cyan", "yellow"};   // the colour names of LIST_RGB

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
struct Change { char type; byte a[6]; };        // one line of MOVES.TSV kept in memory: type 'I' (a thing), 'S' or 'X' (see the top)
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

// ============================== Drawing helpers ==============================
void pollKeyboard();                             // (further down) keeps typed keys safe while a long job runs
enum Font { SMALL, BOLD, TITLE, HUGE_FONT };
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

// ============================== Lights ==============================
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

// ============================== Data files on the SD card ==============================
// cuts `line` into fields at the tabs. Returns how many there are
byte splitLine() {
  byte n = 0; field[n++] = line;
  for (char* p = line; *p; p++) {
    if (*p == '\r' || *p == '\n') { *p = '\0'; break; }
    if (*p == '\t' && n < 8) { *p = '\0'; field[n++] = p + 1; }
  }
  for (byte i = n; i < 8; i++) field[i] = line + strlen(line);   // missing fields read as empty text
  return n;
}
unsigned long nameCode(const char* s) {          // a short code made from a name (the website and the QR use the same one)
  unsigned long h = 2166136261UL;                                // FNV-1a: mix each letter into one number
  while (*s) { h ^= (byte)*s++; h *= 16777619UL; }
  return h & 0xFFFFFFUL;
}
int findUnit(const char* code) {                // -1 = no such unit
  for (byte i = 0; i < unitTotal; i++) if (strcasecmp(unitCode[i], code) == 0) return i;
  return -1;
}
// changes done at the console live in MOVES.TSV and are played back, in order, over KINDS.TSV every time a kind is read
bool moveListHasRoom(char type, unsigned long key) {   // a thing already on the list can always be moved again
  if (moveTotal < MAX_MOVES) return true;
  if (type == 'I' || type == 'C') for (byte i = 0; i < moveTotal; i++) if (changes[i].type == type && changes[i].a[0] == ((key >> 16) & 255) && changes[i].a[1] == ((key >> 8) & 255) && changes[i].a[2] == (key & 255)) return true;
  return false;
}
void rememberChange(char type, const byte* a) {          // call moveListHasRoom() first. A thing moved again: its old line goes, the new one is last
  if (type == 'I' || type == 'C') {                          // (a new count for a thing replaces its older new count the same way)
    for (byte i = 0; i < moveTotal; i++) if (changes[i].type == type && changes[i].a[0] == a[0] && changes[i].a[1] == a[1] && changes[i].a[2] == a[2]) {
      for (byte j = i; j + 1 < moveTotal; j++) changes[j] = changes[j + 1];
      moveTotal--; break;
    }
  }
  if (moveTotal >= MAX_MOVES) return;
  changes[moveTotal].type = type; memcpy(changes[moveTotal].a, a, 6); moveTotal++;
}
bool inRange(byte s, byte lo, byte hi) { return s >= lo && s <= hi; }
bool goneKind() {                                // the kind in `line` was taken out of Lending (its count is 0). Works while searching too
  if (!moveTotal) return false;
  unsigned long k = nameCode(field[K_NAME]);
  for (byte i = 0; i < moveTotal; i++) if (changes[i].type == 'C' && changes[i].a[3] == 0 && changes[i].a[0] == ((k >> 16) & 255) && changes[i].a[1] == ((k >> 8) & 255) && changes[i].a[2] == (k & 255)) return true;
  return false;
}
void applyMove() {                               // play every change back over the kind in `line`
  if (!moveTotal) return;
  int u = findUnit(field[K_UNIT]); int s = atoi(field[K_SHELF]);
  int u0 = u, s0 = s, copies = -1;
  unsigned long k = nameCode(field[K_NAME]);
  byte k0 = (k >> 16) & 255, k1 = (k >> 8) & 255, k2 = k & 255;
  for (byte i = 0; i < moveTotal; i++) {
    const byte* a = changes[i].a;
    switch (changes[i].type) {
      case 'I': if (a[0] == k0 && a[1] == k1 && a[2] == k2) { u = a[3]; s = a[4]; } break;
      case 'C': if (a[0] == k0 && a[1] == k1 && a[2] == k2) copies = a[3]; break;      // how many Lending has was changed (0 = taken out of Lending)
      case 'S': if (u == a[0] && inRange(s, a[1], a[2])) { u = a[3]; s = a[4]; } break;
      case 'X': if (u == a[0] && inRange(s, a[1], a[2])) { u = a[3]; s = a[4]; }
                else if (u == a[3] && inRange(s, a[4], a[5])) { u = a[0]; s = a[1]; }
                break;
    }
  }
  if (copies >= 0) { itoa(copies, movedCopies, 10); field[K_COPIES] = movedCopies; }
  if (u == u0 && s == s0) return;
  if (u >= 0 && u < unitTotal) { strcpy(movedUnit, unitCode[u]); field[K_UNIT] = movedUnit; }
  itoa(s, movedShelf, 10); field[K_SHELF] = movedShelf;
}
// The card is slow when asked for one letter at a time (v5.6 did that: looking through the item list took over a
// second, and keys typed meanwhile were lost). So the card is read 256 letters at a time into `block`, and lines are
// cut out of that. `blockOf` remembers which file the block came from; anything that opens, writes or deletes a file
// goes through cardOpen() / cardRemove(), which throw the block away so a stale one is never used.
char block[256]; File* blockOf = NULL; long blockAt = 0; int blockLen = 0; unsigned long blockSize = 0;
File cardOpen(const char* name, uint8_t how = FILE_READ) { blockOf = NULL; return SD.open(name, how); }
bool cardRemove(const char* name) { blockOf = NULL; return SD.remove(name); }
// Files earlier versions left on the card. Nothing reads them now; the start-up removes them (v5.49). Copies of the old
// data are in "SD CARD - full room 81 LEDs" on Diana's Desktop.
const char OLD_0[] PROGMEM = "ITEMS.CSV";    const char OLD_1[] PROGMEM = "UPLOAD.TMP";   const char OLD_2[] PROGMEM = "SHELFMAP.CSV";
const char OLD_3[] PROGMEM = "README.TXT";   const char OLD_4[] PROGMEM = "SHELVES.CSV";  const char OLD_5[] PROGMEM = "SECTIONS.CSV";
const char OLD_6[] PROGMEM = "BAYS.CSV";     const char OLD_7[] PROGMEM = "BAYS_MAP.CSV"; const char OLD_8[] PROGMEM = "WRITE.BAK";
const char OLD_9[] PROGMEM = "WRITE.NEW";    const char OLD_10[] PROGMEM = "CART.CSV";    const char OLD_11[] PROGMEM = "SENT.TSV";
const char* const OLD_FILES[] PROGMEM = { OLD_0, OLD_1, OLD_2, OLD_3, OLD_4, OLD_5, OLD_6, OLD_7, OLD_8, OLD_9, OLD_10, OLD_11 };
// reads one line starting at `pos` into `line`. Returns where the next line starts, or -1 at the end of the file
bool searching = false;                          // true while the search reads every line: no need to replay changes
long readLine(File& f, long pos) {
  if (blockOf != &f) { blockOf = &f; blockLen = 0; blockSize = f.size(); }
  if (pos < 0 || (unsigned long)pos >= blockSize) return -1;
  pollKeyboard();
  byte n = 0;
  for (;;) {
    if (pos < blockAt || pos >= blockAt + blockLen) {            // this letter is not in the block: fetch the block that starts with it
      f.seek(pos); blockAt = pos; blockLen = f.read(block, sizeof(block));
      if (blockLen <= 0) { blockLen = 0; break; }
    }
    const char* from = block + (pos - blockAt); const char* stop = block + blockLen; const char* q = from;
    while (q < stop && *q != '\n') { if (n < sizeof(line) - 1) line[n++] = *q; q++; }
    pos += q - from;
    if (q < stop) { pos++; break; }                              // found the end of the line (step over the \n)
  }
  line[n] = '\0';
  splitLine();
  if (&f == &kindsFile && !searching) applyMove();
  return pos;
}
bool loadKind(long pos) { return readLine(kindsFile, pos) >= 0; }

void loadUnits() {
  File f = cardOpen("UNITS.TSV");
  long pos = 0;
  unitTotal = 0;
  while (f && unitTotal < MAX_UNITS && (pos = readLine(f, pos)) >= 0) {
    if (!field[0][0]) continue;
    copyText(unitCode[unitTotal], field[0], sizeof(unitCode[0]));
    copyText(unitName[unitTotal], field[1], sizeof(unitName[0]));
    unitFirst[unitTotal] = atoi(field[2]); unitCount[unitTotal] = atoi(field[3]) > 16 ? 16 : atoi(field[3]);
    unitBoards[unitTotal] = 0xFFFF;
    for (byte i = 0; i < 4; i++) unitMap[unitTotal][i] = field[4][0] ? atoi(field[4 + i]) : 255;
    unitTotal++;
  }
  if (f) f.close();
}
// the staff PIN: STAFF.TSV, one line with 4 digits
// The scramble: the letters of "Loki" stirred together with the four digits, 1500 times over. The card holds only the
// result, so nobody can read the PIN off the card or over the USB cable. (It is still only a 4-digit PIN: a program
// could try all 10,000. What this stops is someone simply reading it or typing a new one in from a laptop.)
uint32_t pinHash(const char* pin) {
  uint32_t h = 2166136261UL;
  for (int r = 0; r < 1500; r++) {
    for (const char* p = "Loki"; *p; p++) { h ^= (byte)*p; h *= 16777619UL; }
    for (byte i = 0; i < 4 && pin[i]; i++) { h ^= (byte)pin[i]; h *= 16777619UL; }
    h ^= (uint32_t)r;
  }
  return h;
}
bool saveStaff() {
  File f = cardOpen("STAFF.TSV", O_WRITE | O_CREAT | O_TRUNC);
  if (!f) return false;
  char line[12]; snprintf_P(line, sizeof(line), PSTR("L%08lx"), (unsigned long)staffHash);
  f.println(line); f.close(); return true;
}
void loadStaff() {
  staffHash = pinHash("1234");
  File f = cardOpen("STAFF.TSV");
  if (!f) return;
  long pos = readLine(f, 0); f.close();
  if (pos < 0) return;
  if (field[0][0] == 'L' && strlen(field[0]) == 9) { staffHash = strtoul(field[0] + 1, NULL, 16); return; }
  if (strlen(field[0]) == 4) {                                     // a card from before v5.30 holds the 4 digits: scramble them and write that back
    for (byte i = 0; i < 4; i++) if (!isdigit(field[0][i])) return;
    staffHash = pinHash(field[0]); saveStaff();
  }
}
bool staffOK() { return staffUntil != 0 && (long)(staffUntil - millis()) > 0; }
// which grooves have a board: BOARDS.TSV, one line per unit like  AUD<tab>1,2,3,5
void loadBoards() {
  File f = cardOpen("BOARDS.TSV");
  long pos = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {
    int u = findUnit(field[0]);
    if (u < 0 || !field[1][0]) continue;
    unitBoards[u] = 0;
    for (char* p = field[1]; *p; ) { int n = atoi(p); if (n >= 1 && n <= 16) unitBoards[u] |= (1 << (n - 1)); while (*p && *p != ',') p++; if (*p) p++; }
  }
  if (f) f.close();
}
bool saveBoards() {                              // writes the whole file again (it is tiny)
  File f = cardOpen("BOARDS.TSV", O_WRITE | O_CREAT | O_TRUNC);
  if (!f) return false;
  for (byte u = 0; u < unitTotal; u++) {
    if (!unitCount[u]) continue;
    char buf[48]; byte len = snprintf_P(buf, sizeof(buf), PSTR("%s\t1"), unitCode[u]);
    for (byte n = 2; n <= unitCount[u]; n++) if ((unitBoards[u] >> (n - 1)) & 1) len += snprintf_P(buf + len, sizeof(buf) - len, PSTR(",%d"), n);
    f.println(buf);
  }
  f.close();
  return true;
}
bool hasBoard(byte u, byte n) { return n == 1 || ((unitBoards[u] >> (n - 1)) & 1); }
byte spaceLo(byte u, int s) {                    // the board a thing at groove s really sits on
  if (s < 1) return 0;
  byte n = s > unitCount[u] ? unitCount[u] : s;
  while (n > 1 && !hasBoard(u, n)) n--;
  return n;
}
byte spaceHi(byte u, byte lo) {                  // the top groove of the space that starts at board lo
  byte n = lo;
  while (n < unitCount[u] && !hasBoard(u, n + 1)) n++;
  return n;
}
byte unitIndex(const char* code) { int u = findUnit(code); return u < 0 ? 255 : u; }
void swapUnits(byte a, byte b) {                 // two units trade places in the room: name, code and boards go with the unit; lights and map spot stay
  char t[15];
  strcpy(t, unitCode[a]); strcpy(unitCode[a], unitCode[b]); strcpy(unitCode[b], t);
  strcpy(t, unitName[a]); strcpy(unitName[a], unitName[b]); strcpy(unitName[b], t);
  uint16_t w = unitBoards[a]; unitBoards[a] = unitBoards[b]; unitBoards[b] = w;
  for (byte i = 0; i < moveTotal; i++) {         // changes already kept point at units by number: keep them pointing at the same unit
    byte* c = changes[i].a; char ty = changes[i].type;
    byte* slot[2] = {ty == 'I' ? &c[3] : &c[0], &c[3]};
    for (byte k = 0; k < (ty == 'I' ? 1 : 2); k++) { if (*slot[k] == a) *slot[k] = b; else if (*slot[k] == b) *slot[k] = a; }
  }
}
void loadMoves() {
  File f = cardOpen("MOVES.TSV");
  long pos = 0;
  moveTotal = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {                     // first: units that traded places (everything else is by unit code)
    if (field[0][1] || toupper(field[0][0]) != 'U') continue;
    byte a[6] = {unitIndex(field[1]), unitIndex(field[2]), 0, 0, 0, 0};
    if (a[0] == 255 || a[1] == 255) continue;
    swapUnits(a[0], a[1]);
  }
  pos = 0;
  while (f && (pos = readLine(f, pos)) >= 0) {
    if (!field[0][0] || !field[1][0]) continue;
    byte a[6] = {0, 0, 0, 0, 0, 0};
    char t = field[0][1] ? 'I' : toupper(field[0][0]);
    if (t == 'U' || t == 'B' || t == 'A' || t == 'N') continue;     // units were done above; boards, new items and not-found marks are history only
    if (t == 'C') { unsigned long k = strtoul(field[1], NULL, 16); a[0] = (k >> 16) & 255; a[1] = (k >> 8) & 255; a[2] = k & 255; a[3] = atoi(field[2]); }
    else if (t == 'S' || t == 'X') { a[0] = unitIndex(field[1]); a[1] = atoi(field[2]); a[2] = atoi(field[3]); a[3] = unitIndex(field[4]); a[4] = atoi(field[5]); a[5] = atoi(field[6]); if (a[0] == 255 || a[3] == 255) continue; }
    else { t = 'I'; unsigned long k = strtoul(field[0], NULL, 16); a[0] = (k >> 16) & 255; a[1] = (k >> 8) & 255; a[2] = k & 255; a[3] = unitIndex(field[1]); a[4] = atoi(field[2]); if (a[3] == 255) continue; }
    rememberChange(t, a);
  }
  if (f) f.close();
}
// ---------- What the website already has (v5.46)
// The website code carries only the changes the website does not have yet. The console cannot see a phone, so it does
// not guess: after the staff page has saved, it shows an answer-back code, RL:GOT:<n>, and only when the console scans
// that does it count those changes as on the website. <n> is how long MOVES.TSV was when the website code was made.
// webSentBytes = how much of MOVES.TSV the website is known to have (kept in ACKED.TSV, so a power cut does not forget).
// webExtra = a change the website HAS was undone here (or the list was cleared): the next code sends everything again
// from the start, and the staff page rebuilds the website from the Nov 16 setup.
long syncTag = -1;                              // the length MOVES.TSV had when the website code now on show was made
long movesSize() { File m = cardOpen("MOVES.TSV"); long n = m ? (long)m.size() : 0; if (m) m.close(); return n; }
long syncFrom() { return webExtra ? 0 : webSentBytes; }           // where in MOVES.TSV the next website code starts
void webCheck() { webDirty = webExtra || webSentBytes < movesSize(); }
void saveSent() {
  cardRemove("ACKED.TSV"); File f = cardOpen("ACKED.TSV", FILE_WRITE);
  if (f) { char buf[20]; snprintf_P(buf, sizeof(buf), PSTR("%ld\t%d\t%d"), webSentBytes, webExtra ? 1 : 0, webShown ? 1 : 0); f.println(buf); f.close(); }
  webCheck();
}
void loadSent() {
  webSentBytes = 0; webExtra = false; webShown = false;
  File f = cardOpen("ACKED.TSV");
  if (f) { if (readLine(f, 0) >= 0) { webSentBytes = atol(field[0]); webExtra = atoi(field[1]) != 0; webShown = atoi(field[2]) != 0; } f.close(); }
  long size = movesSize(); if (webSentBytes < 0 || webSentBytes > size) { webSentBytes = 0; webExtra = true; }
  webCheck();
}
void sentCut(long from, long to) {                                                    // the letters from..to left MOVES.TSV (an undo)
  syncTag = -1;                                                                       // a code made before this no longer counts
  // The website may hold the line that just went: for certain if it is before webSentBytes, and possibly if a website
  // code has been shown since (a phone can save and never bring the answer back). Either way: everything again.
  if (from < webSentBytes || webShown) { webSentBytes = 0; webExtra = true; }
  saveSent();
}
void sentCleared() { syncTag = -1; webExtra = webExtra || webSentBytes > 0 || webShown; webSentBytes = 0; saveSent(); }   // the whole list went (Start over)
bool saveChange(char type, const byte* a) {     // adds one line to MOVES.TSV
  File f = cardOpen("MOVES.TSV", FILE_WRITE);                      // FILE_WRITE adds to the end
  if (!f) return false;
  char buf[48];
  if (type == 'I') snprintf_P(buf, sizeof(buf), PSTR("%02x%02x%02x\t%s\t%d"), a[0], a[1], a[2], unitCode[a[3]], a[4]);
  else if (type == 'C') snprintf_P(buf, sizeof(buf), PSTR("C\t%02x%02x%02x\t%d"), a[0], a[1], a[2], a[3]);
  else if (type == 'N') snprintf_P(buf, sizeof(buf), PSTR("N\t%02x%02x%02x\t%d"), a[0], a[1], a[2], a[3]);   // not found in an audit (1), or found again (0)
  else if (type == 'S') snprintf_P(buf, sizeof(buf), PSTR("S\t%s\t%d\t%d\t%s\t%d"), unitCode[a[0]], a[1], a[2], unitCode[a[3]], a[4]);
  else if (type == 'X') snprintf_P(buf, sizeof(buf), PSTR("X\t%s\t%d\t%d\t%s\t%d\t%d"), unitCode[a[0]], a[1], a[2], unitCode[a[3]], a[4], a[5]);
  else if (type == 'B') snprintf_P(buf, sizeof(buf), a[3] ? PSTR("B\t%s\t%d\t%d\tS") : PSTR("B\t%s\t%d\t%d"), unitCode[a[0]], a[1], a[2]);
  else snprintf_P(buf, sizeof(buf), PSTR("U\t%s\t%s"), unitCode[a[0]], unitCode[a[1]]);
  f.println(buf); f.close(); webDirty = true;
  return true;
}
int ledFor(const char* code, int shelf) {       // the first light of the shelf a thing sits on. -1 = this place has no light
  int u = findUnit(code);
  if (u < 0 || shelf < 1 || shelf > unitCount[u]) return -1;
  return unitFirst[u] + spaceLo(u, shelf) - 1;
}
byte spanFor(const char* code, int shelf) {      // how many lights that shelf has (2 or more = a tall space with a board taken out)
  int u = findUnit(code);
  if (u < 0 || shelf < 1 || shelf > unitCount[u]) return 1;
  byte lo = spaceLo(u, shelf); return spaceHi(u, lo) - lo + 1;
}
void addPlace(const char* code, int shelf, uint32_t color) { addLights(ledFor(code, shelf), spanFor(code, shelf), color); }
void addSpace(byte u, byte lo, uint32_t color) { addLights(unitFirst[u] + lo - 1, spaceHi(u, lo) - lo + 1, color); }
long findCode(const char* code) {               // looks a barcode up in CODES.TSV. -1 = not there
  File f = cardOpen("CODES.TSV");
  long pos = 0, found = -1;
  while (f && (pos = readLine(f, pos)) >= 0) if (strcasecmp(field[0], code) == 0) { found = atol(field[1]); break; }
  if (f) f.close();
  return found;
}
// "Audio, shelf 3" or "Ask at the desk (A3 Storage)" for the kind in `line`
void whereText(char* out, byte size) {
  int u = findUnit(field[K_UNIT]), shelf = atoi(field[K_SHELF]);
  const char* name = u >= 0 ? unitName[u] : field[K_UNIT];
  if (ledFor(field[K_UNIT], shelf) >= 0) snprintf_P(out, size, PSTR("%s, shelf %d"), name, spaceLo(u, shelf));
  else snprintf_P(out, size, PSTR("Ask at the desk (%s)"), name);
}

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

// ============================== Moving things and changing shelves ==============================
void askPin(byte after);                         // (below) the staff PIN screen
// two ways in: Down on a thing's page (move that thing), or the grey bar on Home (pick a unit on the map, then a shelf)
void openMap(byte focusUnit) {                   // the map screen, cursor on focusUnit if it is in the list
  go(MAP); loadMapUnits();
  for (byte i = 0; i < rowCount; i++) if (row[i] == focusUnit) cursor = i;
  draw(); preview();
}
void openUnit(byte u) {                          // the side view of one unit
  viewUnit = u; go(UNITVIEW); countThings(u); loadUnitRows();
  draw(); preview();
}
void startMove() {                              // from a thing's page: pick a unit on the map, then a shelf, then say yes
  loadKind(currentKind);
  int here = findUnit(field[K_UNIT]);
  moveFromDepth = backDepth; moveWhat = W_ITEM; stage = ST_TO; toNewBoard = false;
  openMap(here >= 0 ? here : 0);
}
void startOrganize() {
  moveWhat = W_ITEM; stage = ST_FROM; backDepth = 0; mode = HOME; openMap(ROW_PHONE);
}
void pickedUnit(byte u) {                       // Select on the map
  if (u == ROW_PHONE) {
    if (rowCount > 1 && row[1] < ROW_AUDIT) { cursor = 1; drawMapBody(); preview(); }
    return;
  }
  if (u == ROW_IDEAS) { header("Shelf ideas", NULL); textF(18, 90, F("Looking at every shelf..."), WHITE, SMALL); findIdeas(); go(IDEAS); rowCount = ideaCount; draw(); preview(); return; }
  if (u == ROW_RECENT) { go(RECENT); loadRecent(); draw(); lightsOff(); return; }
  if (u == ROW_SYNC) { go(SYNC); syncPage = 0; syncPages = countSyncPages(); draw(); lightsOff(); return; }
  if (u == ROW_PIN) { askPin(AFTER_NEWPIN); return; }
  if (u == ROW_RESET) { resetYes = false; go(RESETASK); draw(); lightsOff(); return; }   // first a screen that spells it out, then the PIN                           // the PIN that is in use now is always asked first, even if staff just typed it
  if (stage == ST_FROM) { openUnit(u); return; }
  moveToUnit = u; toNewBoard = false;
  if (moveWhat == W_UNIT) { go(MOVEOK); draw(); return; }
  if (unitCount[u] == 0) { moveToShelf = 0; go(MOVEOK); draw(); return; }      // a place with no lights has no shelves to pick
  openUnit(u);
  if (moveWhat == W_ITEM) {                                                     // start on the shelf it is on now, if it is this unit
    loadKind(currentKind);
    if (findUnit(field[K_UNIT]) == u) { byte lo = spaceLo(u, atoi(field[K_SHELF])); for (byte i = 0; i < rowCount; i++) if (row[i] == lo) cursor = i; }
    draw(); preview();
  }
}
void pickedRow(byte r) {                         // Select on the side view
  if (stage == ST_FROM) {
    fromUnit = viewUnit;
    if (r == ROW_UNIT_AUDIT) { startUnitAudit(viewUnit); return; }
    if (r == ROW_SWAP_UNIT) { moveWhat = W_UNIT; stage = ST_TO; openMap(viewUnit); return; }
    if (r > ROW_GROOVE) { moveWhat = W_ADDBOARD; fromLo = r - ROW_GROOVE; go(MOVEOK); draw(); return; }
    fromLo = r; fromHi = spaceHi(viewUnit, r); fromCount = thingCount[r];
    go(ACTIONS); loadActions(); draw(); preview(); return;
  }
  moveToUnit = viewUnit; toNewBoard = r > ROW_GROOVE; moveToShelf = toNewBoard ? r - ROW_GROOVE : r; swapShelves = false;
  if (moveWhat == W_SHELF && !toNewBoard && !atMoveTarget() && thingCount[moveToShelf]) { go(ACTIONS); loadActions(); draw(); preview(); return; }   // somebody lives there: together or swap?
  go(MOVEOK); draw();
}
void startCheck();                               // (shelf check, below)
void pickedAction(byte a) {
  if (a == A_CHECK) { startCheck(); return; }
  if (a == A_OPEN) { strcpy(shelfUnit, unitCode[fromUnit]); shelfNumber = fromLo; go(SHELF); loadShelf(); draw(); lightsOff(); addSpace(fromUnit, fromLo, LIGHT_SHELF); strip.show(); return; }
  if (a == A_MOVEALL) { moveWhat = W_SHELF; stage = ST_TO; openMap(fromUnit); return; }
  if (a == A_REMOVE) { moveWhat = W_DELBOARD; go(MOVEOK); draw(); return; }
  swapShelves = a == A_SWAP; go(MOVEOK); draw();
}
bool saveOrSay(char type, const byte* a, unsigned long key) {     // writes one change, or says why it could not
  if (!moveListHasRoom(type, key)) { header("Change list is full", NULL); textF(18, 90, F("Update the website: Send to website, then scan"), WHITE, SMALL); textF(18, 114, F("its answer here. The console then makes room"), WHITE, SMALL); textF(18, 138, F("by itself."), WHITE, SMALL); footer(F("Back")); return false; }
  if (!saveChange(type, a)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return false; }
  rememberChange(type, a);
  return true;
}
bool setBoard(byte u, byte n, bool on, bool withS) {     // also adds a B line to MOVES.TSV (history, undo, website)
  uint16_t was = unitBoards[u];
  if (on) unitBoards[u] |= (1 << (n - 1)); else unitBoards[u] &= ~(1 << (n - 1));
  byte b[6] = {u, n, (byte)on, (byte)withS, 0, 0};
  if (saveBoards()) { saveChange('B', b); return true; }
  unitBoards[u] = was; header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back"));
  return false;
}
void showDone(byte u) {                          // after a change: the map, then the unit that changed, saying "Done"
  backDepth = 0; mode = HOME; stage = ST_FROM;
  go(MAP); loadMapUnits(); for (byte i = 0; i < rowCount; i++) if (row[i] == u) cursor = i;
  openUnit(u); justChanged = true; draw(); preview();
}
void doMove() {
  if (!staffOK()) { askPin(AFTER_DOMOVE); return; }
  staffUntil = millis() + STAFF_MS;
  if (moveWhat == W_ITEM) {
    loadKind(currentKind);
    unsigned long key = nameCode(field[K_NAME]);
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), moveToUnit, moveToShelf, 0};
    if (!moveListHasRoom('I', key)) { saveOrSay('I', a, key); return; }
    if (toNewBoard && !setBoard(moveToUnit, moveToShelf, true, false)) return;
    if (!saveOrSay('I', a, key)) return;
    backDepth = moveFromDepth; mode = ITEM; stage = ST_FROM; justMoved = true; draw(); return;
  }
  byte a[6] = {fromUnit, fromLo, fromHi, moveToUnit, moveToShelf, 0};
  if (moveWhat == W_SHELF) {
    if (!moveListHasRoom('S', 0)) { saveOrSay('S', a, 0); return; }
    if (toNewBoard && !setBoard(moveToUnit, moveToShelf, true, false)) return;
    fromHi = spaceHi(fromUnit, fromLo);                                          // the shelf being moved, as it is now
    a[2] = fromHi;
    if (swapShelves) { a[5] = spaceHi(moveToUnit, moveToShelf); if (!saveOrSay('X', a, 0)) return; }
    else if (!saveOrSay('S', a, 0)) return;
    doneNote = 1; showDone(moveToUnit); return;
  }
  if (moveWhat == W_UNIT) {                                                     // only a line in the file: units are swapped when the file is read
    a[1] = moveToUnit;
    if (auditOpen) { auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditShelves, 0, sizeof(auditShelves)); }   // the units are trading places: an unfinished audit is dropped
    if (!saveChange('U', a)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
    swapUnits(fromUnit, moveToUnit); doneNote = 2; showDone(moveToUnit); return;
  }
  if (moveWhat == W_ADDBOARD) { if (setBoard(fromUnit, fromLo, true, false)) showDone(fromUnit); return; }
  // W_DELBOARD: the things on it now sit on the shelf below
  byte below = spaceLo(fromUnit, fromLo - 1);
  if (fromCount) { a[1] = fromLo; a[2] = spaceHi(fromUnit, fromLo); a[3] = fromUnit; a[4] = below; if (!saveOrSay('S', a, 0)) return; }
  if (!setBoard(fromUnit, fromLo, false, fromCount > 0)) return;
  showDone(fromUnit);
}


// ============================== The staff PIN, phone QR codes, new items ==============================
void askPin(byte after) {                        // open the PIN screen; `after` runs once it is right
  pinAfter = after; pinStep = P_ENTER; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false;
  go(PIN); draw(); lightsOff();
}
void popScreen() {                               // leave the PIN screen without drawing (the next step draws)
  if (backDepth) { backDepth--; mode = backTo[backDepth]; cursor = backCursor[backDepth]; stage = backStage[backDepth]; viewUnit = backView[backDepth]; }
  else mode = HOME;
}
void runCode(char* c); void startOver(); void undoLast();
void askPinAgain() { pinStep = P_ENTER; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false; draw(); }
void pinDone() {                                 // 4 digits are in
  pinIn[4] = '\0';
  if (pinStep == P_ENTER) {
    if (pinHash(pinIn) != staffHash) {
      pinWrong = true; pinLen = 0; pinDigit = 0;
      if (++pinMisses >= PIN_TRIES) { pinMisses = 0; pinRestUntil = millis() + PIN_REST_MS; if (!pinRestUntil) pinRestUntil = 1; }
      draw(); return;
    }
    pinMisses = 0;
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    if (pinAfter == AFTER_RESET) { popScreen(); startOver(); return; }
    if (pinAfter == AFTER_UNDO) { popScreen(); long which = undoArmed; undoArmed = -2; if (which == ROW_UNDO) undoLast(); else undoLine(which); return; }
    if (pinAfter == AFTER_NEWPIN) { pinStep = P_NEW1; pinLen = 0; pinDigit = 0; pinWrong = false; pinMismatch = false; draw(); return; }
    popScreen();
    if (pinAfter == AFTER_ORGANIZE) startOrganize();
    else if (pinAfter == AFTER_MOVE) startMove();
    else if (pinAfter == AFTER_STICKER) openStickers();
    else if (pinAfter == AFTER_CODE) { pendingInScan = false; scanInUse = true; runCode(scanBuf); scanInUse = false; }
    else if (pinAfter == AFTER_DOMOVE) doMove();
    else draw();
    return;
  }
  if (!staffOK()) { askPinAgain(); return; }                                   // the 5 minutes ran out half way: start over with the PIN in use
  if (pinStep == P_NEW1) { strcpy(pinNew, pinIn); pinStep = P_NEW2; pinLen = 0; pinDigit = 0; pinMismatch = false; draw(); return; }
  if (strcmp(pinIn, pinNew) != 0) { pinStep = P_NEW1; pinLen = 0; pinDigit = 0; pinMismatch = true; draw(); return; }
  uint32_t was = staffHash; staffHash = pinHash(pinNew);
  if (!saveStaff()) { staffHash = was; header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  popScreen(); justChanged = true; reload(); draw(); preview();
}
bool pinResting() {                              // too many wrong PINs: no digits are taken for a minute
  if (!pinRestUntil) return false;
  if ((long)(pinRestUntil - millis()) > 0) return true;
  pinRestUntil = 0; return false;
}
void pinKey(char d) {                            // one digit, from the keyboard or from Select
  if (pinLen >= 4 || pinResting()) return;
  pinWrong = false;
  pinIn[pinLen++] = d; pinDigit = 0;
  if (pinLen == 4) pinDone(); else drawPinStep();
}
// "AUD-3" -> unit and shelf. false = not a real place
bool parsePlace(const char* t, byte* u, byte* shelf) {
  const char* dash = strrchr(t, '-');
  if (!dash || dash - t > 4) return false;
  char code[5]; memcpy(code, t, dash - t); code[dash - t] = '\0';
  int i = findUnit(code); if (i < 0) return false;
  int n = atoi(dash + 1);
  if (unitCount[i] == 0) { *u = i; *shelf = 0; return true; }
  if (n < 1 || n > unitCount[i]) return false;
  *u = i; *shelf = n; return true;
}
// ---- the website pass
// So staff never type a key or a second passcode on a phone, the console carries a long random "website pass" on its
// card (WEB.TSV). The staff page makes it up, locks the site's key with it, and hands it to the console once as an
// RL:WEB code. From then on the console adds it to the two codes that open the staff page (the Staff page code on the
// map and the "To the website" pages), both of which sit behind the staff PIN. Whoever scans one of those gets a staff
// page that can already save. The item codes that borrowers scan never carry it.
bool passLooksRight(const char* p) { byte n = strlen(p); if (n < 8 || n > 20) return false; for (byte i = 0; i < n; i++) if (!isalnum(p[i])) return false; return true; }
void loadWeb() {
  webPass[0] = '\0';
  File f = cardOpen("WEB.TSV");
  if (f) { if (readLine(f, 0) >= 0 && passLooksRight(field[0])) strcpy(webPass, field[0]); f.close(); }
  staffQRReady = false;
}
void codeProblem(const __FlashStringHelper* what) {      // a phone code that cannot be used
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("Phone code not used", NULL); textF(18, 90, what, WHITE, SMALL);
  textF(18, 130, F("Nothing was changed. Make a new code on the"), DIM, SMALL); textF(18, 154, F("website and scan it again."), DIM, SMALL);
  footer(F("Any button = Home"));
  startShow(BARK, BARK_N, BARK_W, BARK_H, 2, 0);
  textF(464 - BARK_W - 74, 286 - BARK_H + 24, F("Bark!"), ACCENT, TITLE);   // (the word in the drawing was too small to read)
}
// RL:WEB:<pass>               (made once by the website's "Link the console": see "the website pass" above)
// RL:COUNT:<code6>:<copies>   (made by the website's "Edit an item" when the count changes)
// RL:MOVE:<code6>:<UNIT>-<shelf>    RL:SHELF:<UNIT>-<shelf>:<UNIT>-<shelf>[:SWAP]    RL:ADD:<type>|<UNIT>-<shelf>|<copies>|<name>
// ---------- Many changes in one go (v5.15)
// RL:B:<id>:<part>/<parts>:<the rest of a MOVE, SHELF or COUNT code>      for example RL:B:4f:3/12:MOVE:29c081:AUD-5
// The staff page shows the parts one after another, round and round, while the phone is held at the scanner. Each part
// is saved the moment it arrives, with no Select press (the list was checked on the staff page), and a part seen twice
// is not saved twice. <id> tells one batch from the next. Every change lands on Recent changes, where it can be undone.
byte batchId = 0, batchParts = 0, batchSeen[8], batchIn = 0, batchSaved = 0, batchSkipped = 0, batchUnchanged = 0;
const __FlashStringHelper* batchWhy = NULL;      // why the last skipped part was not used
bool quietSave(char type, const byte* a, unsigned long key, const __FlashStringHelper** why) {
  if (!moveListHasRoom(type, key)) { *why = F("The console's list of changes is full."); return false; }
  if (!saveChange(type, a)) { *why = F("The SD card would not write."); return false; }
  rememberChange(type, a); return true;
}
bool batchApply(char* c, const __FlashStringHelper** why) {
  if (strncasecmp_P(c, PSTR("MOVE:"), 5) == 0) {
    char* place = strchr(c + 5, ':'); if (!place) { *why = F("A part was not complete."); return false; }
    *place++ = '\0';
    long kind = findNameCode(strtoul(c + 5, NULL, 16)); byte u, sh;
    if (kind < 0) { *why = F("An item is not in this console's list."); return false; }
    if (!parsePlace(place, &u, &sh)) { *why = F("A unit or shelf does not exist here."); return false; }
    currentKind = kind; moveWhat = W_ITEM; toNewBoard = false; moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, sh) : 0;
    if (atMoveTarget()) { batchUnchanged++; return true; }
    unsigned long key = nameCode(field[K_NAME]);                   // atMoveTarget() loaded the kind
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), moveToUnit, moveToShelf, 0};
    return quietSave('I', a, key, why);
  }
  if (strncasecmp_P(c, PSTR("SHELF:"), 6) == 0) {
    char* from = c + 6; char* to = strchr(from, ':'); if (!to) { *why = F("A part was not complete."); return false; }
    *to++ = '\0'; char* swap = strchr(to, ':'); if (swap) *swap++ = '\0';
    byte u1, s1, u2, s2;
    if (!parsePlace(from, &u1, &s1) || !parsePlace(to, &u2, &s2) || !unitCount[u1] || !unitCount[u2]) { *why = F("A unit or shelf does not exist here."); return false; }
    byte lo = spaceLo(u1, s1), dest = spaceLo(u2, s2);
    if (u1 == u2 && lo == dest) { batchUnchanged++; return true; }
    countThings(u1); if (!thingCount[lo]) { *why = F("A shelf to move was empty."); return false; }
    bool swapping = swap && strcasecmp_P(swap, PSTR("SWAP")) == 0;
    byte a[6] = {u1, lo, spaceHi(u1, lo), u2, dest, (byte)(swapping ? spaceHi(u2, dest) : 0)};
    return quietSave(swapping ? 'X' : 'S', a, 0, why);
  }
  if (strncasecmp_P(c, PSTR("COUNT:"), 6) == 0) {
    char* num = strchr(c + 6, ':'); if (!num) { *why = F("A part was not complete."); return false; }
    *num++ = '\0';
    unsigned long key = strtoul(c + 6, NULL, 16); int n = atoi(num);
    long kind = findNameCode(key);
    if (kind < 0) { *why = F("An item is not in this console's list."); return false; }
    if (n < 0 || n > 250) { *why = F("A count was not between 0 and 250."); return false; }
    if (loadKind(kind) && atoi(field[K_COPIES]) == n) { batchUnchanged++; return true; }
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), (byte)n, 0, 0};
    return quietSave('C', a, key, why);
  }
  if (strcasecmp_P(c, PSTR("FOUND:ALL")) == 0) { if (!clearNotFound()) { *why = F("The SD card would not write."); return false; } return true; }
  if (strncasecmp_P(c, PSTR("FOUND:"), 6) == 0) {                 // the website's not-found list: it was there after all (v5.51)
    unsigned long key = strtoul(c + 6, NULL, 16);
    if (findNameCode(key) < 0) { *why = F("An item is not in this console's list."); return false; }
    if (!foundAgain(key)) batchUnchanged++;
    return true;
  }
  *why = F("Only moves and counts can be sent together."); return false;
}
void drawBatch() {
  char lineOut[48];
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header("From the staff page", NULL);
  snprintf_P(lineOut, sizeof(lineOut), PSTR("%d of %d changes received"), batchIn, batchParts); text(18, 84, lineOut, WHITE, TITLE);
  snprintf_P(lineOut, sizeof(lineOut), PSTR("%d saved, %d unchanged, %d skipped"), batchSaved - batchUnchanged, batchUnchanged, batchSkipped); text(18, 122, lineOut, batchSkipped ? ACCENT : GREEN, SMALL);
  if (batchWhy) textF(18, 146, batchWhy, DIM, SMALL);
  if (batchIn < batchParts) {
    strcpy_P(lineOut, PSTR("Still waiting for: ")); byte shown = 0;
    for (byte i = 0; i < batchParts && shown < 6; i++) if (!(batchSeen[i >> 3] & (1 << (i & 7)))) { char num[5]; itoa(i + 1, num, 10); if (shown++) strcat_P(lineOut, PSTR(", ")); strcat(lineOut, num); }
    if (batchParts - batchIn > 6) strcat_P(lineOut, PSTR(" ..."));
    text(18, 190, lineOut, WHITE, SMALL);
    footer(F("Keep the phone at the scanner"));
  } else {
    if (batchSaved > batchUnchanged) {
      textF(18, 190, F("Review saved entries under Recent changes."), WHITE, SMALL);
      doneBar(batchSkipped ? F("Some saved.   Select = update website") : F("All received.   Select = update website"));
      offerSync = true;
    } else {
      textF(18, 190, F("No changes from this batch were saved."), WHITE, SMALL);
      footer(F("Back = Home"));
    }
    startShow(WAVE, WAVE_N, WAVE_W, WAVE_H, 3, 0);              // every part is in: a wave (the hop pictures made way for same-size ones, v5.29)
  }
}
void batchCode(char* c) {
  char* part = strchr(c, ':'); char* total = part ? strchr(part, '/') : NULL; char* body = total ? strchr(total, ':') : NULL;
  byte id = (byte)strtoul(c, NULL, 16); int i = part ? atoi(part + 1) : 0, n = total ? atoi(total + 1) : 0;
  if (!body || i < 1 || n < 1 || n > 64 || i > n) { codeProblem(F("The code is not complete.")); return; }
  body++;
  if (!batchParts || id != batchId || n != batchParts) { batchId = id; batchParts = n; memset(batchSeen, 0, sizeof(batchSeen)); batchIn = batchSaved = batchSkipped = batchUnchanged = 0; batchWhy = NULL; }
  byte bit = i - 1;
  if (!(batchSeen[bit >> 3] & (1 << (bit & 7)))) {                 // a part seen before is only counted once
    batchSeen[bit >> 3] |= 1 << (bit & 7); batchIn++;
    const __FlashStringHelper* why = NULL;
    if (batchApply(body, &why)) batchSaved++; else { batchSkipped++; batchWhy = why; }
  }
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
  drawBatch();
}
// ---------- Many changes in ONE code (v5.44)
// RL:Q:<id>:<how many>:<check>:<change>*<change>*...     for example RL:Q:4F:2:1A2B:MOVE:29C081:AUD-5*COUNT:287819:3
// <check> is a 16-bit sum of everything after it, in hex: a code that was read badly never matches, so nothing is saved
// and the scanner simply reads it again. The same code seen twice is not saved twice. Each change goes through
// batchApply(), exactly like the parts of an RL:B slideshow, and the same result screen follows.
bool batchWhole = false;
void allCode(char* c) {
  char* p1 = strchr(c, ':'); char* p2 = p1 ? strchr(p1 + 1, ':') : NULL; char* body = p2 ? strchr(p2 + 1, ':') : NULL;
  byte id = (byte)strtoul(c, NULL, 16); int n = p1 ? atoi(p1 + 1) : 0; unsigned int want = p2 ? (unsigned int)strtoul(p2 + 1, NULL, 16) : 0;
  if (!body || n < 1 || n > 64) { codeProblem(F("The code is not complete.")); return; }
  body++;
  unsigned int a = 1, b = 0; int stars = 0;
  for (const char* p = body; *p; p++) { a = (a + (byte)*p) % 251; b = (b + a) % 251; if (*p == '*') stars++; }
  if (((b << 8) | a) != want || stars != n - 1) { codeProblem(F("The code did not read cleanly. Hold the phone still at the scanner.")); return; }
  if (!(batchWhole && id == batchId && n == batchParts)) {         // not the one that was just saved
    batchWhole = true; batchId = id; batchParts = n; batchIn = n; batchSaved = batchSkipped = batchUnchanged = 0; batchWhy = NULL;
    memset(batchSeen, 255, sizeof(batchSeen));
    for (char* part = body; part; ) {
      char* next = strchr(part, '*'); if (next) *next++ = '\0';
      const __FlashStringHelper* why = NULL;
      if (batchApply(part, &why)) batchSaved++; else { batchSkipped++; batchWhy = why; }
      part = next;
    }
  }
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
  drawBatch();
}
// RL:GOT:<n>  the staff page's answer after it saved: the website now has MOVES.TSV up to letter <n>.
// RL:RESEND   the staff page and the console have lost track of each other: send everything again from the start.
void gotCode(char* c) {
  if (strcasecmp_P(c, PSTR("RESEND")) == 0) {
    webSentBytes = 0; webExtra = true; saveSent();
    backDepth = 0; mode = SYNC; syncPages = countSyncPages(); syncPage = 0; draw(); return;        // the full list, straight away
  }
  long n = atol(c + 4);
  if (strncasecmp_P(c, PSTR("GOT:"), 4) != 0 || !isdigit(c[4]) || n < 0 || !(n == syncTag || n == movesSize())) {
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    header("Phone code not used", NULL); textF(18, 90, F("That answer is for an older website code."), WHITE, SMALL);   // (headers live in memory: reuse one)
    textF(18, 130, F("Open Send to website here and scan it again."), DIM, SMALL); footer(F("Any button = Home")); return;
  }
  webSentBytes = n; webExtra = false; webShown = false; saveSent();
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("To the website", NULL);
  textF(18, 100, webDirty ? F("The website has those changes.") : F("The website has every change."), WHITE, BOLD);
  if (webDirty) { textF(18, 150, F("Newer changes were made here since."), DIM, SMALL); textF(18, 174, F("Open Send to website for those."), DIM, SMALL); footer(F("Any button = Home")); }
  else if (moveTotal >= TIDY_AT || movesSize() > TIDY_BYTES) {        // nearly full, and the website has it all: make room now
    byte why = tidyUp();
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    if (!why) {
      header("Room made", NULL);
      textF(18, 90, F("The website has every change, so the console"), WHITE, SMALL); textF(18, 114, F("folded them into its item list. Its change"), WHITE, SMALL); textF(18, 138, F("list is empty again."), WHITE, SMALL);
      textF(18, 178, F("Start over now goes back to this point."), DIM, SMALL);
      doneBar(F("Done. Website up to date."));
    } else {
      header("To the website", NULL); textF(18, 100, F("The website has every change."), WHITE, BOLD);
      textF(18, 150, F("The SD card would not take the tidy-up."), ACCENT, SMALL);
      textF(18, 174, F("Nothing was lost. Ask whoever looks after it."), DIM, SMALL); footer(F("Any button = Home"));
    }
  }
  else { textF(18, 150, F("The console and the website match."), DIM, SMALL); doneBar(F("Done. Website up to date.")); }
}
// RL:LIGHTS:<pictures><speed><twinkle>:<the pictures, 6 bits to a letter>   or   RL:LIGHTS:0 = back to the usual wave
int sixBits(char c) { return c >= 'A' && c <= 'Z' ? c - 'A' : c >= 'a' && c <= 'z' ? c - 'a' + 26 : c >= '0' && c <= '9' ? c - '0' + 52 : c == '-' ? 62 : c == '_' ? 63 : -1; }
void lightsCode(char* p) {
  byte n = p[0] - '0';
  bool plain = p[0] == '0' && !p[1];
  if (!plain) {
    unsigned int bytes = (unsigned int)SHOW_BYTES * n, letters = (bytes * 4 + 2) / 3;
    if (n < 1 || n > 4 || p[1] < '1' || p[1] > '3' || (p[2] != '0' && p[2] != '1') || p[3] != ':' || strlen(p + 4) != letters) { codeProblem(F("That lights code is not complete. Scan it again.")); return; }
    for (unsigned int i = 0; i < letters; i++) if (sixBits(p[4 + i]) < 0) { codeProblem(F("That lights code is not complete. Scan it again.")); return; }
    cardRemove("LIGHTS.DAT"); File f = cardOpen("LIGHTS.DAT", FILE_WRITE);
    if (!f) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    f.write((byte)n); f.write((byte)(p[1] - '0')); f.write((byte)(p[2] - '0'));
    unsigned long acc = 0; byte have = 0; unsigned int out = 0;
    for (unsigned int i = 0; i < letters && out < bytes; i++) {
      acc = (acc << 6) | (byte)sixBits(p[4 + i]); have += 6;
      if (have >= 8) { have -= 8; f.write((byte)(acc >> have)); out++; }
    }
    f.close();
  } else cardRemove("LIGHTS.DAT");
  loadShow();
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
  header("Wake-up lights", NULL);
  if (showFrames) { textF(18, 90, F("Saved. The lights play your design"), WHITE, SMALL); textF(18, 114, F("each time the console wakes up."), WHITE, SMALL); }
  else if (plain) textF(18, 90, F("Back to the usual wave."), WHITE, SMALL);
  else textF(18, 90, F("The SD card did not keep it. Scan it again."), WHITE, SMALL);
  footer(F("Any button = Home"));
}
void runCode(char* c) {
  c += 3;
  if (strncasecmp_P(c, PSTR("LIGHTS:"), 7) == 0) { lightsCode(c + 7); return; }
  if (strncasecmp_P(c, PSTR("GOT:"), 4) == 0 || strcasecmp_P(c, PSTR("RESEND")) == 0) { gotCode(c); return; }
  if (strncasecmp_P(c, PSTR("Q:"), 2) == 0) { allCode(c + 2); return; }
  if (strncasecmp_P(c, PSTR("B:"), 2) == 0) { batchWhole = false; batchCode(c + 2); return; }
  if (strncasecmp_P(c, PSTR("WEB:"), 4) == 0) {                  // the website pass, handed over once by the staff page
    if (!passLooksRight(c + 4)) { codeProblem(F("That website pass is not the right shape.")); return; }
    cardRemove("WEB.TSV"); File f = cardOpen("WEB.TSV", FILE_WRITE);
    if (!f) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    f.println(c + 4); f.close(); loadWeb();
    backDepth = 0; mode = HOME; homeMessage = true; offerSync = false;
    header("Website linked", NULL);
    textF(18, 90, F("From now on, a phone that scans the Staff page"), WHITE, SMALL); textF(18, 114, F("code or a To the website code on this console"), WHITE, SMALL);
    textF(18, 138, F("can save to the website with nothing to type."), WHITE, SMALL);
    textF(18, 178, F("Both codes sit behind the staff PIN."), DIM, SMALL);
    footer(F("Any button = Home")); return;
  }
  if (strncasecmp_P(c, PSTR("COUNT:"), 6) == 0) {
    char* num = strchr(c + 6, ':'); if (!num) { codeProblem(F("The code is not complete.")); return; }
    *num++ = '\0';
    unsigned long key = strtoul(c + 6, NULL, 16); long kind = findNameCode(key); int n = atoi(num);
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    if (n < 0 || n > 250) { codeProblem(F("The count has to be between 0 and 250.")); return; }
    loadKind(kind);
    if (atoi(field[K_COPIES]) == n) { staffUntil = millis() + STAFF_MS; backDepth = 0; mode = HOME; justCounted = 2; openItem(kind, false); return; }   // the same code again: nothing to write, nothing new on Recent changes
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), (byte)n, 0, 0};
    if (!saveOrSay('C', a, key)) return;
    staffUntil = millis() + STAFF_MS;
    backDepth = 0; mode = HOME; justCounted = n ? 1 : 3; openItem(kind, false); return;
  }
  if (strcasecmp_P(c, PSTR("FOUND:ALL")) == 0) {                   // a manager cleared the whole not-seen list on the website
    if (!clearNotFound()) { codeProblem(F("The SD card would not write. Is it locked?")); return; }
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    backDepth = 0; mode = HOME; homeMessage = true;
    header("List cleared", NULL); textF(18, 90, F("Nothing is marked as not found any more."), WHITE, SMALL); textF(18, 114, F("Everything keeps its shelf."), DIM, SMALL);
    doneBar(F("Saved.   Select = update the website")); offerSync = true; return;
  }
  if (strncasecmp_P(c, PSTR("FOUND:"), 6) == 0) {
    unsigned long key = strtoul(c + 6, NULL, 16); long kind = findNameCode(key);
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    bool changed = foundAgain(key);
    staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;
    backDepth = 0; mode = HOME; justCounted = changed ? 4 : 2; openItem(kind, false); return;
  }
  if (strncasecmp_P(c, PSTR("MOVE:"), 5) == 0) {
    char* place = strchr(c + 5, ':'); if (!place) { codeProblem(F("The code is not complete.")); return; }
    *place++ = '\0';
    long kind = findNameCode(strtoul(c + 5, NULL, 16));
    if (kind < 0) { codeProblem(F("That item is not in this console's list.")); return; }
    byte u, sh; if (!parsePlace(place, &u, &sh)) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    backDepth = 0; mode = HOME; currentKind = kind; moveFromDepth = 0;
    moveWhat = W_ITEM; stage = ST_TO; toNewBoard = false; moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, sh) : 0;
    go(MOVEOK); draw(); return;
  }
  if (strncasecmp_P(c, PSTR("SHELF:"), 6) == 0) {
    char* a = c + 6; char* b = strchr(a, ':'); if (!b) { codeProblem(F("The code is not complete.")); return; }
    *b++ = '\0'; char* swap = strchr(b, ':'); if (swap) *swap++ = '\0';
    byte u1, s1, u2, s2;
    if (!parsePlace(a, &u1, &s1) || !parsePlace(b, &u2, &s2) || !unitCount[u1] || !unitCount[u2]) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    fromUnit = u1; fromLo = spaceLo(u1, s1); fromHi = spaceHi(u1, fromLo);
    countThings(u1); fromCount = thingCount[fromLo];
    if (!fromCount) { codeProblem(F("That shelf is empty: nothing to move.")); return; }
    moveToUnit = u2; moveToShelf = spaceLo(u2, s2); toNewBoard = false;
    swapShelves = swap && strcasecmp_P(swap, PSTR("SWAP")) == 0;
    backDepth = 0; mode = HOME; moveWhat = W_SHELF; stage = ST_TO;
    go(MOVEOK); draw(); return;
  }
  if (strncasecmp_P(c, PSTR("ADD:"), 4) == 0) {
    char* part[4]; byte n = 0; char* p = c + 4;
    while (n < 4) { part[n++] = p; if (n == 4) break; p = strchr(p, '|'); if (!p) break; *p++ = '\0'; }
    if (n < 4 || !part[3][0]) { codeProblem(F("The code is not complete.")); return; }
    int t = atoi(part[0]);
    File f = cardOpen("TYPES.TSV"); long pos = 0; bool found = false;
    for (int i = 0; f && (pos = readLine(f, pos)) >= 0; i++) if (i == t) { found = true; break; }
    if (f) f.close();
    if (!found || !field[1][0]) { codeProblem(F("That type is not in this console's list.")); return; }
    addCat = atoi(field[0]); copyText(addType, field[1], sizeof(addType));
    if (!parsePlace(part[1], &addUnit, &addShelf)) { codeProblem(F("That unit or shelf does not exist here.")); return; }
    if (addShelf) addShelf = spaceLo(addUnit, addShelf);
    addCopies = atoi(part[2]) < 1 ? 1 : atoi(part[2]);
    copyText(addName, part[3], sizeof(addName));
    if (findName(addName) >= 0) { codeProblem(F("An item with that name is already in the list.")); return; }
    addCode[0] = '\0'; addProblem[0] = '\0'; addStep = 1; toNewBoard = false;
    backDepth = 0; mode = HOME; go(ADDNEW); draw(); return;
  }
  codeProblem(F("The console does not know this kind of code."));
}
// RL:KIT:<code6>,<code6>,...   (shown on a kit page of the website) lights the shelf of every piece at once, each in
// its own colour, by filling the put-away list. It changes nothing, so it does not ask for the PIN. Up to MAX_LIST pieces.
void kitCode(char* c) {
  long found[MAX_LIST]; byte n = 0;                               // look every piece up first, so the list is only replaced by a kit that works
  while (*c && n < MAX_LIST) {
    long kind = findNameCode(strtoul(c, NULL, 16));
    if (kind >= 0) found[n++] = kind;
    c = strchr(c, ','); if (!c) break; c++;
  }
  queryLen = 0; query[0] = '\0'; live = false; livePending = false;
  if (!n) { codeProblem(F("None of that kit is in this console's list.")); return; }
  clearPutAway();
  for (byte i = 0; i < n; i++) addToPutAway(found[i]);
  listIsKit = true; backDepth = 0; mode = PUTAWAY; rowCount = listCount; cursor = 0;
  draw();
}
void addScanned(char* t) {                       // a scan while a new item is being set up
  if (SHELF_LABELS && strncasecmp_P(t, PSTR("LOC:"), 4) == 0) {
    byte u, sh; if (!parsePlace(t + 4, &u, &sh)) return;
    addUnit = u; addShelf = unitCount[u] ? spaceLo(u, sh) : 0; addStep = 3; draw(); return;
  }
  if (addStep != 2) return;
  addProblem[0] = '\0';
  long k = findCode(t);
  if (k >= 0) { loadKind(k); snprintf_P(addProblem, sizeof(addProblem), PSTR("That code is already on: %s"), field[K_NAME]); draw(); return; }
  copyText(addCode, t, sizeof(addCode)); draw();
}
void saveNewItem() {                             // adds one line to the end of KINDS.TSV (and its barcode to CODES.TSV)
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  kindsFile.close();
  File f = cardOpen("KINDS.TSV", FILE_WRITE);
  long pos = f ? (long)f.size() : -1;
  bool ok = f;
  if (f) {
    char buf[110];
    snprintf_P(buf, sizeof(buf), PSTR("%d\t%s\t%s\t%s\t%d\t%d\t\t"), addCat, addType, addName, unitCode[addUnit], addShelf, addCopies);
    for (char* q = buf; *q; q++) f.write((byte)*q);
    f.write((byte)'\n'); f.close();
  }
  kindsFile = cardOpen("KINDS.TSV");
  if (ok && addCode[0]) {
    File c = cardOpen("CODES.TSV", FILE_WRITE);
    if (c) { char buf[56]; snprintf_P(buf, sizeof(buf), PSTR("%s\t%ld"), addCode, pos); for (char* q = buf; *q; q++) c.write((byte)*q); c.write((byte)'\n'); c.close(); } else ok = false;
  }
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  File m = cardOpen("MOVES.TSV", FILE_WRITE);                                   // history line: shows in Recent changes and goes to the website
  if (m) { char buf[110]; snprintf_P(buf, sizeof(buf), PSTR("A\t%d\t%s\t%s\t%s\t%d\t%d"), addCat, addType, addName, unitCode[addUnit], addShelf, addCopies); m.println(buf); m.close(); webDirty = true; }
  staffUntil = millis() + STAFF_MS;
  backDepth = 0; mode = HOME; justAdded = true; openItem(pos, false);
  strip.clear(); addPlace(unitCode[addUnit], addShelf, LIGHT_ITEM); strip.show();
}


// ---- an item's stickers (v5.50): staff open an item, press Up, and scan. A new sticker goes on this item; one that is on
// another item moves here (it asks first); one this item already has comes off (it asks first). Each copy of a thing can
// have its own sticker, so a thing can have several. CODES.TSV is written again without the sticker, then gets it back.
void openStickers() { stickerAsk = 0; stickerDone = 0; addCode[0] = '\0'; addProblem[0] = '\0'; go(STICKER); draw(); }
void drawStickers() {
  loadKind(currentKind);
  header("Its stickers", NULL);
  text(14, 66, field[K_NAME], WHITE, BOLD, 452);
  char buf[64];
  if (stickerAsk) {
    tft.fillRect(14, 86, 452, 44, PANEL); text(26, 114, addCode, WHITE, BOLD, 428);
    if (stickerAsk == 1) { textF(14, 162, F("Put this sticker on it?"), WHITE, BOLD); textF(14, 186, F("Scanning it will open this item."), DIM, SMALL); }
    else if (stickerAsk == 2) { loadKind(stickerOther); textF(14, 162, F("This sticker is on another item now:"), WHITE, BOLD); text(14, 186, field[K_NAME], ACCENT, SMALL, 452); textF(14, 210, F("Move it to this one?"), WHITE, SMALL); }
    else { textF(14, 162, F("Take this sticker off it?"), WHITE, BOLD); textF(14, 186, F("Scanning it will find nothing after that."), DIM, SMALL); }
    footer(F("Select = yes      Back = no"));
    return;
  }
  File f = cardOpen("CODES.TSV"); long pos = 0, next; int n = 0;
  while (f && (next = readLine(f, pos)) >= 0) { if (atol(field[1]) == currentKind) { if (n < 4) text(14, 102 + n * 22, field[0], DIM, SMALL, 452); n++; } pos = next; }
  if (f) f.close();
  int y = 102 + (n < 4 ? n : 4) * 22;
  if (n > 4) { snprintf_P(buf, sizeof(buf), PSTR("and %d more"), n - 4); text(14, y, buf, DIM, SMALL); y += 22; }
  if (!n) { textF(14, y, F("No stickers yet."), DIM, SMALL); y += 22; }
  y += 18;
  if (addProblem[0]) { text(14, y, addProblem, RGB(255, 110, 100), SMALL, 452); y += 30; }
  textF(14, y, F("Scan a sticker to put it on this item."), WHITE, BOLD);
  textF(14, y + 26, F("Scan one it has already to take it off."), DIM, SMALL);
  if (stickerDone) doneBar(stickerDone == 1 ? F("Sticker added. Saved on the card.") : stickerDone == 2 ? F("Sticker moved here. Saved on the card.") : F("Sticker taken off. Saved on the card."));
  else footer(F("Back = done"));
  stickerDone = 0;
}
void stickerScanned(char* t) {
  stickerDone = 0; addProblem[0] = '\0';
  if (strncasecmp_P(t, PSTR("RL:"), 3) == 0 || strncasecmp_P(t, PSTR("LOC:"), 4) == 0 || strchr(t, '\t')) { strcpy_P(addProblem, PSTR("That is a console code, not a sticker.")); stickerAsk = 0; draw(); return; }
  if (strlen(t) >= sizeof(addCode)) { strcpy_P(addProblem, PSTR("That code is too long for a sticker.")); stickerAsk = 0; draw(); return; }
  copyText(addCode, t, sizeof(addCode));
  stickerOther = findCode(addCode);
  stickerAsk = stickerOther < 0 ? 1 : stickerOther == currentKind ? 3 : 2;
  draw();
}
void saveSticker() {
  if (!staffOK()) { askPin(AFTER_STICKER); return; }
  File c = cardOpen("CODES.TSV"); cardRemove("CUT.TMP"); File o = cardOpen("CUT.TMP", FILE_WRITE);
  long pos = 0, next, kept = 0; byte last = '\n'; bool ok = o;
  while (ok && c && (next = readLine(c, pos)) >= 0) {             // every sticker but this one, as it was
    if (strcasecmp(field[0], addCode) != 0) { c.seek(pos); for (long i = pos; i < next; i++) { last = c.read(); o.write(last); kept++; } }
    pos = next;
  }
  if (c) c.close();
  if (ok && stickerAsk != 3) {                                     // then this one, on this item
    if (last != '\n') { o.write((byte)'\n'); kept++; }
    char buf[56]; snprintf_P(buf, sizeof(buf), PSTR("%s\t%ld\n"), addCode, currentKind);
    for (char* q = buf; *q; q++) { o.write((byte)*q); kept++; }
  }
  if (o) o.close();
  ok = ok && copyFile("CUT.TMP", "CODES.TSV", kept);
  cardRemove("CUT.TMP");
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  staffUntil = millis() + STAFF_MS;
  stickerDone = stickerAsk; stickerAsk = 0; addCode[0] = '\0';
  draw();
}

// ---- shelf check (v5.51): staff open a shelf, choose "Check this shelf" and scan everything sitting on it, once each.
// A thing that was listed somewhere else moves here (a move on Recent changes, like any other). A thing already listed
// here is ticked off. What is listed here but never scanned stays put: it may be checked out, or on another shelf, and
// the end screen says how many. A shelf whose board was taken out is one space, so its things are checked together.
byte checkU = 0, checkLo = 0, checkN = 0, checkMoved = 0, checkHere = 0; bool checkBad = false;
char checkMsg[46] = "";
// ---- unit audit (v5.51): "Audit this unit" on a unit's screen is a shelf check of every shelf of that unit, one after
// the other. When the last shelf is done, every thing listed on that unit that was never scanned goes on the not-found
// list: an N line in MOVES.TSV, which goes to the website with the next update like any change. Nothing moves for it;
// it keeps its shelf. It comes off the list by itself when it is scanned here again, or when the website says it was
// found (RL:FOUND) or moves it. An audit stopped half-way is kept on the card (AUDIT.TSV) and can be continued.
const int AUDIT_MAX = 512;                       // things, by their line in KINDS.TSV
bool auditOpen = false, auditRun = false;        // an audit is open (kept on the card) / its shelves are being walked through right now
byte auditUnit = 255;                            // the unit it is for
byte auditSeen[AUDIT_MAX / 8];                   // scanned (in this check, or in the whole audit)
uint16_t auditShelves[MAX_UNITS];                // the boards checked in the audit, one bit each
bool isSeen(int i) { return i >= AUDIT_MAX || (auditSeen[i >> 3] & (1 << (i & 7))); }   // (past the end: never called missing)
int kindIndex(long pos) {                        // which line of KINDS.TSV starts at pos
  long p = 0, next; int i = 0; bool was = searching; searching = true;
  while ((next = readLine(kindsFile, p)) >= 0 && p != pos) { p = next; i++; }
  searching = was; return i;
}
bool checkBelongs() {                            // the kind in `line` is listed on the shelf being checked, and is still in Lending
  int u = findUnit(field[K_UNIT]);
  return u == checkU && unitCount[u] && spaceLo(u, atoi(field[K_SHELF])) == checkLo && atoi(field[K_COPIES]) != 0;
}
bool auditMissing() {                            // the kind in `line` is on a checked shelf of the audit, and still in Lending
  int u = findUnit(field[K_UNIT]); if (u < 0 || !unitCount[u] || atoi(field[K_COPIES]) == 0) return false;
  byte lo = spaceLo(u, atoi(field[K_SHELF])); return lo >= 1 && lo <= 16 && (auditShelves[u] & (1 << (lo - 1)));
}
void saveAudit() {
  cardRemove("AUDIT.TSV"); if (!auditOpen) return;
  File f = cardOpen("AUDIT.TSV", FILE_WRITE); if (!f) return;
  char buf[96];                                                    // (three lines: two of things scanned, one of shelves checked)
  for (int part = 0; part < 2; part++) { strcpy_P(buf, PSTR("SEEN\t")); for (int i = part * 32; i < part * 32 + 32; i++) snprintf_P(buf + strlen(buf), 3, PSTR("%02x"), auditSeen[i]); f.println(buf); }
  snprintf_P(buf, sizeof(buf), PSTR("UNIT\t%s"), auditUnit < unitTotal ? unitCode[auditUnit] : ""); f.println(buf);
  strcpy_P(buf, PSTR("SHELVES\t")); for (byte u = 0; u < MAX_UNITS; u++) snprintf_P(buf + strlen(buf), 5, PSTR("%04x"), auditShelves[u]); f.println(buf);
  f.close();
}
void loadAudit() {
  auditOpen = false; auditRun = false; auditUnit = 255; memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));
  File f = cardOpen("AUDIT.TSV"); if (!f) return;
  long pos = 0; byte part = 0;
  while ((pos = readLine(f, pos)) >= 0) {
    if (strcmp_P(field[0], PSTR("UNIT")) == 0) { auditUnit = unitIndex(field[1]); continue; }
    if (strcmp_P(field[0], PSTR("SEEN")) == 0 && part < 2) { for (int i = 0; i < 32 && field[1][i * 2] && field[1][i * 2 + 1]; i++) { char h[3] = {field[1][i * 2], field[1][i * 2 + 1], 0}; auditSeen[part * 32 + i] = strtoul(h, NULL, 16); } part++; }
    else if (strcmp_P(field[0], PSTR("SHELVES")) == 0) for (byte u = 0; u < MAX_UNITS && field[1][u * 4]; u++) { char h[5]; memcpy(h, field[1] + u * 4, 4); h[4] = 0; auditShelves[u] = strtoul(h, NULL, 16); }
  }
  f.close();
  auditOpen = auditUnit != 255;                                    // (a file without its unit is from an older version: dropped)
  if (!auditOpen) { memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves)); }
}
bool clearNotFound() { File m = cardOpen("MOVES.TSV", FILE_WRITE); if (!m) return false; m.write((const uint8_t*)"N\t*\t0\r\n", 7); m.close(); webDirty = true; return true; }   // one line: every mark before it is off
// the latest not-found mark for this thing is "not found": write that it was found again. True when something was written
bool foundAgain(unsigned long key) {
  char want[7]; snprintf_P(want, 7, PSTR("%02x%02x%02x"), (byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255));
  File f = cardOpen("MOVES.TSV"); long pos = 0; char last = '0'; bool sawMark = false;
  while (f && (pos = readLine(f, pos)) >= 0) if (field[0][0] == 'N' && !field[0][1] && (field[1][0] == '*' || strcasecmp(field[1], want) == 0)) { last = field[2][0]; sawMark = true; }   // ("N * 0": the whole list was cleared)
  if (f) f.close();
  if (last == '0' && !sawMark && inNotFoundFile(want)) last = '1';   // kept from before the last tidy-up
  if (last != '1') return false;
  byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), 0, 0, 0};
  return saveChange('N', a);
}
void startCheck() {
  checkU = fromUnit; checkLo = fromLo; checkN = checkMoved = checkHere = 0; checkBad = false; checkMsg[0] = '\0';
  auditRun = false;
  if (auditOpen) { auditOpen = false; auditUnit = 255; saveAudit(); memset(auditShelves, 0, sizeof(auditShelves)); }   // a single shelf check ends an unfinished unit audit
  memset(auditSeen, 0, sizeof(auditSeen));
  go(CHECK); draw();
}
void checkLights() { strip.clear(); addSpace(checkU, checkLo, LIGHT_SHELF); strip.show(); }
// the things listed on this shelf that were not scanned: how many, and the first `show` names drawn from y down
byte checkMissing(byte show, int y) {
  byte n = 0; long pos = 0, next; int i = 0;
  while ((next = readLine(kindsFile, pos)) >= 0) {
    bool missing = checkBelongs() && !isSeen(i); i++;
    if (missing) { if (n < show) text(30, y + n * 22, field[K_NAME], WHITE, SMALL, 436); if (n < 255) n++; }
    pos = next;
  }
  return n;
}
void drawCheck() {
  char buf[60];
  if (auditRun) {
    byte all = 0, done = 0; for (byte n = 1; n <= unitCount[checkU] && n <= 16; n++) if (hasBoard(checkU, n)) { all++; if (auditShelves[checkU] & (1 << (n - 1))) done++; }
    snprintf_P(buf, sizeof(buf), PSTR("shelf %d of %d"), done + 1, all); header("Unit audit", buf);
  } else header("Shelf check", NULL);
  snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d"), unitName[checkU], checkLo); text(18, 76, buf, WHITE, TITLE, 450);
  snprintf_P(buf, sizeof(buf), PSTR("%d scanned: %d already here, %d moved here"), checkN, checkHere, checkMoved); text(18, 104, buf, checkMoved ? GREEN : DIM, SMALL, 450);
  if (checkMsg[0]) text(18, 136, checkMsg, checkBad ? ACCENT : WHITE, BOLD, 450);
  else textF(18, 136, F("Scan each thing on the shelf, once."), WHITE, BOLD);
  textF(18, 170, F("Listed here, not scanned yet"), DIM, SMALL);
  byte left = checkMissing(4, 194);
  if (!left) textF(30, 194, F("Nothing: every listed thing was scanned"), GREEN, SMALL);
  else if (left > 4) { snprintf_P(buf, sizeof(buf), PSTR("and %d more"), left - 4); text(30, 194 + 4 * 22, buf, DIM, SMALL); }
  footer(auditRun ? F("Back = next shelf     Select = stop for now") : F("Scan what is on the shelf.   Back = done"));
  checkLights();
}
void checkScanned(char* t) {
  staffUntil = millis() + STAFF_MS; if (!staffUntil) staffUntil = 1;              // still working: staff mode stays open
  checkBad = true;
  long kind = (strncasecmp_P(t, PSTR("RL:"), 3) == 0 || strncasecmp_P(t, PSTR("LOC:"), 4) == 0) ? -1 : findCode(t);
  if (kind < 0) { strcpy_P(checkMsg, PSTR("That is not a sticker this console knows")); draw(); return; }
  int idx = kindIndex(kind);
  loadKind(kind);
  unsigned long key = nameCode(field[K_NAME]); char name[28]; copyText(name, field[K_NAME], sizeof(name));
  if (isSeen(idx)) { snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: scanned already"), name); draw(); return; }
  if (atoi(field[K_COPIES]) == 0) { snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: taken out of Lending"), name); draw(); return; }
  if (checkBelongs()) { checkHere++; snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: already here"), name); }
  else {
    byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), checkU, checkLo, 0};
    const __FlashStringHelper* why = NULL;
    if (!quietSave('I', a, key, &why)) { strncpy_P(checkMsg, (const char*)why, sizeof(checkMsg) - 1); checkMsg[sizeof(checkMsg) - 1] = '\0'; draw(); return; }
    checkMoved++; snprintf_P(checkMsg, sizeof(checkMsg), PSTR("%s: moved here"), name);
  }
  auditSeen[idx >> 3] |= 1 << (idx & 7); if (checkN < 255) checkN++;
  foundAgain(key);                                                 // it was on a not-found list: not any more
  if (auditRun) saveAudit();
  checkBad = false; draw();
}
void finishCheck() {
  char buf[60];
  byte moved = checkMoved, here = checkHere;
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header("Shelf check done", NULL);
  snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d"), unitName[checkU], checkLo); text(18, 84, buf, WHITE, TITLE, 450);
  snprintf_P(buf, sizeof(buf), PSTR("%d moved here, %d already here"), moved, here); text(18, 122, buf, moved ? GREEN : WHITE, SMALL, 450);
  tft.fillRect(0, 150, 480, 140, BG);
  byte left = checkMissing(0, 0);
  if (left) {
    snprintf_P(buf, sizeof(buf), PSTR("%d listed here were not scanned."), left); text(18, 156, buf, WHITE, SMALL, 450);
    textF(18, 180, F("They may be checked out. Their shelf stays the same."), DIM, SMALL);
    textF(18, 204, F("To list them as not found, audit the whole unit."), DIM, SMALL);
  }
  if (moved) { textF(18, 240, F("Review the moves under Recent changes."), WHITE, SMALL); doneBar(F("Saved.   Select = update the website")); offerSync = true; }
  else footer(F("Any button = Home"));
}
void saveTheAudit() {
  int n = 0, i = 0; long pos = 0, next; bool ok = true;
  while ((next = readLine(kindsFile, pos)) >= 0) {
    if (auditMissing() && !isSeen(i)) {
      unsigned long key = nameCode(field[K_NAME]); byte a[6] = {(byte)((key >> 16) & 255), (byte)((key >> 8) & 255), (byte)(key & 255), 1, 0, 0};
      if (saveChange('N', a)) n++; else ok = false;
    }
    i++; pos = next;
  }
  char buf[56]; copyText(buf, auditUnit < unitTotal ? unitName[auditUnit] : "", 20); strcat_P(buf, PSTR(": audit saved"));
  auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));
  backDepth = 0; mode = HOME; homeMessage = true; offerSync = false; lightsOff();
  header(buf, NULL);
  snprintf_P(buf, sizeof(buf), n == 1 ? PSTR("%d thing was not found") : PSTR("%d things were not found"), n); text(18, 84, buf, WHITE, TITLE, 450);
  if (!ok) textF(18, 122, F("Some could not be written: is the SD card locked?"), ACCENT, SMALL);
  else if (n) { textF(18, 122, F("They keep their shelves. After the update they are"), WHITE, SMALL); textF(18, 146, F("on the staff page's Not found list. Scanning one"), WHITE, SMALL); textF(18, 170, F("here later takes it off."), WHITE, SMALL); }
  else textF(18, 122, F("Everything on the checked shelves was scanned."), GREEN, SMALL);
  if (n || webDirty) { doneBar(F("Saved.   Select = update the website")); offerSync = true; } else footer(F("Any button = Home"));
}
// One unit at a time: "Audit this unit" on a unit's screen walks through its shelves from the top. Back = this shelf is
// done, on to the next; Select = stop for now (the unit's screen then offers "Continue the audit"). After the last shelf
// the audit is saved by itself.
byte nextAuditShelf(byte u) { for (byte n = unitCount[u] > 16 ? 16 : unitCount[u]; n >= 1; n--) if (hasBoard(u, n) && !(auditShelves[u] & (1 << (n - 1)))) return n; return 0; }
void auditShelf(byte lo) { checkU = auditUnit; checkLo = lo; checkN = checkMoved = checkHere = 0; checkBad = false; checkMsg[0] = '\0'; }
void startUnitAudit(byte u) {
  if (!(auditOpen && auditUnit == u)) { auditOpen = true; auditUnit = u; memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves)); saveAudit(); }   // a new audit (one left unfinished on another unit is dropped)
  byte lo = nextAuditShelf(u);
  if (!lo) { saveTheAudit(); return; }
  auditRun = true; auditShelf(lo); go(CHECK); draw();
}
void auditNextShelf() {                          // Back during a unit audit
  if (checkLo >= 1 && checkLo <= 16) { auditShelves[auditUnit] |= 1 << (checkLo - 1); saveAudit(); }
  byte lo = nextAuditShelf(auditUnit);
  if (lo) { auditShelf(lo); draw(); return; }
  auditRun = false; header("Unit audit", NULL); textF(18, 90, F("Saving..."), WHITE, SMALL); saveTheAudit();
}
// ---- shelf ideas (v5.50): staff mode, between the units and Recent changes. The console counts what is on every shelf
// and suggests up to five changes: two neighbouring shelves that hold three things or fewer between them could share one
// space (take the board between them out), and a tall shelf with eight things or more could get its board back. It never
// changes anything itself: Select opens that unit, where the usual steps do it.
void findIdeas() {
  byte n[MAX_UNITS][17]; memset(n, 0, sizeof(n));               // things on each shelf, by the board they sit on
  long pos = 0, next;
  while ((next = readLine(kindsFile, pos)) >= 0) { int u = findUnit(field[K_UNIT]); if (u >= 0 && unitCount[u] && atoi(field[K_COPIES]) != 0) { byte lo = spaceLo(u, atoi(field[K_SHELF])); if (lo >= 1 && lo <= 16 && n[u][lo] < 255) n[u][lo]++; } pos = next; }
  ideaCount = 0;
  byte score[5];
  for (byte u = 0; u < unitTotal; u++) {
    if (unitCount[u] < 2 || unitCount[u] > 16) continue;
    bool peg = strcasecmp_P(unitCode[u], PSTR("CBL")) == 0;        // the Cables pegboard (shelf 4) has no board to take out
    for (byte lo = 1; lo <= unitCount[u]; ) {
      byte hi = spaceHi(u, lo), up = hi + 1, kind = 255, a = lo, b = 0, things = 0, sc = 0;
      if (hi > lo && n[u][lo] >= 8) { kind = 1; b = lo + (hi - lo + 1) / 2; things = n[u][lo]; sc = 0; }                              // crowded and tall: put a board back
      else if (up <= unitCount[u] && !(peg && up >= 4)) { byte t = n[u][lo] + n[u][up]; if (t <= 3) { kind = 0; b = up; things = t; sc = t ? t : 4; } }   // two quiet neighbours: share
      if (kind != 255) {
        byte at = ideaCount < 5 ? ideaCount : 5;
        while (at > 0 && score[at - 1] > sc) at--;
        if (at < 5) {
          for (byte j = (ideaCount < 5 ? ideaCount : 4); j > at; j--) { ideaU[j] = ideaU[j - 1]; ideaA[j] = ideaA[j - 1]; ideaB[j] = ideaB[j - 1]; ideaN[j] = ideaN[j - 1]; ideaKind[j] = ideaKind[j - 1]; score[j] = score[j - 1]; }
          ideaU[at] = u; ideaA[at] = a; ideaB[at] = b; ideaN[at] = things; ideaKind[at] = kind; score[at] = sc;
          if (ideaCount < 5) ideaCount++;
        }
      }
      lo = hi + 1;
    }
  }
}
// Start over asks for the word RESET, letter by letter, before the PIN: it erases every change, so it should take a
// moment of meaning it (v5.50). A wrong letter starts the word again.
void resetLetter(char c) {
  const char* word = "RESET";
  if (c == word[resetLen]) { resetLen++; resetPick = 0; resetWrong = false; if (resetLen == 5) { popScreen(); askPin(AFTER_RESET); return; } }
  else { resetLen = 0; resetPick = 0; resetWrong = true; }
  draw();
}
void drawResetWord() {
  header("Start over", NULL);
  textF(14, 70, F("To be sure, type RESET."), WHITE, BOLD);
  textF(14, 96, F("Up / Down picks a letter, Select adds it."), DIM, SMALL);
  for (byte i = 0; i < 5; i++) {
    int x = 14 + i * 64; bool now = i == resetLen;
    tft.fillRect(x, 120, 54, 66, now ? PICKED : PANEL); if (now) tft.drawRect(x, 120, 54, 66, ACCENT);
    char ch[2] = { i < resetLen ? "RESET"[i] : now ? (char)('A' + resetPick) : ' ', 0 };
    if (ch[0] != ' ') { useFont(TITLE); text(x + (54 - textWidth(ch)) / 2, 166, ch, i < resetLen ? WHITE : ACCENT, TITLE); }
  }
  if (resetWrong) textF(14, 222, F("That letter is not right. Start the word again."), RGB(255, 110, 100), SMALL);
  else textF(14, 222, F("Then the PIN. It erases every change."), DIM, SMALL);
  footer(F("Back = delete a letter, or cancel"));
}
void drawIdeas() {
  header("Shelf ideas", NULL);
  if (!ideaCount) { textF(18, 90, F("Every shelf looks fine."), WHITE, BOLD); textF(18, 116, F("Nothing to change right now."), DIM, SMALL); footer(F("Back")); return; }
  char buf[64];
  for (byte i = 0; i < ideaCount; i++) {
    int y = 46 + i * 49; bool on = i == cursor;
    tft.fillRect(10, y, 460, 45, on ? PICKED : PANEL); if (on) tft.fillRect(10, y, 5, 45, ACCENT);
    if (ideaKind[i]) snprintf_P(buf, sizeof(buf), PSTR("%s, shelf %d (tall)"), unitName[ideaU[i]], ideaA[i]);
    else snprintf_P(buf, sizeof(buf), PSTR("%s, shelves %d and %d"), unitName[ideaU[i]], ideaA[i], ideaB[i]);
    text(24, y + 19, buf, WHITE, BOLD, 440);
    if (ideaKind[i]) snprintf_P(buf, sizeof(buf), PSTR("%d things crowded. Put board %d back?"), ideaN[i], ideaB[i]);
    else if (ideaN[i] == 1) snprintf_P(buf, sizeof(buf), PSTR("1 thing on both. Take board %d out?"), ideaB[i]);
    else if (ideaN[i]) snprintf_P(buf, sizeof(buf), PSTR("%d things on both. Take board %d out?"), ideaN[i], ideaB[i]);
    else snprintf_P(buf, sizeof(buf), PSTR("Both empty. Take board %d out for something tall?"), ideaB[i]);
    text(24, y + 38, buf, DIM, SMALL, 440);
  }
  footer(F("Select: open that unit to do it     Back"));
}
void openIdea() {                                // the unit's side view, on the board to take out or the groove to fill
  byte i = cursor; if (i >= ideaCount) return;
  stage = ST_FROM; moveWhat = W_ITEM;
  openUnit(ideaU[i]);
  byte want = ideaKind[i] ? ROW_GROOVE + ideaB[i] : ideaB[i];
  for (byte r = 0; r < rowCount; r++) if (row[r] == want) cursor = r;
  draw(); preview();
}

// ============================== Recent changes, Undo, and the website QR pages ==============================
// every change is one line of MOVES.TSV (see the top). Recent changes lists them newest first; Undo takes the last line back.
long lastLine(long* before) {                    // where the last line of MOVES.TSV starts (-1 = empty); *before = the one before it
  File f = cardOpen("MOVES.TSV"); long pos = 0, next, last = -1; *before = -1;
  while (f && (next = readLine(f, pos)) >= 0) { if (field[0][0]) { *before = last; last = pos; } pos = next; }
  if (f) f.close();
  return last;
}
void loadRecent() {                              // newest first, after the Undo row
  rowCount = 0;
  long before, last = lastLine(&before);
  if (last >= 0) row[rowCount++] = ROW_UNDO;
  File f = cardOpen("MOVES.TSV"); long pos = 0, next; byte n = 0;
  long ring[MAX_ROWS - 1];
  while (f && (next = readLine(f, pos)) >= 0) { if (field[0][0]) { ring[n % (MAX_ROWS - 1)] = pos; n++; } pos = next; }
  if (f) f.close();
  byte have = n < MAX_ROWS - 1 ? n : MAX_ROWS - 1;
  for (byte i = 0; i < have; i++) row[rowCount++] = ring[(n - 1 - i) % (MAX_ROWS - 1)];
}
void describeChange(long pos, char* top, byte topSize, char* under, byte underSize) {   // one MOVES.TSV line in plain words
  File f = cardOpen("MOVES.TSV"); readLine(f, pos); f.close();
  char t = field[0][1] ? 'I' : toupper(field[0][0]);
  int u1 = findUnit(field[1]);
  const char* n1 = u1 >= 0 ? unitName[u1] : field[1];
  under[0] = '\0';
  if (t == 'B') { snprintf_P(top, topSize, atoi(field[3]) ? PSTR("Board put in: %s, groove %s") : PSTR("Board taken out: %s, groove %s"), n1, field[2]); if (field[4][0]) strcpy_P(under, PSTR("its things went to the shelf below")); }
  else if (t == 'A') { snprintf_P(top, topSize, PSTR("Added: %s"), field[3]); int u = findUnit(field[4]); snprintf_P(under, underSize, PSTR("%s, shelf %s"), u >= 0 ? unitName[u] : field[4], field[5]); }
  else if (t == 'C') {
    char n[4]; copyText(n, field[2], sizeof(n));
    long k = findNameCode(strtoul(field[1], NULL, 16));
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    if (atoi(n) == 0) strcpy_P(under, PSTR("taken out of Lending")); else snprintf_P(under, underSize, PSTR("Lending now has %s"), n);
  }
  else if (t == 'N') {
    bool lost = atoi(field[2]) != 0; long k = field[1][0] == '*' ? -2 : findNameCode(strtoul(field[1], NULL, 16));
    if (k == -2) { strcpy_P(top, PSTR("Not-found list")); strcpy_P(under, PSTR("cleared from the website")); return; }
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    strcpy_P(under, lost ? PSTR("not found in the audit") : PSTR("found again"));
  }
  else if (t == 'U') { int u2 = findUnit(field[2]); snprintf_P(top, topSize, PSTR("%s and %s traded places"), n1, u2 >= 0 ? unitName[u2] : field[2]); }
  else if (t == 'S' || t == 'X') {
    char a[24], b[24]; int u2 = findUnit(field[4]);
    snprintf_P(a, sizeof(a), PSTR("%s %s"), n1, field[2]); snprintf_P(b, sizeof(b), PSTR("%s %s"), u2 >= 0 ? unitName[u2] : field[4], field[5]);
    snprintf_P(top, topSize, t == 'X' ? PSTR("Shelves swapped: %s, %s") : PSTR("Shelf moved: %s to %s"), a, b);
  } else {
    char where[28]; int u = findUnit(field[1]);
    if (u >= 0 && unitCount[u]) snprintf_P(where, sizeof(where), PSTR("%s, shelf %s"), unitName[u], field[2]); else copyText(where, u >= 0 ? unitName[u] : field[1], sizeof(where));
    long k = findNameCode(strtoul(field[0], NULL, 16));
    if (k >= 0) { loadKind(k); copyText(top, field[K_NAME], topSize); } else strcpy_P(top, PSTR("A thing"));
    snprintf_P(under, underSize, PSTR("moved to %s"), where);
  }
}
bool copyFile(const char* from, const char* to, long upTo) {     // the first upTo bytes of one file into another (Arduino SD has no rename)
  File a = cardOpen(from); cardRemove(to); File b = cardOpen(to, FILE_WRITE);
  if (!a || !b) { if (a) a.close(); if (b) b.close(); return false; }
  byte buf[64];                                                   // 64 letters at a time: a whole item list copies in seconds, not minutes
  for (long i = 0; i < upTo; ) { int want = upTo - i < (long)sizeof(buf) ? (int)(upTo - i) : (int)sizeof(buf); int got = a.read(buf, want); if (got <= 0) break; if (b.write(buf, got) != (size_t)got) { a.close(); b.close(); return false; } i += got; }
  a.close(); b.close(); return true;
}
// ---------- Tidy-up (v5.51): the console makes room in its change list by itself
// The console keeps at most MAX_MOVES changes in memory. When the list is nearly full (TIDY_AT) and the website has
// every change (it answered RL:GOT for all of MOVES.TSV), the console folds the changes into its own files:
// KINDS.TSV gets every thing's new shelf and count, UNITS.TSV the units that traded places, CODES.TSV and TYPES.TSV
// the new places of the lines in KINDS.TSV. MOVES.TSV starts empty again. From then on Start over goes back to this
// point (the "last tidy-up"), and the website code says so (the tidy-up number), so the website moves its own starting
// point at the same moment. Things still on an audit's not-found list are kept in NFOUND.TSV.
// A line of KINDS.TSV keeps its length when it gets shorter (spaces at the end), so the lines after it do not move;
// only lines that grow push the rest along. Each shift is noted in BRK.TMP (8 bytes: where, and by how much in all),
// and CODES.TSV and TYPES.TSV look their places up there (a binary search on the card, so any number of shifts works).
// Every new file is written first (*.NEW), then TIDY.GO is written, then they are copied over the old ones. A power
// cut in the middle: at start-up TIDY.GO is still there and the copying is done again.
int tidyEpoch = 0; long tidyBaseEnd = -1;        // how many tidy-ups so far; where KINDS.TSV ended at the last one (-1 = never)
void loadTidy() {
  tidyEpoch = 0; tidyBaseEnd = -1;
  File f = cardOpen("TIDY.TSV"); if (!f) return;
  if (readLine(f, 0) >= 0) { tidyEpoch = atoi(field[0]); tidyBaseEnd = atol(field[1]); }
  f.close();
}
bool writeText(File& f, const char* s) { size_t n = strlen(s); return f.write((const uint8_t*)s, n) == n; }
// where a line that started at old position pos starts now: pos plus the last shift noted at or before it
void putLong(byte* b, long v) { for (byte i = 0; i < 4; i++) b[i] = (v >> (8 * i)) & 255; }
long getLong(const byte* b) { long v = 0; for (byte i = 0; i < 4; i++) v |= (long)b[i] << (8 * i); return v; }
long movedPos(File& brk, long pos) {
  long lo = 0, hi = (long)(brk.size() / 8) - 1, by = 0; byte r[8];
  while (lo <= hi) { long mid = (lo + hi) / 2; brk.seek(mid * 8); brk.read(r, 8); if (getLong(r) <= pos) { by = getLong(r + 4); lo = mid + 1; } else hi = mid - 1; }
  return pos + by;
}
// the not-found marks still open after the marks in MOVES.TSV: kept in NFOUND.TSV, one 6-letter code a line
bool stillNotFound(const char* code, long after) {  // no later N line in MOVES.TSV for this code
  File m = cardOpen("MOVES.TSV"); long pos = after, next; bool later = false;
  while (m && (next = readLine(m, pos)) >= 0 && !later) { if (field[0][0] == 'N' && !field[0][1] && (field[1][0] == '*' || strcasecmp(field[1], code) == 0)) later = true; pos = next; }
  if (m) m.close(); return !later;
}
bool writeNotFound() {
  cardRemove("NFOUND.NEW"); File o = cardOpen("NFOUND.NEW", FILE_WRITE); if (!o) return false;
  char code[8];
  File n = cardOpen("NFOUND.TSV"); long pos = 0, next;            // the ones kept from before, unless a mark since says otherwise
  while (n && (next = readLine(n, pos)) >= 0) { copyText(code, field[0], sizeof(code)); long here = next; n.close(); if (code[0] && stillNotFound(code, 0)) { o.write((const uint8_t*)code, strlen(code)); o.write((byte)'\n'); } n = cardOpen("NFOUND.TSV"); pos = here; }
  if (n) n.close();
  File m = cardOpen("MOVES.TSV"); pos = 0;                         // the marks in MOVES.TSV that are the last one for their thing
  while (m && (next = readLine(m, pos)) >= 0) {
    if (field[0][0] == 'N' && !field[0][1] && field[2][0] == '1') { copyText(code, field[1], sizeof(code)); m.close(); if (stillNotFound(code, next)) { o.write((const uint8_t*)code, strlen(code)); o.write((byte)'\n'); } m = cardOpen("MOVES.TSV"); }
    pos = next;
  }
  if (m) m.close(); o.close(); return true;
}
bool inNotFoundFile(const char* code) {
  File n = cardOpen("NFOUND.TSV"); long pos = 0, next; bool in = false;
  while (n && !in && (next = readLine(n, pos)) >= 0) { if (strcasecmp(field[0], code) == 0) in = true; pos = next; }
  if (n) n.close(); return in;
}
bool copyOver(const char* from, const char* to) { File a = cardOpen(from); long n = a ? (long)a.size() : -1; if (a) a.close(); return n >= 0 && copyFile(from, to, n); }
void finishTidy() {                              // TIDY.GO is there: the new files are complete. Put them in place
  File g = cardOpen("TIDY.GO"); if (!g) return;
  int epoch = 0; long end = -1; if (readLine(g, 0) >= 0) { epoch = atoi(field[0]); end = atol(field[1]); } g.close();
  kindsFile.close();
  copyOver("KINDS.NEW", "KINDS.TSV"); copyOver("CODES.NEW", "CODES.TSV"); copyOver("TYPES.NEW", "TYPES.TSV"); copyOver("UNITS.NEW", "UNITS.TSV");
  copyOver("BOARDS.TSV", "BASEBRD.TSV"); copyOver("NFOUND.NEW", "NFOUND.TSV");
  cardRemove("MOVES.TSV");
  cardRemove("TIDY.TSV"); File t = cardOpen("TIDY.TSV", FILE_WRITE); if (t) { char buf[24]; snprintf_P(buf, sizeof(buf), PSTR("%d\t%ld"), epoch, end); t.println(buf); t.close(); }
  webSentBytes = 0; webExtra = false; webShown = false; syncTag = -1; saveSent();       // the website has all of it: nothing to send
  cardRemove("KINDS.NEW"); cardRemove("CODES.NEW"); cardRemove("TYPES.NEW"); cardRemove("UNITS.NEW"); cardRemove("NFOUND.NEW"); cardRemove("BRK.TMP");
  cardRemove("TIDY.GO");
  kindsFile = cardOpen("KINDS.TSV");
  loadTidy(); loadUnits(); loadBoards(); loadMoves(); findAddedFrom();
}
// Returns 0 when it tidied up, or why not: 1 the website does not have everything yet, 3 the card would not write
byte tidyUp() {
  if (webDirty || webExtra) return 1;
  header("Making room", NULL);
  textF(18, 90, F("The website has every change, so the console is"), WHITE, SMALL);
  textF(18, 114, F("folding them into its own item list. Please do"), WHITE, SMALL);
  textF(18, 138, F("not turn it off: this takes about a minute."), WHITE, SMALL);
  cardRemove("KINDS.NEW"); cardRemove("BRK.TMP");
  File out = cardOpen("KINDS.NEW", FILE_WRITE), brk = cardOpen("BRK.TMP", FILE_WRITE);
  if (!out || !brk) { if (out) out.close(); if (brk) brk.close(); return 3; }
  long pos = 0, next, by = 0, written = 0; bool ok = true;
  while (ok && (next = readLine(kindsFile, pos)) >= 0) {             // each line with its changes played in (readLine does that)
    long oldBody = next - pos - 1;                                  // (the line and its \n; KINDS.TSV has no \r)
    byte n = 8; while (n > 6 && !field[n - 1][0]) n--;              // leave empty fields off the end
    long len = 0;
    for (byte i = 0; i < n && ok; i++) { if (i) ok = out.write((byte)'\t') == 1; ok = ok && writeText(out, field[i]); len += (i ? 1 : 0) + strlen(field[i]); }
    for (; len < oldBody && ok; len++) ok = out.write((byte)' ') == 1;   // shorter: pad, so nothing after it moves
    ok = ok && out.write((byte)'\n') == 1; written += len + 1;
    if (len > oldBody) { by += len - oldBody; byte r[8]; putLong(r, next); putLong(r + 4, by); ok = ok && brk.write(r, 8) == 8; }
    pos = next;
  }
  out.close(); brk.close();
  if (!ok) return 3;
  brk = cardOpen("BRK.TMP"); if (!brk) return 3;
  cardRemove("CODES.NEW"); out = cardOpen("CODES.NEW", FILE_WRITE); File in = cardOpen("CODES.TSV"); pos = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) { if (field[0][0]) { char b2[60]; snprintf_P(b2, sizeof(b2), PSTR("%s\t%ld"), field[0], movedPos(brk, atol(field[1]))); ok = writeText(out, b2) && out.write((byte)'\n') == 1; } pos = next; }
  if (in) in.close(); if (out) out.close(); else ok = false;
  cardRemove("TYPES.NEW"); out = cardOpen("TYPES.NEW", FILE_WRITE); in = cardOpen("TYPES.TSV"); pos = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) { if (field[1][0]) { char b2[80]; snprintf_P(b2, sizeof(b2), PSTR("%s\t%s\t%s\t%ld"), field[0], field[1], field[2], movedPos(brk, atol(field[3]))); ok = writeText(out, b2) && out.write((byte)'\n') == 1; } pos = next; }
  if (in) in.close(); if (out) out.close(); else ok = false;
  cardRemove("UNITS.NEW"); out = cardOpen("UNITS.NEW", FILE_WRITE); in = cardOpen("UNITS.TSV"); pos = 0; byte u = 0;
  while (ok && out && in && (next = readLine(in, pos)) >= 0) {        // each unit's line, with the code and name now at that spot
    if (field[0][0] && u < unitTotal) { ok = writeText(out, unitCode[u]) && out.write((byte)'\t') == 1 && writeText(out, unitName[u]); for (byte i = 2; i < 8 && field[i][0] && ok; i++) ok = out.write((byte)'\t') == 1 && writeText(out, field[i]); ok = ok && out.write((byte)'\n') == 1; u++; }
    pos = next;
  }
  if (in) in.close(); if (out) out.close(); else ok = false;
  brk.close();
  ok = ok && writeNotFound();
  if (!ok) return 3;                                               // nothing was replaced: everything stays as it was
  File g = cardOpen("TIDY.GO", FILE_WRITE);
  if (!g) return 3;
  { char b2[24]; snprintf_P(b2, sizeof(b2), PSTR("%d\t%ld"), tidyEpoch + 1, written); g.println(b2); g.close(); }
  finishTidy();
  return 0;
}

void reloadData() { loadUnits(); loadBoards(); loadMoves(); }   // after an undo: everything as if the console had just started
bool cutBytes(const char* name, long from, long to) {            // takes the letters from..to out of a file (through a spare file: the card cannot cut)
  File a = cardOpen(name); cardRemove("CUT.TMP"); File b = cardOpen("CUT.TMP", FILE_WRITE);
  if (!a || !b) { if (a) a.close(); if (b) b.close(); return false; }
  long size = a.size();
  for (long i = 0; i < size; i++) { byte c = a.read(); if (i < from || i >= to) b.write(c); }
  a.close(); b.close();
  bool ok = to - from >= size ? cardRemove(name) : copyFile("CUT.TMP", name, size - (to - from));
  cardRemove("CUT.TMP");
  return ok;
}
void couldNot(const __FlashStringHelper* why) { header("Can't undo this one", NULL); textF(18, 90, why, WHITE, SMALL); footer(F("Back")); }
// takes back ANY change on the list, not only the newest: its line leaves MOVES.TSV and everything is worked out again
// from the lines that are left, exactly as after a restart.
void undoLine(long at) {
  undoArmed = -2;
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  File f = cardOpen("MOVES.TSV"); long pos = 0, next, before = -1, end = -1; char t = 0; char unit[5] = ""; byte groove = 0; bool was = false, withS = false, newer = false;
  while (f && (next = readLine(f, pos)) >= 0) {
    char lt = field[0][1] ? 'I' : toupper(field[0][0]);
    if (pos == at) { t = lt; end = next; copyText(unit, field[1], sizeof(unit)); groove = atoi(field[2]); was = atoi(field[3]); withS = field[4][0]; }
    else if (end < 0) before = pos;
    else if (t == 'B' && lt == 'B' && strcasecmp(field[1], unit) == 0 && atoi(field[2]) == groove) newer = true;   // the same board was changed again later
    pos = next;
  }
  if (f) f.close();
  if (end < 0) { loadRecent(); cursor = 0; draw(); return; }                   // not there any more
  if (t == 'A') { couldNot(F("A new item stays until the laptop removes it.")); return; }
  if (t == 'B' && newer) { couldNot(F("This board was changed again later. Undo that one first.")); return; }
  long from = at;
  if (t == 'B') {
    int u = findUnit(unit);
    if (u >= 0) { if (was) unitBoards[u] &= ~(1 << (groove - 1)); else unitBoards[u] |= (1 << (groove - 1)); saveBoards(); }
    if (withS && before >= 0) from = before;                       // the things that dropped down with the board go back up too
  }
  if (!cutBytes("MOVES.TSV", from, end)) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  sentCut(from, end);
  staffUntil = millis() + STAFF_MS;
  reloadData(); loadRecent(); cursor = 0; justChanged = true; doneNote = 3; draw(); lightsOff();
}
// "Start over": back to the files the laptop last sent. Every change goes, every board is back in, and items added at
// the console (the lines after the laptop's own in KINDS.TSV, and their barcodes) are taken out. The staff PIN stays.
void startOver() {
  header("Starting over", NULL); textF(18, 90, F("Putting everything back. A few seconds..."), WHITE, SMALL);
  cardRemove("MOVES.TSV"); sentCleared();
  loadUnits();                                                     // unit names back in their own spots, every board in
  for (byte u = 0; u < unitTotal; u++) unitBoards[u] = 0xFFFF;
  saveBoards();
  if (tidyBaseEnd >= 0) copyFile("BASEBRD.TSV", "BOARDS.TSV", 4000);   // after a tidy-up: its boards, not every board
  auditOpen = false; auditRun = false; auditUnit = 255; saveAudit(); memset(auditSeen, 0, sizeof(auditSeen)); memset(auditShelves, 0, sizeof(auditShelves));   // an audit open now would count changes that are gone
  long keepTo = tidyBaseEnd >= 0 ? tidyBaseEnd : addedFrom;        // items added since then go
  if (keepTo > 0 && (long)kindsFile.size() > keepTo) {
    long size = kindsFile.size(); long addedFrom = keepTo;
    kindsFile.close(); cutBytes("KINDS.TSV", addedFrom, size); kindsFile = cardOpen("KINDS.TSV");
    File c = cardOpen("CODES.TSV"); cardRemove("CUT.TMP"); File o = cardOpen("CUT.TMP", FILE_WRITE); long pos = 0, next, kept = 0;
    while (c && o && (next = readLine(c, pos)) >= 0) {             // keep only the barcodes of items that are still there
      if (atol(field[1]) < addedFrom) { c.seek(pos); for (long i = pos; i < next; i++) { o.write((byte)c.read()); kept++; } }
      pos = next;
    }
    if (c) c.close(); if (o) o.close();
    copyFile("CUT.TMP", "CODES.TSV", kept); cardRemove("CUT.TMP");
  }
  loadBoards(); loadMoves(); findAddedFrom();
  clearPutAway(); homeCursor = 0; goHome();
  go(SYNC); syncPage = 0; syncPages = 1; draw();                   // the code that puts the website back too
  char msg[64]; strcpy_P(msg, PSTR("Console is back to the ")); if (tidyEpoch) strcat_P(msg, PSTR("last tidy-up")); else strcat_P(msg, BACKUP_NAME); strcat_P(msg, PSTR(".  Back = Home"));
  tft.fillRect(0, 294, 480, 26, PANEL); text(14, 312, msg, ACCENT, SMALL);
}
void undoLast() {                                // takes the last change back
  if (!staffOK()) { askPin(AFTER_NOTHING); return; }
  long before, last = lastLine(&before);
  if (last < 0) return;
  File f = cardOpen("MOVES.TSV"); readLine(f, last); f.close();
  char t = field[0][1] ? 'I' : toupper(field[0][0]);
  if (t == 'A') { header("Can't undo adding", NULL); textF(18, 90, F("A new item stays until the laptop removes it."), WHITE, SMALL); textF(18, 114, F("Move it, or ask the laptop to take it out."), DIM, SMALL); footer(F("Back")); return; }
  long cut = last;
  if (t == 'B') {
    int u = findUnit(field[1]); byte n = atoi(field[2]); bool was = atoi(field[3]), withS = field[4][0];
    if (u >= 0) { if (was) unitBoards[u] &= ~(1 << (n - 1)); else unitBoards[u] |= (1 << (n - 1)); saveBoards(); }
    if (withS && before >= 0) cut = before;                        // the things that dropped down go back up too
  }
  bool ok = cut == 0 ? cardRemove("MOVES.TSV") : (copyFile("MOVES.TSV", "MOVES.TMP", cut) && copyFile("MOVES.TMP", "MOVES.TSV", cut));
  cardRemove("MOVES.TMP");
  if (!ok) { header("Could not save", NULL); textF(18, 90, F("The SD card would not write. Is it locked?"), WHITE, SMALL); footer(F("Back")); return; }
  sentCut(cut, 2147483647L);
  staffUntil = millis() + STAFF_MS;
  reloadData(); loadRecent(); cursor = 0; justChanged = true; doneNote = 3; draw(); lightsOff();
}
// ---- the website QR pages: the change list (MOVES.TSV), a few lines per QR.
// Each QR is a web address: the staff page, then # and one page of changes. A phone's own camera opens it and the
// staff page reads the changes straight out of the address, so nobody has to open the site first and scan from inside it.
// Only letters, digits, - and . are safe everywhere in an address, so: tab is written ~, end of line is written !,
// and anything else (a space in an item's name) as % and its two-digit code, like %20.
const byte SYNC_BYTES = 76;                    // letters of the change list per QR page, counted the way they are written in the address
bool syncPlain(char c) { return isalnum(c) || c == '-' || c == '.'; }
int syncLen(File& f, long pos, long next) {      // how long the line from pos to next gets in the address
  int n = 0; f.seek(pos);
  for (long i = pos; i < next; i++) { char c = f.read(); if (c == '\r') continue; n += (c == '\t' || c == '\n' || syncPlain(c)) ? 1 : 3; }
  return n;
}
byte countSyncPages() {
  File f = cardOpen("MOVES.TSV"); long pos = syncFrom(), next; int used = 0; byte pages = 1;
  while (f && (next = readLine(f, pos)) >= 0) { int len = syncLen(f, pos, next); if (used && used + len > SYNC_BYTES) { pages++; used = 0; } used += len; pos = next; }
  if (f) f.close();
  return pages;
}
// writes the address for page `page` (0 = the first) into out. Returns how many lines are in it; *first = the number of its first line, *total = all lines
bool syncNoPass = false;                         // this page is too long for its QR with the website pass in it: leave the pass out
int syncText(char* out, int size, byte page, byte pages, int* first, int* total) {
  int len = 0, lines = 0, used = 0, index = 0; byte at = 0; *first = -1; *total = 0;
  File f = cardOpen("MOVES.TSV"); const long from = syncFrom(); long pos = from, next;
  while (f && (next = readLine(f, pos)) >= 0) { (*total)++; pos = next; }
  syncTag = f ? (long)f.size() : 0;
  if (!webShown && (*total || webExtra)) { webShown = true; saveSent(); }   // from now on a phone may have it
  strcpy_P(out, STAFF_URL); len = strlen(out);
  out[len++] = '#'; out[len] = '\0';
  if (webPass[0] && !syncNoPass) len += snprintf_P(out + len, size - len, PSTR("k=%s&"), webPass);   // the website pass first, so the page can save
  len += snprintf_P(out + len, size - len, tidyEpoch ? PSTR("RLSYNC~%d~%d~%d~%ld~%ld~%d!") : PSTR("RLSYNC~%d~%d~%d~%ld~%ld!"), page + 1, pages, *total, from, syncTag, tidyEpoch);   // (v5.46: where these start, and where they end; v5.51: which tidy-up they follow)
  pos = from;
  while (f && (next = readLine(f, pos)) >= 0) {
    int n = syncLen(f, pos, next);
    if (used && used + n > SYNC_BYTES) { at++; used = 0; }
    used += n;
    if (at == page && len + n < size) {
      if (*first < 0) *first = index;
      f.seek(pos);
      for (long i = pos; i < next; i++) {
        char c = f.read();
        if (c == '\r') continue;
        if (c == '\t') out[len++] = '~'; else if (c == '\n') out[len++] = '!'; else if (syncPlain(c)) out[len++] = c;
        else len += snprintf_P(out + len, 4, PSTR("%%%02X"), (byte)c);
      }
      lines++;
    }
    pos = next; index++;
  }
  if (f) f.close();
  out[len] = '\0';
  return lines;
}
void drawSync() {
  char right[16]; snprintf_P(right, sizeof(right), PSTR("%d of %d"), syncPage + 1, syncPages);
  header("To the website", right);
  char qtext[SYNC_BYTES + 128]; int first, total;
  int lines = syncText(qtext, sizeof(qtext), syncPage, syncPages, &first, &total);
  // The QR holds 192 letters and the library does not say when it is given more (the code just comes out unreadable).
  // One long line (a new item with a long name) can go over: then the page goes without the website pass, which only
  // means a phone that is not signed in yet is asked to sign in.
  if (strlen(qtext) > SYNC_QR_MAX) { syncNoPass = true; lines = syncText(qtext, sizeof(qtext), syncPage, syncPages, &first, &total); syncNoPass = false; }
  textF(18, 90, F("Making the code. About 3 seconds..."), DIM, SMALL);     // this big QR takes the Mega a while: say so
  QRCode qr;
  bool made = strlen(qtext) <= SYNC_QR_MAX && qrcode_initText(&qr, qrData, SYNC_QR, ECC_LOW, qtext) == 0;
  tft.fillRect(0, 60, 480, 50, BG);
  if (!made) { textF(18, 90, F("Too much for one code."), WHITE, SMALL); footer(F("Back")); return; }
  const int PX = 4, QUIET = 4, SIDE = (qr.size + 2 * QUIET) * PX, X = 14, Y = 50;
  tft.fillRect(X, Y, SIDE, SIDE, WHITE);
  for (byte dy = 0; dy < qr.size; dy++) { byte dx = 0; while (dx < qr.size) { if (!qrcode_getModule(&qr, dx, dy)) { dx++; continue; } byte r = dx; while (r < qr.size && qrcode_getModule(&qr, r, dy)) r++; tft.fillRect(X + (QUIET + dx) * PX, Y + (QUIET + dy) * PX, (r - dx) * PX, PX, BLACK); dx = r; } }
  char buf[40];
  textF(276, 72, F("Point a phone's"), WHITE, SMALL); textF(276, 94, F("camera at this."), WHITE, SMALL); textF(276, 116, F("The staff page opens"), WHITE, SMALL); textF(276, 138, F("with these changes."), WHITE, SMALL);
  if (total) { snprintf_P(buf, sizeof(buf), PSTR("Changes %d to %d of %d"), first + 1, first + lines, total); text(276, 178, buf, DIM, SMALL, 196); }
  else if (syncFrom() == 0) { textF(276, 178, F("No changes here: this"), DIM, SMALL); textF(276, 200, F("puts the website back to"), DIM, SMALL); textF(276, 222, tidyEpoch ? F("the last tidy-up too.") : F("the Nov 16 setup too."), DIM, SMALL); }
  else { textF(276, 178, F("Nothing new to send."), DIM, SMALL); textF(276, 200, F("The website has every"), DIM, SMALL); textF(276, 222, F("change made here."), DIM, SMALL); }
  if (total) { textF(276, 212, F("Then show the phone's"), ACCENT, SMALL); textF(276, 234, F("code to the scanner."), ACCENT, SMALL); }
  footer(syncPages > 1 ? F("Up / Down = next page     Back") : F("Back"));
}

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

// ============================== Scans and typing ==============================
void scannedKind(long kind) {
  loadKind(kind); if (foundAgain(nameCode(field[K_NAME]))) justFound = true;     // it was on an audit's not-found list: here it is
  if (mode == PUTAWAY) { listIsKit = false; addToPutAway(kind); }
  else if (mode == ITEM && itemWasScanned && kind != currentKind) { clearPutAway(); addToPutAway(currentKind); addToPutAway(kind); backDepth = 0; mode = PUTAWAY; }
  else { backDepth = 0; mode = HOME; openItem(kind, true); return; }
  rowCount = listCount; cursor = listCount - 1;
  draw();
}
// a shelf label, like LOC:AUD-3. With an item open it says where the item goes; otherwise it shows what is on that shelf
void scannedShelf(char* label) {
  char* dash = strrchr(label, '-');
  if (!dash) return;
  *dash = '\0';
  char unit[5]; copyText(unit, label + 4, sizeof(unit)); byte shelf = atoi(dash + 1);
  int u = findUnit(unit);
  bool movingThing = mode == ITEM || ((mode == MAP || mode == UNITVIEW) && stage == ST_TO && moveWhat == W_ITEM);
  if (movingThing) {                                                            // a thing is open: the label says where it goes (or checks it)
    if (u < 0 || (unitCount[u] && (shelf < 1 || shelf > unitCount[u]))) return;   // not a real place: ignore it, the move carries on
    if (mode == ITEM) { moveFromDepth = backDepth; moveWhat = W_ITEM; }
    stage = ST_TO; toNewBoard = false;
    moveToUnit = u; moveToShelf = unitCount[u] ? spaceLo(u, shelf) : 0; go(MOVEOK); draw();
    return;
  }
  strcpy(shelfUnit, unit); shelfNumber = u >= 0 && shelf >= 1 && shelf <= unitCount[u] ? spaceLo(u, shelf) : shelf;
  backDepth = 0; mode = HOME; stage = ST_FROM; go(SHELF); loadShelf();
  draw(); strip.clear(); addPlace(shelfUnit, shelfNumber, LIGHT_SHELF); strip.show();
}
// everything that arrives as text ends up here: a scan, a typed search, or a line from the laptop
void entered(char* textIn) {
  sleepTaps = 0;
  lastActivity = millis();
  wakeUp(false);
  while (*textIn == ' ') textIn++;
  if (!*textIn) return;
  if (strcasecmp_P(textIn, PSTR("CLEAR")) == 0) { clearPutAway(); homeCursor = 0; goHome(); return; }
  if (mode == PIN) return;                                                      // scans wait while the PIN is typed
  if (mode == ADDNEW) { addScanned(textIn); return; }
  if (mode == STICKER) { stickerScanned(textIn); return; }
  if (mode == CHECK) { checkScanned(textIn); return; }
  if (strncasecmp_P(textIn, PSTR("RL:KIT:"), 7) == 0) { kitCode(textIn + 7); return; }      // a kit from the website: lights only, no PIN
  if (strncasecmp_P(textIn, PSTR("RL:"), 3) == 0) {                            // a code made on the website's staff page
    queryLen = 0; query[0] = '\0'; live = false; livePending = false;   // a staff code ends any search that was being typed
    if (staffOK() || strncasecmp_P(textIn, PSTR("RL:GOT:"), 7) == 0) runCode(textIn);   // the website's answer needs no PIN: it moves nothing and shows nothing
    else { if (textIn != scanBuf) { copyText(scanBuf, textIn, BIG_CODE); scanLen = 0; scanDone = false; } pendingInScan = true; askPin(AFTER_CODE); }   // it waits in scanBuf
    return;
  }
  if (SHELF_LABELS && strncasecmp_P(textIn, PSTR("LOC:"), 4) == 0 && strrchr(textIn, '-')) { scannedShelf(textIn); return; }
  long kind = findCode(textIn);
  if (kind >= 0) { queryLen = 0; query[0] = '\0'; scannedKind(kind); return; }
  copyText(query, textIn, sizeof(query)); queryLen = 0; live = false; livePending = false;      // not a barcode: search for it
  if (mode == PUTAWAY) clearPutAway();
  openResults(); loadResults();
  if (rowCount == 1) { mode = HOME; backDepth = 0; openItem(row[0], false); return; }
  draw();
}
void liveSearch() {                              // show what matches the letters typed so far
  if (mode == PUTAWAY) clearPutAway();
  if (!live || mode != RESULTS) { openResults(); live = true; }   // (also when a search was left open and another screen is up now)
  loadResults();
  if (keyCount) { livePending = true; liveAt = millis(); return; }   // more letters arrived while it searched: wait for them, then search once
  cursor = 0; draw();
  if (keyCount) { livePending = true; liveAt = millis(); }           // (same, if they arrived while the list was being drawn)
}
void typed(byte c) {                            // one key from the keyboard
  sleepTaps = 0;
  lastActivity = millis();
  wakeUp(false);
  if (c == 0x7F) c = 0x08;                                       // some keyboards send DEL (0x7F) for the delete key: treat it as backspace
  if (c == 0x1B) { pressed(B_BACK); return; }                    // Esc works like the Back button
  if (mode == ADDNEW || mode == STICKER) { if (c == 0x0D || c == 0x0A) pressed(B_SELECT); else if (c == 0x08) pressed(B_BACK); return; }
  if (mode == RESETWORD) { if (isalpha(c)) resetLetter(toupper(c)); else if (c == 0x08) pressed(B_BACK); return; }
  if (mode == PIN) {                                             // the keyboard types the PIN
    if (c >= '0' && c <= '9') pinKey(c);
    else if (c == 0x08) pressed(B_BACK);
    return;
  }
  if (c == 0x0D || c == 0x0A) {
    if (queryLen == 0) { pressed(B_SELECT); return; }
    if (live && !livePending && mode == RESULTS && rowCount > 0) { openItem(row[cursor], false); return; }   // Enter opens the highlighted result (if the list is up to date)
    char sent[32]; strcpy(sent, query); entered(sent); return;
  }
  if (c == 0x08) { if (!queryLen) { if (live) back(); return; }               // nothing typed: nothing to delete
    query[--queryLen] = '\0'; if (!queryLen) { if (live) back(); else draw(); return; } liveAt = millis(); livePending = true; }
  else if (c >= 32 && c < 127) {                                 // a letter, digit or symbol
    if (queryLen >= sizeof(query) - 1) return;                   // the search box is full
    query[queryLen++] = c; query[queryLen] = '\0'; liveAt = millis(); livePending = true;
  }
  else { Serial.print(F("Unknown key 0x")); Serial.println(c, HEX); return; }     // so a key's code can be looked up in the Serial Monitor
  if (!keyCount) drawTyping();                                   // several keys waiting: draw the bar once, after the last
}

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
