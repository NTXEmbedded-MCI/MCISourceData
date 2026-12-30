/* The forced setup. On a panel that has never been set up, Factory is taken through six steps, each
   opened by a pop-up that names it and says what it does, and there is no way out but Back and Start Over:

     1 Build      every Group, Class and Device, as names (and each Device's type), each Group's add-ons, and its
                  details: what it is for and the kind of goal it has
     2 Endpoints  what the controller talks to: the I/O Control Board and anything else, each with its protocol and ports
     3 Connect    each port that is used: which container it serves, and what it does there
     4 Complete   the settings of each Group, Class and Device
     5 Protect    safeties, lockouts and the network (each can be skipped)
     6 Sign Off   the station's details, and who set it up

   When a step is finished a completion token is kept (who, when), saved at once, so that after a power cut the
   panel knows which steps are done and carries on at the first that is not.

   A step is named by where it is in the station ("devices:0:1" = the Devices of the second Class of the
   first Group), so the list of steps is always worked out from the station as it stands (plan()). */
import { station } from '../data/station.svelte'
import type { Device, DeviceClass, Group } from '../data/types'
import { system } from '../stores/system.svelte'
import { endpointHolds, needed } from './connect'
import { showTime } from '../stores/display.svelte'
import { addClassFrom, CLASS_RECIPES } from './recipes'
import { nav } from '../stores/nav.svelte'
import { prompt } from '../stores/prompt.svelte'
import { session } from '../stores/session.svelte'
import { blank, deviceNames, makeClass, makeDevice, makeGroup, newId, note, who, removeClass, removeDevice, removeGroup, setStation, unique } from './structure'

/** Shown to someone who is not from the factory. A PLACEHOLDER until the real number is known. */
export const FACTORY_PHONE = '(000) 000-0000'
export const MOST = 8

class Build {
  /** The panel has not been set up: Factory is held in the setup until the containers are made */
  on = $state(false)
  /** 'begin' (the choice of how to start), a step from plan(), or 'done' */
  at = $state('begin')
  /** Completion tokens: step number → who finished it and when */
  done = $state<Record<number, string>>({})
}
/** Set by the store: write what the panel remembers straight away (a token must not wait for the usual pause) */
export const hooks = { save: () => {} }
export const build = new Build()
/** Is the setup pop-up up? Only Factory is taken through it. */
export const building = () => build.on && session.can('Factory')
/** Setup has been started (or never begun) and is not finished: the screensaver stays off, and nobody but Factory gets past the pop-up */
export const pending = () => build.on
/* ── Add-ons: a question each, asked of every Group at the end of its part of Step 1 ── */
export const ADDONS = [
  { id: 'filters', kind: 'filter', label: 'Filters', ask: 'Does it have self-cleaning filters?', many: true },
  { id: 'fertigation', kind: 'fertigation', label: 'Fertigation', ask: 'Does it inject fertiliser?', many: false },
] as const
export const addOnOf = (g: Group, id: string) => g.classes.find((c) => c.kind === ADDONS.find((a) => a.id === id)?.kind)
/** Yes (with how many devices) or no. It is made as empty containers, like everything else in Step 1. */
export function setAddOn(g: Group, id: string, n: number) {
  const had = addOnOf(g, id), want = Math.max(0, Math.min(MOST, Math.round(n)))
  if (had && had.devices.length === want) return
  if (had) removeClass(g, had)
  if (want) bare(addClassFrom(g, CLASS_RECIPES.find((r) => r.id === id)!, want))
}
/** An add-on made during the setup arrives as empty containers, like everything else in Step 1: its devices' signals come from the board in Step 2 */
export function bare(c: DeviceClass) {
  const ids = [...c.instruments, ...c.devices.flatMap((d) => d.instruments)]
  c.instruments = []; for (const d of c.devices) d.instruments = []
  for (const id of ids) delete station.instruments[id]
  station.logic = station.logic.filter((b) => !b.id.endsWith(`-${c.id}`))
}

