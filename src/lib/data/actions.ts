/* Everything a signed-in person can do. Each action checks who is signed in, changes the station and
   adds an entry to Event History. In the real HMI these send a command to the controller and the screen
   shows what the controller reports back; here they change the sample station directly.
   Operator: acknowledge alarms, change a Group's mode or setpoint, mark a service as done.
   Factory: all of that, plus running a Device by hand, bypassing a safety, forcing a signal, Line Fill
   and changing set-up values.
   Acknowledging an alarm never resets it. A hard fault or a shutdown is reset separately, in the way the
   station was set up: a button on this screen (by the role chosen) or the reset switch on the panel. */
import { lockout, station } from './station.svelte'
import { events, stamp } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'
import { setupHolds } from '../wizard'
import { announce, BANNER_SECONDS } from '../stores/announce.svelte'
import { display } from '../stores/display.svelte'
import { system } from '../stores/system.svelte'
import { activeClass, atCapacity, fmt, goalProgress, heldOffBy, LEAK_MINUTES } from './logic'
import { tickLockouts } from './lockouts'
import { LOCKOUT_MAX, type Alarm, type Device, type DeviceClass, type Group, type GroupMode, type Lockout, type Reminder } from './types'

const who = () => session.user?.name ?? ''
const allDevices = () => station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices))
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' })

/** A device's run command and running confirmation follow what it is doing */
function drive(d: Device, running: boolean) {
  for (const id of d.instruments.slice(0, 2)) station.instruments[id].value = running
}

/* What to put back when a raised alarm is reset (see the test alarms at the end of this file) */
const resets = new Map<string, () => void>()

/** Does this alarm latch until it is reset? A hard fault and a shutdown do. A warning and a soft fault
    clear by themselves. */
export const needsReset = (a: Alarm) => a.severity === 'fault' || a.severity === 'critical'

/** Acknowledge an alarm: "I have seen it". It stops being announced and is marked acknowledged.
    It never resets anything. */
export function acknowledge(a: Alarm): boolean {
  if (!session.can('Operator') || a.acknowledged) return false
  a.acknowledged = true
  announce.drop(a.id)
  events.log('alarm', `${a.name} acknowledged`, who())
  return true
}

/** Why an alarm can't be reset from this screen right now, or null when it can */
export function resetBlocked(a: Alarm): string | null {
  if (!needsReset(a)) return 'It clears by itself.'
  if (station.faults.reset === 'Panel switch') return 'Reset it with the reset switch on the panel.'
  if (!session.user) return `Sign in${station.faults.resetBy === 'Factory' ? ' as Factory' : ''} to reset it.`
  if (!session.can(station.faults.resetBy)) return 'Only Factory can reset it.'
  return null
}
/** Put back what the fault shut down, and take the alarm off the list */
function clear(a: Alarm, by: string) {
  announce.drop(a.id)
  const undo = resets.get(a.id)
  const d = undo ? undefined : allDevices().find((x) => x.id === a.route.at(-1))
  if (undo) { undo(); resets.delete(a.id) }
  if (d && d.state === 'faulted') {
    d.state = 'stopped'; d.fault = undefined; d.retries = undefined
    for (const p of d.protections) if (p.state === 'tripped') { p.state = 'clear'; p.reading = 'Reset' }
    for (const s of station.safeties) if (s.assignedTo === d.name && s.state === 'tripped') { s.state = 'clear'; s.reading = 'Reset'; s.closeness = 0 }
  }
  station.alarms.splice(station.alarms.findIndex((x) => x.id === a.id), 1)
  events.log('alarm', `${a.name} reset`, by)
}
/** Reset a hard fault or a shutdown from the screen */
export function reset(a: Alarm): boolean {
  if (resetBlocked(a)) return false
  clear(a, who())
  return true
}
/** The reset switch on the panel was pressed: every hard fault and shutdown is reset. (In this prototype
    Factory can press it from I/O Diagnostics.) */
export function panelReset(): number {
  if (!session.can('Factory')) return 0
  const latched = station.alarms.filter(needsReset)
  for (const a of latched) clear(a, 'Panel switch')
  return latched.length
}

/* What each Group's devices were doing before it left Auto, so going back to Auto picks up where it was.
   (The real controller decides this for itself.) */
