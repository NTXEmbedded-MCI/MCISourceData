/* A signal's set-up: where it is wired, a reading's range, and proving it works. Shown in the pop-up that
   opens from the instrument list on a Group, Class or Device page while Factory is editing. */
import { station } from './station.svelte'
import { instrumentValue } from './logic'
import { NETWORK, RANGE_HIGH, TERMINALS, type Instrument } from './types'
import type { Meta, Row, Section } from './settings'
import { events, stamp } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'

const KIND = { reading: 'A reading coming in', contact: 'A contact coming in', command: 'A command going out' }
export const UNASSIGNED = 'Not assigned'
const who = () => session.user?.name ?? ''
const num = (value: number, unit: string, set: (n: number) => void): Meta => ({ number: { value, unit, min: -10000, max: 100000 }, set: (v) => set(Number(v)) })

/** Terminals this signal could use: the free ones of its kind, the one it has, and the network */
export function terminalChoices(i: Instrument): string[] {
  const taken = Object.values(station.instruments).filter((x) => x.id !== i.id && x.terminal && x.terminal !== NETWORK).map((x) => x.terminal)
  return [UNASSIGNED, ...TERMINALS[i.kind].filter((t) => !taken.includes(t)), NETWORK]
}
/** Signals with no terminal yet, for the lists that count them */
export const unassigned = (ids: string[]) => ids.filter((id) => station.instruments[id] && !station.instruments[id].terminal)

export function signalSetup(i: Instrument): Section[] {
  const reading = i.kind === 'reading', unit = i.unit ?? ''
  return [{ title: 'Signal', rows: [
    ['Name', i.name, { set: (v) => (i.name = v) }],
    ['Kind', KIND[i.kind], { live: true }],
    // Moving a signal to another terminal means it has not been proved there
    ['Wired to', i.terminal ?? UNASSIGNED, { options: terminalChoices(i), set: (v) => { i.terminal = v === UNASSIGNED ? undefined : v; i.tested = undefined } }],
    ...(reading ? [
      ['Unit', unit || 'None', { set: (v: string) => (i.unit = v === 'None' ? undefined : v) }],
      ['Lowest signal means', `${i.low ?? 0} ${unit}`.trim(), num(i.low ?? 0, unit, (n) => (i.low = n))],
      ['Highest signal means', `${i.high ?? RANGE_HIGH[unit] ?? 100} ${unit}`.trim(), num(i.high ?? RANGE_HIGH[unit] ?? 100, unit, (n) => (i.high = n))],
    ] as Row[] : []),
  ] }]
}
/** Why a signal can't be tested right now, or null when it can */
export function testBlocked(i: Instrument): string | null {
  if (!session.can('Factory')) return 'Only Factory can test a signal.'
  if (!i.terminal) return 'Choose where it is wired first.'
  // A command is switched on to prove it, so whatever it drives must be at rest
  const g = i.kind === 'command' ? station.groups.find((x) => x.mode !== 'Off' && x.classes.some((c) => c.devices.some((d) => d.instruments.includes(i.id)))) : undefined
  return g ? `Put ${g.name} in Off first: testing switches this output on.` : null
}
/** Prove a signal and record it. An input is read; a command is switched on for a moment. In this sample
    nothing is wired, so the test reports what the page has; the real HMI reports what the board saw. */
export function testSignal(i: Instrument): string {
  if (testBlocked(i)) return ''
  i.tested = `${stamp()} · ${who()}`
  events.log('service', `${i.name} tested on ${i.terminal}`, who())
  return i.kind === 'command' ? `Switched on for 2 s on ${i.terminal}, then off. Tested.` : `Read ${instrumentValue(i)} on ${i.terminal}. Tested.`
}
