/* Start Up: the one deliberate moment when a station that has been set up is checked, proved and put to
   work. Until it has been run once, no Group leaves Off. It runs a list of checks, walks through each
   output that has not been proved (switch it on, then Pass or Fail), asks which Groups to put in Auto,
   and writes the commissioning record.

   SIMULATED in this page: nothing is wired behind it, so the checks marked `simulated` below always
   pass and an output's test switches nothing on. Each check is one function returning { ok, detail },
   so the controller can answer it for real without the panel changing. */
import { station } from '../data/station.svelte'
import { setMode } from '../data/actions'
import { testSignal } from '../data/signals'
import type { Group, Instrument } from '../data/types'
import { showTime } from '../stores/display.svelte'
import { events } from '../stores/events.svelte'
import { prompt } from '../stores/prompt.svelte'
import { session } from '../stores/session.svelte'
import { system } from '../stores/system.svelte'
import { close as closeTour } from './tour.svelte'
import { incomplete, setupHolds, unfinished } from './ready'
import { who } from './structure'

/** The record kept once a station has been through Start Up */
export interface Commissioned { when: string; by: string; version: string; station: string; serial: string; salesOrder: string; checks: string; outputs: string; auto: string }
export interface Check { id: string; label: string; state: 'waiting' | 'running' | 'pass' | 'fail' | 'skip'; detail: string }
/** `on`: the output is switched on now, by the On button. `tested`: it has been on and off again, and waits to be judged. */
export interface Proof { id: string; result: '' | 'tested' | 'pass' | 'fail' | 'skip'; on?: boolean }
type Stage = 'checks' | 'proof' | 'finish' | 'done'

const demoRecord = (): Commissioned => ({ when: 'Nov 12, 2026 2:40 PM', by: 'M. Chen', version: system.version, station: station.name, serial: system.unit.serial, salesOrder: system.unit.salesOrder,
  checks: '5 of 5 passed', outputs: 'All proved', auto: station.groups.map((g) => g.name).join(', ') })

class StartUp {
  record = $state<Commissioned | null>(demoRecord())       // the page starts on the sample station, which has been commissioned
  open = $state(false)
  stage = $state<Stage>('checks')
  checks = $state<Check[]>([])
  outputs = $state<Proof[]>([])
  at = $state(0)
  /** Has this sign-in been asked, in the middle of Home, whether to start up now? Once is enough: the banner stays. */
  asked = $state(false)
  /** Group id → put it in Auto when Start Up finishes */
  auto = $state<Record<string, boolean>>({})
}
export const startup = new StartUp()
export const commissionDemo = () => { startup.record = demoRecord(); startup.open = false }
export const uncommission = () => { startup.record = null; startup.open = false }

/* ── The checks ───────────────────────────────────────────────────────── */
const inputs = () => Object.values(station.instruments).filter((i) => i.terminal && i.kind !== 'command')
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
/** ok: null means the check does not apply (nothing to check), which is not a failure */
export const CHECKS: { id: string; label: string; simulated?: boolean; run: () => { ok: boolean | null; detail: string } }[] = [
  { id: 'groups', label: 'Every group is complete', run: () => { const bad = station.groups.filter(incomplete); return { ok: !bad.length, detail: bad.length ? `${bad.map((g) => g.name).join(', ')}: incomplete` : plural(station.groups.length, 'group') } } },
  { id: 'board', label: 'Controller and I/O board answer', simulated: true, run: () => ({ ok: true, detail: 'Both answered' }) },
  { id: 'inputs', label: 'Readings and contacts are received', simulated: true, run: () => { const all = inputs(), bad = all.filter((i) => i.quality !== 'ok'); return { ok: !bad.length, detail: bad.length ? `No signal from ${bad[0].name}${bad.length > 1 ? ` and ${bad.length - 1} more` : ''}` : `${all.length} of ${all.length}` } } },
  { id: 'cloud', label: 'Cloud connection is reached', simulated: true, run: () => (system.cloud.broker ? { ok: true, detail: system.cloud.broker } : { ok: null, detail: 'Not set up' }) },
  { id: 'safeties', label: 'Safeties are on', run: () => { const off = station.safeties.filter((s) => !s.enabled); return { ok: true, detail: off.length ? `${station.safeties.length - off.length} on, ${off.length} switched off` : `${plural(station.safeties.length, 'safety', 'safeties')} on` } } },
]
export const checking = () => startup.checks.some((c) => c.state === 'waiting' || c.state === 'running')
export const checksFailed = () => startup.checks.some((c) => c.state === 'fail')

/** May Start Up be run now? It needs a station with nothing missing, at rest, since it switches outputs on. */
export function startBlocked(): string | null {
  if (!session.can('Factory')) return 'Only Factory can run Start Up.'
  if (!station.groups.length) return 'Add a group first.'
  if (unfinished()) return 'A group is incomplete. Each one says what it is missing on its page.'
  const on = station.groups.find((g) => g.mode !== 'Off')
  return on ? `Put ${on.name} in Off first: Start Up switches outputs on to prove them.` : null
}
/** Has every Group what it needs, with Start Up still to run? */
export const readyToStart = () => !unfinished() && !startup.record
/** Why a Group must stay in Off: it is incomplete, or the station has not been through Start Up */
export const holds = (g: Group): string | null => setupHolds(g) ?? (startup.record ? null : 'Start Up has not been run.')
/** Is the Home banner about setup showing? Factory only. While it is, the winterization reminder waits. */
export const setupShowing = () => session.can('Factory') && (unfinished() || !startup.record)

