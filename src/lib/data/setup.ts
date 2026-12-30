/* The set-up of a Group, a Class and a Device, shown on its own page when Factory taps Edit. Same shape as
   a Settings page (sections of rows or small tables, see settings.ts), so the same pencils, pick-lists,
   number pad and keyboard are used. Every value here is written straight to the station, so every screen
   follows. Nothing is added or removed here; the setup wizard does that. */
import { station } from './station.svelte'
import type { Meta, Row, Section } from './settings'
import type { Device, DeviceClass, Group } from './types'
import { classBefore, LEAK_MINUTES, pidStep, sequenceWords, setpointInForce } from './logic'
import { setEntry } from './actions'
import { changeGoal, goalChoices, goalLabel, WIZARD } from '../wizard'

/** The two ways a Class joins the one before it */
export const ENTRY = { replace: 'Stops: this class replaces it (hand-off)', add: 'Keeps running: this class adds to it' }

const live: Meta = { live: true }
const num = (value: number, unit: string, min: number, max: number, set: (n: number) => void): Meta => ({ number: { value, unit, min, max }, set: (v) => set(Number(v)) })
const DRIVES = ['VFD', 'Across-the-line', 'Soft starter', 'Solenoid', 'Metering pump']

/** Rows for an add-on's own figures. A figure that is a reading (it has no setting behind it) is not editable. */
const READINGS = ['Pressure in', 'Pressure out', 'Difference', 'Next timed flush', 'Tank level', 'Switched']
const detailRows = (c: DeviceClass): Row[] => (c.details ?? []).map((r, i) => [r[0], r[1], READINGS.includes(r[0]) ? live : { set: (v: string) => (c.details![i][1] = v) }])

export function groupSetup(g: Group): Section[] {
  const out: Section[] = [{ title: 'Group', rows: [
    ['Name', g.name, { set: (v) => (g.name = v) }],
    ['What it is for', g.blurb, { set: (v) => (g.blurb = v) }],
    // What the Group does. Changing it is a change to how the station is built, so the wizard does it.
    ...(WIZARD ? [['Goal', goalLabel(g), { options: goalChoices(g), set: (v: string) => changeGoal(g, v) }] as Row] : []),
    // Chosen in the setup, before anything is connected: say plainly where the rest is done
    ...(g.goalPending && g.goalWant ? [[g.goalWant === 'measured' ? 'What it reads, and its setpoint' : 'The signal it runs on', 'Connected in the next step, Connect', live] as Row] : []),
    ...(g.goal ? [
      ['Goal: hold', `${g.goal.target} ${g.goal.unit}`, num(g.goal.target, g.goal.unit, 0, 1000, (n) => (g.goal!.target = n))],
      ['Reads', station.instruments[g.goal.instrument].name, live],
      ['Band', `± ${g.goal.band} ${g.goal.unit}`, num(g.goal.band, g.goal.unit, 0, 100, (n) => (g.goal!.band = n))],
    ] as Row[] : WIZARD ? [] : [['Goal', 'Run whenever it is allowed', live]] as Row[]),
    ...(g.settleSeconds !== undefined ? [['Hand-off delay: a class runs at least this long before the next takes over', `${g.settleSeconds} s`, num(g.settleSeconds, 's', 0, 600, (n) => (g.settleSeconds = n))] as Row] : []),
    ...(g.goal ? [['Warn of a possible leak after running at maximum, goal not met, for', `${g.leakMinutes ?? LEAK_MINUTES} min`, num(g.leakMinutes ?? LEAK_MINUTES, 'min', 1, 240, (n) => (g.leakMinutes = n))] as Row] : []),
    ['Classes, in order', sequenceWords(g) || 'None', live],
  ] }]
  // PID tuning: how hard the Group pushes toward its goal. Tuned by watching, so the live figures sit beside the settings.
  if (g.goal && g.pid) { const p = g.pid, step = pidStep(g)
    out.push({ title: 'PID', note: 'How hard the group pushes toward its goal. Change one value at a time and watch the reading.', rows: [
      ['Proportional gain (Kp)', String(p.kp), num(p.kp, '', 0, 100, (n) => (p.kp = n))],
      ['Integral gain (Ki)', String(p.ki), num(p.ki, '', 0, 100, (n) => (p.ki = n))],
      ['Derivative gain (Kd)', String(p.kd), num(p.kd, '', 0, 100, (n) => (p.kd = n))],
      ['Maximum step per pass', `${p.maxStep} %`, num(p.maxStep, '%', 1, 100, (n) => (p.maxStep = n))],
      ['Reading now', `${g.goal.actual} ${g.goal.unit}`, live],
      ['Setpoint in force', `${setpointInForce(g)} ${g.goal.unit}`, live],
      ['Step asked for now', step === 0 ? 'None: inside the band' : `${step > 0 ? '+' : ''}${step} % of pumping power`, live],
    ] }) }
  if (g.lineFillSetup) out.push({ title: 'Line Fill', note: 'A temporary goal: fills an empty pipe gently with one pump before normal running.',
    rows: g.lineFillSetup.map((r, i) => [r[0], r[1], { set: (v: string) => (g.lineFillSetup![i][1] = v) }] as Row) })
  for (const c of g.classes.filter((x) => x.kind !== 'pump')) out.push({ title: c.name, rows: [['Name', c.name, { set: (v) => (c.name = v) }], ...detailRows(c)] })
  return out
}

