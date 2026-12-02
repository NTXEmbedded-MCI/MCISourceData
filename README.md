# FloBoy HMI 0.18 (all Svelte)

A new, lighter FloBoy HMI written entirely in Svelte, with none of the Prototype 1 code.
`npm run build` makes one self-contained file, `dist/index.html` (about 350 KB), that runs offline.

## What is in this version
Home (Home › Group › Class › Device, with add-ons; there is no separate Groups page), Alarms, Analytics (dashboard, Trends, Event History,
Pump Runtime Records, I/O Diagnostics) and every Settings, System and Utilities page.
Sign In as Operator or Factory (demo passcode 0000 for both; see src/lib/stores/session.svelte.ts).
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
Logic Blocks (Settings › Logic Blocks, Factory): up to 4 blocks, each with up to 6 branches of up to 6
inputs (if, else if, otherwise), ALL or ANY per branch, Hand/Off/Auto, an on/off switch, add, move and
delete, and the rule read back as sentences (src/lib/data/blocks.ts). A block works out its result
but does not yet move the sample equipment.
Lockouts (Alarms › Lockouts, open to everyone; the top bar's lockout reminder opens it): every lockout on
the station, those holding a group off first. Factory can add (up to 6 on a group), change and delete.
A group whose last class runs at maximum without meeting its goal for a set time (10 min, settable with
Edit on the group) raises the warning "Goal Not Met at Maximum"; it clears by itself.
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
