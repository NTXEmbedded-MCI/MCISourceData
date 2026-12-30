/* Logic Blocks: what a block says, whether it is true right now, and the changes Factory can make.
   Digital logic: each block is one IF with one output and no ELSE. The output is on while the IF is true
   and off otherwise. Blocks chain: a block's result can be an input to another block, so only the last
   block in a chain needs to drive an output. Two enabled blocks on the same output is a set-up error and
   is flagged. In this sample a block works out its result but does not move the sample equipment. */
import { station } from './station.svelte'
import { fmt } from './logic'
import { INPUT_MAX, type DeviceClass, type LogicBlock, type LogicInput } from './types'
import type { Section } from './settings'
import { events } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'

const who = () => session.user?.name ?? ''
const note = (text: string) => events.log('change', text, who())
const signal = (id: string) => station.instruments[id]
/** An input that reads another block's result is stored as "block:<id>" */
const REF = 'block:'
const refOf = (i: LogicInput) => (i.input.startsWith(REF) ? station.logic.find((b) => REF + b.id === i.input) : undefined)
const isRef = (i: LogicInput) => i.input.startsWith(REF)
const compares = (i: LogicInput) => i.is === 'is above' || i.is === 'is below'
const amount = (i: LogicInput) => { const s = signal(i.input); return `${fmt(i.value, Number.isInteger(i.value) ? 0 : 1)}${s?.unit ? ' ' + s.unit : ''}` }
const nameOf = (i: LogicInput) => (isRef(i) ? (refOf(i) ? `Block: ${refOf(i)!.name}` : '') : signal(i.input)?.name ?? '')

/** One input as words: "Station Flow is above 1,500 gpm", "Main Drive Fault is ON", "Block: Tank OK is ON" */
export function inputSays(i: LogicInput): string {
  const name = nameOf(i)
  if (!name) return 'an input not chosen yet'
  return compares(i) ? `${name} ${i.is} ${amount(i)}` : `${name} is ${i.is === 'is on' ? 'ON' : 'OFF'}`
}
/** The three parts of an input, for the buttons that change them */
export const inputParts = (i: LogicInput) => ({ input: nameOf(i) || 'Choose input', is: i.is, value: compares(i) ? amount(i) : '' })

/** True, false, or null when the input is not chosen or cannot be read. `seen` stops a chain that loops. */
export function inputTrue(i: LogicInput, seen: string[] = []): boolean | null {
  if (isRef(i)) {
    const b = refOf(i)
    return !b || seen.includes(b.id) ? null : truth(b, seen).true === (i.is === 'is on')
  }
  const s = signal(i.input)
  if (!s || s.quality !== 'ok') return null
  if (typeof s.value === 'boolean') return s.value === (i.is === 'is on')
  return i.is === 'is above' ? s.value > i.value : i.is === 'is below' ? s.value < i.value : null
}

export interface Truth { true: boolean; why: string; tone: 'ok' | 'standby' | 'warn' }
/** Is the block's IF true right now, and why */
export function truth(b: LogicBlock, seen: string[] = []): Truth {
  if (!b.enabled) return { true: false, why: 'Switched off', tone: 'standby' }
  if (b.hoa === 'Off') return { true: false, why: 'Forced false (Off)', tone: 'warn' }
  if (b.hoa === 'Hand') return { true: true, why: 'Forced true (Hand)', tone: 'warn' }
  if (!b.inputs.length || b.inputs.some((i) => !nameOf(i))) return { true: false, why: 'Not finished: an input is not chosen', tone: 'warn' }
  const r = b.inputs.map((i) => inputTrue(i, [...seen, b.id]))
  if (r.some((x) => x === null)) return { true: false, why: 'An input cannot be read', tone: 'warn' }
  const yes = b.rule === 'ALL' ? r.every(Boolean) : r.some(Boolean)
  return { true: yes, why: yes ? 'Its inputs are true' : 'Its inputs are not true', tone: yes ? 'ok' : 'standby' }
}

export const outputName = (b: LogicBlock) => signal(b.output)?.name ?? ''
/** The blocks this one reads, directly */
export const reads = (b: LogicBlock) => b.inputs.map(refOf).filter((x): x is LogicBlock => !!x)
/** The blocks that read this one's result */
export const feeds = (b: LogicBlock) => station.logic.filter((x) => reads(x).some((r) => r.id === b.id))
/** The whole chain behind a block, first link first, ending with the block itself */
export function chain(b: LogicBlock, seen: string[] = []): LogicBlock[] {
  if (seen.includes(b.id)) return []
  const before = reads(b).flatMap((x) => chain(x, [...seen, b.id]))
  return [...before.filter((x, n) => before.findIndex((y) => y.id === x.id) === n), b]
}
/** Other enabled blocks driving the same output: a set-up error, since each would overrule the other */
export const clash = (b: LogicBlock) => (b.output && b.enabled ? station.logic.filter((x) => x.id !== b.id && x.enabled && x.output === b.output) : [])
/** "Conflict: Fertigation Stop drives the same output", or '' */
export const clashSays = (b: LogicBlock) => { const c = clash(b); return c.length ? `Conflict: ${c.map((x) => x.name).join(' and ')} ${c.length > 1 ? 'drive' : 'drives'} the same output. Only one block may drive an output: chain them instead.` : '' }
/** The output is on while the block is true, and off otherwise */
export const outputNow = (b: LogicBlock) => ({ on: truth(b).true })
/** One line on how the output stands: "Injection Pump Run Command is OFF" */
export const outputSays = (b: LogicBlock) => `${b.output ? outputName(b) : 'Result'} is ${truth(b).true ? 'ON' : 'OFF'}`
/** What the block does while it is true: "turn Injection Pump Run Command on" or "the result is ON" */
export const thenWords = (b: LogicBlock) => (b.output ? `turn ${outputName(b)} on` : 'the result is ON')
/** Where a block's result goes: "Drives Injection Pump Run Command", "Feeds Fertigation Run", or "Result only" */
export function goesTo(b: LogicBlock): string {
  const f = feeds(b).map((x) => x.name)
  return [b.output ? `Drives ${outputName(b)}` : '', f.length ? `Feeds ${f.join(', ')}` : ''].filter(Boolean).join(' · ') || 'Result only, for a safety or a lockout to read'
}
/** The block as one sentence: "IF A AND B THEN turn X on." */
export const sentence = (b: LogicBlock) =>
  `IF ${b.inputs.length ? b.inputs.map(inputSays).join(b.rule === 'ALL' ? ' AND ' : ' OR ') : 'nothing yet'} THEN ${thenWords(b)}.`