export function classSetup(g: Group, c: DeviceClass): Section[] {
  const pump = c.kind === 'pump'
  return [
    { title: 'Class', rows: [
      ['Name', c.name, { set: (v) => (c.name = v) }],
      ['What it is', c.blurb, { set: (v) => (c.blurb = v) }],
      [pump ? 'Driven by' : 'Runs', c.startType, { set: (v) => (c.startType = v) }],
      ...(pump && classBefore(g, c) ? [['When it starts, ' + classBefore(g, c)!.name, c.entry === 'add' ? ENTRY.add : ENTRY.replace, { options: [ENTRY.replace, ENTRY.add], set: (v: string) => { setEntry(g, c, v === ENTRY.add ? 'add' : 'replace') } }] as Row] : []),
      ...(pump && c.devices.length > 1 ? [
        ['Next to start is chosen by', c.sequencing, { options: ['Least runtime', 'Fixed order'], set: (v: string) => (c.sequencing = v) }],
        ['First to stop', 'The last one started', live],
        ['May run at once', String(c.maxOn), num(c.maxOn, '', 1, c.devices.length, (n) => (c.maxOn = Math.round(n)))],
      ] as Row[] : []),
      ...(pump ? [['Delay between pump staging', `${c.stopDelaySeconds ?? 5} s`, num(c.stopDelaySeconds ?? 5, 's', 0, 120, (n) => (c.stopDelaySeconds = n))] as Row] : []),
      ...detailRows(c),
      ['In group', g.name, live],
    ] },
    { title: 'Devices', columns: ['Device', 'Driven by'], editable: ['Device', 'Driven by'], choices: { 'Driven by': DRIVES },
      table: c.devices.map((d) => [d.name, d.drive]),
      setCell: (row, column, v) => { if (column === 'Device') c.devices[row].name = v; else c.devices[row].drive = v } },
  ]
}

export function deviceSetup(c: DeviceClass, d: Device): Section[] {
  const out: Section[] = [{ title: 'Device', rows: [
    ['Name', d.name, { set: (v) => (d.name = v) }],
    ['Driven by', d.drive, { options: DRIVES, set: (v) => (d.drive = v) }],
    ...(d.type === 'filter' ? [['Mode', d.filterMode ?? 'Auto', { options: ['Auto', 'Manual', 'Off'], set: (v: string) => (d.filterMode = v as 'Auto' | 'Manual' | 'Off') }] as Row] : []),
    ['In class', c.name, live],
  ] }]
  // A pump's size. The expected rise is what the Group uses to judge whether starting this pump would overshoot.
  if (d.type === 'pump' && d.drive !== 'Metering pump') { const r = d.rating ?? {}, unit = station.groups.find((g) => g.classes.includes(c))?.goal?.unit ?? ''
    const rate = (label: string, key: 'hp' | 'gpm' | 'rise', u: string, max: number): Row => [label, r[key] === undefined ? 'Not set' : `${r[key]} ${u}`.trim(), num(r[key] ?? 0, u, 0, max, (n) => (d.rating = { ...d.rating, [key]: n }))]
    out.push({ title: 'Rating', rows: [rate('Motor', 'hp', 'HP', 1000), rate('Capacity', 'gpm', 'gpm', 20000), ...(unit ? [rate('Expected rise when it starts', 'rise', unit, 500)] : [])] }) }
  if (d.protections.length) out.push({ title: 'Protections', columns: ['Protection', 'Watches', 'Limit'], editable: ['Limit'],
    table: d.protections.map((p) => [p.name, p.watches, p.limit]), setCell: (row, _c, v) => (d.protections[row].limit = v) })
  return out
}

/** How faults behave on the whole station (shown on Station Safeties) */
export function faultSetup(): Section[] {
  const f = station.faults
  return [{ title: 'Faults', note: 'A soft fault tries again by itself. Too many within the window becomes a hard fault: the device is shut down until it is reset. Acknowledging an alarm never resets it.',
    rows: [
      ['Soft faults before a hard fault', String(f.softLimit), num(f.softLimit, '', 1, 10, (n) => (f.softLimit = Math.round(n)))],
      ['Counted within', `${f.windowMinutes} min`, num(f.windowMinutes, 'min', 5, 1440, (n) => (f.windowMinutes = Math.round(n)))],
      ['A hard fault is reset', f.reset, { options: ['On screen', 'Panel switch'], set: (v) => (f.reset = v as typeof f.reset) }],
      ['Who may reset on screen', f.resetBy, { options: ['Operator', 'Factory'], set: (v) => (f.resetBy = v as typeof f.resetBy) }],
    ] }]
}
