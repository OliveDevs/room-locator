// 01 Settings and pins
// The version number, which pin does what, timings, colours and other fixed settings.
// If you only want to change a setting, this is the tab.

// ============================== Settings and pins ==============================
const char VERSION[] PROGMEM = "5.53";
const int LED_PIN = A13;                       // data wire of the light chain (through the 330 ohm resistor)
const int NUM_LEDS = 81;
const byte LED_BRIGHTNESS = 50;                // out of 255. Keeps the power supply cool
const int SD_CS_PIN = 53;                      // the card slot on the back of the screen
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
