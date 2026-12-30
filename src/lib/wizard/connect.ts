/* Connect: matching the I/O Control Board's points to the containers. Revision 4.1 makes the board one
   endpoint whose points are a fixed list; an Instrument is one of those points, given a name, and it
   fills one of the named references its container has (a Device's outputs and feedback, a Group's process
   variable, and so on). Device type relabels a Device's references, as the document's table does. */
import { station } from '../data/station.svelte'
import type { Device, DeviceClass, Endpoint, Group, Instrument, InstrumentKind, IoKind } from '../data/types'
import { clearGoal, setMeasured } from './recipes'
import { boardEndpoint, dropSignals, signal } from './structure'

export const IO: { io: IoKind; label: string; kind: InstrumentKind }[] = [
  { io: 'DI', label: 'Digital In', kind: 'contact' }, { io: 'DO', label: 'Digital Out', kind: 'command' },
  { io: 'AI', label: 'Analog In', kind: 'reading' }, { io: 'AO', label: 'Analog Out', kind: 'command' }, { io: 'PC', label: 'Pulse', kind: 'reading' },
]
export const ioLabel = (io: IoKind) => IO.find((x) => x.io === io)!.label

/* ── Endpoints: what the controller talks to, declared before anything is connected ── */
/** The protocols of Revision 4.1 that an endpoint added here can speak. (The board has its own; a Logic Block presents itself.) */
export const PROTOCOLS = ['RS-485 MODBUS', 'MODBUS TCP', 'EtherNet/IP', 'IO-Link', 'Radio', 'MQTT']
const ONLY_BOARD = [boardEndpoint()]
/** A station made before endpoints were declared has the board only */
export const endpoints = (): Endpoint[] => (station.endpoints?.length ? station.endpoints : ONLY_BOARD)
export const MOST_PORTS = 64
export function addEndpoint(name: string, protocol: string): Endpoint {
  const list = (station.endpoints ??= [boardEndpoint()])
  let n = 2; while (list.some((e) => e.id === `E${n}`)) n++
  list.push({ id: `E${n}`, name: name.trim() || `Endpoint ${n}`, protocol, address: '', make: '', model: '', version: '', ports: { DI: 0, DO: 0, AI: 0, AO: 0, PC: 0 } })
  return list[list.length - 1]
}
export function removeEndpoint(e: Endpoint) {
  if (e.id === 'board' || !station.endpoints) return
  for (const k of IO) for (const p of points(e, k.io)) disconnect(p)
  station.endpoints.splice(station.endpoints.indexOf(e), 1)
}
/** How many points of a kind it has. Taking some away takes what was connected to them. */
export function setPorts(e: Endpoint, io: IoKind, n: number) {
  const want = Math.max(0, Math.min(MOST_PORTS, Math.round(n)))
  for (const p of points(e, io).slice(want)) disconnect(p)
  e.ports[io] = want
}
export const portsSay = (e: Endpoint) => IO.filter((k) => e.ports[k.io]).map((k) => `${e.ports[k.io]} ${k.label.toLowerCase()}`).join(', ') || 'No ports yet'
/** Why the endpoints are not ready to connect to (the document's "endpoint addressing incomplete"), or null */
export const endpointHolds = (): string | null => { const e = endpoints().find((x) => !x.address.trim()); return e ? `${e.name} needs its access location.` : null }

/* ── Points: one port of one endpoint. The board's are "DI-1"; another endpoint's are "E2:DI-1". ── */
export const points = (e: Endpoint, io: IoKind) => Array.from({ length: e.ports[io] }, (_, n) => `${e.id === 'board' ? '' : `${e.id}:`}${io}-${n + 1}`)
export const ioOf = (point: string) => point.split(':').pop()!.split('-')[0] as IoKind
export const endpointOf = (point: string): Endpoint => endpoints().find((e) => e.id === (point.includes(':') ? point.split(':')[0] : 'board')) ?? endpoints()[0]
export const spot = (point: string) => point.split(':').pop()!.replace('-', ' ')
export const onPoint = (point: string): Instrument | undefined => Object.values(station.instruments).find((i) => i.terminal === point)
export const used = (e: Endpoint, io: IoKind) => points(e, io).filter(onPoint).length
/** The board's analog inputs 1 to 4 are voltage and 5 to 8 current; elsewhere current is assumed */
const signalOf = (point: string) => { const io = ioOf(point), n = Number(point.split('-').pop()); return io === 'AI' ? (!point.includes(':') && n <= 4 ? '0–10 V' : '4–20 mA') : io === 'AO' ? '0–10 V' : io === 'PC' ? 'Pulse' : 'Discrete' }

