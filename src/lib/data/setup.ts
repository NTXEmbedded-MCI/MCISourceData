/* The set-up of a Group, a Class and a Device, shown on its own page when Factory taps Edit. Same shape as
   a Settings page (sections of rows or small tables, see settings.ts), so the same pencils, pick-lists,
   number pad and keyboard are used. Every value here is written straight to the station, so every screen
   follows. Nothing is added or removed here; the setup wizard does that. */
import { station } from './station.svelte'
import type { Meta, Row, Section } from './settings'
import type { Device, DeviceClass, Group } from './types'
import { LEAK_MINUTES } from './logic'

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
    ...(g.goal ? [
      ['Goal: hold', `${g.goal.target} ${g.goal.unit}`, num(g.goal.target, g.goal.unit, 0, 1000, (n) => (g.goal!.target = n))],
      ['Reads', station.instruments[g.goal.instrument].name, live],
      ['Band', `± ${g.goal.band} ${g.goal.unit}`, num(g.goal.band, g.goal.unit, 0, 100, (n) => (g.goal!.band = n))],
    ] as Row[] : [['Goal', 'Run whenever it is allowed', live]] as Row[]),
    ...(g.settleSeconds !== undefined ? [['Wait for the reading to settle before handing over', `${g.settleSeconds} s`, num(g.settleSeconds, 's', 0, 600, (n) => (g.settleSeconds = n))] as Row] : []),
    ...(g.goal ? [['Warn of a possible leak after running at maximum, goal not met, for', `${g.leakMinutes ?? LEAK_MINUTES} min`, num(g.leakMinutes ?? LEAK_MINUTES, 'min', 1, 240, (n) => (g.leakMinutes = n))] as Row] : []),
    ['Classes, in the order they hand over', g.classes.filter((c) => c.kind === 'pump').map((c) => c.name).join(' → ') || 'None', live],
  ] }]
  if (g.lockouts.length) out.push({ title: 'Lockouts', note: 'A lockout says when the group may not run. It releases by itself.',
    columns: ['Lockout', 'From', 'What it does', 'When'], editable: ['Lockout', 'What it does', 'When'],
    table: g.lockouts.map((l) => [l.name, l.source, l.action, l.detail]),
    setCell: (row, column, v) => { const l = g.lockouts[row]; if (column === 'Lockout') l.name = v; else if (column === 'What it does') l.action = v; else l.detail = v } })
  if (g.lineFillSetup) out.push({ title: 'Line Fill', note: 'A temporary goal: fills an empty pipe gently with one pump before normal running.',
    rows: g.lineFillSetup.map((r, i) => [r[0], r[1], { set: (v: string) => (g.lineFillSetup![i][1] = v) }] as Row) })
  for (const c of g.classes.filter((x) => x.kind !== 'pump')) out.push({ title: `Add-on: ${c.name}`, rows: [['Name', c.name, { set: (v) => (c.name = v) }], ...detailRows(c)] })
  return out
}

export function classSetup(g: Group, c: DeviceClass): Section[] {
  const pump = c.kind === 'pump'
  return [
    { title: pump ? 'Class' : 'Add-on', rows: [
      ['Name', c.name, { set: (v) => (c.name = v) }],
      ['What it is', c.blurb, { set: (v) => (c.blurb = v) }],
      [pump ? 'Driven by' : 'Runs', c.startType, { set: (v) => (c.startType = v) }],
      ...(pump && c.devices.length > 1 ? [
        ['Next to start is chosen by', c.sequencing, { options: ['Least runtime', 'Fixed order'], set: (v: string) => (c.sequencing = v) }],
        ['First to stop', 'The last one started', live],
        ['May run at once', String(c.maxOn), num(c.maxOn, '', 1, c.devices.length, (n) => (c.maxOn = Math.round(n)))],
      ] as Row[] : []),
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
  if (d.protections.length) out.push({ title: 'Its own protections', columns: ['Protection', 'Watches', 'Limit'], editable: ['Limit'],
    table: d.protections.map((p) => [p.name, p.watches, p.limit]), setCell: (row, _c, v) => (d.protections[row].limit = v) })
  return out
}

/** How faults behave on the whole station (shown on Station Safeties) */
export function faultSetup(): Section[] {
  const f = station.faults
  return [{ title: 'How faults are handled', note: 'A soft fault tries again by itself. Too many within the window becomes a hard fault: the device is shut down until it is reset. Acknowledging an alarm never resets it.',
    rows: [
      ['Soft faults before a hard fault', String(f.softLimit), num(f.softLimit, '', 1, 10, (n) => (f.softLimit = Math.round(n)))],
      ['Counted within', `${f.windowMinutes} min`, num(f.windowMinutes, 'min', 5, 1440, (n) => (f.windowMinutes = Math.round(n)))],
      ['A hard fault is reset', f.reset, { options: ['On screen', 'Panel switch'], set: (v) => (f.reset = v as typeof f.reset) }],
      ['Who may reset on screen', f.resetBy, { options: ['Operator', 'Factory'], set: (v) => (f.resetBy = v as typeof f.resetBy) }],
    ] }]
}
