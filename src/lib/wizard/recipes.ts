/* Recipes: starting points offered when Factory adds something. Add Group asks what the Group does and
   makes only the Group, its goal, its signals and its safeties. Add Class offers prefilled Classes with
   their Devices and signals. Everything a recipe sets can be changed afterwards with Edit on the page it
   belongs to. "Start from a station" is the one place that makes a Group and its Classes in one go. */
import { station, safety } from '../data/station.svelte'
import { terminalChoices, UNASSIGNED } from '../data/signals'
import { NETWORK } from '../data/types'
import type { DeviceClass, Group, Safety } from '../data/types'
import { dropSignals, makeClass, makeGroup, signal, unique, who, type ClassSpec } from './structure'

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' })

/* ── Classes ──────────────────────────────────────────────────────────── */
export interface ClassRecipe { id: string; label: string; asks?: string; spec: (count: number, g: Group) => ClassSpec }
/** `numbered`: "Main Pump 1" even when there is only one, since more are usually added */
const pumps = (name: string, n: number, drive: string, numbered = n > 1) => Array.from({ length: n }, (_, i) => ({ name: numbered ? `${name} ${i + 1}` : name, type: 'pump' as const, drive }))
export const CLASS_RECIPES: ClassRecipe[] = [
  { id: 'blank', label: 'Blank', spec: (_n, g) => ({ name: unique('Class 1', g.classes.map((c) => c.name)), kind: 'pump', blurb: '', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, devices: [] }) },
  { id: 'pm', label: 'PM Pump', spec: () => ({ name: 'PM Pump', kind: 'pump', blurb: 'One small pump for small demands.', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, entry: 'replace', devices: pumps('PM Pump', 1, 'Across-the-line') }) },
  { id: 'jockey', label: 'Jockey Pump', spec: () => ({ name: 'Jockey Pump', kind: 'pump', blurb: 'One medium pump on its own drive.', startType: 'Dedicated VFD', sequencing: 'Fixed order', maxOn: 1, entry: 'replace', devices: pumps('Jockey Pump', 1, 'VFD') }) },
  { id: 'mains', label: 'Main Pumps', asks: 'How many main pumps?', spec: (n) => ({ name: 'Main Pumps', kind: 'pump', blurb: 'The large pumps. They add up, and the last one started is the first one stopped.', startType: 'Dedicated VFD', sequencing: 'Least runtime', maxOn: n, entry: 'add', devices: pumps('Main Pump', n, 'VFD', true) }) },
  { id: 'filters', label: 'Filters (add-on)', asks: 'How many filters?', spec: (n) => ({ name: 'Filters', kind: 'filter', blurb: 'Self-cleaning filters on the discharge. They flush one at a time.', startType: 'Timed flush, every 4 h of running', sequencing: 'Fixed order', maxOn: 1,
    signals: [['Filter Inlet Pressure', 'reading', 'psi'], ['Filter Outlet Pressure', 'reading', 'psi']],
    details: [['Pressure in', '—'], ['Pressure out', '—'], ['Difference', '—'], ['Flushes at', '8.0 psi for 30 s'], ['Timed flush', 'Every 4 h of running'], ['Next timed flush', '—']],
    devices: Array.from({ length: n }, (_, i) => ({ name: `Filter ${i + 1}`, type: 'filter' as const, drive: 'Solenoid' })) }) },
  { id: 'fertigation', label: 'Fertigation (add-on)', spec: () => ({ name: 'Fertigation', kind: 'fertigation', blurb: 'Injects liquid fertiliser into the line in proportion to flow.', startType: 'Switched on from the screen', sequencing: 'Fixed order', maxOn: 1,
    signals: [['Fertiliser Tank Level', 'reading', '%']],
    details: [['Switched', 'Off'], ['Injection rate', '2.0 gal per 1,000 gal'], ['Tank level', '—'], ['Stops below', '15 %'], ['Only injects while', 'The group is flowing']],
    devices: [{ name: 'Injection Pump', type: 'pump', drive: 'Metering pump', off: true }] }) },
]
let made = 0
export function addClassFrom(g: Group, r: ClassRecipe, count = 1): DeviceClass {
  const c = makeClass(g, r.spec(count, g))
  // Fertigation is worked by a logic block, so it gets one: switched off until Factory has checked it
  if (r.id === 'fertigation') station.logic.push({ id: `fert${++made}-${c.id}`, name: unique(`${g.name} Fertigation Run`, station.logic.map((b) => b.name)), enabled: false, hoa: 'Auto', rule: 'ALL',
    inputs: [{ input: c.instruments[0], is: 'is above', value: 15 }], output: c.devices[0].instruments[0], onDelay: 10, ifUnavailable: 'Turn output off', notify: 'Never' })
  return c
}