const STEP_MS = 350                                        // long enough to see each check being made
let run = 0
export function runChecks() {
  const mine = ++run
  startup.stage = 'checks'
  startup.checks = CHECKS.map((c) => ({ id: c.id, label: c.label, state: 'waiting', detail: '' }))
  const next = (n: number) => {
    if (mine !== run || !startup.open || n >= CHECKS.length) return
    startup.checks[n].state = 'running'
    setTimeout(() => {
      if (mine !== run || !startup.open) return
      const r = CHECKS[n].run()
      startup.checks[n].state = r.ok === null ? 'skip' : r.ok ? 'pass' : 'fail'; startup.checks[n].detail = r.detail
      next(n + 1)
    }, STEP_MS)
  }
  next(0)
}
export function begin() {
  const why = startBlocked()
  if (why) return prompt.info({ title: 'Start Up', text: why, rows: [] })
  closeTour()
  startup.open = true; startup.outputs = []; startup.at = 0
  startup.auto = Object.fromEntries(station.groups.map((g) => [g.id, true]))
  runChecks()
}
/** Ask once per sign-in, when Factory is on Home and every Group is complete. "Not Yet" leaves the green banner as the way back. */
export function offer() {
  startup.asked = true
  prompt.confirm({ title: 'Ready to Start Up', text: 'Every group is complete and in Off. Start Up checks the station, proves each output and puts the groups in Auto. It can also be run later from the green banner on Home.', yes: 'Start Up', no: 'Not Yet', tone: 'go', run: begin })
}
export const shut = () => { for (const p of startup.outputs) p.on = false; startup.open = false; run++ }   // nothing is left switched on

/* ── Signal proof: each output that has not been proved, one at a time ── */
export const signalOf = (p: Proof): Instrument | undefined => station.instruments[p.id]
export function toProof() {
  if (startup.stage !== 'checks' || checking() || checksFailed()) return
  if (!startup.outputs.length) startup.outputs = Object.values(station.instruments).filter((i) => i.kind === 'command' && i.terminal && !i.tested).map((i) => ({ id: i.id, result: '' }))
  startup.at = startup.outputs.findIndex((p) => p.result === '' || p.result === 'tested')
  startup.stage = startup.at < 0 ? 'finish' : 'proof'
}
const onward = () => { startup.at = startup.outputs.findIndex((p) => p.result === '' || p.result === 'tested'); if (startup.at < 0) startup.stage = 'finish' }
/** Switch the output on, and leave it on until Off is pressed. (Nothing is wired behind this page, so nothing moves.) */
export function switchOn() { const p = startup.outputs[startup.at]; if (p && signalOf(p)) p.on = true }
/** Off again: it has now been tried, and can be judged */
export function switchOff() { const p = startup.outputs[startup.at], i = p && signalOf(p); if (i && p.on) { p.on = false; if (testSignal(i)) p.result = 'tested' } }
/** On, then off, in one go */
export function test() { switchOn(); switchOff() }
/** Someone at the equipment says whether it ran */
export function judge(passed: boolean) {
  const p = startup.outputs[startup.at], i = p && signalOf(p)
  if (!i || p.result !== 'tested' || p.on) return
  p.result = passed ? 'pass' : 'fail'
  if (!passed) { i.tested = undefined; events.log('service', `${i.name} failed its test on ${i.terminal}`, who()) }
  onward()
}
export function skip(all = false) {
  for (const [n, p] of startup.outputs.entries()) if ((all || n === startup.at) && (p.result === '' || p.result === 'tested')) { p.on = false; if (p.result === 'tested') signalOf(p)!.tested = undefined; p.result = 'skip' }
  onward()
}
const tally = (r: Proof['result']) => startup.outputs.filter((p) => p.result === r).length
export function outputsSay(): string {
  const pass = tally('pass'), fail = tally('fail'), skipped = tally('skip')
  if (!startup.outputs.length) return 'All proved earlier'
  return [pass && `${pass} passed`, fail && `${fail} failed`, skipped && `${skipped} skipped`].filter(Boolean).join(', ')
}
export const failedOutputs = () => startup.outputs.filter((p) => p.result === 'fail').map((p) => signalOf(p)?.name ?? '')

/* ── The finish ───────────────────────────────────────────────────────── */
export function finish() {
  if (startup.stage !== 'finish') return
  const now = new Date(), passed = startup.checks.filter((c) => c.state === 'pass').length, ran = startup.checks.filter((c) => c.state !== 'skip').length
  const chosen = station.groups.filter((g) => startup.auto[g.id])
  startup.record = { when: `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} ${showTime(now.getTime())}`, by: who() || 'Factory', version: system.version,
    station: station.name, serial: system.unit.serial, salesOrder: system.unit.salesOrder, checks: `${passed} of ${ran} passed`, outputs: outputsSay(), auto: chosen.map((g) => g.name).join(', ') || 'None' }
  for (const g of chosen) setMode(g, 'Auto')
  events.log('service', `Station commissioned. Checks: ${startup.record.checks}. Outputs: ${startup.record.outputs.toLowerCase()}. In Auto: ${startup.record.auto}.`, startup.record.by)
  startup.stage = 'done'
}
/** The record as rows, for the panel and the Setup Tour page */
export const recordRows = (r: Commissioned): [string, string][] => [['Commissioned', `${r.when} · ${r.by}`], ['Station', r.station || 'Not named'], ['Serial', r.serial || 'Not entered'], ['Sales order', r.salesOrder || 'Not entered'],
  ['Software', r.version], ['Checks', r.checks], ['Outputs', r.outputs], ['Put in Auto', r.auto]]
