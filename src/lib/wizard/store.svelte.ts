/* What the panel remembers. The station's set-up is kept in the browser's storage on the board, so it
   survives a restart, with the passcodes, the Display choices, the unit's numbers and the cloud broker. The real HMI
   will keep all of it on the controller. Also: the three ways to start a
   station (the demo, a blank one, another station's file) and the factory reset that goes back to blank. */
import { station } from '../data/station.svelte'
import '../data/config'                                   // so the demo's first backup exists before it is remembered here
import type { Device, Group, Instrument, Safety, Station } from '../data/types'
import { display } from '../stores/display.svelte'
import { edits } from '../stores/edits.svelte'
import { events } from '../stores/events.svelte'
import { nav } from '../stores/nav.svelte'
import { session } from '../stores/session.svelte'
import { system } from '../stores/system.svelte'
import { blank, note, setStation, structureBlocked } from './structure'
import { forget, guide, settled } from './tour.svelte'
import { commissionDemo, startup, uncommission } from './commission.svelte'
import { build, hooks } from './containers.svelte'

const KEY = 'floboy.station', FORMAT = 'floboy-configuration'
// The sample station exactly as the page ships with it, to load again as the Demo station
const DEMO = JSON.stringify(station), DEMO_EVENTS = JSON.stringify(events.list), DEMO_BACKUP = system.backup ? JSON.stringify(system.backup) : ''
const DEMO_PANEL = JSON.stringify({ unit: system.unit, cloud: system.cloud })
const NO_UNIT = { customer: '', purpose: '', salesOrder: '', serial: '', stationNo: '', panelNo: '' }, NO_CLOUD = { broker: '', port: 8883, tls: true, tested: '' }

class Setup { from = $state('Demo station') }
export const setup = new Setup()
export const cameFrom = () => setup.from

export function loadDemo() {
  setStation(JSON.parse(DEMO)); events.list = JSON.parse(DEMO_EVENTS); system.backup = DEMO_BACKUP ? JSON.parse(DEMO_BACKUP) : null
  edits.values = {}; system.note = ''; setup.from = 'Demo station'
  const panel = JSON.parse(DEMO_PANEL); system.unit = panel.unit; system.cloud = panel.cloud
  settled(); commissionDemo(); build.on = false           // the demo arrives set up and commissioned: no setup, no tour, no Start Up
}
function clear() {
  setStation(blank()); events.list = []; system.backup = null; edits.values = {}; system.note = ''; setup.from = 'Blank'
  system.unit = { ...NO_UNIT }; system.cloud = { ...NO_CLOUD }; system.installer = { name: '', company: '', date: '' }
  forget(); uncommission()
  build.on = true; build.at = 'begin'; build.done = {}                     // a panel that has never been set up: Factory is taken through it
}
/** Back to a panel that has never been set up. Passcodes go back to 0000. */
export function factoryReset(): boolean {
  if (structureBlocked()) return false
  clear(); session.resetCodes(); nav.go(['home'])
  note('Factory reset: the station was cleared')
  return true
}

/* A station file holds how a station is set up, not what it is doing. Starting from one makes every
   Group, Class, Device and signal in it, all stopped and in Off, with nothing carried over that belongs
   to the other unit: its name and site, its passcodes, its history. */
