/* The station's configuration as one piece of text: backup, restore, export and import (Setup Files).
   Only how the station is set up is kept: names, goals, lockouts, logic blocks, safeties, fault rules and the values
   changed in Settings. What the station is doing (readings, running states, hours, alarms, history) is
   left out, so restoring never changes what the pumps are doing.
   A restore writes into the Groups, Classes and Devices that are there. It never adds or removes one, so
   a file from a station with a different layout is refused. */
import { station } from './station.svelte'
import type { Safety } from './types'
import { edits } from '../stores/edits.svelte'
import { events, stamp } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'
import { system } from '../stores/system.svelte'

const RUNTIME = new Set(['flowTotals', 'state', 'speed', 'atMaximum', 'atMinimum', 'reachedSpeed', 'fault', 'retries', 'restSeconds', 'temperature', 'amps', 'flow', 'hours', 'starts',
  'hoursSinceService', 'lastFlush', 'flushFrom', 'flushUntil', 'runUntil', 'engaged', 'condSince', 'engagedAt', 'heldPumps', 'reading', 'closeness', 'bypassUntil', 'stateBefore', 'actual', 'mode', 'lineFill', 'settling', 'capacitySince', 'protections'])
const FORMAT = 'floboy-configuration'
const who = () => session.user?.name ?? ''
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** The configuration as text */
export function snapshot(): string {
  // Each signal's definition (never its value), so a station can be started from this file on another panel
  const instruments = Object.values(station.instruments).map(({ id, name, kind, unit, terminal, low, high }) => ({ id, name, kind, unit, terminal, low, high }))
  const s = { name: station.name, site: station.site, endpoints: station.endpoints, instruments, groups: station.groups, logic: station.logic, faults: station.faults, safeties: station.safeties }
  const { connection, ssid, address } = system.network                        // how the panel is connected, never the Wi-Fi password
  return JSON.stringify({ format: FORMAT, version: 1, station: s, settings: edits.values, network: { connection, ssid, address }, cloud: { broker: system.cloud.broker, port: system.cloud.port, tls: system.cloud.tls }, unit: system.unit }, (k, v) => (RUNTIME.has(k) ? undefined : v), 1)
}
/** Write `from` into `to`, keeping the objects that are there (menus and screens hold on to them) */
function put(to: Record<string, unknown>, from: Record<string, unknown>) {
  for (const [k, v] of Object.entries(from)) {
    if (RUNTIME.has(k)) continue
    const now = to[k]
    if (Array.isArray(v) && Array.isArray(now) && now.length === v.length && v.every(isObj) && k !== 'lockouts' && k !== 'logic') v.forEach((x, i) => put(now[i], x))
    else if (isObj(v) && isObj(now)) put(now, v)
    else to[k] = isObj(v) || Array.isArray(v) ? structuredClone(v) : v
  }
  for (const k of Object.keys(to)) if (!(k in from) && !RUNTIME.has(k)) delete to[k]
}
/** Put a configuration back. Returns why it was refused, or null when it was applied. */
export function apply(text: string): string | null {
  let file: { format?: string; station?: Record<string, unknown>; settings?: Record<string, string>; cloud?: { broker: string; port: number; tls: boolean }; unit?: typeof system.unit; network?: { connection: string; ssid: string; address: string } }
  try { file = JSON.parse(text) } catch { return 'That file is not a FloBoy configuration.' }
  const s = file?.station
  if (file?.format !== FORMAT || !isObj(s) || !Array.isArray(s.groups)) return 'That file is not a FloBoy configuration.'
  const shape = (groups: { id: string; classes: { id: string; devices: { id: string }[] }[] }[]) => groups.map((g) => `${g.id}:${g.classes.map((c) => `${c.id}(${c.devices.map((d) => d.id)})`)}`).join(' ')
  try { if (shape(s.groups as never) !== shape(station.groups)) return 'That file is for a station with different groups, classes or devices. It was not loaded.' }
  catch { return 'That file is not a FloBoy configuration.' }
  // Only the set-up parts of the station are written; its signals, alarms, safeties and reminders are left alone
  if (typeof s.name === 'string') station.name = s.name
  if (typeof s.site === 'string') station.site = s.site
  ;(s.groups as Record<string, unknown>[]).forEach((g, i) => put(station.groups[i] as unknown as Record<string, unknown>, g))
  if (Array.isArray(s.logic)) station.logic = structuredClone(s.logic)
  // Safeties: one already here keeps what it is reading; one that is not (user-defined) comes back clear
  if (Array.isArray(s.safeties)) station.safeties = (s.safeties as Safety[]).map((saved) => {
    const here = station.safeties.find((x) => x.name === saved.name && x.assignedTo === saved.assignedTo)
    if (here) { put(here as unknown as Record<string, unknown>, saved as unknown as Record<string, unknown>); return here }
    return { ...saved, state: 'clear', reading: '—', closeness: 0 }
  })
  if (isObj(s.faults)) put(station.faults as unknown as Record<string, unknown>, s.faults)
  edits.values = { ...(file.settings ?? {}) }
  if (file.unit) system.unit = { ...system.unit, ...file.unit }
  if (file.cloud && (file.cloud.broker !== system.cloud.broker || file.cloud.port !== system.cloud.port)) system.cloud = { ...file.cloud, tested: '' }   // a different broker has not been proved
  // Wiring comes back with the configuration; whether a signal has been proved does not
  for (const i of (Array.isArray(s.instruments) ? s.instruments : []) as { id: string; terminal?: string; low?: number; high?: number }[]) {
    const here = station.instruments[i.id]
    if (here) { here.terminal = i.terminal; if (i.low !== undefined) here.low = i.low; if (i.high !== undefined) here.high = i.high }
  }
  const n = file.network
  if (n) system.network = { connection: n.connection, ssid: n.ssid, address: n.address, password: n.ssid === system.network.ssid ? system.network.password : '' }   // a different network needs its password typed again
  return null
}

const top = () => Math.max(0, ...events.list.map((e) => e.id))
/** Changes people have made since the last backup */
export const changesSince = () => (system.backup ? events.list.filter((e) => e.kind === 'change' && e.by !== 'Station' && e.id > system.backup!.mark).length : 0)
// The backup the station arrived with, so Restore has something to go back to from the start
system.backup = { when: 'Nov 12', by: 'M. Chen', data: snapshot(), mark: top() }

export function backUp(): boolean {
  if (!session.can('Factory')) return false
  events.log('change', 'Configuration backed up', who())
  system.backup = { when: stamp(), by: who(), data: snapshot(), mark: top() }
  system.note = ''
  return true
}
export function restore(): boolean {
  const b = system.backup
  if (!session.can('Factory') || !b) return false
  const n = changesSince(), refused = apply(b.data)
  if (refused) { system.note = refused; return false }
  events.log('change', `Configuration restored from the backup of ${b.when} (${n} ${n === 1 ? 'change' : 'changes'} undone)`, who())
  b.mark = top()
  system.note = `Restored the backup of ${b.when}. ${n} ${n === 1 ? 'change was' : 'changes were'} undone.`
  return true
}
export const exportName = () => `${station.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-configuration.json`
/** Load a configuration file (from a USB stick). The text is checked before anything is changed. */
export function importText(text: string, name: string): boolean {
  if (!session.can('Factory')) return false
  const refused = apply(text)
  system.note = refused ?? `Loaded ${name}.`
  if (!refused) events.log('change', `Configuration loaded from ${name}`, who())
  return !refused
}
