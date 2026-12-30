/* What each Settings, System and Utilities page shows. Every page is a list of sections; a section is
   either label/value rows or a small table. One screen (SettingsScreen.svelte) draws them all, so adding
   a page is adding an entry here.

   The set-up of a Group, Class or Device is not here: it is changed on its own page (src/lib/data/setup.ts).

   Editing: someone with the page's role sees a pencil beside every value they may change. Nothing can be
   added or removed here (the setup wizard does that); values can be changed.
     live     a reading or a state, never editable
     set      writes the value to the station, so every other screen follows
     options  pick from a list instead of typing
     number   type a number on the keypad, within a range
   A value with none of these is typed on the keyboard and kept by the screen (edits store).
   Values are sample values until the controller is connected. */
import { station } from './station.svelte'
import { fmt, goalSentence, instrumentValue, sequenceWords, usedBy } from './logic'
import { checkForUpdate, installUpdate, restartScreen, testCloud } from './actions'
import { backUp, changesSince, restore } from './config'
import { cameFrom, factoryReset, structureBlocked, tourPage, WIZARD, portsSay, stationEndpoints } from '../wizard'
import { clock } from '../stores/clock.svelte'
import { system, WIFI_FOUND } from '../stores/system.svelte'
import { DATE_FORMATS, display, showDate, showTime, TIME_FORMATS, TIME_ZONES } from '../stores/display.svelte'

export interface Meta {
  live?: boolean
  set?: (value: string) => unknown
  options?: string[]
  number?: { value: number; unit: string; min: number; max: number }
  /** A password: typed from empty, shown as dots, and never written to Event History */
  secret?: boolean
  /** A button beside the value, for an action that belongs with it (Check for Update). Shown to whoever may press it. */
  button?: { id: string; label: string; needs: 'Operator' | 'Factory'; disabled?: boolean; confirm?: { title: string; text: string; yes: string }; run: () => void }
}
export type Row = [label: string, value: string, meta?: Meta]
export interface Section {
  title: string
  note?: string
  rows?: Row[]
  columns?: string[]
  table?: string[][]
  /** Columns that are readings or identities, never editable. Left out: the whole table is fixed. */
  editable?: string[]
  /** Writes a table cell to the station. Without it, the screen keeps the change. */
  setCell?: (row: number, column: string, value: string) => void
  /** Pick-lists for columns */
  choices?: Record<string, string[]>
}
/** Who may change what is on the page. Everyone: the page only reports. */
/** A button under a page: what it does, who may press it, why it cannot be pressed now, and what to ask first.
    kind: the screen itself saves or opens a file. */
export interface PageAction { id: string; label: string; needs: 'Operator' | 'Factory'; why: string | null; danger?: boolean
  confirm?: { title: string; text: string; yes: string }; run?: () => void; kind?: 'export' | 'import'
  /** For an export other than the configuration: the file to save */
  file?: () => { name: string; text: string; type: string } }
export interface SettingsPage { slug: string; role: 'Everyone' | 'Operator' | 'Factory'; sections: Section[]; actions?: PageAction[] }

const UPDATE_SAYS = {
  unchecked: () => 'Not checked yet',
  checking: () => 'Checking…',
  current: () => `Up to date · checked ${since(system.update.checked ?? 0, clock.now).toLowerCase()}`,
  available: () => `Version ${system.update.version} is available`,
  installing: () => 'Installing…',
}
/** Check for Update, or Update Now once one has been found (like a phone) */
function updateButton(): NonNullable<Meta['button']> {
  const u = system.update
  if (u.state === 'available') return { id: 'updateNow', label: 'Update Now', needs: 'Factory',
    confirm: { title: `Update to version ${u.version}?`, text: 'The screen restarts on the new version and you are signed out. The pumps keep running. Back up the configuration first if it has changed.', yes: 'Update' }, run: () => installUpdate() }
  return { id: 'checkUpdate', label: u.state === 'checking' ? 'Checking…' : 'Check for Update', needs: 'Factory', disabled: u.state === 'checking', run: () => checkForUpdate() }
}
/** Each Group's flow: a total that can be reset and a lifetime total that never can, with the hours behind it */
export const flowCounters = (): Pick<Section, 'columns' | 'table'> => ({ columns: ['Group', 'Resettable total', 'Since', 'By', 'Lifetime total', 'Hours'],
  table: station.groups.filter((g) => g.flowTotals).map((g) => { const f = g.flowTotals!
    return [g.name, `${fmt(f.resettable)} gal`, f.since, f.by, `${fmt(f.total)} gal`, `${fmt(f.hours)} h`] }) })
