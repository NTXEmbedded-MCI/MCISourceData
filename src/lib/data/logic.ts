/* What the screens say about the station, worked out from the model. Pure functions, unit-tested
   (tests/unit/logic.test.ts). Wording follows the Interface Standards Guide: Standby (never Idle), OK,
   and Warning for anything an operator sees. */
import { LOCKOUT_KINDS, type Alarm, type Device, type DeviceClass, type Group, type Lockout, type Severity, type Station, type TimeWindow } from './types'
import { display } from '../stores/display.svelte'

export type Tone = 'ok' | 'ramp' | 'standby' | 'warn' | 'fault'
export interface Status { word: string; tone: Tone }

/** 96 → "96", 12.1 → "12.1", 1180 → "1,180" */
export function fmt(n: number, decimals = 0): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}
/** A target without trailing zeros: 12 → "12", 12.5 → "12.5" */
const plain = (n: number) => String(Math.round(n * 100) / 100)

/* Units. The station stores US units; Metric is worked out when a value is shown (Display settings).
   `gap` is for a difference between two readings (a band, a distance from the goal), which matters for
   temperature: 10 °F warmer is 5.6 °C warmer, not −12 °C. */
const METRIC: Record<string, { unit: string; factor: number; offset?: number; decimals: number }> = {
  psi: { unit: 'bar', factor: 0.0689476, decimals: 2 },
  ft: { unit: 'm', factor: 0.3048, decimals: 2 },
  gpm: { unit: 'm³/h', factor: 0.227125, decimals: 0 },
  gal: { unit: 'L', factor: 3.78541, decimals: 0 },
  '°F': { unit: '°C', factor: 5 / 9, offset: -32, decimals: 0 },
}
/** A stored value as it should be shown: its number, unit and decimals in the chosen units */
export function shown(n: number, unit: string, decimals = 0, gap = false): { n: number; unit: string; decimals: number } {
  const m = display.units === 'Metric' ? METRIC[unit] : undefined
  if (!m) return { n, unit, decimals }
  return { n: (n + (gap ? 0 : m.offset ?? 0)) * m.factor, unit: m.unit, decimals: m.decimals }
}
/** "96 psi" or "6.62 bar". trim: drop trailing zeros in US units ("Hold 12 ft", not "12.0 ft") */
export function say(n: number, unit: string, decimals = 0, o: { gap?: boolean; trim?: boolean } = {}): string {
  const s = shown(n, unit, decimals, o.gap)
  return `${o.trim && s.unit === unit ? plain(s.n) : fmt(s.n, s.decimals)} ${s.unit}`
}
/** A number typed in the shown unit, back to the unit the station stores */
export function toStored(n: number, unit: string): number {
  const m = display.units === 'Metric' ? METRIC[unit] : undefined
  return m ? Math.round((n / m.factor - (m.offset ?? 0)) * 100) / 100 : n
}

/** "Hold 100 psi" — the Group's goal as a sentence */
export function goalSentence(g: Group): string {
  if (g.lineFill) { const done = g.lineFillSetup?.find((r) => r[0] === 'Done at')?.[1]; return `Fill the line${done ? ` to ${done.split(',')[0]}` : ''}` }
  if (g.goalPending) return 'Not chosen yet'
  if (!g.goal) return 'Run'
  const { target, adjusted, unit } = g.goal
  return `Hold ${say(adjusted ?? target, unit, 0, { trim: true })}`
}

/** The setpoint in force (after lockouts and ramping) */
export const setpointInForce = (g: Group) => (g.goal ? g.goal.adjusted ?? g.goal.target : null)

export function withinBand(g: Group): boolean {
  if (!g.goal) return false
  return Math.abs(g.goal.actual - setpointInForce(g)!) <= g.goal.band
}

export const heldOffBy = (g: Group) => g.lockouts.find((l) => l.engaged && l.kind === 'disable')
/** The engaged lockout that restricts the Group most: holding it off beats limiting pumps, which beats a speed
    ceiling, which beats a setpoint override. Null when none is engaged. */
export const ruling = (g: Group): Lockout | null => g.lockouts.filter((l) => l.engaged).sort((a, b) => LOCKOUT_KINDS.indexOf(b.kind) - LOCKOUT_KINDS.indexOf(a.kind))[0] ?? null

