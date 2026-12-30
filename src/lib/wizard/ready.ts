/* Is a Group complete enough to run? The station checks itself, whether or not anyone took the tour: a
   Group that is missing something says so on its card and its page, and cannot leave Off until it is put
   right. Things worth knowing that do not stop a Group are listed on the Setup Tour page. */
import { station } from '../data/station.svelte'
import type { Group } from '../data/types'
import { session } from '../stores/session.svelte'
import { system } from '../stores/system.svelte'

/** One thing a Group is missing, and the page where it is put right */
export interface Missing { text: string; route: string[]; fix: string
  /** The signal whose set-up puts it right, when it is one on this page */
  signal?: string }
const loose = (ids: string[]) => ids.filter((id) => station.instruments[id] && !station.instruments[id].terminal)

export function missing(g: Group): Missing[] {
  const out: Missing[] = [], at = ['home', g.id]
  if (g.goalPending) out.push({ text: 'Its goal is not chosen.', route: at, fix: 'Choose Goal' })
  if (!g.classes.some((c) => c.kind === 'pump')) out.push({ text: 'It has no pump class.', route: at, fix: 'Add Class' })
  for (const c of g.classes) if (!c.devices.length) out.push({ text: `${c.name} has no devices.`, route: [...at, c.id], fix: 'Add Device' })
  // What must be wired for it to run at all: the reading it holds, and each device's command and confirmation
  if (g.goal && loose([g.goal.instrument]).length) out.push({ text: `${station.instruments[g.goal.instrument].name} is not wired.`, route: at, fix: 'Set Up', signal: g.goal.instrument })
  for (const c of g.classes) for (const d of c.devices) {
    if (!d.instruments.length) { out.push({ text: `${d.name} has no instruments.`, route: [...at, c.id, d.id], fix: 'Set Up' }); continue }
    const n = loose(d.instruments.slice(0, 2)).length
    if (n) out.push({ text: `${d.name}: ${n === 2 ? 'its command and confirmation are' : 'one signal is'} not wired.`, route: [...at, c.id, d.id], fix: 'Set Up' })
  }
  return out
}
export const incomplete = (g: Group) => missing(g).length > 0
/** Why a Group must stay in Off, or null when it may run */
export function setupHolds(g: Group): string | null {
  const m = missing(g)
  return m.length ? `Incomplete: ${m[0].text.replace(/^It has/, 'it has').replace(/^Its goal/, 'its goal')}${m.length > 1 ? ` And ${m.length - 1} more.` : ''}` : null
}
/** Is anything on the station unfinished? No Groups at all counts. */
export const unfinished = () => !station.groups.length || station.groups.some(incomplete)
/** One line for the Home banner */
export function standing(): string {
  const bad = station.groups.filter(incomplete)
  return !station.groups.length ? 'Add a group to begin.' : bad.length === 1 ? `${bad[0].name} is incomplete.` : bad.length ? `${bad.length} groups are incomplete.` : ''
}
/** Worth knowing, but nothing here stops a Group running */
export function notes(): string[] {
  const out: string[] = [], all = Object.values(station.instruments)
  const unproved = all.filter((i) => i.terminal && !i.tested).length, spare = all.filter((i) => !i.terminal).length
  const unrated = station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices)).filter((d) => d.type === 'pump' && d.drive !== 'Metering pump' && d.rating?.hp === undefined).length
  if (spare) out.push(`${spare} ${spare === 1 ? 'signal is' : 'signals are'} not assigned to a terminal.`)
  if (unproved) out.push(`${unproved} ${unproved === 1 ? 'signal has' : 'signals have'} not been tested.`)
  if (unrated) out.push(`${unrated} ${unrated === 1 ? 'pump has' : 'pumps have'} no rating entered.`)
  const codes = session.stillDefault
  if (codes.length) out.push(`The ${codes.join(' and ')} ${codes.length === 1 ? 'passcode is' : 'passcodes are'} still 0000.`)
  if (!system.cloud.broker) out.push('The cloud connection is not set up.')
  else if (!system.cloud.tested) out.push('The cloud connection has not been tested.')
  return out
}