/* ── Where a point can go ─────────────────────────────────────────────── */
export interface Target { label: string; g?: Group; c?: DeviceClass; d?: Device }
export const STATION = 'Station (no container)'
export const typeWord = (d: Device) => (d.type === 'pump' ? 'Pump' : d.type === 'filter' ? 'Filter' : d.modulating ? 'Modulating Valve' : 'On/Off Valve')
export const DEVICE_TYPES = ['Pump', 'On/Off Valve', 'Modulating Valve', 'Filter']
export function setType(d: Device, word: string) {
  d.type = word === 'Pump' ? 'pump' : word === 'Filter' ? 'filter' : 'valve'
  if (word === 'Modulating Valve') d.modulating = true; else delete d.modulating
}
/** Every container, in the order the station lists them, by its full name */
export function targets(): Target[] {
  const out: Target[] = []
  for (const g of station.groups) {
    out.push({ label: `${g.name} (Group)`, g })
    for (const c of g.classes) {
      out.push({ label: `${g.name} › ${c.name} (Class)`, g, c })
      for (const d of c.devices) out.push({ label: `${g.name} › ${c.name} › ${d.name} (${typeWord(d)})`, g, c, d })
    }
  }
  return [...out, { label: STATION }]
}
export interface Slot { key: string; label: string; io: IoKind[]; many?: boolean }
const OTHER: Slot = { key: 'other', label: 'Other (for a safety, a lockout or to watch)', io: ['DI', 'DO', 'AI', 'AO', 'PC'], many: true }
const DEVICE_SLOTS: Record<string, Slot[]> = {
  'Pump': [{ key: 'out1', label: 'Output 1: VFD call', io: ['DO'] }, { key: 'out2', label: 'Output 2: Across-the-line call', io: ['DO'] }, { key: 'fb', label: 'Feedback: Running confirmed', io: ['DI'] }, { key: 'afb', label: 'Speed feedback', io: ['AI'] }],
  'On/Off Valve': [{ key: 'out1', label: 'Output 1: Open', io: ['DO'] }, { key: 'out2', label: 'Output 2: Close', io: ['DO'] }, { key: 'fb', label: 'Feedback: Open limit', io: ['DI'] }, { key: 'fb2', label: 'Secondary feedback: Closed limit', io: ['DI'] }],
  'Modulating Valve': [{ key: 'aout', label: 'Analog output: Position', io: ['AO'] }, { key: 'afb', label: 'Analog feedback: Position', io: ['AI'] }],
  'Filter': [{ key: 'out1', label: 'Output 1: Flush', io: ['DO'] }, { key: 'fb', label: 'Feedback: Flushing', io: ['DI'] }],
}
const CLASS_SLOTS: Slot[] = [{ key: 'flow', label: 'Flow (for its flow stop)', io: ['AI', 'PC'] }, { key: 'bypass', label: 'Bypass feedback', io: ['DI'] }]
const GROUP_SLOTS: Slot[] = [{ key: 'pv', label: 'Process variable (what it holds)', io: ['AI'] }, { key: 'onoff', label: 'On/off signal (what turns it on)', io: ['DI'] },
  { key: 'enable', label: 'Enable source (must be on for the group to run)', io: ['DI'], many: true }, { key: 'flow', label: 'Flow readout (the flow shown for the group)', io: ['AI', 'PC'], many: true },
  { key: 'fill', label: 'Line Fill switch (arms Line Fill)', io: ['DI'] }, { key: 'booster', label: 'Booster ready (a start request from a station downstream)', io: ['DI'] }]