/** What the panel is talking to, for the pop-up behind the connection light in the top bar */
export const cloudSays = () => (!system.cloud.broker ? 'Not set up' : system.cloud.tested ? `Reached · last tested ${system.cloud.tested}` : 'Not tested yet')
export const links = () => [['Cloud', !system.cloud.broker ? 'Not set up' : system.cloud.tested ? 'Up' : 'Not tested', system.cloud.broker && system.cloud.tested ? '2 s ago' : ''], ['Mail', 'Up', 'Today 6:00 AM'], ['Irrigation controller', 'Up', '4 s ago'], ['Waiting to send', 'Nothing', '']]
/** "6 days ago", "2 h ago", "Just now" */
export function since(from: number, now: number): string {
  const m = Math.floor((now - from) / 60_000)
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} ${m < 2880 ? 'day' : 'days'} ago`
}

const KIND = { reading: 'Reading in', contact: 'Contact in', command: 'Command out' }
/** Shown where nothing has been entered yet */
export const BLANK = 'Not set'
const unitRow = (label: string, key: keyof typeof system.unit): Row => [label, system.unit[key] || BLANK, { set: (v) => (system.unit[key] = v === BLANK ? '' : v) }]
const live: Meta = { live: true }
const YESNO = ['Yes', 'No']
const devicesOf = () => station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices))

const pages: Record<string, () => Omit<SettingsPage, 'slug'>> = {  // (network and the utilities follow the reading pages)
  'io-mapping': () => ({ role: 'Factory', sections: [
    {
    title: 'Signals', note: (() => { const n = Object.values(station.instruments).filter((i) => !i.terminal).length
      return `Every signal is defined once and picked by name everywhere else. Its wiring is set where it is used: Edit on its group, class or device page.${n ? ` ${n} not assigned yet.` : ''}` })(),
    columns: ['ID', 'Name', 'Kind', 'Wired to', 'Live value', 'Used by'], editable: ['Name'],
    table: Object.values(station.instruments).map((i) => [i.id, i.name, KIND[i.kind], i.terminal ?? 'Not assigned', instrumentValue(i), usedBy(station, i.id).join(', ') || 'Not used']),
    setCell: (row, _c, v) => (Object.values(station.instruments)[row].name = v),
  },
    // What the controller talks to. Each signal above is one port of one of these.
    ...(stationEndpoints().length ? [{ title: 'Endpoints', rows: stationEndpoints().map((e): Row => [e.name, `${e.protocol} · ${e.address || 'No access location'} · ${portsSay(e as never)}`, live]) }] : []),
  ] }),

  // A summary only: each add-on is changed on its own group's page (Edit, as Factory)
  email: () => ({ role: 'Factory', sections: [
    { title: 'Recipients', columns: ['Name', 'Address', 'Receives'], editable: ['Name', 'Address', 'Receives'], table: [['J. Alvarez', 'j.alvarez@cedarbend.example', 'Alarms, service due'], ['M. Chen', 'm.chen@cedarbend.example', 'Alarms, warnings, daily summary']] },
    { title: 'Reports', note: 'The monthly flow report itself is under Analytics › Pump Runtime Records.', rows: [['End-of-month flow report is sent to', 'M. Chen']] },
    { title: 'Links', rows: [['Mail server', 'Reachable · last sent today 6:00 AM', live], ['Cloud broker', 'Reachable', live]] },
  ] }),

  controller: () => ({ role: 'Factory', sections: [
    { title: 'Connection', rows: [['Talking to', 'Irrigation controller, contact input', { options: ['Irrigation controller, contact input', 'Irrigation controller, network link', 'Nothing'] }], ['Link', 'Up', live], ['Last message', '4 s ago', live]] },
    { title: 'Request', rows: [['Controller is asking for', 'Water', live], ['The station is', 'Running Irrigation', live]] },
    { title: 'Fallback', rows: [['If the link drops', 'Keep holding pressure and raise an alarm', { options: ['Keep holding pressure and raise an alarm', 'Shut down and raise an alarm'] }]] },
  ] }),

  about: () => ({ role: 'Factory', sections: [
    { title: 'Site', rows: [['Station', station.name, { set: (v) => (station.name = v) }], ['Site', station.site || BLANK, { set: (v) => (station.site = v) }], unitRow('Customer', 'customer'), unitRow('Purpose', 'purpose')] },
    { title: 'Unit', note: 'These numbers belong to this one panel. They are not copied when another station is started from its file.',
      rows: [unitRow('Sales order no.', 'salesOrder'), unitRow('Serial no.', 'serial'), unitRow('Station product no.', 'stationNo'), unitRow('Control panel product no.', 'panelNo')] },
    ...(system.installer.name ? [{ title: 'Set Up By', rows: [['Name', system.installer.name, live], ['Company', system.installer.company, live], ['Date', system.installer.date, live]] as Row[] }] : []),
    { title: 'Time', note: 'How the time is shown in the top bar, on the screensaver and in Event History.', rows: [
      ['Time zone', display.timeZone, { options: Object.keys(TIME_ZONES), set: (v) => (display.timeZone = v) }],
      ['Date format', display.dateFormat, { options: [...DATE_FORMATS], set: (v) => (display.dateFormat = v as typeof display.dateFormat) }],
      ['Time format', display.timeFormat, { options: [...TIME_FORMATS], set: (v) => (display.timeFormat = v as typeof display.timeFormat) }],
      ['Now', `${showDate(clock.now)} · ${showTime(clock.now)}`, live],
      ['Clock is set', 'By the network, automatically', live],
    ] },
    { title: 'Software', rows: [
      ['Screen', `FloBoy HMI ${system.version}`, { live: true, button: updateButton() }],
      ['Update', UPDATE_SAYS[system.update.state](), live],
      ['Controller', '—', live], ['Match', 'Not connected to a controller (sample data)', live]] },
    { title: 'Sequence', note: 'Written from the configuration.',
      rows: station.groups.map((g) => [g.name, `${goalSentence(g)}. ${g.classes.filter((c) => c.kind === 'pump').length ? sequenceWords(g) : ''}.`, live] as Row) },
    { title: 'Access', columns: ['Role', 'Can'], table: [['Signed out', 'See the station and change Display options; change nothing else'], ['Operator', 'Everything needed on site: acknowledge alarms, change a group\'s mode or setpoint, start and end Line Fill, bypass a safety, mark a service as done'], ['Factory', 'Everything, including manual control, forcing a signal, opening a safety, and changing set-up values with Edit on a group, class or device page']] },
  ] }),

  documents: () => ({ role: 'Everyone', sections: [
    { title: 'Documents', columns: ['Document', 'Updated', 'Held'], table: [['Operator manual', 'Mar 2026', 'On the panel'], ['Wiring drawings', 'Feb 2026', 'On the panel'], ['Pump curves', 'Feb 2026', 'Needs the cloud link']] },
  ] }),

  network: () => {
    const n = system.network, wifi = n.connection === 'Wi-Fi'
    const c = system.cloud
    return { role: 'Factory', sections: [
      { title: 'Network', rows: [
        ['Connection', n.connection, { options: ['Ethernet', 'Wi-Fi', 'Cell modem only'], set: (v) => (n.connection = v) }],
        ...(n.connection === 'Cell modem only' ? [] : [
          ['Address', n.address === 'Automatic' ? 'Automatic (from the router)' : n.address, { options: ['Automatic', 'Fixed: 192.168.10.24'], set: (v: string) => (n.address = v === 'Automatic' ? v : v.replace('Fixed: ', '')) }] as Row]),
        ['Cell modem', 'Connected', live],
      ] },
      ...(wifi ? [{ title: 'Wi-Fi', note: 'Choose the network this panel joins and type its password. The password is never shown again.', rows: [
        ['Network', n.ssid || 'Not chosen', { options: [...WIFI_FOUND, ...(n.ssid && !WIFI_FOUND.includes(n.ssid) ? [n.ssid] : [])], set: (v: string) => { n.ssid = v; n.password = '' } }],
        ['Hidden network: type its name', WIFI_FOUND.includes(n.ssid) || !n.ssid ? '—' : n.ssid, { set: (v: string) => { n.ssid = v; n.password = '' } }],
        ['Password', n.password ? '•'.repeat(8) : 'Not entered', { secret: true, set: (v: string) => (n.password = v) }],
        ['Security', 'WPA2 / WPA3', live],
        ['Status', !n.ssid ? 'Choose a network' : !n.password ? 'Enter the password to join' : n.password.length < 8 ? 'Not joined: a Wi-Fi password has at least 8 characters' : `Joined ${n.ssid}`, live],
        ['Signal', n.ssid && n.password.length >= 8 ? 'Good' : '—', live],
      ] as Row[] }] : []),
      { title: 'Cloud', note: 'Where this panel publishes what the station is doing. The station runs its pumps without it.', rows: [
        ['Broker address', c.broker || BLANK, { set: (v: string) => { c.broker = v === BLANK ? '' : v; c.tested = '' } }],
        ['Port', String(c.port), { number: { value: c.port, unit: '', min: 1, max: 65535 }, set: (v: string) => { c.port = Math.round(Number(v)); c.tested = '' } }],
        ['Security', c.tls ? 'TLS' : 'None', { options: ['TLS', 'None'], set: (v: string) => { c.tls = v === 'TLS'; c.tested = '' } }],
        ['Cloud link', cloudSays(), live],
      ] as Row[] },
    ], actions: [{ id: 'testCloud', label: 'Test Connection', needs: 'Factory', why: c.broker ? null : 'Enter the broker address first.', run: () => testCloud() }] }
  },
  data: () => ({ role: 'Factory', sections: [{ title: 'Retention', rows: [['Flow totals', '3 years', { options: ['1 year', '3 years', '5 years'] }], ['Events and alarms', '3 months', { options: ['1 month', '3 months', '6 months', '1 year'] }]] }] }),

  reboot: () => ({ role: 'Operator', sections: [{ title: 'Restart', note: 'Only the screen restarts. The pumps keep running and the station keeps controlling them.', rows: [['Running since', since(system.startedAt, clock.now), live]] }],
    actions: [{ id: 'restartScreen', label: 'Restart Screen', needs: 'Operator', why: null,
      confirm: { title: 'Restart the screen?', text: 'The screen goes blank for a few seconds and you are signed out. The pumps keep running.', yes: 'Restart' }, run: () => restartScreen() }] }),
  'setup-files': () => {
    const b = system.backup, n = changesSince()
    return { role: 'Factory', sections: [
      { title: 'Configuration', note: 'A backup holds how the station is set up: names, goals, lockouts, logic blocks and settings. It does not hold readings, running hours or history.',
        rows: [['Came from', cameFrom(), live], ['Last backup', b ? `${b.when} · ${b.by}` : 'None', live], ['Changes since the backup', n ? `${n}` : 'None', live],
          ...(system.note ? [['Last result', system.note, live] as Row] : [])] },
    ], actions: [
      { id: 'backUp', label: 'Back Up Now', needs: 'Factory', why: null, run: () => backUp() },
      { id: 'restore', label: 'Restore Last Backup', needs: 'Factory', why: !b ? 'There is no backup yet.' : !n ? 'Nothing has changed since the backup.' : null,
        confirm: { title: 'Restore the last backup?', text: `The ${n} ${n === 1 ? 'change' : 'changes'} made since ${b?.when} will be undone. The pumps keep doing what they are doing.`, yes: 'Restore' }, run: () => restore() },
      { id: 'exportFile', label: 'Export to USB', needs: 'Factory', why: null, kind: 'export' },
      { id: 'importFile', label: 'Import from USB', needs: 'Factory', why: null, kind: 'import' },
      ...(WIZARD ? [{ id: 'factoryReset', label: 'Factory Reset', needs: 'Factory', danger: true, why: structureBlocked() ? 'Every group must be Off first.' : null,
        confirm: { title: 'Reset this panel to new?', text: 'Every group, class, device, signal, lockout, safety and logic block is removed, history is cleared and both passcodes go back to 0000. Export the configuration first if it should be kept. This cannot be undone.', yes: 'Factory Reset' }, run: () => { factoryReset() } } as PageAction] : []),
    ] }
  },
}

export function settingsPage(slug: string): SettingsPage | null {
  const page = slug === 'setup-tour' ? tourPage() : pages[slug]?.()
  return page ? { slug, ...page } : null
}