/** The logic blocks that drive any of a Class's devices (its run or open commands) */
export const blocksDriving = (c: DeviceClass) => station.logic.filter((b) => b.output && c.devices.some((d) => d.instruments.includes(b.output)))

/* ── Changes (Factory) ────────────────────────────────────────────────── */

let made = 0
export function addBlock(): LogicBlock {
  const b: LogicBlock = { id: `new${++made}`, name: `Logic Block ${station.logic.length + 1}`, enabled: false, hoa: 'Auto', rule: 'ALL', inputs: [{ input: '', is: 'is on', value: 0 }],
    output: '', onDelay: 0, ifUnavailable: 'Turn output off', notify: 'Never' }
  station.logic.push(b)
  note(`Logic block "${b.name}" added`)
  return station.logic[station.logic.length - 1]
}
/** Deleting a block leaves any block that read it with an input to choose again */
export function removeBlock(b: LogicBlock) {
  const n = station.logic.findIndex((x) => x.id === b.id)
  if (n < 0) return
  for (const x of station.logic) for (const i of x.inputs) if (i.input === REF + b.id) i.input = ''
  station.logic.splice(n, 1)
  note(`Logic block "${b.name}" deleted`)
}
export function setEnabled(b: LogicBlock, on: boolean) {
  b.enabled = on
  note(`Logic block "${b.name}" switched ${on ? 'on' : 'off'}`)
}
export function addInput(b: LogicBlock) {
  if (b.inputs.length >= INPUT_MAX) return
  b.inputs.push({ input: '', is: 'is on', value: 0 })
  note(`An input added to logic block "${b.name}"`)
}
export function removeInput(b: LogicBlock, n: number) {
  b.inputs.splice(n, 1)
  note(`An input removed from logic block "${b.name}"`)
}
/** What a block can read: every instrument on the station, then every other block that does not already
    depend on this one (so a chain can never loop) */
export const inputChoices = (b: LogicBlock) => [
  ...Object.values(station.instruments).map((i) => i.name),
  ...station.logic.filter((x) => x.id !== b.id && !chain(x).some((y) => y.id === b.id)).map((x) => `Block: ${x.name}`),
]
/** Choosing an input also makes the condition fit it: on/off for a contact or a block, above/below for a reading */
export function setInput(b: LogicBlock, i: LogicInput, name: string) {
  const other = name.startsWith('Block: ') ? station.logic.find((x) => x.id !== b.id && `Block: ${x.name}` === name) : undefined
  if (other) { i.input = REF + other.id; if (compares(i)) i.is = 'is on'; note(`Logic block "${b.name}" now reads the result of "${other.name}"`); return }
  const s = Object.values(station.instruments).find((x) => x.name === name)
  if (!s) return
  i.input = s.id
  if (typeof s.value === 'boolean') { if (compares(i)) i.is = 'is on' }
  else if (!compares(i)) { i.is = 'is above'; i.value = Math.round(s.value) }
  note(`Logic block "${b.name}" now reads ${s.name}`)
}
export const conditionChoices = (i: LogicInput): LogicInput['is'][] => { const s = signal(i.input); return isRef(i) ? ['is on', 'is off'] : !s ? ['is on', 'is off', 'is above', 'is below'] : typeof s.value === 'boolean' ? ['is on', 'is off'] : ['is above', 'is below'] }
export const valueUnit = (i: LogicInput) => signal(i.input)?.unit ?? ''

const RESULT_ONLY = 'Result only'
/** A block's own settings, as rows with a pencil each */
export function blockSetup(b: LogicBlock): Section[] {
  const commands = Object.values(station.instruments).filter((i) => i.kind === 'command')
  return [{ title: 'Settings', rows: [
    ['Name', b.name, { set: (v) => (b.name = v) }],
    ['Output', outputName(b) || RESULT_ONLY, { options: [RESULT_ONLY, ...commands.map((i) => i.name)], set: (v) => (b.output = commands.find((i) => i.name === v)?.id ?? '') }],
    ['Hand / Off / Auto', b.hoa, { options: ['Auto', 'Hand', 'Off'], set: (v) => (b.hoa = v as LogicBlock['hoa']) }],
    ['On delay', `${b.onDelay} s`, { number: { value: b.onDelay, unit: 's', min: 0, max: 3600 }, set: (v) => (b.onDelay = Number(v)) }],
    ['If an input cannot be read', b.ifUnavailable, { options: ['Turn output off', 'Hold last output'], set: (v) => (b.ifUnavailable = v as LogicBlock['ifUnavailable']) }],
    ['Notify', b.notify, { options: ['Never', 'When it turns on', 'When it turns off', 'Both'], set: (v) => (b.notify = v as LogicBlock['notify']) }],
  ] }]
}