/* ── Goals: what a Group does ─────────────────────────────────────────── */
export interface GoalKind { id: 'pressure' | 'level' | 'run'; label: string; name: string; blurb: string
  reading?: { measure: string; unit: string; target: number; band: number; decimals: number; signal: (group: string) => string; pid: NonNullable<Group['pid']>
    /** The protections a Group holding this reading starts with */
    safeties: [name: string, o: Partial<Safety>][] } }
export const GOALS: GoalKind[] = [
  { id: 'pressure', label: 'Hold a pressure', name: 'Irrigation', blurb: 'Holds the line at pressure.',
    reading: { measure: 'Discharge pressure', unit: 'psi', target: 100, band: 2, decimals: 0, signal: () => 'Discharge Pressure', pid: { kp: 1.2, ki: 0.15, kd: 0, maxStep: 10 },
      safeties: [['Low Discharge Pressure', { threshold: 70, unit: 'psi', above: false, delay: 10, restartDelay: 60, maxRestarts: 3 }], ['High Discharge Pressure', { threshold: 130, unit: 'psi', above: true, delay: 2 }]] } },
  { id: 'level', label: 'Hold a level', name: 'Pond Fill', blurb: 'Keeps a level topped up.',
    reading: { measure: 'Level', unit: 'ft', target: 10, band: 0.5, decimals: 1, signal: (g) => `${g} Level`, pid: { kp: 0.8, ki: 0.05, kd: 0, maxStep: 100 },
      safeties: [['Low-Low Level', { threshold: 2, unit: 'ft', above: false, delay: 5 }]] } },
  { id: 'run', label: 'Run on a signal', name: 'Fountain', blurb: 'Runs whenever it is asked to and allowed to.' },
]
/** What a Group's goal is called in the list: one of the kinds above, or its own measure when it holds something else */
export const NOT_CHOSEN = 'Not chosen'
export const WANTS = { measured: 'Hold a setpoint', onoff: 'Run on a signal' } as const
export const goalLabel = (g: Group) => (g.goalPending ? (g.goalWant ? `${WANTS[g.goalWant]} (not connected yet)` : NOT_CHOSEN) : g.goal ? GOALS.find((k) => k.reading?.unit === g.goal!.unit)?.label ?? `Hold: ${g.goal.measure.toLowerCase()}` : GOALS[2].label)
/** Give a Group a goal of this kind. Holding a reading makes the signal it reads and the safeties that watch
    it. The signal of the goal it had before is removed when nothing else uses it, with the built-in safeties
    that watched it. Returns false when it already has that kind of goal. */
export function setGoal(g: Group, kind: GoalKind): boolean {
  if (goalLabel(g) === kind.label) return false
  delete g.goalPending
  const old = g.goal?.instrument, watched = old ? station.instruments[old]?.name : ''
  if (old) g.instruments = g.instruments.filter((id) => id !== old)
  if (kind.reading) {
    // A reading the Group already has in that unit (ticked when the Group was made) is the one it holds; otherwise one is made
    const r = kind.reading, id = g.instruments.find((x) => x !== old && station.instruments[x]?.kind === 'reading' && station.instruments[x].unit === r.unit) ?? signal(r.signal(g.name), 'reading', r.unit)
    g.instruments = g.instruments.filter((x) => x !== id)
    g.goal = { measure: r.measure, unit: r.unit, target: r.target, actual: 0, band: r.band, decimals: r.decimals, instrument: id }
    g.instruments.unshift(id); g.pid = { ...r.pid }
    for (const [name, o] of r.safeties) station.safeties.push(safety(name, 'Group', g.name, station.instruments[id].name, o))
  } else { g.goal = null; delete g.pid }
  if (old) {
    dropSignals([old])
    if (!station.instruments[old]) station.safeties = station.safeties.filter((x) => !(x.level === 'Group' && x.assignedTo === g.name && x.watches === watched && !x.userDefined))
  }
  return true
}