const before = new Map<string, Map<string, Pick<Device, 'state' | 'speed' | 'atMaximum'>>>()

/** Change a Group's mode. Off stops its pumps; Manual leaves them as they are for a person to run;
    Auto hands control back to the station. */
export function setMode(g: Group, mode: GroupMode): boolean {
  if (!session.can('Operator') || g.mode === mode) return false
  if (mode !== 'Off' && setupHolds(g)) return false                       // a Group still being set up stays in Off until Done
  const pumps = g.classes.filter((c) => c.kind === 'pump').flatMap((c) => c.devices)
  if (g.mode === 'Auto') before.set(g.id, new Map(pumps.map((d) => [d.id, { state: d.state, speed: d.speed, atMaximum: d.atMaximum }])))
  if (mode === 'Off') for (const d of pumps) if (d.state === 'running') { d.state = 'stopped'; d.atMaximum = false; drive(d, false) }
  if (mode === 'Auto') {
    const was = before.get(g.id)
    for (const d of pumps) {
      const w = was?.get(d.id)
      if (w && d.state !== 'faulted' && w.state !== 'faulted') { Object.assign(d, w); drive(d, w.state === 'running') }
    }
    before.delete(g.id)
  }
  events.log('change', `${g.name} mode changed from ${g.mode} to ${mode}`, who())
  g.mode = mode
  return true
}

/** The range a setpoint may be set to: a sensible window around what was configured */
export function setpointLimits(g: Group): { min: number; max: number } {
  const t = g.goal?.target ?? 0
  return { min: Math.round(t * 0.5), max: Math.round(t * 1.3) }
}
export function setSetpoint(g: Group, value: number): boolean {
  if (!session.can('Operator') || !g.goal) return false
  const { min, max } = setpointLimits(g)
  if (Number.isNaN(value) || value < min || value > max) return false
  events.log('change', `${g.name} setpoint changed from ${g.goal.target} ${g.goal.unit} to ${value} ${g.goal.unit}`, who())
  g.goal.target = value
  return true
}

/** Why a device can't be run by hand right now, or null when it can */
export function manualBlocked(g: Group, d: Device): string | null {
  if (!session.can('Factory')) return 'Only Factory can run a device by hand.'
  if (g.mode !== 'Manual') return `Put ${g.name} in Manual first. In ${g.mode}, the station decides.`
  if (d.state === 'faulted') return 'It has a hard fault. Reset the fault first.'
  return null
}
/** Start or stop a device by hand. Its own protections still apply. */
export function runByHand(g: Group, d: Device, run: boolean): boolean {
  if (manualBlocked(g, d) || (d.state === 'running') === run) return false
  d.state = run ? 'running' : 'stopped'
  if (run) { d.starts += 1; if (d.drive === 'VFD') d.speed = 50; d.reachedSpeed = true }
  d.atMaximum = run && d.drive !== 'VFD'
  drive(d, run)
  events.log('manual', `${d.name} ${run ? 'started' : 'stopped'} by hand`, who())
  return true
}

/** Line Fill: a temporary goal that fills an empty pipe gently before normal running. It can only be
    started while the Group's pumps are stopped. */
export function lineFillBlocked(g: Group): string | null {
  if (!session.can('Operator')) return 'Sign in to start Line Fill.'
  if (!g.lineFill && g.classes.some((c) => c.kind === 'pump' && c.devices.some((d) => d.state === 'running'))) return 'Its pumps must be stopped first. Put the group in Off.'
  return null
}
export function setLineFill(g: Group, on: boolean): boolean {
  if (!g.lineFillSetup || g.lineFill === on || lineFillBlocked(g)) return false
  g.lineFill = on
  events.log('change', `${g.name} Line Fill ${on ? 'started' : 'ended'}`, who())
  return true
}

/** Mark a service as done: its counter goes back to zero */
export function serviceDone(r: Reminder): boolean {
  if (!session.can('Operator')) return false
  events.log('service', `${r.item} marked done on ${r.on} (was at ${fmt(r.current)} of ${fmt(r.interval)} ${r.unit})`, who())
  r.current = 0
  r.lastServiced = `${today()} · ${who()}`
  return true
}

/* ── Factory: safety bypass, forced signals, and changing settings ────── */
import { forces, FORCE_MINUTES } from '../stores/edits.svelte'
import type { Instrument, Safety } from './types'

