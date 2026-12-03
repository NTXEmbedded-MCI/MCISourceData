/* Logic Blocks: what a block says, whether it is true right now, what its output ends up as, and the
   changes Factory can make. Digital logic: each block is one IF with one output and no ELSE. Blocks that
   drive the same output stack: they are checked in the order listed, the first true one decides, and
   when none is true the output is off. In this sample a block works out its result but does not move the
   sample equipment. */
import { station } from './station.svelte'
import { fmt } from './logic'
import { INPUT_MAX, LOGIC_MAX, type DeviceClass, type LogicAction, type LogicBlock, type LogicInput } from './types'
import type { Section } from './settings'
import { events } from '../stores/events.svelte'
import { session } from '../stores/session.svelte'

const who = () => session.user?.name ?? ''
const note = (text: string) => events.log('change', text, who())
const signal = (id: string) => station.instruments[id]
const compares = (i: LogicInput) => i.is === 'is above' || i.is === 'is below'
const amount = (i: LogicInput) => { const s = signal(i.input); return `${fmt(i.value, Number.isInteger(i.value) ? 0 : 1)}${s?.unit ? ' ' + s.unit : ''}` }

/** One input as words: "Station Flow is above 1,500 gpm", "Main Drive Fault is ON" */
export function inputSays(i: LogicInput): string {
  const s = signal(i.input)
  if (!s) return 'an input not chosen yet'
  return compares(i) ? `${s.name} ${i.is} ${amount(i)}` : `${s.name} is ${i.is === 'is on' ? 'ON' : 'OFF'}`
}
/** The three parts of an input, for the buttons that change them */
export const inputParts = (i: LogicInput) => ({ input: signal(i.input)?.name ?? 'Choose input', is: i.is, value: compares(i) ? amount(i) : '' })

/** True, false, or null when the signal is not chosen or cannot be read */
export function inputTrue(i: LogicInput): boolean | null {
  const s = signal(i.input)
  if (!s || s.quality !== 'ok') return null
  if (typeof s.value === 'boolean') return s.value === (i.is === 'is on')
  return i.is === 'is above' ? s.value > i.value : i.is === 'is below' ? s.value < i.value : null
}

export interface Truth { true: boolean; why: string; tone: 'ok' | 'standby' | 'warn' }
/** Is the block's IF true right now, and why */
export function truth(b: LogicBlock): Truth {
  if (!b.enabled) return { true: false, why: 'Switched off', tone: 'standby' }
  if (b.hoa === 'Off') return { true: false, why: 'Forced false (Off)', tone: 'warn' }
  if (b.hoa === 'Hand') return { true: true, why: 'Forced true (Hand)', tone: 'warn' }
  if (!b.inputs.length || b.inputs.some((i) => !i.input)) return { true: false, why: 'Not finished: an input is not chosen', tone: 'warn' }
  const r = b.inputs.map(inputTrue)
  if (r.some((x) => x === null)) return { true: false, why: 'An input cannot be read', tone: 'warn' }
  const yes = b.rule === 'ALL' ? r.every(Boolean) : r.some(Boolean)
  return { true: yes, why: yes ? 'Its inputs are true' : 'Its inputs are not true', tone: yes ? 'ok' : 'standby' }
}