/** Hold this reading: the Group's process variable is an Instrument that already exists (made when its point was connected).
    A pressure or a level brings the usual tuning and safeties; any other unit starts from plain values. */
export function setMeasured(g: Group, id: string, target: number) {
  const i = station.instruments[id], kind = GOALS.find((k) => k.reading?.unit === i.unit)?.reading
  g.goal = { measure: kind?.measure ?? i.name, unit: i.unit ?? '', target, actual: 0, band: kind?.band ?? 1, decimals: kind?.decimals ?? 0, instrument: id }
  g.pid = { ...(kind?.pid ?? { kp: 1, ki: 0.1, kd: 0, maxStep: 10 }) }
  delete g.goalPending; delete g.goalWant
  g.instruments = [id, ...g.instruments.filter((x) => x !== id)]
  for (const [name, o] of kind?.safeties ?? []) station.safeties.push(safety(name, 'Group', g.name, i.name, o))
}
/** Take a Group's goal away again: it is back to not chosen, and the built-in safeties that watched its reading go */
export function clearGoal(g: Group) {
  const watched = g.goal ? station.instruments[g.goal.instrument]?.name : ''
  g.goal = null; delete g.pid; g.goalPending = true
  if (watched) station.safeties = station.safeties.filter((x) => !(x.level === 'Group' && x.assignedTo === g.name && x.watches === watched && !x.userDefined))
}

/* ── Groups: Add Group makes the Group and its goal, and nothing inside it ── */
const totals = () => ({ resettable: 0, since: today(), by: who() || 'Factory', total: 0, hours: 0 })
const recipe = (id: string) => CLASS_RECIPES.find((r) => r.id === id)!
export function addGroupFrom(kind: GoalKind, name: string): Group {
  const g = makeGroup({ name, blurb: kind.blurb, goal: null })
  setGoal(g, kind)
  if (kind.id === 'pressure') {
    const flow = signal('Station Flow', 'reading', 'gpm')
    g.instruments.push(flow); g.flow = { value: 0, unit: 'gpm' }; g.flowTotals = totals(); g.settleSeconds = 60
  }
  if (kind.id === 'run') g.instruments.push(signal(`${g.name} Run Request`, 'contact'))
  return g
}
/** Wire every signal of a Group to the next free terminal of its kind, as a standard build is. None is marked tested. */
export function wire(g: Group) {
  for (const id of [...g.instruments, ...g.classes.flatMap((c) => [...c.instruments, ...c.devices.flatMap((d) => d.instruments)])]) {
    const i = station.instruments[id]
    if (i && !i.terminal) i.terminal = terminalChoices(i).find((t) => t !== UNASSIGNED && t !== NETWORK)
  }
}
/** A whole pressure station in one go: the Group, its PM pump, its jockey and its main pumps, wired in the standard order and all in Off, ready for Start Up */
export function pressureStation(name: string, mains: number): Group {
  const g = addGroupFrom(GOALS[0], name)
  addClassFrom(g, recipe('pm')); addClassFrom(g, recipe('jockey')); addClassFrom(g, recipe('mains'), mains)
  g.lineFillSetup = [['Runs one pump from', 'Main Pumps'], ['Start speed', '50 %'], ['Done at', '70 psi, held for 30 s'], ['Gives up after', '60 min (alarm only)']]
  wire(g)
  return g
}