export const BYPASS_MINUTES = 30
/** Bypass a safety for a while (the design's "timed override"): it is ignored until the time runs out,
    then goes back to watching by itself. Only safeties set up to allow it can be bypassed. */
export function bypass(s: Safety, now = Date.now()): boolean {
  if (!session.can('Operator') || !s.allowBypass || !s.enabled || s.state === 'bypassed') return false
  s.stateBefore = s.state
  s.state = 'bypassed'
  s.bypassUntil = now + BYPASS_MINUTES * 60_000
  events.log('change', `${s.name} (${s.assignedTo}) bypassed for ${BYPASS_MINUTES} min`, who())
  return true
}
export function endBypass(s: Safety, by = who()): boolean {
  if (s.state !== 'bypassed') return false
  s.state = s.stateBefore ?? 'clear'
  s.bypassUntil = s.stateBefore = undefined
  events.log('change', `${s.name} (${s.assignedTo}) bypass ended`, by)
  return true
}

/** Why a signal can't be forced right now, or null when it can */
export function forceBlocked(i: Instrument): string | null {
  if (!session.can('Factory')) return 'Only Factory can force a signal.'
  if (i.kind !== 'command') return 'Only commands going out can be forced.'
  if (station.groups.some((g) => g.mode === 'Shutdown')) return 'A shutdown is latched. Forcing is refused until it is reset.'
  return null
}
/** Force a command on or off for a test. It goes back by itself after FORCE_MINUTES. */
export function force(i: Instrument, value: boolean, now = Date.now()): boolean {
  if (forceBlocked(i)) return false
  const was = forces.list[i.id]?.was ?? (i.value as boolean)
  forces.list[i.id] = { value, was, until: now + FORCE_MINUTES * 60_000 }
  i.value = value
  events.log('manual', `${i.name} forced ${value ? 'on' : 'off'} for ${FORCE_MINUTES} min`, who())
  return true
}
export function release(i: Instrument, by = who()): boolean {
  const f = forces.list[i.id]
  if (!f) return false
  i.value = f.was
  delete forces.list[i.id]
  events.log('manual', `${i.name} released`, by)
  return true
}

/** Called every second: end any bypass or forced signal whose time is up */
export function expire(now: number) {
  runFlushes(now)
  for (const s of station.safeties) if (s.state === 'bypassed' && s.bypassUntil !== undefined && now >= s.bypassUntil) endBypass(s, 'Station')
  for (const [id, f] of Object.entries(forces.list)) if (now >= f.until) release(station.instruments[id], 'Station')
  if (announce.banner && now >= announce.banner.until) announce.banner = null
}

/* ── Goal not met at maximum (possible leak) ──────────────────────────── */

export const leakId = (g: Group) => `leak-${g.id}`
/** Each second: a Group whose last Class has been at maximum with the goal still not met for its set time
    gets a warning. The pumps keep running. The warning clears by itself once that is no longer so. */
export function watchCapacity(now: number) {
  for (const g of station.groups) {
    const n = station.alarms.findIndex((a) => a.id === leakId(g))
    if (!atCapacity(g)) {
      g.capacitySince = undefined
      if (n >= 0) { announce.drop(leakId(g)); const [a] = station.alarms.splice(n, 1); events.log('alarm', `${a.name} cleared on ${g.name}`, 'Station') }
      continue
    }
    g.capacitySince ??= now
    const minutes = g.leakMinutes ?? LEAK_MINUTES
    if (n >= 0 || now - g.capacitySince < minutes * 60_000) continue
    const active = activeClass(g)
    raise({ id: leakId(g), severity: 'warning', name: 'Goal Not Met at Maximum', on: g.name, route: ['home', g.id], since: stamp(),
      why: `${active?.name ?? 'The last class'} has been at maximum for ${minutes} min and ${g.goal!.measure.toLowerCase()} is still ${goalProgress(g)!.text}.`,
      consequence: 'The pumps keep running.', recovery: 'Check for a leak or an open line. Clears itself when the goal is met.', acknowledged: false }, now)
  }
}

/* ── Lockouts (Factory): add and delete ───────────────────────────────── */

