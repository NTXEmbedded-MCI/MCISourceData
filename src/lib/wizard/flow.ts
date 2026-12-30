/* What happens when Factory taps Add Group, Add Class, Add Device or a Delete button: the questions asked,
   in the same pop-ups the rest of the page uses, and where the page goes afterwards. */
import { station } from '../data/station.svelte'
import type { Device, DeviceClass, Group, InstrumentKind } from '../data/types'
import { open } from '../stores/edits.svelte'
import { nav } from '../stores/nav.svelte'
import { prompt } from '../stores/prompt.svelte'
import { addClassFrom, CLASS_RECIPES, GOALS, goalLabel, setGoal, WANTS } from './recipes'
import { deviceNames, dropSignals, groupNames, holds, makeClass, makeDevice, makeGroup, note, removeClass, removeDevice, removeGroup, signal, structureBlocked, unique } from './structure'
import { loadDemo, setup, startFrom } from './store.svelte'
import { carryOn } from './tour.svelte'
import { bare, build } from './containers.svelte'

/** Says why not and returns true when the station's structure can't be changed right now */
function refused(title: string): boolean {
  const why = structureBlocked()
  if (why) prompt.info({ title, text: why, rows: [] })
  return !!why
}
/** Open a page with Edit already on, so what was just made can be set up straight away */
const edit = (route: string[]) => { nav.go(route); nav.editing = true }
/** A new Group opens on its own page, in Edit. If the tour was waiting for one, it carries on. */
function addedGroup(g: Group) { edit(['home', g.id]); carryOn('edit') }
/** How many: one tap on a number from 1 to 6 */
const count = (title: string, text: string, value: number, run: (n: number) => void) =>
  prompt.choose({ title, text, options: ['1', '2', '3', '4', '5', '6'], value: String(value), confirm: 'Next', run: (v) => run(Number(v)) })

const askName = (want: string, run: (name: string) => void) => prompt.text({ title: 'Group Name', text: '', value: unique(want, groupNames()), run })
/** Add Group asks only its name: a Group starts as an empty container. Its goal is chosen with Edit; its Classes are added on its page. */
export function addGroup() {
  if (refused('Add Group')) return
  askName(`Group ${station.groups.length + 1}`, (v) => { const g = makeGroup({ name: v, blurb: '', goal: null, goalPending: true }); note(`Group "${g.name}" added`); addedGroup(g) })
}
/** Change what a Group does (the Goal row under Edit). Like any change to how the station is built, every Group must be Off. */
export function changeGoal(g: Group, label: string): boolean {
  // During the setup only the kind of goal is chosen; what it reads or runs on is connected in Step 2
  if (build.on && g.goalPending) { const want = (Object.keys(WANTS) as (keyof typeof WANTS)[]).find((k) => WANTS[k] === label); if (!want) return false; g.goalWant = want; return true }
  const kind = GOALS.find((k) => k.label === label)
  if (!kind || label === goalLabel(g) || refused('Change Goal')) return false
  return setGoal(g, kind)
}
/** The choices for the Goal row: the kinds, and the Group's own goal when it holds something else */
export const goalChoices = (g: Group) => (build.on && g.goalPending ? Object.values(WANTS) : [...new Set([goalLabel(g), ...GOALS.map((k) => k.label)])])
/** Add Class asks only its name: a Class starts as an empty container for like devices. Filters, Fertigation and Line Fill are add-ons, added from their own place on the Group page. */
export function addClass(g: Group) {
  if (refused('Add Class')) return
  const pumps = g.classes.filter((c) => c.kind === 'pump')
  prompt.text({ title: 'Class Name', text: `A collection of like devices, added to the end of ${g.name}'s order.`, value: unique(`Class ${pumps.length + 1}`, g.classes.map((c) => c.name)), run: (v) => {
    const c = makeClass(g, { name: v, kind: 'pump', blurb: '', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, devices: [] })
    note(`Class "${c.name}" added to ${g.name}`); edit(['home', g.id, c.id]); carryOn('class')
  } })
}

/* ── Add-ons: Filters, Fertigation and Line Fill, each added once from the Group page ── */
export interface AddOn { id: 'filters' | 'fertigation' | 'linefill'; label: string; blurb: string; why: string | null }
/** The add-ons this Group does not have yet. `why`: the reason one cannot be added right now. */
export function addOnChoices(g: Group): AddOn[] {
  const has = (kind: string) => g.classes.some((c) => c.kind === kind)
  return [
    ...(has('filter') ? [] : [{ id: 'filters' as const, label: 'Filters', blurb: 'Self-cleaning filters on the discharge.', why: null }]),
    ...(has('fertigation') ? [] : [{ id: 'fertigation' as const, label: 'Fertigation', blurb: 'Injects fertiliser in proportion to flow.', why: null }]),
    ...(g.lineFillSetup ? [] : [{ id: 'linefill' as const, label: 'Line Fill', blurb: 'Fills an empty pipe gently before normal running.', why: lineFillFits(g) ? null : 'Needs a pressure goal and a pump class with pumps.' }]),
  ]
}
/** Add one, in place: the Group's page stays where it is and the add-on appears on it */
export function addOn(g: Group, id: AddOn['id']) {
  if (refused(`Add ${id === 'linefill' ? 'Line Fill' : id === 'filters' ? 'Filters' : 'Fertigation'}`)) return
  const make = (n: number) => { const c = addClassFrom(g, CLASS_RECIPES.find((r) => r.id === id)!, n); if (build.on) bare(c); note(`${c.name} added to ${g.name}`) }
  if (id === 'linefill') { if (lineFillFits(g)) addLineFill(g) }
  else if (id === 'filters') count('Filters', 'How many filters?', 2, make)
  else make(1)
}