export const outputName = (b: LogicBlock) => signal(b.output)?.name ?? ''
/** The blocks stacked on the same output as this one, in the order they are checked (itself included) */
export const stack = (b: LogicBlock) => (b.output ? station.logic.filter((x) => x.output === b.output) : [b])
/** What an output ends up as: the first true block in its stack decides; when none is true it is off */
export function outputNow(b: LogicBlock): { on: boolean; by: LogicBlock | null } {
  const by = stack(b).find((x) => truth(x).true) ?? null
  return { on: !!by && by.action === 'Turn on', by }
}
/** One line on how the output stands: "Off: decided by Fertigation Stop", "Off: no block is true" */
export function outputSays(b: LogicBlock): string {
  const o = outputNow(b), what = b.output ? outputName(b) : 'Result'
  return `${what} is ${o.on ? 'ON' : 'OFF'}: ${o.by ? (o.by === b ? 'decided by this block' : `decided by ${o.by.name}`) : 'no block is true'}`
}
const does = (b: LogicBlock, a: LogicAction) => (b.output ? `turn ${outputName(b)} ${a === 'Turn on' ? 'on' : 'off'}` : `the result is ${a === 'Turn on' ? 'ON' : 'OFF'}`)
/** How the output is spoken of in a "then": "turn Injection Pump Run Command" or "the result is" */
export const thenWords = (b: LogicBlock) => (b.output ? `turn ${signal(b.output)?.name}` : 'the result is')
/** The block as one sentence: "IF A OR B THEN turn X off." */
export const sentence = (b: LogicBlock) =>
  `IF ${b.inputs.length ? b.inputs.map(inputSays).join(b.rule === 'ALL' ? ' AND ' : ' OR ') : 'nothing yet'} THEN ${does(b, b.action)}.`
/** Where a block sits in its stack, when it shares its output: "1 of 2 on this output" */
export function stackSays(b: LogicBlock): string {
  const s = stack(b)
  return s.length > 1 ? `Stacked: ${s.findIndex((x) => x.id === b.id) + 1} of ${s.length} on this output, checked in the order listed` : ''
}
/** The logic blocks that drive any of a Class's devices (its run or open commands) */
export const blocksDriving = (c: DeviceClass) => station.logic.filter((b) => b.output && c.devices.some((d) => d.instruments.includes(b.output)))

/* ── Changes (Factory) ────────────────────────────────────────────────── */

export const canAdd = () => station.logic.length < LOGIC_MAX
let made = 0
export function addBlock(): LogicBlock | null {
  if (!canAdd()) return null
  const b: LogicBlock = { id: `new${++made}`, name: `Logic Block ${station.logic.length + 1}`, enabled: false, hoa: 'Auto', rule: 'ALL', inputs: [{ input: '', is: 'is on', value: 0 }],
    output: '', action: 'Turn on', onDelay: 0, ifUnavailable: 'Turn output off', notify: 'Never' }
  station.logic.push(b)
  note(`Logic block "${b.name}" added`)
  return station.logic[station.logic.length - 1]
}
export function removeBlock(b: LogicBlock) {
  const n = station.logic.findIndex((x) => x.id === b.id)
  if (n < 0) return
  station.logic.splice(n, 1)
  note(`Logic block "${b.name}" deleted`)
}
/** Blocks are checked in the order listed. Moving one swaps it with its neighbour. */
export function moveBlock(b: LogicBlock, by: -1 | 1) {
  const n = station.logic.findIndex((x) => x.id === b.id), to = n + by
  if (n < 0 || to < 0 || to >= station.logic.length) return
  const [x] = station.logic.splice(n, 1)
  station.logic.splice(to, 0, x)
  note(`Logic block "${b.name}" moved to position ${to + 1}`)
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
/** Signals a block can read: every instrument on the station */
export const inputChoices = () => Object.values(station.instruments).map((i) => i.name)
/** Choosing a signal also makes the condition fit it: on/off for a contact, above/below for a reading */
export function setInput(b: LogicBlock, i: LogicInput, name: string) {
  const s = Object.values(station.instruments).find((x) => x.name === name)
  if (!s) return
  i.input = s.id
  if (typeof s.value === 'boolean') { if (compares(i)) i.is = 'is on' }
  else if (!compares(i)) { i.is = 'is above'; i.value = Math.round(s.value) }
  note(`Logic block "${b.name}" now reads ${s.name}`)
}
export const conditionChoices = (i: LogicInput): LogicInput['is'][] => { const s = signal(i.input); return !s ? ['is on', 'is off', 'is above', 'is below'] : typeof s.value === 'boolean' ? ['is on', 'is off'] : ['is above', 'is below'] }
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