const protections = () => [
  { name: 'Failed to Start', watches: 'Running confirmation after a start', limit: '10 s', reading: 'Confirmed', state: 'clear' as const },
  { name: 'Too Many Starts', watches: 'Starts in the last hour', limit: '6', reading: '0', state: 'clear' as const },
]
export function startFrom(text: string, name: string): string | null {
  const why = structureBlocked()
  if (why) return why
  let next: Station
  try {
    const file = JSON.parse(text), s = file?.station
    if (file?.format !== FORMAT || !Array.isArray(s?.groups)) return 'That file is not a FloBoy configuration.'
    if (!Array.isArray(s.instruments)) return 'That file was exported by an older version and does not list its signals. Export it again from the station it came from.'
    const instruments: Record<string, Instrument> = {}
    for (const i of s.instruments as Instrument[]) instruments[i.id] = { id: i.id, name: i.name, kind: i.kind, unit: i.unit, value: i.kind === 'reading' ? 0 : false, quality: 'ok',
      ...(i.terminal ? { terminal: i.terminal } : {}), ...(i.low !== undefined ? { low: i.low } : {}), ...(i.high !== undefined ? { high: i.high } : {}) }   // wired the same way, but not yet proved on this unit
    const groups = (s.groups as Group[]).map((g): Group => {
      const flows = g.instruments.some((id) => instruments[id]?.unit === 'gpm')
      return { ...g, mode: 'Off', enabled: true, lineFill: false, goal: g.goal ? { ...g.goal, actual: 0 } : null, lockouts: (g.lockouts ?? []).map((l) => ({ ...l, engaged: false })),
        ...(flows ? { flow: { value: 0, unit: 'gpm' }, flowTotals: { resettable: 0, since: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' }), by: 'Factory', total: 0, hours: 0 } } : {}),
        classes: g.classes.map((c) => ({ ...c, devices: c.devices.map((d): Device => ({ ...d, state: d.drive === 'Metering pump' ? 'off' : 'stopped', hours: 0, starts: 0, hoursSinceService: 0,
          protections: d.type === 'pump' ? protections() : [], ...(d.type === 'filter' ? { lastFlush: 'Never' } : {}) })) })) }
    })
    for (const g of groups) for (const d of g.classes.flatMap((c) => c.devices)) if (!d.id || !Array.isArray(d.instruments)) throw new Error('device')
    next = { ...blank(), ...(Array.isArray(s.endpoints) && s.endpoints.length ? { endpoints: s.endpoints } : {}), instruments, groups, logic: Array.isArray(s.logic) ? s.logic : [],
      safeties: (Array.isArray(s.safeties) ? (s.safeties as Safety[]) : []).map((x) => ({ ...x, state: 'clear', reading: '—', closeness: 0 })), ...(s.faults ? { faults: s.faults } : {}) }
    setStation(next); edits.values = { ...(file.settings ?? {}) }
    // This unit's own numbers are blank; the broker is the same, but has not been reached from here
    system.unit = { ...NO_UNIT }; system.cloud = file.cloud?.broker ? { broker: file.cloud.broker, port: file.cloud.port ?? 8883, tls: file.cloud.tls !== false, tested: '' } : { ...NO_CLOUD }
  } catch { return 'That file is not a FloBoy configuration.' }
  events.list = []; system.backup = null; system.note = ''; session.resetCodes(); setup.from = `File: ${name}`; forget(); uncommission(); build.on = false   // set up like the other station, but this unit has not been started up
  note(`Station started from ${name}. Its name, site and passcodes were not copied.`)
  return null
}

/* ── Remembering ──────────────────────────────────────────────────────── */
const storage = () => { try { return globalThis.localStorage ?? null } catch { return null } }
const SHOWN = ['screensaverMin', 'brightness', 'units', 'language', 'timeZone', 'dateFormat', 'timeFormat', 'logo'] as const
const saved = () => JSON.stringify({ v: 1, from: setup.from, station, settings: edits.values, winter: system.winter, unit: system.unit, cloud: system.cloud,
  guide: { offered: guide.offered }, startup: startup.record, build: { on: build.on, at: build.at, done: build.done }, installer: system.installer, codes: session.keep(), display: Object.fromEntries(SHOWN.map((k) => [k, display[k]])),
  network: { connection: system.network.connection, ssid: system.network.ssid, address: system.network.address } })   // never the Wi-Fi password

/** Called once before the page is drawn. A panel that has been set up opens as it was left; a new one
    opens blank, ready to be set up. Adding ?demo to the address opens the Demo station instead. */
export function boot() {
  const store = storage()
  let kept: ReturnType<typeof JSON.parse> = null
  try { kept = JSON.parse(store?.getItem(KEY) ?? 'null') } catch { kept = null }
  if (kept?.v === 1 && Array.isArray(kept.station?.groups)) {
    setStation(kept.station); events.list = []; system.backup = null
    edits.values = kept.settings ?? {}; setup.from = kept.from ?? 'Blank'
    if (kept.winter) system.winter = kept.winter
    if (kept.network) system.network = { ...kept.network, password: '' }
    if (kept.unit) system.unit = { ...NO_UNIT, ...kept.unit }
    if (kept.cloud) system.cloud = { ...NO_CLOUD, ...kept.cloud }
    if (kept.codes) session.put(kept.codes)
    forget(); guide.offered = !!kept.guide?.offered; uncommission(); startup.record = kept.startup ?? null
    build.on = !!kept.build?.on; build.at = kept.build?.at ?? 'begin'; build.done = kept.build?.done ?? {}
    if (kept.installer) system.installer = { name: '', company: '', date: '', ...kept.installer }           // a setup that was interrupted carries on where it stopped
    if (kept.display) Object.assign(display, Object.fromEntries(SHOWN.filter((k) => k in kept.display).map((k) => [k, kept.display[k]])))
  } else if (!/[?&#]demo\b/.test(globalThis.location?.href ?? '')) clear()
  else { settled(); commissionDemo(); build.on = false }
  if (!store) return
  let timer: ReturnType<typeof setTimeout>
  hooks.save = () => { clearTimeout(timer); try { store.setItem(KEY, saved()) } catch { /* carry on without saving */ } }
  $effect.root(() => { $effect(() => {
    const text = saved()                                   // reading it here is what makes this run again after any change
    clearTimeout(timer)
    timer = setTimeout(() => { try { store.setItem(KEY, text) } catch { /* storage full or blocked: carry on without saving */ } }, 600)
  }) })
}