export const lockoutFull = (g: Group) => g.lockouts.length >= LOCKOUT_MAX
/** A new lockout starts switched off and empty, so adding one never stops a Group by surprise */
export function addLockout(g: Group, name: string, source: Lockout['source'] = 'Schedule'): Lockout | null {
  if (!session.can('Factory') || lockoutFull(g) || !name.trim()) return null
  let unique = name.trim()
  for (let i = 2; g.lockouts.some((l) => l.name === unique); i++) unique = `${name.trim()} ${i}`
  g.lockouts.push(lockout(unique, { enabled: false, source }))
  events.log('change', `Lockout "${unique}" added to ${g.name}`, who())
  return g.lockouts[g.lockouts.length - 1]
}
export function setLockoutEnabled(g: Group, l: Lockout, on: boolean): boolean {
  if (!session.can('Factory')) return false
  l.enabled = on
  events.log('change', `Lockout "${l.name}" on ${g.name} switched ${on ? 'on' : 'off'}`, who())
  return true
}
/** Each second: work out which lockouts are engaged. A Group in Auto that becomes held off has its running
    pumps stopped; when the lockout releases, those pumps start again. Nobody resets anything. */
export function watchLockouts(now: number) {
  for (const g of station.groups) {
    const was = !!heldOffBy(g)
    for (const l of tickLockouts(g, now)) events.log('change', `${g.name}: lockout "${l.name}" ${l.engaged ? 'engaged' : 'released'}`, 'Station')
    const held = !!heldOffBy(g)
    if (held === was || g.mode !== 'Auto') continue
    const pumps = g.classes.filter((c) => c.kind === 'pump').flatMap((c) => c.devices)
    if (held) {
      g.heldPumps = pumps.filter((d) => d.state === 'running').map((d) => d.id)
      for (const d of pumps) if (d.state === 'running') { d.state = 'stopped'; d.atMaximum = false; drive(d, false) }
    } else {
      for (const d of pumps) if (g.heldPumps?.includes(d.id) && d.state === 'stopped') { d.state = 'running'; d.starts += 1; drive(d, true) }
      g.heldPumps = undefined
    }
  }
}
export function removeLockout(g: Group, l: Lockout): boolean {
  const n = g.lockouts.findIndex((x) => x.name === l.name)
  if (!session.can('Factory') || n < 0) return false
  g.lockouts.splice(n, 1)
  events.log('change', `Lockout "${l.name}" deleted from ${g.name}${l.engaged ? ' (it was holding the group off)' : ''}`, who())
  return true
}

/* ── Filters: flush now (Operator) ────────────────────────────────────── */

export const FLUSH_SECONDS = 20
const flushing = (c: DeviceClass) => c.devices.some((d) => d.flushUntil !== undefined || d.state === 'running')
export function flushBlocked(c: DeviceClass): string | null {
  if (!session.can('Operator')) return session.user ? 'Only Operator or Factory can start a flush.' : 'Sign in to start a flush.'
  if (flushing(c)) return 'A flush is already running.'
  if (!c.devices.some((d) => d.filterMode !== 'Off')) return 'Every filter is switched off.'
  return null
}
/** Flush every filter that is not switched off, one after another, starting now */
export function flushNow(c: DeviceClass, now = Date.now()): boolean {
  if (flushBlocked(c)) return false
  c.devices.filter((d) => d.filterMode !== 'Off').forEach((d, i) => { d.flushFrom = now + i * FLUSH_SECONDS * 1000; d.flushUntil = now + (i + 1) * FLUSH_SECONDS * 1000 })
  events.log('manual', `${c.name} flush started from the screen`, who())
  runFlushes(now)
  return true
}
function runFlushes(now: number) {
  for (const d of allDevices()) {
    if (d.runUntil !== undefined && now >= d.runUntil) { d.runUntil = undefined; if (d.state === 'running') { d.state = 'stopped'; drive(d, false) } }
    if (d.flushUntil === undefined || d.flushFrom === undefined) continue
    if (now >= d.flushUntil) { d.state = 'stopped'; d.starts += 1; d.lastFlush = 'Just now'; d.flushFrom = d.flushUntil = undefined; drive(d, false) }
    else if (now >= d.flushFrom && d.state !== 'running') { d.state = 'running'; drive(d, true) }
  }
}

/* ── Vacuum: run a re-prime now (Operator) ────────────────────────────── */