/** A new Device is a copy of the last one in its Class, with its own name, signals and counters */
export function addDevice(g: Group, c: DeviceClass) {
  if (refused('Add Device')) return
  const like = c.devices[c.devices.length - 1]
  const type = like?.type ?? (c.kind === 'filter' ? 'filter' : 'pump'), drive = like?.drive ?? (c.kind === 'filter' ? 'Solenoid' : c.startType.includes('VFD') ? 'VFD' : 'Across-the-line')
  const want = like ? (/\d+$/.test(like.name) ? like.name : `${like.name} 2`) : 'Device 1'
  prompt.text({ title: 'Device Name', text: like ? `It starts as a copy of ${like.name}, with its own signals.` : '', value: unique(want, deviceNames()), run: (v) => {
    const d = makeDevice({ name: v, type, drive, off: like?.state === 'off' })
    c.devices.push(d)
    if (c.kind === 'pump' && c.maxOn === c.devices.length - 1) c.maxOn = c.devices.length            // a Class that ran all its pumps still does
    note(`Device "${d.name}" added to ${c.name}`)
    edit(['home', g.id, c.id, d.id]); carryOn('device')
  } })
}
export function askDelete(g: Group, c?: DeviceClass, d?: Device) {
  const what = d ? 'Device' : c ? 'Class' : 'Group', name = (d ?? c ?? g).name
  if (refused(`Delete ${what}`)) return
  const goes = d ? 'Its signals, its safeties and its service reminders go with it.'
    : c ? `Its ${holds([c]).replace(/^1 class and /, '')}, their signals, safeties and service reminders go with it.`
    : `Its ${holds(g.classes)}, its lockouts, safeties and signals go with it.`
  prompt.confirm({ title: `Delete ${name}?`, text: `${goes} This cannot be undone.`, yes: `Delete ${what}`, run: () => {
    const done = d && c ? removeDevice(c, d) : c ? removeClass(g, c) : removeGroup(g)
    if (done) nav.go(d && c ? ['home', g.id, c.id] : c ? ['home', g.id] : ['home'])
  } })
}

/* ── Signals: one more on a Group, Class or Device, or one fewer ───────── */
const KINDS: [label: string, kind: InstrumentKind][] = [['A reading coming in', 'reading'], ['A contact coming in', 'contact'], ['A command going out', 'command']]
/** `ids` is the list of the Group, Class or Device the signal is added to */
export function addSignal(ids: string[], owner: string) {
  if (refused('Add Instrument')) return
  prompt.choose({ title: 'Add Instrument', text: 'What kind of signal is it?', options: KINDS.map((k) => k[0]), run: (label) => {
    const kind = KINDS.find((k) => k[0] === label)![1]
    prompt.text({ title: 'Instrument Name', text: '', value: unique(`${owner} ${kind === 'reading' ? 'Reading' : kind === 'contact' ? 'Contact' : 'Command'}`.trim(), Object.values(station.instruments).map((i) => i.name)), run: (v) => {
      const id = signal(v, kind)
      ids.push(id); note(`Instrument "${station.instruments[id].name}" added to ${owner}`)
      open.signal = id                                                     // straight into its set-up: where it is wired, its unit and range
    } })
  } })
}
export function removeSignal(ids: string[], id: string) {
  const i = station.instruments[id]
  if (!i || refused('Remove Instrument')) return
  prompt.confirm({ title: `Remove ${i.name}?`, text: 'It is taken off this list. If nothing else uses it, the signal itself is deleted, and a logic block or lockout that read it is left with a blank to fill.', yes: 'Remove', run: () => {
    const n = ids.indexOf(id), name = i.name
    if (n < 0) return
    ids.splice(n, 1); dropSignals([id]); note(`Instrument "${name}" removed`)
  } })
}

/* ── Line Fill: an add-on of a Group that holds a pressure ────────────── */
/** May this Group be given Line Fill? It needs a pressure to fill to and a pump Class to fill with. */
export const lineFillFits = (g: Group) => !g.lineFillSetup && g.goal?.unit === 'psi' && g.classes.some((c) => c.kind === 'pump' && c.devices.length > 0)
function addLineFill(g: Group) {
  const from = [...g.classes].reverse().find((c) => c.kind === 'pump' && c.devices.length)!
  g.lineFillSetup = [['Runs one pump from', from.name], ['Start speed', '50 %'], ['Done at', `${Math.round(g.goal!.target * 0.7)} psi, held for 30 s`], ['Gives up after', '60 min (alarm only)']]
  note(`Line Fill added to ${g.name}`)
}
export function removeLineFill(g: Group) {
  if (refused('Remove Line Fill')) return
  prompt.confirm({ title: `Remove Line Fill from ${g.name}?`, text: 'Its settings are deleted. It can be added again from Add-Ons.', yes: 'Remove', run: () => { g.lineFill = false; delete g.lineFillSetup; note(`Line Fill removed from ${g.name}`) } })
}

/* ── Starting from a whole station ── */
export function demoStation() {
  if (refused('Demo Station')) return
  prompt.confirm({ title: 'Load the Demo station?', text: 'Cedar Bend Pump Station: four groups with sample readings, alarms and history, for showing how the screen works.', yes: 'Load Demo', run: () => { loadDemo(); nav.go(['home']) } })
}
/** Start from another station's file. Returns false, with the reason in a pop-up, when the file is refused. */
export function importStart(text: string, name: string): boolean {
  const why = startFrom(text, name)
  if (why) prompt.info({ title: 'Not Loaded', text: why, rows: [] })
  else nav.go(['home'])
  return !why
}