/** "14:00" → "2:00 PM" (or "14:00" when the station shows 24-hour time) */
export function clockWords(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  if (display.timeFormat === '24-hour') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export const minutesOf = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
/** When a window ends, as a time of day */
export const windowEnd = (w: TimeWindow) => { const e = (minutesOf(w.start) + Math.round(w.hours * 60)) % 1440; return `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}` }
/** "2:00 PM – 6:00 PM" */
export const windowWords = (w: TimeWindow) => `${clockWords(w.start)} – ${clockWords(windowEnd(w))}`
/** The one window a schedule repeats every day, if that is all it is */
export function everyDay(schedule: TimeWindow[][]): TimeWindow | null {
  const first = schedule[0]?.[0]
  return first && schedule.every((d) => d.length === 1 && d[0].start === first.start && d[0].hours === first.hours) ? first : null
}
/** For a lockout that holds a Group off by schedule: when the Group may run, "Allowed 8:00 PM – 6:00 AM" */
export function allowedBy(l: Lockout): string | null {
  if (l.source !== 'Schedule') return null
  const w = everyDay(l.schedule)
  return w ? `Allowed ${clockWords(windowEnd(w))} – ${clockWords(w.start)}` : 'Allowed by its weekly schedule'
}
const pumps = (g: Group) => g.classes.filter((c) => c.kind === 'pump').flatMap((c) => c.devices)
export const isFaulted = (g: Group) => pumps(g).length > 0 && pumps(g).every((d) => d.state === 'faulted')

/** One word for what a Group is doing, the same on every screen */
export function groupStatus(g: Group): Status {
  if (isFaulted(g)) return { word: 'Fault', tone: 'fault' }
  if (g.lineFill) return { word: 'In Line Fill', tone: 'warn' }
  if (g.mode === 'Off') return { word: 'Off', tone: 'standby' }
  if (g.mode === 'Shutdown') return { word: 'Shutdown', tone: 'standby' }
  if (g.mode === 'Manual') return { word: 'Manual', tone: 'warn' }
  if (!g.enabled || heldOffBy(g)) return { word: 'Held Off', tone: 'standby' }
  if (!g.goal) return counts(g).running ? { word: 'Running', tone: 'ok' } : { word: 'Standby', tone: 'standby' }    // its goal is to run
  if (withinBand(g)) return counts(g).running ? { word: 'Holding', tone: 'ok' } : { word: 'Standby', tone: 'standby' }
  if (atCapacity(g)) return { word: 'At Capacity', tone: 'warn' }
  return { word: g.goal.actual < setpointInForce(g)! ? 'Ramping Up' : 'Ramping Down', tone: 'ramp' }
}

/** How close a Group is to its goal: how full the bar is, and the gap in words */
export function goalProgress(g: Group): { percent: number; text: string } | null {
  if (!g.goal) return null
  const target = setpointInForce(g)!
  const { actual, unit, decimals } = g.goal
  const percent = target > 0 ? Math.max(0, Math.min(100, Math.round((actual / target) * 100))) : 0
  if (withinBand(g)) return { percent, text: 'At goal' }
  return { percent, text: `${say(Math.abs(target - actual), unit, decimals, { gap: true })} ${actual < target ? 'below' : 'above'} goal` }
}

/** One word for what a Class is doing inside its Group */
export function classStatus(g: Group, c: DeviceClass): Status {
  const n = counts(c)
  if (c.devices.length && c.devices.every((d) => d.state === 'faulted')) return { word: 'Fault', tone: 'fault' }
  // An add-on is On (switched on, ready), Off, or doing its work right now: Flushing or Running
  if (c.kind === 'filter') return n.running ? { word: 'Flushing', tone: 'ramp' } : { word: 'On', tone: 'ok' }
  if (c.kind === 'fertigation') return n.running ? { word: 'Running', tone: 'ok' } : { word: 'Off', tone: 'standby' }
  if (!g.goal) return n.running ? { word: 'Running', tone: 'ok' } : { word: 'Standby', tone: 'standby' }
  // The last Class running is the one adjusting. A Class before it has handed over (its successor replaced it) or
  // is still running at maximum (its successor added to it); the ones after wait.
  const order = g.classes.filter((x) => x.kind === 'pump'), active = activeClass(g)
  if (active?.id === c.id) return classAtMaximum(c) ? { word: 'At Maximum', tone: 'ok' } : withinBand(g) ? { word: 'Running', tone: 'ok' } : { word: 'Adjusting', tone: 'ramp' }
  if (active && order.findIndex((x) => x.id === c.id) < order.findIndex((x) => x.id === active.id)) return n.running ? { word: 'At Maximum', tone: 'ok' } : { word: 'Handed Over', tone: 'standby' }
  return { word: 'Standby', tone: 'standby' }
}

/** How a pump symbol should look: spinning, spinning slowly while ramping, still, or red */
export type Motion = 'running' | 'ramping' | 'standby' | 'fault'
export function motionOf(x: Group | DeviceClass | Device, tone?: Tone): Motion {
  if ('state' in x) return x.state === 'running' ? 'running' : x.state === 'faulted' ? 'fault' : 'standby'
  if (tone === 'fault') return 'fault'
  return counts(x).running ? (tone === 'ramp' ? 'ramping' : 'running') : 'standby'
}

/** Pumps running out of pumps in total. Filters are not pumping devices, so a Group never counts them. */
export function counts(x: Group | DeviceClass): { running: number; total: number } {
  const devices = 'classes' in x ? pumps(x) : x.devices
  return { running: devices.filter((d) => d.state === 'running').length, total: devices.length }
}

export const isAvailable = (d: Device) => d.state === 'stopped'

/** The device a Class would start next: the available one with the fewest hours, or the first in order */
export function nextToStart(c: DeviceClass): Device | null {
  const free = c.devices.filter(isAvailable)
  if (!free.length || counts(c).running >= c.maxOn) return null
  return c.sequencing === 'Least runtime' ? [...free].sort((a, b) => a.hours - b.hours)[0] : free[0]
}

/** A Class is at maximum when every running device is at maximum and nothing more may start */
/** The pump Class before this one in the Group's order, if any */
export function classBefore(g: Group, c: DeviceClass): DeviceClass | null {
  const order = g.classes.filter((x) => x.kind === 'pump'), i = order.findIndex((x) => x.id === c.id)
  return i > 0 ? order[i - 1] : null
}
/** "Replaces Jockey Pump" or "Adds to Jockey Pump"; nothing for the first Class */
export function entryWords(g: Group, c: DeviceClass): string {
  const before = c.kind === 'pump' ? classBefore(g, c) : null
  return before ? `${c.entry === 'add' ? 'Adds to' : 'Replaces'} ${before.name}` : ''
}
/** The Group's pump Classes as a sentence: "PM Pump hands over to Jockey Pump, then Main Pumps add" */
export function sequenceWords(g: Group): string {
  return g.classes.filter((c) => c.kind === 'pump').map((c, i) => (i === 0 ? c.name : c.entry === 'add' ? `adds ${c.name}` : `hands over to ${c.name}`)).join(', then ')
}
/** The step the PID is asking for right now, as a share of pumping power: positive adds, negative removes, zero inside the band */
export function pidStep(g: Group): number {
  if (!g.goal || !g.pid || withinBand(g)) return 0
  const step = g.pid.kp * (setpointInForce(g)! - g.goal.actual)
  return Math.round(Math.max(-g.pid.maxStep, Math.min(g.pid.maxStep, step)) * 10) / 10
}
export function classAtMaximum(c: DeviceClass): boolean {
  const running = c.devices.filter((d) => d.state === 'running')
  return running.length > 0 && running.every((d) => d.atMaximum) && nextToStart(c) === null
}
export function classAtMinimum(c: DeviceClass): boolean {
  const running = c.devices.filter((d) => d.state === 'running')
  return running.length > 0 && running.every((d) => d.atMinimum)
}

/** The pump Class doing the work now. Classes swap: when one is at maximum and the goal is still not met,
    the Group turns it off and the next one on, so only one Class runs at a time. Inside a Class with
    several pumps they add up, one at a time. */
export function activeClass(g: Group): DeviceClass | null {
  return g.classes.filter((c) => c.kind === 'pump' && counts(c).running > 0).at(-1) ?? null
}
/** The Class the Group hands over to when the active one is at maximum, if there is one */
export function nextClass(g: Group): DeviceClass | null {
  const order = g.classes.filter((c) => c.kind === 'pump'), active = activeClass(g)
  const after = active ? order.slice(order.findIndex((c) => c.id === active.id) + 1) : order
  return after.find((c) => c.devices.some(isAvailable)) ?? null        // a Class that cannot run is skipped
}
/** The Device that starts next if the Group asks for more: another in the active Class, else the first
    of the next Class */
export function nextUp(g: Group): Device | null {
  const active = activeClass(g)
  const more = active ? nextToStart(active) : null
  if (more) return more
  const next = nextClass(g)
  return next ? nextToStart(next) : null
}

/** How hard a device is working, 0–100: its speed on a drive, all or nothing otherwise */
export const deviceLoad = (d: Device) => (d.state !== 'running' ? 0 : d.atMaximum ? 100 : d.speed ?? 100)

/** Below its goal with nothing left to give: the active Class is at maximum and there is no Class to hand
    over to. The pumps keep running; this is the flag that something is wrong, such as a leak. */
export function atCapacity(g: Group): boolean {
  if (!g.goal || withinBand(g) || g.goal.actual > setpointInForce(g)!) return false
  const active = activeClass(g)
  return !!active && classAtMaximum(active) && nextClass(g) === null
}
/** How long a Group runs at capacity before the possible-leak warning, unless the Group says otherwise */
export const LEAK_MINUTES = 10
/** "Main Pumps is at maximum and discharge pressure is still 9 psi below goal. …" */
export function capacityNote(g: Group): string | null {
  const active = activeClass(g)
  if (!atCapacity(g) || !g.goal || !active) return null
  return `${active.name} is at maximum and ${g.goal.measure.toLowerCase()} is still ${goalProgress(g)!.text}. The pumps keep running. If this goes on, check for a leak.`
}

/** What stands out when the pumps of a class are put side by side */
export function compareNotes(c: DeviceClass): string[] {
  const running = c.devices.filter((d) => d.state === 'running' && d.temperature !== undefined)
  if (running.length < 2) return [running.length ? 'Only one pump is running, so its readings have nothing to be compared with.' : 'No pump is running, so there are no live readings to compare.']
  const out: string[] = []
  for (const d of running) {
    const others = running.filter((x) => x !== d)
    const diff = Math.round(d.temperature! - others.reduce((sum, x) => sum + x.temperature!, 0) / others.length)
    if (diff >= 10) out.push(`${d.name} is running ${say(diff, '°F', 0, { gap: true })} hotter than ${others.length > 1 ? 'the others' : others[0].name}.`)
  }
  return out.length ? out : ['Nothing stands out.']
}

/** Why the next device isn't starting, most important first. Empty: nothing is in the way.
    The same list is used for a Group (no class given) and for one of its Classes. */
export function startInhibits(g: Group, c?: DeviceClass): string[] {
  const out: string[] = []
  if (g.lineFill) out.push('The group is in Line Fill, so every automatic start is held off.')
  if (g.mode !== 'Auto') out.push(`The group is in ${g.mode}, so nothing starts automatically.`)
  if (!g.enabled) out.push('The group is not enabled.')
  const lock = heldOffBy(g)
  if (lock) out.push(`Locked out by "${lock.name}".${allowedBy(lock) ? ` ${allowedBy(lock)}.` : ''}`)
  if (g.goal && withinBand(g)) {
    const { actual, unit, band, decimals } = g.goal
    out.push(`The goal is met: ${say(actual, unit, decimals)} is within ${say(band, unit, 0, { gap: true, trim: true })} of ${say(setpointInForce(g)!, unit, 0, { trim: true })}.`)
  }
  for (const cls of c ? [c] : g.classes.filter((x) => x.kind === 'pump')) {
    if (cls.kind !== 'pump') continue
    if (cls.waitingForSpeed) out.push(`Waiting for ${cls.waitingForSpeed} to reach its speed.`)
    if (cls.startDelaySeconds) out.push(`${cls.name}: start delay running, ${cls.startDelaySeconds} s left.`)
    for (const d of cls.devices) if (d.state === 'resting') out.push(`${d.name} must rest for another ${d.restSeconds ?? 0} s.`)
    if (!c && cls.id !== activeClass(g)?.id) continue    // a Group's list covers the class doing the work
    const { running } = counts(cls)
    const spare = cls.devices.find((d) => d.state === 'running' && !d.atMaximum)
    if (spare) out.push(`${spare.name} is not at its maximum yet, so it speeds up before another one starts.`)
    const limit = g.lockouts.find((l) => l.engaged && l.kind === 'limit')
    if (running >= cls.maxOn) out.push(`${cls.name} already has its maximum of ${cls.maxOn} running.`)
    else if (limit) out.push(`"${limit.name}" is limiting how many may run.`)
    else if (!cls.devices.some(isAvailable)) {
      const faulted = cls.devices.filter((d) => d.state === 'faulted').map((d) => d.name)
      out.push(faulted.length ? `No device is available: ${faulted.join(', ')} ${faulted.length > 1 ? 'are' : 'is'} faulted.` : 'No device is available: every one is already running.')
    }
  }
  const active = activeClass(g), next = nextClass(g)
  if (!c && g.settling) out.push(`Waiting ${g.settling} s for the reading to settle before handing over${next ? ` to ${next.name}` : ''}.`)
  else if (!c && active && classAtMaximum(active) && next && !withinBand(g)) out.push(`${active.name} is at maximum. Once the reading has settled, the group turns it off and ${next.name} on.`)
  if (!c && atCapacity(g)) out.push('The last class is at maximum, so there is nothing more to start.')
  return out
}

/** What a device is doing, in words */
export function deviceStatus(d: Device): Status {
  if (d.retries && d.state !== 'faulted') return { word: `Retrying ${d.retries.count} of ${d.retries.of}`, tone: 'warn' }
  switch (d.state) {
    case 'faulted': return { word: 'Hard Fault', tone: 'fault' }
    case 'resting': return { word: 'Resting', tone: 'standby' }
    case 'off': return { word: 'Off', tone: 'standby' }
    case 'running':
      if (d.type === 'filter') return { word: 'Flushing', tone: 'ramp' }
      if (d.type === 'valve') return { word: 'Open', tone: 'ok' }
      return { word: d.speed !== undefined ? `Running ${fmt(d.speed)} %` : 'Running', tone: 'ok' }
    default:
      return { word: d.type === 'valve' ? 'Closed' : 'Standby', tone: 'standby' }
  }
}

/** A Group's add-ons: equipment that works on its water (Filters, Fertigation) but is never called on to
    meet the goal. A Group only lists the ones it has. `id` is the Class id. */
export function addOns(g: Group): { id: string; name: string; status: Status }[] {
  return g.classes.filter((c) => c.kind !== 'pump').map((c) => ({ id: c.id, name: c.name, status: classStatus(g, c) }))
}

/** When a Group is allowed to run, from its schedule lockout: "Allowed 8:00 AM – 6:00 PM" */
export function allowedWindow(g: Group): string | null {
  const l = g.lockouts.find((x) => x.enabled && x.source === 'Schedule' && x.kind === 'disable')
  return l ? allowedBy(l) : null
}

/** Home: what needs someone, in words */
export interface Summary { title: string; detail: string; tone: Tone }
export function attention(s: Station): Summary {
  const [top, ...rest] = sortAlarms(s.alarms)
  if (!top) return { title: 'No active alarms', detail: 'Nothing needs you right now.', tone: 'ok' }
  return { title: top.name, detail: rest.length ? `and ${rest.length} more` : top.on, tone: severityTone(top.severity) }
}
/** Home: the most overdue service, or the next one coming due */
export function serviceSummary(s: Station): Summary {
  if (!s.reminders.length) return { title: 'No service reminders', detail: 'None are set up.', tone: 'standby' }
  const overdue = s.reminders.filter((r) => r.current >= r.interval).sort((a, b) => b.current / b.interval - a.current / a.interval)
  if (overdue.length) {
    const r = overdue[0]
    return { title: `${r.on}: ${r.item.toLowerCase()}`, detail: `Overdue by ${fmt(r.current - r.interval)} ${r.unit}${overdue.length > 1 ? ` · ${overdue.length - 1} more overdue` : ''}`, tone: 'warn' }
  }
  const r = [...s.reminders].sort((a, b) => b.current / b.interval - a.current / a.interval)[0]
  return { title: `${r.on}: ${r.item.toLowerCase()}`, detail: `Next, due in ${fmt(r.interval - r.current)} ${r.unit}`, tone: 'ok' }
}
const RANK: Record<Severity, number> = { critical: 0, fault: 1, soft: 2, warning: 3 }
/** Highest priority first; unacknowledged before acknowledged within a priority */
export function sortAlarms(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort((a, b) => RANK[a.severity] - RANK[b.severity] || Number(a.acknowledged) - Number(b.acknowledged))
}
export const severityLabel = (s: Severity) => ({ warning: 'Warning', soft: 'Soft Fault', fault: 'Hard Fault', critical: 'Shutdown' })[s]
/** Amber for what only reports or retries by itself; red for what has shut something down */
export const severityTone = (s: Severity): Tone => (s === 'warning' || s === 'soft' ? 'warn' : 'fault')

/** Everything that uses an instrument: "Irrigation (goal)", "Main Pump 1" … */
export function usedBy(s: Station, id: string): string[] {
  const out: string[] = []
  for (const g of s.groups) {
    if (g.goal?.instrument === id) out.push(`${g.name} (goal)`)
    else if (g.instruments.includes(id)) out.push(g.name)
    for (const c of g.classes) {
      if (c.instruments.includes(id)) out.push(c.name)
      for (const d of c.devices) if (d.instruments.includes(id)) out.push(d.name)
    }
  }
  return out
}

/** A reading, contact or command as text */
export function instrumentValue(i: { value: number | boolean; unit?: string; kind: string }): string {
  if (typeof i.value === 'boolean') return i.value ? 'On' : 'Off'
  return i.unit ? say(i.value, i.unit, Number.isInteger(i.value) ? 0 : 1) : fmt(i.value, Number.isInteger(i.value) ? 0 : 1)
}