export const REPRIME_SECONDS = 30
const reprimePump = (g: Group) => g.classes.flatMap((c) => c.devices).find((d) => d.type === 'pump')
export function reprimeBlocked(g: Group): string | null {
  const d = reprimePump(g)
  if (!session.can('Operator')) return session.user ? 'Only Operator or Factory can run a re-prime.' : 'Sign in to run a re-prime.'
  if (!d) return 'This group has no pump.'
  if (d.state === 'running') return 'The vacuum pump is already running.'
  if (d.state === 'faulted') return `${d.name} has a fault. Reset it first.`
  if (g.mode === 'Off' || g.mode === 'Shutdown') return `${g.name} is ${g.mode === 'Off' ? 'in Off' : 'shut down'}.`
  return null
}
/** Run the vacuum pump once, now, for a set time. It then stops and the group carries on as before. */
export function reprimeNow(g: Group, now = Date.now()): boolean {
  const d = reprimePump(g)
  if (reprimeBlocked(g) || !d) return false
  d.state = 'running'; d.starts += 1; d.runUntil = now + REPRIME_SECONDS * 1000
  drive(d, true)
  events.log('manual', `${g.name}: re-prime started from the screen`, who())
  return true
}

/* ── The panel: flow counter and restart ──────────────────────────────── */

/** Zero a Group's resettable flow total. Its lifetime total can never be reset. Totals are billed against, so
    the reset is recorded with who did it. */
export function resetGroupFlow(g: Group): boolean {
  const f = g.flowTotals
  if (!session.can('Factory') || !f || f.resettable === 0) return false
  events.log('change', `${g.name} resettable flow total reset to 0 (it was ${fmt(f.resettable)} gal)`, who())
  f.resettable = 0; f.since = today(); f.by = who()
  return true
}

/* ── Classes: add to the one before, or replace it ────────────────────── */

/** Set how a Class joins the one before it, and put the pumps where that leaves them: with "add" the Class
    before the one working runs on at maximum; with "replace" it is stopped. Only acts in Auto. */
export function setEntry(g: Group, c: DeviceClass, entry: 'add' | 'replace'): boolean {
  if (!session.can('Factory') || c.kind !== 'pump' || (c.entry ?? 'replace') === entry) return false
  c.entry = entry
  events.log('change', `${c.name} now ${entry === 'add' ? 'adds to' : 'replaces'} the class before it`, who())
  const order = g.classes.filter((x) => x.kind === 'pump'), active = activeClass(g)
  if (g.mode !== 'Auto' || !active || !g.goal) return true
  let keep = true                                                                // walking back from the Class doing the work
  for (let i = order.findIndex((x) => x.id === active.id); i > 0; i--) {
    keep = keep && order[i].entry === 'add'
    for (const d of order[i - 1].devices) {
      if (d.state === 'faulted' || d.state === 'off') continue
      if (keep && d.state !== 'running') { d.state = 'running'; d.atMaximum = true; if (d.speed !== undefined) d.speed = 100; d.starts += 1; drive(d, true) }
      else if (!keep && d.state === 'running') { d.state = 'stopped'; d.atMaximum = false; drive(d, false) }
    }
  }
  return true
}

/* ── Winterization: a reminder once a year, on a date the site chooses ── */

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** The next "winterize by" date, how many days away it is, and whether to remind now. A site in the southern
    hemisphere simply sets a different month: the screen does not guess the climate. */
export function winterDue(now: number): { date: string; days: number; show: boolean } {
  const w = system.winter, today = new Date(now), year = today.getFullYear()
  const at = (y: number) => new Date(y, w.month - 1, w.day).getTime()
  const due = at(w.doneYear === year || now > at(year) + 60 * 86_400_000 ? year + 1 : year)
  const days = Math.ceil((due - now) / 86_400_000)
  return { date: `${MONTHS[w.month - 1]} ${w.day}`, days, show: w.on && days <= w.weeks * 7 }
}
/** Mark this year's winterization as done: the reminder goes away until next year */
export function winterDone(now = Date.now()): boolean {
  if (!session.can('Operator')) return false
  const due = winterDue(now)
  system.winter.doneYear = new Date(now + Math.max(0, due.days) * 86_400_000).getFullYear()
  events.log('service', 'Winterization marked done for this season', who())
  return true
}