const held = (t: Target) => (t.d ?? t.c ?? t.g)?.instruments.map((id) => station.instruments[id]).filter(Boolean) ?? []
/** The references of this container that a point of this kind can fill and that are still free */
export function slotsFor(t: Target, io: IoKind): Slot[] {
  if (!t.g) return [OTHER]
  const all = t.d ? DEVICE_SLOTS[typeWord(t.d)] : t.c ? CLASS_SLOTS : GROUP_SLOTS, taken = held(t).map((i) => i.slot)
  // A Group holds a reading or runs on a signal, never both
  const goal = t.c ? [] : t.g.goal || taken.includes('onoff') ? ['pv', 'onoff'] : t.g.goalWant === 'measured' ? ['onoff'] : t.g.goalWant === 'onoff' ? ['pv'] : []
  return [...all.filter((s) => s.io.includes(io) && (s.many || !taken.includes(s.key)) && !goal.includes(s.key)), OTHER]
}
export const slotLabel = (t: Target, key: string) => [...(t.d ? DEVICE_SLOTS[typeWord(t.d)] : t.c ? CLASS_SLOTS : GROUP_SLOTS), OTHER].find((s) => s.key === key)?.label.split(':').pop()!.replace(/ \(.*/, '').trim() ?? ''
/** Which container holds this Instrument, if any */
export function ownerOf(id: string): Target {
  return targets().find((t) => (t.d ?? t.c ?? t.g)?.instruments.includes(id)) ?? { label: STATION }
}
/** "Pump A · Running confirmed" */
export function usedBy(i: Instrument): string {
  const t = ownerOf(i.id)
  return t.g ? `${(t.d ?? t.c ?? t.g).name} · ${slotLabel(t, i.slot ?? 'other')}` : 'Station'
}
export const UNITS = ['psi', 'ft', 'gpm', '%', '°F', 'A']
export const SETPOINT: Record<string, number> = { psi: 100, ft: 10, gpm: 500, '%': 50, '°F': 100, A: 10 }

/* ── Connecting and disconnecting ─────────────────────────────────────── */
/** A Device's main output comes first and its main feedback second: the rest of the page reads them in that order */
function order(d: Device) {
  const rank = (id: string) => ({ out1: 0, aout: 0, out2: 1, fb: 2, afb: 3, fb2: 4 } as Record<string, number>)[station.instruments[id]?.slot ?? ''] ?? 9
  const out = d.instruments.filter((id) => rank(id) <= 1).sort((a, b) => rank(a) - rank(b)), fb = d.instruments.filter((id) => rank(id) >= 2 && rank(id) <= 4).sort((a, b) => rank(a) - rank(b))
  const rest = d.instruments.filter((id) => rank(id) === 9)
  d.instruments.splice(0, d.instruments.length, ...out.slice(0, 1), ...fb.slice(0, 1), ...out.slice(1), ...fb.slice(1), ...rest)
}
export interface Connection { point: string; target: Target; slot: string; name: string; unit?: string; setpoint?: number }
/** Make the Instrument on this point and give it to its container. Returns its id. */
export function connect(o: Connection): string {
  if (onPoint(o.point)) disconnect(o.point)
  const io = ioOf(o.point), kind = IO.find((x) => x.io === io)!.kind
  const id = signal(o.name, kind, io === 'AI' || io === 'PC' ? o.unit : io === 'AO' ? '%' : undefined), i = station.instruments[id]
  i.terminal = o.point; i.slot = o.slot; i.signal = signalOf(o.point)
  const t = o.target
  if (t.d) { t.d.instruments.push(id); order(t.d) }
  else if (t.c) t.c.instruments.push(id)
  else if (t.g) {
    if (o.slot === 'pv') setMeasured(t.g, id, o.setpoint ?? SETPOINT[o.unit ?? ''] ?? 50)
    else if (o.slot === 'onoff') { t.g.goal = null; delete t.g.pid; delete t.g.goalPending; delete t.g.goalWant; t.g.instruments.unshift(id) }
    else t.g.instruments.push(id)
  }
  return id
}
export function disconnect(point: string) {
  const i = onPoint(point); if (!i) return
  const t = ownerOf(i.id), list = (t.d ?? t.c ?? t.g)?.instruments
  if (t.g && !t.c && (t.g.goal?.instrument === i.id || i.slot === 'onoff')) { clearGoal(t.g); t.g.goalWant = i.slot === 'pv' ? 'measured' : 'onoff' }
  if (list) list.splice(list.indexOf(i.id), 1)
  dropSignals([i.id])
}

/* ── What is still needed before the station can run (the document's "missing required reference") ── */
/** One thing still to connect: which container, which of its references would do, and which kinds of port carry them */
export interface Need { text: string; target: Target; slots: string[]; io: IoKind[] }
const slots = (d: Device) => d.instruments.map((id) => station.instruments[id]?.slot)
export function needed(): Need[] {
  const out: Need[] = []
  for (const g of station.groups) {
    const gt: Target = { label: `${g.name} (Group)`, g }
    if (g.goalPending) {
      if (g.goalWant !== 'onoff') out.push({ text: `${g.name}: ${g.goalWant ? 'process variable' : 'process variable, or'}`, target: gt, slots: ['pv'], io: ['AI'] })
      if (g.goalWant !== 'measured') out.push({ text: `${g.name}: on/off signal`, target: gt, slots: ['onoff'], io: ['DI'] })
    }
    for (const c of g.classes) for (const d of c.devices) {
      const s = slots(d), old = !s.some(Boolean), target: Target = { label: `${g.name} › ${c.name} › ${d.name} (${typeWord(d)})`, g, c, d }
      const hasOut = s.some((x) => x === 'out1' || x === 'out2' || x === 'aout') || (old && d.instruments.length > 0), hasFb = s.some((x) => x === 'fb' || x === 'afb') || (old && d.instruments.length > 1)
      if (!hasOut) out.push({ text: `${d.name}: output`, target, slots: d.modulating ? ['aout'] : ['out1', 'out2'], io: d.modulating ? ['AO'] : ['DO'] })
      if (!hasFb) out.push({ text: `${d.name}: feedback`, target, slots: d.modulating ? ['afb'] : ['fb'], io: d.modulating ? ['AI'] : ['DI'] })
    }
  }
  return out
}
export const needs = () => needed().map((n) => n.text)
/** Every free port of these kinds, on every endpoint: "I/O Control Board · DO 3" */
export function freePorts(io: IoKind[]): { point: string; label: string }[] {
  return endpoints().flatMap((e) => io.flatMap((k) => points(e, k).filter((p) => !onPoint(p)).map((p) => ({ point: p, label: `${e.name} · ${spot(p)}` }))))
}
