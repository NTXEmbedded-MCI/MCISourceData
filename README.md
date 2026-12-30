# FloBoy HMI 0.41.2 (all Svelte)

A new, lighter FloBoy HMI written entirely in Svelte, with none of the Prototype 1 code.
`npm run build` makes one self-contained file, `dist/index.html` (about 450 KB), that runs offline.

## What is in this version
**Setup wizard, part 1 (src/lib/wizard).** Factory builds the station on the page's own screens.
A new panel opens blank: Home shows the dashed Add Group card and "Start from a station" (Pressure Station,
Demo Station, Import From USB). Add Group asks what the Group does (hold a pressure, hold a level, run on
a signal) and makes only the Group, its goal, its signals and its safeties; the Goal row under Edit changes
it later. Add Class offers recipes (prefilled Devices and signals) or Blank; Add Device copies the last Device in its Class; Delete Group, Delete Class and
Delete Device are under Edit. All of these need Factory and every Group in Off, as the design document
asks. Setup Files has Factory Reset. What is built is kept in the browser's storage on the board, so it
survives a restart (passcodes and Display choices are not kept yet). Open the page with `?demo` on the
address to start on the Demo station (Cedar Bend) instead of blank; the tests do this.
`npm run build:nowizard` builds the page without the wizard into `dist-nowizard/` (it swaps the folder
for src/lib/wizard-off.ts): that page always shows the sample station and saves nothing.
**Setup wizard, part 2: the places the guide will point at.** About has the customer, purpose and the
unit's numbers (sales order, serial, station and control panel product numbers). Network has the cloud broker
with Test Connection. Under Edit, each instrument row on a Group, Class or Device page says where the signal
is wired and opens its set-up (name, terminal, unit, range, Test); Add Instrument and remove are there too
(src/lib/data/signals.ts). I/O Mapping lists every signal's terminal and counts the unassigned ones. A pump's
Device page has its Rating (HP, gpm, expected rise), a pump Class has the delay between pumps when stopping,
and Line Fill is an add-on in Add Class. Passcodes and Display choices are now kept across a restart too.
**Setup wizard, part 3: the tour, and Incomplete.** Two separate things. The station checks itself
(src/lib/wizard/ready.ts): a Group that has no pump Class, a Class with no Devices, or a required signal with
no terminal (the reading it holds, a Device's command or confirmation) is Incomplete. It says so on its card
on Home and lists what it is missing on its own page, each with a button to where it is put right, and it
cannot leave Off until nothing is missing. There is no Done to press. The tour only teaches
(tour.svelte.ts and Guide.svelte): it is offered once, the first time Factory signs in on a panel that is
not set up, and afterwards lives in Settings › Utilities › Setup Tour, which also lists each Group's state
and what else is worth doing. A violet banner on Home (Factory only) shows while anything is unfinished.
Running, the tour lights one section (violet edge) and puts the rest behind a dark overlay, with a violet
bar floating at the bottom: Back, Next and Close. The tour is driven from that bar; where a stop waits for
something, the bar has the button for it (Add Group, Edit). Touching anything else pauses the tour: the
dark lifts, the page works as always, and the bar offers Continue Tour. Left paused for 5 minutes
(PAUSE_MINUTES), the bar goes by itself. It uses the first Group, its first pump Class and that Class's first Device as
the example, so it is about 16 stops however big the station is. With no Groups it waits at Add Group; on
the first Group's page it lights Edit and waits for the tap. **Start Up** (commission.svelte.ts and StartUp.svelte) is the one deliberate finish: until it has been run once, no Group
leaves Off. Once every Group is complete the Home banner reads "Ready to Start Up"; the same button is on
the Setup Tour page. Arriving on Home ready, Factory is also asked once per sign-in in a centered pop-up (Start Up / Not Yet). It needs every Group in Off, then: runs five checks one after another (every Group
complete; controller and I/O board answer; readings and contacts received; cloud reached, skipped when no
broker is set; safeties on), walks each output that has not been proved (Switch On for 2 s, then Pass or
Fail; Skip and Skip All are recorded as skipped), lists what is worth knowing, asks which Groups to put in
Auto, and writes the commissioning record (who, when, software version, serial, sales order, checks,
outputs, Groups put in Auto) to Event History and the Setup Tour page. It is saved with the station. The
Demo station arrives commissioned; a blank panel, a factory reset and a station started from a file do not.
SIMULATED HERE: the board, readings and cloud checks always pass (the readings check does fail on a signal
whose quality is not ok) and an output's test switches nothing on. Each check is one function in CHECKS
returning { ok, detail } for the controller to answer. The Pressure Station recipe now wires its signals to
the next free terminals in order and lands on Home, complete and in Off, so Start Up is offered at once.
The keyboard and keypad fields have a clear button at their right-hand end. A recipe's "how many" question marks the tapped number and has a Next button (prompt.choose with `confirm`); the banner is green while it offers Start Up. **0.41: six steps, endpoints and completion tokens.** The steps are now Build, Endpoints, Connect, Complete, Protect,
Sign Off (STEPS in containers.svelte.ts; read "five" below as six, with Endpoints second). ENDPOINTS follows
Revision 4.1: an endpoint is anything the controller talks to, declared once (station.endpoints; Endpoint in
types.ts). The I/O Control Board is already listed with its 16/8/8/2 ports; Add Endpoint asks what it is and its
protocol (PROTOCOLS), then its access location, make, model and version, and its ports as a row per kind
(digital in, digital out, analog in, analog out, pulse). Next is held while an endpoint has no access location.
A port is "DI-1" on the board and "E2:DI-1" elsewhere. CONNECT is general: choose the endpoint, then the kind
of port. On the right is a list of what is still needed (needed()), one line per reference; tapping a line
offers only the free ports that could carry it (freePorts), so the error is a list to work from. Group
references carry a few words of explanation (Booster ready, Enable source). COMPLETION TOKENS: finishing a step
forwards records who and when (build.done), saved at once (hooks.save); after a power cut "Setup is not
finished" lists each step as Done, In progress or To do, and Continue Setup resumes. Wording: Load
Configuration File and Save Configuration File (was Use Recipe / Save as Recipe); "Configure <group>" (was
Start a Group); "Hold a setpoint" (was Hold a reading); a Group's details say its reading or signal is
connected in the next step. Endpoints are listed under Settings › I/O Mapping and travel in the configuration
file. 0.41.1: the button on a Group's first stop says only Configure; wherever Next is held (a Group's goal, an endpoint's access location, what Connect still needs, the sign-off name and company) the main button becomes the action that is needed (must in BuildPanel.svelte) and the message says why. 0.41.2: on the keyboard Clear is at the left end of the bottom row and Save is the widest key at the right, with a gap before it; Start Over is a small link in the top right corner of the Step 1 pop-up, away from Next. NOT YET BUILT: a device profile's list of named data points for an endpoint (ports are numbered by kind).

**Forced setup in five steps (0.40; containers.svelte.ts, connect.ts, BuildPanel.svelte, StepArt.svelte).** This
replaces the description below wherever they differ. Each step opens with a pop-up: its number, a picture,
its name and what it does (STEPS). 1 BUILD: Groups, each Group's Classes, each Class's Devices with a type
(Pump, On/Off Valve, Modulating Valve, Filter), and each Group's add-ons; no instruments. 2 CONNECT: the
I/O Control Board as Revision 4.1 describes it, one endpoint with 16 DI, 8 DO, 8 AI and 2 AO. Tap a point,
choose the container it serves, then which of that container's named references it fills (relabelled by
device type, as the document's table does), then its name; an analog input asks its unit, and a Group's
process variable asks the setpoint, which sets the Group's goal. Next is held until every Device has an
output and a feedback and every Group a process variable or an on/off signal (needs()). 3 COMPLETE: each
Group's, Class's and Device's settings, in the pop-up. 4 PROTECT: the Safeties, Lockouts and Network pages
themselves, with the menu and top bar held and a bar along the bottom. 5 SIGN OFF: the station's details,
then name, company and date (system.installer, shown in About as Set Up By), then Setup Complete with Save
as Recipe. While setup is pending the screensaver is off, and anyone who is not Factory sees "Setup is not
finished" with Continue Setup, which resumes where it stopped. 0.40.1: the walk-through is now a five-stop tour of the menu (tour.svelte.ts), offered to the Operator on Home until
walked through once, kept in Settings › Utilities › Walk-Through for anyone signed in, and coloured blue-violet
(#4338CA bar, #E0E7FF banner); Factory is no longer offered it. 0.40.2: a class card's top edge takes its Group's colour; add-ons in Step 1 are the same pop-up as the counts, a Yes/No question each (ADDONS, setAddOn), with a number only for filters once the answer is yes. 0.40.3: after a Group's add-ons, Step 1 shows the Group's own page with its details lit (details:n): what it is for, and the kind of goal only, Hold a reading or Run on a signal (Group.goalWant). Connect then offers and requires exactly that kind. NOT YET BUILT: endpoints other than the board;
Line Fill during setup (it needs the goal, so it is added afterwards).

**Forced setup (0.39, containers.svelte.ts and BuildPanel.svelte).** A panel that has never been set up shows a
card in the middle of Home: Sign In as Factory, and a number to call (FACTORY_PHONE in containers.svelte.ts is
a PLACEHOLDER). Factory then gets Begin Setup: Start Setup, Use Recipe (a station file from USB) or Demo
Station. Start Setup holds Factory in a pop-up until every container exists, as names only, depth-first:
Total Groups and their names; then for each Group, Total Classes; for each Class, Total Devices; for each
Device a checklist of instruments (DEVICE_SIGNALS, plus Add another; each device starts with none ticked); then the Group's own instruments (GROUP_SIGNALS); then Home, where the finished Group shows
Complete and the next is outlined. The page behind fills in as the numbers change (Classes show as cards
while this runs) and cannot be touched. Back goes one step; Start Over asks once and clears everything;
changing a number deletes without asking. It is saved, so an interrupted setup carries on. Nothing else is
set: a Group made this way has no goal (goalPending) and says "Its goal is not chosen" until one is picked
with Edit, which uses a ticked reading in the right unit and makes no second one. Add Group and Add Class by
hand now ask only for a name; the Pressure Station and the PM/Jockey/Main class recipes are no longer offered.
The walk-through is no longer offered by itself. Every text and number entry is now full screen (Prompt.svelte,
.box.full): 40 px text, large keys, Save as a key. 0.39.1: the keyboard and keypad sit in their own container (980 by 564 at most), not the whole screen; each device's checklist starts empty; pump Classes are always cards in columns on the Group page (tap one to open it; the quick view of its devices is gone); the buttons beside what a Group is missing act directly (Choose Goal opens the list). 0.39.2: for Factory, a dashed Add Class card stands beside the class cards and a dashed Add Device card beside the device cards (slim once a class has more than two devices), as Add Group does on Home; the Add Class and Add Device bars under Edit are gone. 0.39.3: Classes and Devices sit in the same swiping row as Groups (CardRow.svelte, which GroupCarousel now wraps): three showing, arrows and a count when there are more, and a card that is added scrolls into view. The dashed Add Device card is full size again. 0.39.4: every level can have instruments: after a Class's Devices the setup asks for the Class's own (CLASS_SIGNALS, a guess at the usual ones). STILL TO COME: endpoints and Instrument Mapping, the forced
steps after the containers (safeties, lockouts, add-ons, Wi-Fi, station details), Review and Save as Recipe.
After the first test on the 7-inch panel (0.38): the tour is called the walk-through; its bar text is 18/15 px; the
Passcodes step opens the passcode pop-up itself; the Edit step turns Edit on itself; the Classes and Devices
steps put Add Class / Add Device in the bar beside Next while there is none, and carry on at what was added
(carryOn(id) in tour.svelte.ts). A text field opens empty with its old value in grey (Save keeps it, tapping
it brings it in to change), and the keyboard has a Clear key. Signed out on a blank panel, Home has a Sign In
to Set Up button. Start Up's proof has On and Off buttons, then Pass or Fail. Add Class offers pump Classes only: Filters,
Fertigation and Line Fill are add-ons with their own dashed slots under Add Class on the Group page.
Signal proof and sign-off come next.

Home (Home › Group › Class › Device, with add-ons; there is no separate Groups page), Alarms, Analytics (dashboard, Trends, Event History,
Pump Runtime Records, I/O Diagnostics) and every Settings, System and Utilities page.
Sign In as Operator or Factory (both passcodes start as 0000; see src/lib/stores/session.svelte.ts).
Pages show or hide by who is signed in (the SEE table in src/lib/data/menu.ts).
Each Class either replaces the one before it (hand-off, after the hand-off delay) or adds to it; this is
set per Class with Edit on the Class page. Each Group with a goal has PID settings under Edit (Factory). Pumps inside a Class add up. A lockout (including a schedule) holds a Group off.
A soft fault retries; 3 in 60 min (settable) becomes a hard fault. Acknowledge only marks an alarm as
seen; Reset is separate, on screen or by the panel switch (Alarms › Station Safeties, Fault rules).
Operator can acknowledge and reset alarms, change a group's mode or setpoint, start and end Line Fill (from a standstill),
bypass a safety for 30 min, mark a service as done and load the customer's logo (Settings › Display).
Factory can also run a device by hand (group in Manual), force a command
signal for 15 min (I/O Diagnostics), open and change a safety, change
values in Settings with the pencil, and press Edit on a Group, Class or Device page to change its
set-up there (src/lib/data/setup.ts).
Display (Settings › Display) is open to everyone: screensaver time, brightness, units and language.
The screensaver comes on after the idle time and signs the person out.
Logic Blocks (Settings › Logic Blocks, Factory): digital logic. Each block is a single IF with a single
output (up to 6 inputs, ALL or ANY) and no ELSE. The output is on while the IF is true. Blocks chain: a block's
result can be an input to another block, so only the last one drives an output. Two enabled blocks on one
output is flagged as a conflict. No fixed number of blocks, each with
Hand/Off/Auto and an on/off switch; add and delete (src/lib/data/blocks.ts). A block works out its
result but does not yet move the sample equipment.
Lockouts (Alarms › Lockouts, open to everyone; the top bar's lockout reminder opens it): every lockout on
the station, those engaged first. Factory can add (up to 6 on a group), switch on or off, delete, and open
one to set its source (a time range, or an instrument, which is also how a SCADA command arrives), and
below that either the weekly schedule or the instrument, its condition, threshold and deadband; then
on and off delays, minimum time, action (hold off, limit pumps, limit speed, override the setpoint, notify
only) and weekly schedule (two windows a day). Lockouts engage and release by themselves each second
(src/lib/data/lockouts.ts); a group that becomes held off stops its pumps and restarts them on release.
A group whose last class runs at maximum without meeting its goal for a set time (10 min, settable with
Edit on the group) raises the warning "Goal Not Met at Maximum"; it clears by itself.
Each Group page has a Flow section: a resettable total (Reset Total, Factory with Edit), a lifetime total and hours.
Connected in the top bar opens a pop-up of what the panel is talking to. Trends can draw flow, pumps running
and VFD speed over the reading, and zoom. Event History filters by kind and by Group or Device. A blue
winterization reminder shows before a yearly date set in Alarms › Maintenance Alarm Setup.
Utilities have working buttons: Restart Screen (Operator), and on Setup Files Back Up
Now, Restore Last Backup, Export to USB and Import from USB (src/lib/data/config.ts; a browser saves and
opens a file where the panel would use the USB stick). Network asks for a Wi-Fi network and password
when Wi-Fi is chosen. Operator can start a filter flush with Flush Now on the Filters page.
Date and time (time zone, date format, 12- or 24-hour) are set on Settings › System › About and used by
the top bar, the screensaver and Event History. Event History and the monthly flow report export as CSV
for someone signed in. Operator can run a vacuum re-prime from its group page. A fertigation add-on
says which logic block controls it.
Passcodes are changed from the Sign Out pop-up (your own; Factory can also reset the Operator's).
Settings › System › About has Check for Update beside the version, then Update Now (simulated).
Station Safeties: Factory can open a safety to change its limit, delay, response and restarts, switch
one on or off (except one that may never be bypassed), and add or delete up to 4 user-defined safeties
(src/lib/data/safeties.ts). On a Group, Class or Device page Factory sees what the customer sees until
Edit is tapped; the controls and set-up show while editing.
Factory has Add Group (Home), Add Class and Add Device (with Edit), which lead to the setup wizard; the
wizard is not built yet. Line Fill is hidden from someone signed out. Filters show as numbered rows.
The app fills whatever screen it is on. When the page area is under 500 px wide (a phone, or a narrow
window), cards stack, the carousel arrows go, rows wrap, the menu becomes icons and opens over the page
(the narrow rules are at the end of src/styles/theme.css).
All values are sample data; actions change the sample station (src/lib/data/actions.ts) and nothing is
saved when the page reloads.
Not yet: the setup wizard (adding or removing groups, classes, devices and signals), setup files,
translations, keeping the logo after a restart, and backlight control (needs the HMI's own brightness interface).

## Commands
    npm run build      build dist/index.html
    npm run dev        live preview while editing
    npm run check      type check
    npm test           unit tests (tests/unit)
    npm run test:e2e   on-screen tests (tests/e2e)

## Where things are
    src/lib/data/types.ts      the station model: Station, Group, Class, Device, Instrument
    src/lib/data/station.svelte.ts   the sample station (replace with live data later)
    src/lib/data/actions.ts    what a signed-in person can do
    src/lib/data/analytics.ts  the Analytics dashboard, trends and report pages
    src/lib/data/logic.ts      what the screens say (status words, goal sentence, reasons)
    src/lib/data/menu.ts       the menu; the groups under Home are built from the station
    src/lib/data/blocks.ts     Logic Blocks: what a block says and decides, and the changes to it
    src/lib/data/setup.ts      the set-up shown by Edit on a Group, Class or Device page
    src/lib/data/settings.ts   the content of every Settings page
    src/lib/stores             where you are (nav), who is signed in (session), Event History (events),
                               pop-ups (prompt), display options (display), the clock, settings edits and forced signals (edits)
    src/lib/components         reusable pieces (Header, Sidebar, GroupCard, PumpIcon, GoalBar, SignIn, ...)
    src/lib/screens            one file per screen
    src/styles/theme.css       colours and shared layout from the Interface Standards Guide

To add a Settings page: add an entry in settings.ts and a line in menu.ts.
Speed rules for the HMI: build only the current screen, keep element counts small,
no hover or pressed looks, no transitions, no shadows.