/** Prove the cloud connection. In this sample it always answers; the real HMI reports what the broker said. */
export function testCloud(): boolean {
  if (!session.can('Factory') || !system.cloud.broker) return false
  system.cloud.tested = stamp()
  events.log('change', `Cloud connection tested: ${system.cloud.broker} answered`, who())
  return true
}

export const RESTART_SECONDS = 3
/** Restart the screen. The pumps keep running; whoever was signed in is signed out. */
export function restartScreen(now = Date.now()): boolean {
  if (!session.can('Operator')) return false
  events.log('change', 'Screen restarted', who())
  session.signOut()
  system.restarting = true
  system.startedAt = now + RESTART_SECONDS * 1000
  setTimeout(() => (system.restarting = false), RESTART_SECONDS * 1000)
  return true
}

/* ── Software update (About) ──────────────────────────────────────────── */

export const CHECK_SECONDS = 2
/** The newer version the sample update server offers. Once it is installed there is nothing newer. */
const OFFERED = '0.41.3'
/** Ask whether newer software is available. Anyone signed in may check. */
export function checkForUpdate(): boolean {
  if (!session.can('Operator') || system.update.state === 'checking' || system.update.state === 'installing') return false
  system.update = { state: 'checking' }
  setTimeout(() => (system.update = system.version === OFFERED ? { state: 'current', checked: Date.now() } : { state: 'available', version: OFFERED, checked: Date.now() }), CHECK_SECONDS * 1000)
  return true
}
/** Install the update that was found: the screen restarts on the new version. The pumps keep running. */
export function installUpdate(): boolean {
  const u = system.update
  if (!session.can('Factory') || u.state !== 'available' || !u.version) return false
  events.log('change', `Screen software updated from ${system.version} to ${u.version}`, who())
  system.version = u.version
  system.update = { state: 'current', checked: Date.now() }
  return restartScreen()
}

/* ── The setup wizard (not built yet) ─────────────────────────────────── */

/** Adding a Group, Class or Device needs wiring, protections and a place in the order, so it is done in the
    setup wizard. The wizard comes later; until then the buttons say so. */
export const wizardNotice = (what: 'group' | 'class' | 'device') => ({ title: 'Setup Wizard', yes: 'OK', run: () => {},
  text: `Adding a ${what} is done in the setup wizard, which walks through its signals, protections and place in the order. Every group must be Off first. The wizard is not part of this version yet.` })

/** Record that a password was changed, without the password */
export function logSecret(what: string) {
  events.log('change', `${what} changed`, who())
}
/** Record a change made in Settings */
export function logEdit(what: string, from: string, to: string) {
  events.log('change', `${what} changed from "${from}" to "${to}"`, who())
}

/* ── A new alarm arriving ─────────────────────────────────────────────── */

/** A new alarm: add it to the list and the history, wake the screensaver, and announce it.
    A warning or a soft fault gets the banner; a hard fault or a shutdown gets the pop-up. */
export function raise(a: Alarm, now = Date.now()) {
  station.alarms.push(a)
  events.log('alarm', `${a.name} raised (${a.severity === 'soft' ? 'soft fault' : a.severity === 'fault' ? 'hard fault' : a.severity === 'critical' ? 'shutdown' : 'warning'})`, 'Station')
  display.saver = false
  const live = station.alarms[station.alarms.length - 1]
  if (needsReset(a)) announce.urgent.push(live)
  else announce.banner = { alarm: live, until: now + BANNER_SECONDS * 1000 }
}

/* Test alarms (Factory, from I/O Diagnostics): one of each kind, so each can be seen and demonstrated.
   Each does to the sample station what the real condition would, and clearing or resetting undoes it.
   Soft Fault can be pressed again: each press is another failed try, and at the station's limit it turns
   into the hard fault. */
