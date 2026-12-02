/* Logic Blocks: what a block says, what it decides right now, and the changes Factory can make to it.
   A block is read top to bottom: the first branch that matches decides the output, and "otherwise" catches
   the rest. That gives IF, ELSE IF and ELSE with no nesting, so it can be built with a fingertip.
   In this sample a block works out its result but does not move the sample equipment. */
import { station } from './station.svelte'
import { fmt } from './logic'
import { BRANCH_MAX, INPUT_MAX, LOGIC_MAX, type LogicAction, type LogicBlock, type LogicBranch, type LogicInput } from './types'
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
export function branchTrue(br: LogicBranch): boolean {
  const r = br.inputs.map(inputTrue)
  return br.inputs.length > 0 && (br.rule === 'ALL' ? r.every((x) => x === true) : r.some((x) => x === true))
}

export interface Result { on: boolean; why: string; tone: 'ok' | 'standby' | 'warn' }
/** What the block's output is right now, and which line decided it */
export function result(b: LogicBlock): Result {
  if (!b.enabled) return { on: false, why: 'The block is switched off', tone: 'standby' }
  if (b.hoa === 'Off') return { on: false, why: 'Forced off (Off)', tone: 'warn' }
  if (b.hoa === 'Hand') return { on: true, why: 'Forced on (Hand)', tone: 'warn' }
  const inputs = b.branches.flatMap((br) => br.inputs)
  if (inputs.some((i) => !i.input)) return { on: false, why: 'Not finished: an input is not chosen', tone: 'warn' }
  if (inputs.some((i) => inputTrue(i) === null)) return { on: false, why: b.ifUnavailable === 'Hold last output' ? 'An input cannot be read: holding the last output' : 'An input cannot be read: output off', tone: 'warn' }
  const n = b.branches.findIndex(branchTrue)
  const action = n < 0 ? b.otherwise : b.branches[n].action
  return { on: action === 'Turn on', why: n < 0 ? 'No branch matches (otherwise)' : `Branch ${n + 1} matches`, tone: action === 'Turn on' ? 'ok' : 'standby' }
}

/** Which line is deciding right now: a branch number from 0, -1 for "otherwise", or null when the branches are not being used */
export function deciding(b: LogicBlock): number | null {
  if (!b.enabled || b.hoa !== 'Auto') return null
  if (b.branches.flatMap((br) => br.inputs).some((i) => inputTrue(i) === null)) return null
  return b.branches.findIndex(branchTrue)
}
/** How the output is spoken of in a "then": "turn Injection Pump Run Command" or "the result is" */
export const thenWords = (b: LogicBlock) => (b.output ? `turn ${signal(b.output)?.name}` : 'the result is')

export const outputName = (b: LogicBlock) => signal(b.output)?.name ?? ''
const does = (b: LogicBlock, a: LogicAction) => (b.output ? `turn ${outputName(b)} ${a === 'Turn on' ? 'on' : 'off'}` : `the result is ${a === 'Turn on' ? 'ON' : 'OFF'}`)
/** The block read back as sentences, one line per branch, so a person can check it without decoding fields */
export function sentence(b: LogicBlock): string[] {
  const lines = b.branches.map((br, n) =>
    `${n ? 'ELSE IF' : 'IF'} ${br.inputs.length ? br.inputs.map(inputSays).join(br.rule === 'ALL' ? ' AND ' : ' OR ') : 'nothing yet'} THEN ${does(b, br.action)}.`)
  return [...lines, `${b.branches.length ? 'ELSE' : 'ALWAYS'} ${does(b, b.otherwise)}.`]
}
/** Another block that is switched on and drives the same output: a set-up mistake */
export const clash = (b: LogicBlock) => (b.output && b.enabled ? station.logic.find((o) => o !== b && o.enabled && o.output === b.output) : undefined)

/* ── Changes (Factory) ────────────────────────────────────────────────── */

export const canAdd = () => station.logic.length < LOGIC_MAX
let made = 0
export function addBlock(): LogicBlock | null {
  if (!canAdd()) return null
  const b: LogicBlock = { id: `new${++made}`, name: `Logic Block ${station.logic.length + 1}`, enabled: false, hoa: 'Auto', output: '', onDelay: 0,
    ifUnavailable: 'Turn output off', notify: 'Never', branches: [{ rule: 'ALL', inputs: [{ input: '', is: 'is on', value: 0 }], action: 'Turn on' }], otherwise: 'Turn off' }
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
/** Blocks run in the order listed. Moving one swaps it with its neighbour. */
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
export function addBranch(b: LogicBlock) {
  if (b.branches.length >= BRANCH_MAX) return
  b.branches.push({ rule: 'ALL', inputs: [{ input: '', is: 'is on', value: 0 }], action: 'Turn on' })
  note(`Branch ${b.branches.length} added to logic block "${b.name}"`)
}
export function removeBranch(b: LogicBlock, n: number) {
  b.branches.splice(n, 1)
  note(`Branch ${n + 1} removed from logic block "${b.name}"`)
}
export function addInput(b: LogicBlock, br: LogicBranch) {
  if (br.inputs.length >= INPUT_MAX) return
  br.inputs.push({ input: '', is: 'is on', value: 0 })
  note(`An input added to logic block "${b.name}"`)
}
export function removeInput(b: LogicBlock, br: LogicBranch, n: number) {
  br.inputs.splice(n, 1)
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
  return [{ title: 'Block settings', rows: [
    ['Name', b.name, { set: (v) => (b.name = v) }],
    ['Output', outputName(b) || RESULT_ONLY, { options: [RESULT_ONLY, ...commands.map((i) => i.name)], set: (v) => (b.output = commands.find((i) => i.name === v)?.id ?? '') }],
    ['Hand / Off / Auto', b.hoa, { options: ['Auto', 'Hand', 'Off'], set: (v) => (b.hoa = v as LogicBlock['hoa']) }],
    ['On delay', `${b.onDelay} s`, { number: { value: b.onDelay, unit: 's', min: 0, max: 3600 }, set: (v) => (b.onDelay = Number(v)) }],
    ['If an input cannot be read', b.ifUnavailable, { options: ['Turn output off', 'Hold last output'], set: (v) => (b.ifUnavailable = v as LogicBlock['ifUnavailable']) }],
    ['Notify', b.notify, { options: ['Never', 'When it turns on', 'When it turns off', 'Both'], set: (v) => (b.notify = v as LogicBlock['notify']) }],
  ] }]
}
