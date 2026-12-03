/* Safeties: what one says in words, and the changes Factory can make. A safety protects equipment: when
   its condition holds for its delay it trips and acts, then restarts by itself up to a set number of
   times an hour before it latches and needs a reset. (A lockout, by contrast, never latches.)
   The built-in safeties are part of the station. Up to four more can be added on the screen; each watches
   an instrument and can be deleted. In this sample a safety's state comes from the sample data. */
import { safety, station } from './station.svelte'
import { fmt, instrumentValue, type Status } from './logic'
import { SAFETY_USER_MAX, type Safety } from './types'
import { events } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'

const who = () => session.user?.name ?? ''
/** "Below 70 psi for 10 s", "Contact open", "No confirmation within 10 s" */
export function limitWords(s: Safety): string {
  const hold = s.delay ? (s.threshold === undefined ? ` within ${s.delay} s` : ` for ${s.delay} s`) : ''
  return s.threshold === undefined ? `${s.fixed ?? 'Not set'}${hold}` : `${s.above ? 'Above' : 'Below'} ${fmt(s.threshold, Number.isInteger(s.threshold) ? 0 : 1)} ${s.unit ?? ''}`.trim() + hold
}
/** After it trips: "Latches until reset" or "Restarts after 60 s, up to 3 an hour" */
export const restartWords = (s: Safety) => (s.maxRestarts ? `Restarts after ${s.restartDelay} s, up to ${s.maxRestarts} an hour, then latches` : 'Latches until it is reset')
/** What it shows now: a user-defined one reads its instrument live */
export const readingOf = (s: Safety) => (s.userDefined && s.instrument && station.instruments[s.instrument] ? instrumentValue(station.instruments[s.instrument]) : s.reading)
export function stateOf(s: Safety): Status & { key: string } {
  if (!s.enabled) return { key: 'off', word: 'Switched Off', tone: 'standby' }
  const TONE = { tripped: 'fault', bypassed: 'warn', suppressed: 'warn', warning: 'warn', clear: 'ok' } as const
  return { key: s.state, word: s.state, tone: TONE[s.state] }
}
/** What a safety may do when it trips, by what it protects */
export const responsesFor = (s: Safety) => (s.level === 'Device' ? ['Stop the pump', 'Take the pump out of service', 'Notify only'] : s.level === 'Station' ? ['Controlled shutdown of every group', 'Notify only'] : ['Shut down the group', 'Notify only'])
/** One that may not be bypassed protects against something that must never be ignored: it cannot be switched off either */
export const locked = (s: Safety) => !s.allowBypass && !s.userDefined

export const userCount = () => station.safeties.filter((s) => s.userDefined).length
export const canAddSafety = () => userCount() < SAFETY_USER_MAX
/** Add a safety on a Group. It starts switched off, watching nothing, so it cannot trip until it is set up. */
export function addSafety(groupName: string, name: string): Safety | null {
  if (!session.can('Factory') || !canAddSafety() || !name.trim() || !station.groups.some((g) => g.name === groupName)) return null
  let unique = name.trim()
  for (let i = 2; station.safeties.some((s) => s.name === unique && s.assignedTo === groupName); i++) unique = `${name.trim()} ${i}`
  station.safeties.push(safety(unique, 'Group', groupName, 'Not chosen', { enabled: false, userDefined: true, instrument: '', fixed: 'Nothing chosen to watch yet', above: true }))
  events.log('change', `Safety "${unique}" added to ${groupName}`, who())
  return station.safeties[station.safeties.length - 1]
}
export function removeSafety(s: Safety): boolean {
  const n = station.safeties.findIndex((x) => x.name === s.name && x.assignedTo === s.assignedTo)
  if (!session.can('Factory') || !s.userDefined || n < 0) return false
  station.safeties.splice(n, 1)
  events.log('change', `Safety "${s.name}" deleted from ${s.assignedTo}`, who())
  return true
}
export function setSafetyEnabled(s: Safety, on: boolean): boolean {
  if (!session.can('Factory') || locked(s)) return false
  s.enabled = on
  events.log('change', `Safety "${s.name}" (${s.assignedTo}) switched ${on ? 'on' : 'off'}`, who())
  return true
}
/** Choose what a user-defined safety watches. A contact trips when it is ON; a reading keeps its threshold. */
export function setWatched(s: Safety, name: string) {
  const i = Object.values(station.instruments).find((x) => x.name === name)
  if (!i || !s.userDefined) return
  s.instrument = i.id; s.watches = i.name
  if (typeof i.value === 'boolean') { s.threshold = undefined; s.unit = undefined; s.fixed = `${i.name} is ON` }
  else { s.threshold ??= Math.round(i.value); s.unit = i.unit ?? ''; s.fixed = undefined }
}