/* ── The steps ────────────────────────────────────────────────────────── */
const pumps = (g: Group) => g.classes.filter((c) => c.kind === 'pump')
export const STEPS = [
  { name: 'Build', text: 'First you make the station\'s containers: its groups, the classes in each group, the devices in each class, and any add-ons such as filters. Only their names and what kind of device each one is. Nothing is connected yet.' },
  { name: 'Endpoints', text: 'Next, say what the controller is connected to. The I/O Control Board is one endpoint and is already listed. Add any others, such as a drive or a remote rack: what it is, its protocol, and how many ports of each kind it has.' },
  { name: 'Connect', text: 'Now each port that is used is matched to a container. The list shows what every group and device still needs; tap one and pick its port. This is where a group that holds a setpoint gets its reading and its setpoint.' },
  { name: 'Complete', text: 'With everything connected, go through each group, class and device and finish its settings: bands, sequencing, delays and ratings.' },
  { name: 'Protect', text: 'Add what keeps the station safe and what it is allowed to do: safeties, lockouts and its network connection. Each of these can be skipped and done later.' },
  { name: 'Sign Off', text: 'Last, name the station and record who set it up. Then review it and start it up.' },
]
export function plan(): string[] {
  const out = ['intro:1', 'groups']
  // Add-ons (filters, fertigation) are Classes too, so they are chosen here, before anything is connected
  station.groups.forEach((g, gi) => { out.push(`pick:${gi}`, `classes:${gi}`); pumps(g).forEach((_c, ci) => out.push(`devices:${gi}:${ci}`)); out.push(`addons:${gi}`, `details:${gi}`) })
  out.push('intro:2', 'endpoints', 'intro:3', 'connect', 'intro:4')
  station.groups.forEach((g, gi) => { out.push(`cfg:${gi}`); pumps(g).forEach((c, ci) => { out.push(`cfg:${gi}:${ci}`); c.devices.forEach((_d, di) => out.push(`cfg:${gi}:${ci}:${di}`)) }) })
  return [...out, 'intro:5', 'page:safeties', 'page:lockouts', 'page:network', 'intro:6', 'about', 'signoff', 'done']
}
/** Which of the steps a place in the plan belongs to (1 to 6) */
export function stepOf(at = build.at): number {
  const list = plan(), n = list.indexOf(at)
  return n < 0 ? 0 : list.slice(0, n + 1).filter((x) => x.startsWith('intro:')).length
}
/** The steps that show the page itself, with only the menu and top bar held: the bar along the bottom drives them */
export const PAGES: Record<string, { title: string; text: string; route: string[] }> = {
  'page:safeties': { title: 'Safeties', text: 'Open a safety to set its limit, or add one of your own. Skip to leave them as they are.', route: ['alarms', 'safeties'] },
  'page:lockouts': { title: 'Lockouts', text: 'A time range or a signal that holds a group off. Add any this station has.', route: ['alarms', 'lockouts'] },
  'page:network': { title: 'Network', text: 'Wi-Fi if the panel uses it, and the cloud connection with its test.', route: ['settings', 'system', 'network'] },
}
export const paged = (at = build.at) => at.startsWith('page:') || at.startsWith('details:')
export interface Where { kind: string; g?: Group; c?: DeviceClass; d?: Device; gi: number; ci: number; di: number }
export function where(at = build.at): Where {
  const [kind, a, b, c] = at.split(':'), numbered = kind !== 'intro' && kind !== 'page', gi = numbered ? Number(a ?? -1) : -1, ci = Number(b ?? -1), di = Number(c ?? -1)
  const g = station.groups[gi], cls = g ? pumps(g)[ci] : undefined
  return { kind, g, c: cls, d: cls?.devices[di], gi, ci, di }
}
const SIDE: Record<string, string[]> = { endpoints: ['settings', 'io-mapping'], connect: ['settings', 'io-mapping'], about: ['settings', 'system', 'about'], signoff: ['settings', 'system', 'about'] }
const routeOf = (w: Where) => (PAGES[build.at]?.route ?? SIDE[w.kind] ?? baseRoute(w))
const baseRoute = (w: Where) => (w.d ? ['home', w.g!.id, w.c!.id, w.d.id] : w.c ? ['home', w.g!.id, w.c.id] : w.g && w.kind !== 'pick' ? ['home', w.g.id] : ['home'])

/** The next free "Device 3": device names are one list for the whole station */
const deviceName = () => { for (let n = 1; ; n++) if (!deviceNames().includes(`Device ${n}`)) return `Device ${n}` }
const addGroupBare = () => makeGroup({ name: `Group ${station.groups.length + 1}`, blurb: '', goal: null, goalPending: true })
const addClassBare = (g: Group) => makeClass(g, { name: `Class ${pumps(g).length + 1}`, kind: 'pump', blurb: '', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, devices: [] })
const addDeviceBare = (c: DeviceClass) => { c.devices.push(makeDevice({ name: deviceName(), type: 'pump', drive: 'Across-the-line', bare: true })); c.maxOn = c.devices.length }

