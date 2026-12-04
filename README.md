# FloBoy HMI 0.27 (all Svelte)

A new, lighter FloBoy HMI written entirely in Svelte, with none of the Prototype 1 code.
`npm run build` makes one self-contained file, `dist/index.html` (about 350 KB), that runs offline.

## What is in this version
Home (Home › Group › Class › Device, with add-ons; there is no separate Groups page), Alarms, Analytics (dashboard, Trends, Event History,
Pump Runtime Records, I/O Diagnostics) and every Settings, System and Utilities page.
Sign In as Operator or Factory (both passcodes start as 0000; see src/lib/stores/session.svelte.ts).
Pages show or hide by who is signed in (the SEE table in src/lib/data/menu.ts).
Classes swap: one Class works at a time, goes to maximum, then hands over to the next after the
stabilisation time. Pumps inside a Class add up. A lockout (including a schedule) holds a Group off.
A soft fault retries; 3 in 60 min (settable) becomes a hard fault. Acknowledge only marks an alarm as
seen; Reset is separate, on screen or by the panel switch (Alarms › Station Safeties, Fault rules).
Operator can acknowledge and reset alarms, change a group's mode or setpoint, mark a service as done
and load the customer's logo (Settings › Display).
Factory can also run a device by hand (group in Manual), bypass a safety for 30 min, force a command
signal for 15 min (I/O Diagnostics), start Line Fill (a temporary goal), change
values in Settings with the pencil, and press Edit on a Group, Class or Device page to change its
set-up there (src/lib/data/setup.ts).
Display (Settings › Display) is open to everyone: screensaver time, brightness, units and language.
The screensaver comes on after the idle time and signs the person out.
Logic Blocks (Settings › Logic Blocks, Factory): digital logic. Each block is a single IF with a single
output (up to 6 inputs, ALL or ANY) and no ELSE. Blocks on the same output stack: they are checked in the
order listed and the first true one decides; with none true the output is off. Up to 4 blocks, each with
Hand/Off/Auto and an on/off switch; add, move and delete (src/lib/data/blocks.ts). A block works out its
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
Utilities have working buttons: Restart Screen (Operator), Reset Flow Totals, and on Setup Files Back Up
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