export const TEST_ALARMS = [
  { id: 'test-warning', label: 'Warning', what: 'High Pump Temperature on Main Pump 1' },
  { id: 'test-soft', label: 'Soft Fault', what: 'Main Pump 2 fails to start and tries again' },
  { id: 'test-fault', label: 'Hard Fault', what: 'Main Pump 2 is shut down' },
  { id: 'test-leak', label: 'Goal Not Met', what: 'Irrigation runs at maximum and still cannot reach its goal' },
  { id: 'test-critical', label: 'Shutdown', what: 'Low Discharge Pressure shuts Irrigation down' },
] as const
export type TestAlarmId = (typeof TEST_ALARMS)[number]['id']
export const testActive = (id: string) => station.alarms.some((a) => a.id === (id === 'test-leak' ? 'leak-irrigation' : id))
/** May this test be pressed now? Soft Fault may be pressed again until it has become the hard fault. */
export const testAvailable = (id: TestAlarmId) => (id === 'test-soft' ? !testActive('test-fault') : !testActive(id))

/** Take every test alarm away and put the station back as it was */
export function clearTests(): number {
  if (!session.can('Factory')) return 0
  const leak = resets.get('test-leak')
  if (leak) { leak(); resets.delete('test-leak'); watchCapacity(Date.now()) }   // put the readings back; the warning then clears by itself
  const tests = station.alarms.filter((a) => a.id.startsWith('test-'))
  for (const a of tests) {
    announce.drop(a.id)
    resets.get(a.id)?.(); resets.delete(a.id)
    station.alarms.splice(station.alarms.findIndex((x) => x.id === a.id), 1)
  }
  if (tests.length) events.log('alarm', `${tests.length} test ${tests.length === 1 ? 'alarm' : 'alarms'} cleared`, who())
  return tests.length
}