/** Go to a step: its page, with at least one of what it counts already there */
export function go(at: string) {
  build.at = at
  const w = where(at)
  if (w.kind === 'groups' && !station.groups.length) addGroupBare()
  if (w.kind === 'classes' && w.g && !pumps(w.g).length) addClassBare(w.g)
  if (w.kind === 'devices' && w.c && !w.c.devices.length) addDeviceBare(w.c)
  if (w.kind === 'signoff' && !system.installer.date) system.installer.date = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
  nav.go(routeOf(where(at))); nav.editing = w.kind === 'details'; nav.fresh++
}
/** Why Next is held at this step, or null when it may go on */
export function held(): string | null {
  const w = where()
  if (w.kind === 'details' && w.g?.goalPending && !w.g.goalWant) return 'A goal is needed before going on.'
  if (build.at === 'endpoints') return endpointHolds()
  if (build.at === 'connect') { const n = needed().length; return n ? `${n} still needed. Connect each one in the list.` : null }
  if (build.at === 'signoff') return system.installer.name.trim() && system.installer.company.trim() ? null : 'Your name and company are needed.'
  return null
}
export function move(by: 1 | -1) {
  const list = plan(), n = list.indexOf(build.at)
  if (by > 0 && held()) return
  if (by < 0 && n <= 0) { build.at = 'begin'; nav.go(['home']); return }
  const to = list[Math.max(0, Math.min(list.length - 1, n + by))], was = stepOf()
  go(to)
  // Leaving a step forwards finishes it: its completion token is kept, and saved at once
  if (by > 0 && (stepOf() > was || to === 'done') && was) build.done[was] = `${who() || 'Factory'} · ${new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' })} ${showTime(Date.now())}`
  hooks.save()
}
/** Start Setup: from the first step, on whatever is there */
export function begin() { build.on = true; go('intro:1') }
/** Everything made so far is thrown away, and it begins again */
export function startOver() {
  prompt.confirm({ title: 'Start Over?', text: 'Every group, class, device and instrument made so far is deleted.', yes: 'Start Over', run: () => {
    const name = station.name, site = station.site
    setStation({ ...blank(), name, site }); system.installer = { name: '', company: '', date: '' }; build.at = 'begin'; build.done = {}; nav.go(['home']); hooks.save()
  } })
}
/** All five steps are done. What is left is to review the station and start it up. */
export function finish() {
  build.on = false; build.at = 'begin'; nav.go(['home'])
  hooks.save()
  note(`Setup finished and signed off by ${system.installer.name}, ${system.installer.company}`)
}

/* ── How many, and what each is called ────────────────────────────────── */
/** What the step on screen counts: the list, and how one is added or taken off the end */
export function counted(w = where()): { word: string; list: { id: string; name: string }[] } | null {
  if (w.kind === 'groups') return { word: 'Groups', list: station.groups }
  if (w.kind === 'classes' && w.g) return { word: 'Classes', list: pumps(w.g) }
  if (w.kind === 'devices' && w.c) return { word: 'Devices', list: w.c.devices }
  return null
}
export function setCount(n: number) {
  const w = where(), want = Math.max(1, Math.min(MOST, Math.round(n)))
  if (w.kind === 'groups') { while (station.groups.length < want) addGroupBare(); while (station.groups.length > want) removeGroup(station.groups[station.groups.length - 1]) }
  else if (w.kind === 'classes' && w.g) { const g = w.g; while (pumps(g).length < want) addClassBare(g); while (pumps(g).length > want) removeClass(g, pumps(g)[pumps(g).length - 1]) }
  else if (w.kind === 'devices' && w.c) { const c = w.c; while (c.devices.length < want) addDeviceBare(c); while (c.devices.length > want) removeDevice(c, c.devices[c.devices.length - 1]); c.maxOn = c.devices.length }
}
/** Rename the nth of what the step counts. A Device's signals are named after it, so they follow. */
export function rename(n: number, name: string) {
  const w = where(), list = counted(w)?.list, x = list?.[n]
  if (!x || !name.trim() || name.trim() === x.name) return
  const others = (w.kind === 'devices' ? deviceNames() : list!.map((y) => y.name)).filter((y) => y !== x.name), next = unique(name, others), old = x.name
  x.name = next
  x.id = ''; x.id = newId(next)                  // nothing refers to it yet, so its address can follow its name
  const ids = (x as Device | DeviceClass | Group).instruments ?? []
  for (const id of ids) { const i = station.instruments[id]; if (i?.name.startsWith(`${old} `)) i.name = unique(`${next}${i.name.slice(old.length)}`, Object.values(station.instruments).filter((y) => y !== i).map((y) => y.name)) }
}

/* ── What a card on the page behind shows: finished, the one being done, or still to come ── */
export type Mark = 'done' | 'now' | 'later' | null
export function mark(gi: number, ci = -1, di = -1): Mark {
  if (!build.on || build.at === 'begin' || stepOf() !== 1 || build.at.startsWith('intro')) return null
  const list = plan(), cur = list.indexOf(build.at), here = where()
  // While they are being counted and named, the cards all show plainly
  if (ci < 0 ? here.kind === 'groups' : di < 0 && here.kind === 'classes' && here.gi === gi) return null
  const mine = list.map((s, n) => ({ w: where(s), n })).filter(({ w }) => w.gi === gi && (ci < 0 || w.ci === ci) && (di < 0 || w.di === di) && ['pick', 'classes', 'devices', 'addons', 'details'].includes(w.kind) && (ci >= 0 ? w.kind === 'devices' : true) && di < 0)
  if (!mine.length) return 'later'
  return cur > mine[mine.length - 1].n ? 'done' : cur < mine[0].n ? 'later' : 'now'
}
export const markOf = (g: Group, c?: DeviceClass, d?: Device): Mark => mark(station.groups.indexOf(g), c ? pumps(g).indexOf(c) : -1, c && d ? c.devices.indexOf(d) : -1)
