/* Lockouts: what one says in words, whether its condition holds right now, and the each-second step that
   engages and releases it with its delays. A schedule is read in the station's time zone. */
import { station } from './station.svelte'
import { allowedBy, clockWords, everyDay, fmt, minutesOf, windowWords, type Status } from './logic'
import { DAYS, type Group, type Lockout } from './types'
import { display, TIME_ZONES } from '../stores/display.svelte'

const signal = (l: Lockout) => station.instruments[l.instrument]
const numeric = (l: Lockout) => typeof signal(l)?.value === 'number'
const amount = (l: Lockout, n = l.threshold) => `${fmt(n, Number.isInteger(n) ? 0 : 1)}${signal(l)?.unit ? ' ' + signal(l)!.unit : ''}`

/** What it watches: "Schedule", "Inlet Pressure", "SCADA command" */
export const watches = (l: Lockout) => (l.source === 'Instrument' ? signal(l)?.name ?? 'No instrument chosen' : 'Time range')
/** The condition that locks out, as words */
export function condition(l: Lockout): string {
  if (l.source === 'Schedule') { const w = everyDay(l.schedule); return w ? `the time is ${windowWords(w)}` : l.schedule.some((d) => d.length) ? 'the time is inside its weekly schedule' : 'no time range is set (never)' }
  const s = signal(l)
  return !s ? 'no instrument is chosen (never)' : numeric(l) ? `${s.name} ${l.is} ${amount(l)}` : `${s.name} is ${l.is === 'is on' ? 'ON' : 'OFF'}`
}
/** What it does while engaged, as words */
export function does(l: Lockout, g: Group): string {
  const unit = g.goal?.unit ?? ''
  return l.kind === 'disable' ? `hold ${g.name} off` : l.kind === 'limit' ? `limit ${g.name} to ${l.maxDevices} ${l.maxDevices === 1 ? 'pump' : 'pumps'} running`
    : l.kind === 'speed' ? `limit ${g.name} to ${l.maxSpeed} % speed` : l.kind === 'setpoint' ? `make ${g.name} hold ${fmt(l.setpoint)} ${unit}`.trim() : 'only send a notification'
}
/** "WHEN the time is 6:00 AM – 8:00 PM THEN hold Pond Fill off." */
export const sentence = (l: Lockout, g: Group) => `WHEN ${condition(l)} THEN ${does(l, g)}.`
/** The line under a lockout's name: when the Group may run, or what the reading is now */
export function detail(l: Lockout): string {
  if (l.source === 'Schedule') return l.kind === 'disable' ? allowedBy(l) ?? '' : (everyDay(l.schedule) ? `Every day ${windowWords(everyDay(l.schedule)!)}` : 'By its weekly schedule')
  const s = signal(l)
  return !s ? 'Choose an instrument' : `Now ${typeof s.value === 'boolean' ? (s.value ? 'ON' : 'OFF') : amount(l, s.value)}`
}
export function stateOf(l: Lockout): Status {
  if (!l.enabled) return { word: 'Switched Off', tone: 'standby' }
  if (!l.engaged) return { word: 'Allowing', tone: 'ok' }
  return { word: l.kind === 'disable' ? 'Holding Off' : l.kind === 'notify' ? 'Notifying' : 'Limiting', tone: 'warn' }
}

/** The day of the week (0 = Sunday) and minutes since midnight, in the station's time zone */
export function zoned(now: number): { day: number; minute: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIME_ZONES[display.timeZone] }).formatToParts(new Date(now)).map((x) => [x.type, x.value]))
  return { day: DAYS.indexOf(p.weekday as (typeof DAYS)[number]), minute: Number(p.hour) * 60 + Number(p.minute) }
}
/** Is the time inside one of the schedule's windows? A window may run past midnight into the next day. */
export function inSchedule(l: Lockout, now: number): boolean {
  const { day, minute } = zoned(now)
  const hit = (d: number, m: number) => (l.schedule[d] ?? []).some((w) => m >= minutesOf(w.start) && m < minutesOf(w.start) + w.hours * 60)
  return hit(day, minute) || hit((day + 6) % 7, minute + 1440)
}
/** Does its condition hold right now? A reading has to come back past the deadband before it stops holding. */
export function conditionNow(l: Lockout, now: number): boolean {
  if (l.source === 'Schedule') return inSchedule(l, now)
  const s = signal(l)
  if (!s || s.quality !== 'ok') return false
  if (typeof s.value === 'boolean') return s.value === (l.is === 'is on')
  const band = l.engaged ? l.deadband : 0
  return l.is === 'is above' ? s.value > l.threshold - band : l.is === 'is below' ? s.value < l.threshold + band : false
}
/** One step: engage or release each of a Group's lockouts, respecting its delays. Returns the ones that changed. */
export function tickLockouts(g: Group, now: number): Lockout[] {
  const changed: Lockout[] = []
  for (const l of g.lockouts) {
    const want = l.enabled && conditionNow(l, now)
    if (want === l.engaged) { l.condSince = undefined; continue }
    l.condSince ??= now
    const waited = now - l.condSince >= (want ? l.onDelay : l.offDelay) * 1000
    const heldLongEnough = want || !l.engagedAt || now - l.engagedAt >= l.minMinutes * 60_000
    if (!l.enabled || (waited && heldLongEnough)) { l.engaged = want; l.engagedAt = want ? now : undefined; l.condSince = undefined; changed.push(l) }
  }
  return changed
}
/** Times offered for a window's start: every half hour */
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
export const timeChoices = () => TIMES.map(clockWords)
export const timeFromWords = (words: string) => TIMES[timeChoices().indexOf(words)] ?? '00:00'

/** The parts of an instrument lockout, for the buttons that change them */
export const instrumentParts = (l: Lockout) => ({ instrument: signal(l)?.name ?? 'Choose instrument', is: l.is, numeric: numeric(l), threshold: amount(l), deadband: amount(l, l.deadband) })
/** Instruments a lockout can watch: readings and contacts (a SCADA command arrives as one of these) */
export const instrumentChoices = () => Object.values(station.instruments).filter((i) => i.kind !== 'command').map((i) => i.name)
/** Choosing an instrument makes the condition fit it: on/off for a contact, above/below for a reading */
export function setInstrument(l: Lockout, name: string) {
  const pick = Object.values(station.instruments).find((i) => i.name === name)
  if (!pick) return
  l.instrument = pick.id
  if (typeof pick.value === 'boolean') { if (l.is === 'is above' || l.is === 'is below') l.is = 'is on' } else if (l.is === 'is on' || l.is === 'is off') l.is = 'is below'
}
export const conditionChoices = (l: Lockout): Lockout['is'][] => (!signal(l) ? ['is on', 'is off', 'is above', 'is below'] : numeric(l) ? ['is above', 'is below'] : ['is on', 'is off'])
