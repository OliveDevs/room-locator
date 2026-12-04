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
 This code was written and edited with the assistance of generative AI: Claude (Anthropic),
 Claude Opus 5.5 from Oct 27 to Nov 15, 2026, then Claude Fable 5.2 through Dec 3, 2026.

 How the code was made: Gauri wrote the starting code, a lookup test on the LCD
 (LCDLookupTest.ino and LookupTable.h). We gave that to Claude and built the rest back and
 forth: we decided what the console should do and how each feature should work, Claude wrote
 the code for each change, and we tested every version on the real console, found what broke
 and brought it back to fix. The full chats are in our documentation folder.

 What we did:
 - Designed the system: an address for every spot in the real Lending office (Diana
   photographed the room for the actual shelf positions), which item lives on which shelf,
   QR codes for moving things, the lights, and the console with its scanner, keyboard and
   buttons.
 - Redesigned it after the Nov 9 critique: four navigation buttons, blink patterns so
   colorblind users don't rely on colour, laser-cut units and console.
 - Built and wired the hardware, including soldering the 81-LED chain and base. Gauri
   modelled the room in Fusion 360 and laser-cut the units and console.
 - Installed the console in Lending and tested it there. Slow typing, a stuttering screen
   and desk-storage lights that would not light were all found that way and fixed.
 - Asked for every feature and change, and decided how each one should work.

 The dog on the screen is Loki, Diana's dog. His pictures were made with ChatGPT's image
 tool; tools/mkdog.py, which Claude wrote, turns them into dog.h.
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

  _____

 Diana Caballero and Gauri Sharma
*/

// The code is split into tabs, in this order. Arduino puts them together in this order (this tab first,
// then the others by their numbers), and each tab only uses the tabs before it.
//   01_Settings_and_pins                           The version number, which pin does what, timings, colours and other fixed settings.
//   02_What_the_console_remembers                  The variables the console keeps while it runs: the screen it is on, the put-away list,
//   03_Drawing_helpers                             Small functions every screen uses: text, boxes, the title band, the category icons.
//   04_Loki                                        Loki on the screen: drawing his pictures from dog.h, walking, sitting, sleeping, waving,
//   05_Lights                                      Turning the 81 shelf lights on and off, and blinking the one picked on the screen.
//   06_SD_card_files                               Reading and writing the files on the SD card (the item list, the changes, the boards,
//   07_Lists_and_search                            Building the lists you scroll through (categories, types, items) and searching by name
//   08_Screens                                     Every screen the console draws: Home, lists, an item, the map, "Move it?", the PIN boxes,
//   09_Put_away_list_and_going_between_screens     The put-away list (several returned things lit at once) and moving from one screen to
//   10_Moving_things_and_shelves                   Moving one thing, a whole shelf, swapping shelves or units, and taking a board out or
//   11_Staff_PIN_and_phone_codes                   The staff PIN, the website pass, and the QR codes from the staff page on a phone
//   12_Stickers_shelf_checks_audits                Staff tools on the console: fixing an item's stickers, checking one shelf, auditing a
//   13_Recent_changes_undo_tidy_up                 Recent changes, Undo and Start over, the tidy-up that keeps the change list from filling
//   14_Buttons                                     What Up, Down, Select and Back do on each screen.
//   15_Scans_and_typing                            What happens when something is scanned or typed: a search, a barcode, or a staff code.
//   16_Reading_the_inputs                          Reading the four buttons, the keyboard, the scanner and the laptop (Serial Monitor),
//   17_Setup_and_loop                              setup() starts everything when the console turns on; loop() runs over and over and
//   dog.h                                          Loki's pictures (made by tools/mkdog.py)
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

// Types that functions in several tabs take or give back. They sit here, before the tabs, because the
// Arduino builder adds its list of functions at the start of the first tab, and that list needs them.
enum Button { B_UP, B_DOWN, B_SELECT, B_BACK, BUTTON_COUNT };
struct Change { char type; byte a[6]; };        // one line of MOVES.TSV kept in memory: type 'I' (a thing), 'S' or 'X' (see the top)
enum Font { SMALL, BOLD, TITLE, HUGE_FONT };