export function raiseTest(id: TestAlarmId, now = Date.now()): boolean {
  if (!session.can('Factory') || !testAvailable(id)) return false
  const g = station.groups[0]
  const cls = (cid: string) => g.classes.find((c) => c.id === cid)
  const since = stamp()
  const rules = station.faults
  if (id === 'test-warning') {
    const d = cls('main-pumps')?.devices[0]
    if (!d) return false
    const p = d.protections.find((x) => x.name === 'High Pump Temperature')
    const s = station.safeties.find((x) => x.name === 'High Pump Temperature' && x.assignedTo === d.name)
    const was = { reading: p?.reading, sReading: s?.reading, closeness: s?.closeness, temperature: d.temperature }
    if (p) { p.state = 'warning'; p.reading = '186 °F' }
    if (s) { s.state = 'warning'; s.reading = '186 °F'; s.closeness = 93 }
    d.temperature = 186
    resets.set(id, () => { if (p) { p.state = 'clear'; p.reading = was.reading! } if (s) { s.state = 'clear'; s.reading = was.sReading!; s.closeness = was.closeness! } d.temperature = was.temperature })
    raise({ id, severity: 'warning', name: 'High Pump Temperature', on: `${g.name} › Main Pumps › ${d.name}`, route: ['home', g.id, 'main-pumps', d.id], since,
      why: 'Motor temperature is 186 °F; the warning limit is 180 °F.', consequence: 'Station running normally. The pump stops at 200 °F.', recovery: 'Clears itself when the motor cools.', acknowledged: false }, now)
  } else if (id === 'test-leak') {
    // The last class flat out and the pressure still short, for longer than the Group allows
    const mains = cls('main-pumps')
    if (!g.goal || !mains || g.mode !== 'Auto') return false
    const was = { actual: g.goal.actual, since: g.capacitySince, pumps: mains.devices.map((d) => ({ d, state: d.state, speed: d.speed, atMaximum: d.atMaximum })) }
    for (const d of mains.devices) if (d.state !== 'faulted' && !d.retries) { d.state = 'running'; d.speed = 100; d.atMaximum = true; drive(d, true) }
    g.goal.actual = 91; station.instruments[g.goal.instrument].value = 91
    g.capacitySince = now - (g.leakMinutes ?? LEAK_MINUTES) * 60_000
    resets.set(id, () => {
      g.goal!.actual = was.actual; station.instruments[g.goal!.instrument].value = was.actual; g.capacitySince = was.since
      for (const w of was.pumps) if (w.d.state !== 'faulted') { Object.assign(w.d, { state: w.state, speed: w.speed, atMaximum: w.atMaximum }); drive(w.d, w.state === 'running') }
    })
    watchCapacity(now)
  } else if (id === 'test-soft' || id === 'test-fault') {
    const d = cls('main-pumps')?.devices[1]
    if (!d) return false
    const p = d.protections.find((x) => x.name === 'Failed to Start')
    const on = `${g.name} › Main Pumps › ${d.name}`, route = ['home', g.id, 'main-pumps', d.id]
    const soft = station.alarms.find((a) => a.id === 'test-soft')
    const tries = id === 'test-fault' ? rules.softLimit : (d.retries?.count ?? 0) + 1
    if (tries < rules.softLimit) {
      // A soft fault: it failed, and it will try again by itself
      d.retries = { count: tries, of: rules.softLimit }
      const why = `Told to run, no running confirmation within 10 s. Try ${tries} of ${rules.softLimit}.`
      if (soft) { soft.why = why; soft.acknowledged = false; events.log('alarm', `${d.name} failed to start again (try ${tries} of ${rules.softLimit})`, 'Station'); announce.banner = { alarm: soft, until: now + BANNER_SECONDS * 1000 } }
      else {
        resets.set('test-soft', () => { d.retries = undefined })
        raise({ id: 'test-soft', severity: 'soft', name: `${d.name} Failed to Start`, on, route, since, why,
          consequence: 'It is trying again by itself. The group carries on with its other pumps.',
          recovery: `Clears itself if a try works. After ${rules.softLimit} failures within ${rules.windowMinutes} min it becomes a hard fault and the pump is shut down.`, acknowledged: false }, now)
      }
    } else {
      // The limit is reached: a hard fault. The pump is shut down until it is reset.
      if (soft) { announce.drop(soft.id); resets.delete('test-soft'); station.alarms.splice(station.alarms.findIndex((a) => a.id === 'test-soft'), 1) }
      const was = { state: d.state, speed: d.speed, atMaximum: d.atMaximum }
      d.retries = undefined
      d.state = 'faulted'; d.atMaximum = false
      d.fault = `Hard fault: it failed to start ${rules.softLimit} times within ${rules.windowMinutes} min, so it has been shut down until it is reset.`
      if (p) { p.state = 'tripped'; p.reading = 'No confirmation' }
      drive(d, false)
      resets.set('test-fault', () => { Object.assign(d, was); d.fault = undefined; d.retries = undefined; if (p) { p.state = 'clear'; p.reading = 'Confirmed' } drive(d, was.state === 'running') })
      raise({ id: 'test-fault', severity: 'fault', name: `${d.name} Failed to Start`, on, route, since,
        why: `It was told to run ${rules.softLimit} times within ${rules.windowMinutes} min and never confirmed running within 10 s.`, consequence: `The pump is shut down. ${g.name} carries on with its other pumps.`, recovery: 'Hard fault. Check the pump, then reset it.', acknowledged: false }, now)
    }
  } else {
    if (!g.goal || g.mode === 'Shutdown') return false
    const pumps = g.classes.filter((c) => c.kind === 'pump').flatMap((c) => c.devices)
    const was = { mode: g.mode, actual: g.goal.actual, pumps: pumps.map((d) => ({ d, state: d.state, speed: d.speed, atMaximum: d.atMaximum })) }
    const s = station.safeties.find((x) => x.name === 'Low Discharge Pressure')
    const sWas = s && { state: s.state, reading: s.reading, closeness: s.closeness }
    for (const d of pumps) if (d.state === 'running') { d.state = 'stopped'; d.atMaximum = false; drive(d, false) }
    g.mode = 'Shutdown'; g.goal.actual = 64
    station.instruments[g.goal.instrument].value = 64
    if (s) { s.state = 'tripped'; s.reading = '64 psi'; s.closeness = 100 }
    resets.set(id, () => {
      g.mode = was.mode; g.goal!.actual = was.actual; station.instruments[g.goal!.instrument].value = was.actual
      for (const w of was.pumps) if (w.d.state !== 'faulted') { Object.assign(w.d, { state: w.state, speed: w.speed, atMaximum: w.atMaximum }); drive(w.d, w.state === 'running') }
      if (s && sWas) Object.assign(s, sWas)
    })
    raise({ id, severity: 'critical', name: 'Low Discharge Pressure', on: g.name, route: ['home', g.id], since,
      why: 'Discharge pressure fell to 64 psi; the limit is 70 psi for 10 s.', consequence: `${g.name} has shut down. Every pump in it has stopped.`, recovery: 'Shutdown. Find the cause, then reset it; the group then starts again.', acknowledged: false }, now)
  }
  return true
}
