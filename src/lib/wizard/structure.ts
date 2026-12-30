/* Building the station: adding and deleting Groups, Classes, Devices and their signals, clearing the
   station, and loading a whole one. Everything here changes how the station is built, so (as the design
   document asks) it is Factory's and only while every Group is Off. */
import { station } from '../data/station.svelte'
import { usedBy } from '../data/logic'
import { RANGE_HIGH, type ClassKind, type Device, type DeviceClass, type Group, type Instrument, type InstrumentKind, type Protection, type Station } from '../data/types'
import { BOARD as BOARD_PORTS, type Endpoint } from '../data/types'
/** The station's own I/O board, as Revision 4.1 specifies it: one endpoint, with a fixed complement of points */
export const boardEndpoint = (): Endpoint => ({ id: 'board', name: 'I/O Control Board', protocol: 'I/O Control Board (RS-485 MODBUS)', address: 'Built in', make: 'NTX', model: 'I/O Control Board', version: '', ports: { ...BOARD_PORTS } })
import { forces } from '../stores/edits.svelte'
import { events } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'

export const who = () => session.user?.name ?? ''
export const note = (text: string) => events.log('change', text, who())

/** Why the station's structure can't be changed right now, or null when it can */
export function structureBlocked(): string | null {
  if (!session.can('Factory')) return 'Only Factory can add or delete a group, class or device.'
  const on = station.groups.filter((g) => g.mode !== 'Off')
  return on.length ? `Every group must be Off first. ${on.map((g) => g.name).join(', ')} ${on.length === 1 ? 'is' : 'are'} not. Put ${on.length === 1 ? 'it' : 'them'} in Off, make the change, then put ${on.length === 1 ? 'it' : 'them'} back.` : null
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'
/** `want`, or `want 2`, `want 3`… when the name is taken */
export function unique(want: string, taken: string[]): string {
  const base = want.trim() || 'New'
  if (!taken.includes(base)) return base
  const stem = base.replace(/ \d+$/, '')
  for (let n = 2; ; n++) if (!taken.includes(`${stem} ${n}`)) return `${stem} ${n}`
}
const allClasses = () => station.groups.flatMap((g) => g.classes)
const allDevices = () => allClasses().flatMap((c) => c.devices)
export const groupNames = () => station.groups.map((g) => g.name)
export const deviceNames = () => allDevices().map((d) => d.name)
const ids = () => [...station.groups.map((g) => g.id), ...allClasses().map((c) => c.id), ...allDevices().map((d) => d.id)]
export const newId = (name: string) => unique(slug(name), ids()).replace(/ /g, '-')

/** A new signal. Its name is made unique, since signals are picked by name everywhere. */
export function signal(name: string, kind: InstrumentKind, unit?: string): string {
  const all = Object.values(station.instruments)
  const id = `I${Math.max(0, ...all.map((i) => Number(i.id.slice(1)) || 0)) + 1}`
  // Not wired yet: its terminal is chosen on the page that uses it. A reading starts with the usual range for its unit.
  const made: Instrument = { id, name: unique(name, all.map((i) => i.name)), kind, value: kind === 'reading' ? 0 : false, unit, quality: 'ok',
    ...(kind === 'reading' ? { low: 0, high: RANGE_HIGH[unit ?? ''] ?? 100 } : {}) }
  station.instruments[id] = made
  return id
}

const COLORS = ['#1D6FD1', '#0E7490', '#0F766E', '#5B21B6', '#B45309', '#BE185D', '#4D7C0F', '#475569']
const pumpProtections = (): Protection[] => [
  { name: 'Failed to Start', watches: 'Running confirmation after a start', limit: '10 s', reading: 'Confirmed', state: 'clear' },
  { name: 'Too Many Starts', watches: 'Starts in the last hour', limit: '6', reading: '0', state: 'clear' },
]

/** `bare`: made with no signals of its own; they are chosen afterwards */
export interface DeviceSpec { name: string; type: Device['type']; drive: string; off?: boolean; bare?: boolean }
/** A Device with its own signals: a run (or open) command, its confirmation, and a speed when it is on a drive */
export function makeDevice(spec: DeviceSpec): Device {
  const name = unique(spec.name, deviceNames()), pump = spec.type === 'pump'
  return {
    id: newId(name), name, type: spec.type, drive: spec.drive, state: spec.off ? 'off' : 'stopped', hours: 0, starts: 0, hoursSinceService: 0,
    protections: pump ? pumpProtections() : [],
    ...(spec.type === 'filter' ? { filterMode: 'Auto' as const, lastFlush: 'Never' } : {}),
    instruments: spec.bare ? [] : [signal(`${name} ${pump ? 'Run Command' : 'Open Command'}`, 'command'), signal(`${name} ${pump ? 'Running' : 'Open'}`, 'contact'),
      ...(spec.drive === 'VFD' ? [signal(`${name} Speed`, 'reading', '%')] : [])],
  }
}

export interface ClassSpec {
  name: string; kind: ClassKind; blurb: string; startType: string; sequencing: string; maxOn: number; entry?: 'add' | 'replace'
  devices: DeviceSpec[]; signals?: [name: string, kind: InstrumentKind, unit?: string][]; details?: [string, string][]
}
export function makeClass(g: Group, spec: ClassSpec): DeviceClass {
  const name = unique(spec.name, g.classes.map((c) => c.name)), first = !g.classes.some((c) => c.kind === 'pump')
  const c: DeviceClass = { id: newId(name), name, kind: spec.kind, blurb: spec.blurb, startType: spec.startType, sequencing: spec.sequencing, maxOn: spec.maxOn,
    ...(spec.kind === 'pump' && !first ? { entry: spec.entry ?? 'add' } : {}),
    devices: [], instruments: (spec.signals ?? []).map((s) => signal(...s)), ...(spec.details ? { details: spec.details.map((d) => [...d] as [string, string]) } : {}) }
  // Pump Classes stay together in their order; add-ons follow them
  const at = spec.kind === 'pump' ? g.classes.filter((x) => x.kind === 'pump').length : g.classes.length
  g.classes.splice(at, 0, c)
  const made = g.classes[at]
  for (const d of spec.devices) made.devices.push(makeDevice(d))
  return made
}
export function makeGroup(o: Pick<Group, 'name' | 'blurb' | 'goal'> & Partial<Group>): Group {
  const name = unique(o.name, groupNames())
  const g: Group = { color: COLORS.find((c) => !station.groups.some((x) => x.color === c)) ?? COLORS[station.groups.length % COLORS.length],
    mode: 'Off', enabled: true, lineFill: false, classes: [], lockouts: [], instruments: [], ...o, id: newId(name), name }
  station.groups.push(g)
  return station.groups[station.groups.length - 1]
}

/* ── Deleting ─────────────────────────────────────────────────────────── */

/** Signals nothing uses any more are removed, and anything that read them is left with a blank to fill */
export function dropSignals(list: string[]) {
  for (const id of new Set(list)) {
    if (!station.instruments[id] || usedBy(station, id).length) continue
    delete station.instruments[id]
    delete forces.list[id]
    for (const b of station.logic) { if (b.output === id) b.output = ''; for (const i of b.inputs) if (i.input === id) i.input = '' }
    for (const g of station.groups) for (const l of g.lockouts) if (l.instrument === id) l.instrument = ''
  }
}
/** Alarms, safeties and service reminders that belonged to something deleted go with it */
function dropRecords(names: string[], routePart: string) {
  station.alarms = station.alarms.filter((a) => !a.route.includes(routePart))
  station.safeties = station.safeties.filter((s) => !names.includes(s.assignedTo))
  station.reminders = station.reminders.filter((r) => !names.includes(r.on))
}
const classSignals = (c: DeviceClass) => [...c.instruments, ...c.devices.flatMap((d) => d.instruments)]

export function removeDevice(c: DeviceClass, d: Device): boolean {
  const n = c.devices.findIndex((x) => x.id === d.id)
  if (structureBlocked() || n < 0) return false
  const signals = [...d.instruments], name = d.name, id = d.id
  c.devices.splice(n, 1)
  c.maxOn = Math.max(1, Math.min(c.maxOn, c.devices.length))
  dropRecords([name], id); dropSignals(signals)
  note(`Device "${name}" deleted from ${c.name}`)
  return true
}
export function removeClass(g: Group, c: DeviceClass): boolean {
  const n = g.classes.findIndex((x) => x.id === c.id)
  if (structureBlocked() || n < 0) return false
  const signals = classSignals(c), names = [c.name, ...c.devices.map((d) => d.name)], name = c.name, id = c.id
  g.classes.splice(n, 1)
  const first = g.classes.find((x) => x.kind === 'pump')
  if (first) delete first.entry                                           // the first Class has none before it
  dropRecords(names, id); dropSignals(signals)
  note(`Class "${name}" deleted from ${g.name}`)
  return true
}
export function removeGroup(g: Group): boolean {
  const n = station.groups.findIndex((x) => x.id === g.id)
  if (structureBlocked() || n < 0) return false
  const signals = [...g.instruments, ...(g.goal ? [g.goal.instrument] : []), ...g.classes.flatMap(classSignals)]
  const names = [g.name, ...g.classes.flatMap((c) => [c.name, ...c.devices.map((d) => d.name)])], name = g.name, id = g.id
  station.groups.splice(n, 1)
  dropRecords(names, id); dropSignals(signals)
  note(`Group "${name}" deleted`)
  return true
}
/** What goes when something is deleted, in words for the confirmation */
export const holds = (classes: DeviceClass[]) => {
  const d = classes.reduce((a, c) => a + c.devices.length, 0)
  return `${classes.length} ${classes.length === 1 ? 'class' : 'classes'} and ${d} ${d === 1 ? 'device' : 'devices'}`
}

/* ── The whole station ────────────────────────────────────────────────── */

export const blank = (): Station => ({ name: 'New Station', site: '', connected: true, maintenanceDue: false, instruments: {}, endpoints: [boardEndpoint()], groups: [], alarms: [], safeties: [], reminders: [], logic: [],
  faults: { softLimit: 3, windowMinutes: 60, reset: 'On screen', resetBy: 'Operator' } })
/** Replace everything the station is with `next` */
export function setStation(next: Station) {
  for (const k of Object.keys(forces.list)) delete forces.list[k]
  Object.assign(station, next)
}
