/* What the Analytics dashboard shows: one card per Analytics page, with a live figure from the station.
   The pages behind the cards are still to be built. */
import { station } from './station.svelte'
import { fmt, shown, sortAlarms, type Tone } from './logic'
import { flowCounters, type SettingsPage } from './settings'
import type { Group } from './types'

export interface AnalyticsTile {
  id: string; label: string; icon: string
  /** The Analytics page the card opens, when it is not the one named by its id */
  to?: string
  value: string; unit?: string; sub: string; foot: string
  chip?: { word: string; tone: Tone }
  wide?: boolean
  /** Last hour of the first Group's reading, for the Trends card */
  trend?: { data: number[]; setpoint: number; unit: string }
}

/** One point a minute for the last hour, ending on the live reading. Seeded, so it looks the same every time. */
export function lastHour(now: number, setpoint: number, seed = 7): number[] {
  const out: number[] = []
  let v = setpoint
  for (let i = 0; i < 60; i++) {
    seed = (seed * 16807) % 2147483647
    v += (seed / 2147483647 - 0.5) * setpoint * 0.022 + (setpoint * 0.985 - v) * 0.12
    out.push(Math.round(v * 10) / 10)
  }
  out[59] = now
  return out
}

export function analyticsTiles(): AnalyticsTile[] {
  const lead = station.groups.find((g) => g.goal)
  const devices = station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices.filter((d) => d.type === 'pump')))
  const most = [...devices].sort((a, b) => b.hours - a.hours)[0]
  const signals = Object.values(station.instruments)
  const bad = signals.filter((i) => i.quality !== 'ok').length
  const alarms = sortAlarms(station.alarms)
  const tiles: AnalyticsTile[] = []
  if (lead?.goal) {
    const g = lead.goal
    const a = shown(g.actual, g.unit, g.decimals), sp = shown(g.target, g.unit)
    tiles.push({ id: 'trends', label: 'Trends', icon: 'trending-up', wide: true, value: fmt(a.n, a.decimals), unit: a.unit,
      sub: `${lead.name} · ${g.measure.toLowerCase()}, last hour`, foot: 'One trend screen for the whole station',
      trend: { data: lastHour(g.actual, g.target).map((v) => Math.round(shown(v, g.unit).n * 100) / 100), setpoint: Math.round(sp.n * 100) / 100, unit: sp.unit } })
  }
  tiles.push(
    { id: 'events', label: 'Event History', icon: 'history', value: String(alarms.length), unit: alarms.length === 1 ? 'active alarm' : 'active alarms',
      sub: alarms[0] ? `Latest: ${alarms[alarms.length - 1].name}` : 'Nothing active', foot: 'Every alarm, change and sign-in',
      chip: alarms.length ? { word: 'Attention', tone: alarms[0].severity === 'warning' ? 'warn' : 'fault' } : { word: 'All clear', tone: 'ok' } },
    { id: 'runtime', label: 'Pump Runtime Records', icon: 'clock', value: most ? fmt(most.hours) : '0', unit: 'h',
      sub: most ? `${most.name} has run the most` : 'No pumps set up', foot: `${devices.length} pumps · hours, starts and flow totals` },
    { id: 'water', to: 'runtime', label: 'Water Use', icon: 'droplets', value: '48.2', unit: 'M gal this year',
      sub: 'Station flow since Jan 01', foot: 'Life to date: 212.9 M gal' },
    { id: 'io', label: 'I/O Diagnostics', icon: 'cpu', value: String(signals.length), unit: 'signals',
      sub: bad ? `${bad} not reading normally` : 'All reading normally', foot: 'Watch every signal live',
      chip: bad ? { word: 'Attention', tone: 'warn' } : { word: 'OK', tone: 'ok' } },
  )
  return tiles
}

/* ── Trends ───────────────────────────────────────────────────────────── */
export const RANGES = [{ id: '1h', label: 'Last hour', from: '60 min ago' }, { id: '8h', label: 'Last 8 hours', from: '8 h ago' }, { id: '24h', label: 'Last 24 hours', from: '24 h ago' }] as const
export type RangeId = (typeof RANGES)[number]['id']
/** decimals: for the chart's figures. plain: for the reading and setpoint, as the rest of the app shows them. */
export interface Trend { data: number[]; now: number; plain: number; setpoint: number; band: number; unit: string; decimals: number; low: number; high: number; average: number; inBand: number }

/** A Group's reading over a range, ending on the live value, with the figures shown beside the chart.
    Sample data until the controller's history is connected. */
export function trend(g: Group, range: RangeId): Trend | null {
  if (!g.goal) return null
  const { actual, target, band, unit, decimals } = g.goal
  const round = (n: number) => Math.round(n * 100) / 100
  const stored = lastHour(actual, target, 7 + RANGES.findIndex((r) => r.id === range) * 13 + g.name.length)
  const inBand = Math.round((stored.filter((v) => Math.abs(v - target) <= band).length / stored.length) * 100)
  const to = shown(0, unit, decimals)                                   // the unit and decimals being shown
  const data = stored.map((v) => round(shown(v, unit).n))
  return { data, setpoint: round(shown(target, unit).n), band: round(shown(band, unit, 0, true).n), unit: to.unit, decimals: Math.max(1, to.decimals), plain: to.decimals, now: round(shown(actual, unit).n),
    low: Math.min(...data), high: Math.max(...data), average: round(data.reduce((a, b) => a + b, 0) / data.length), inBand }
}

/** Another line to draw over the reading: each is scaled to its own lowest and highest, so they share one chart */
export interface Series { id: string; label: string; unit: string; color: string; dash: string; data: number[]; now: number; low: number; high: number }
/** A seeded wander between two limits that ends on the live value */
function wander(now: number, lo: number, hi: number, seed: number, whole = false): number[] {
  const out: number[] = []
  let v = now
  for (let i = 0; i < 60; i++) {
    seed = (seed * 16807) % 2147483647
    v = Math.min(hi, Math.max(lo, v + (seed / 2147483647 - 0.5) * (hi - lo) * (whole ? 0.5 : 0.12)))
    out.unshift(whole ? Math.round(v) : Math.round(v * 10) / 10)
  }
  out[59] = now
  return out
}
/** The other lines a Group can show beside its reading: flow, pumps running and VFD speed. Sample data. */
export function extraSeries(g: Group, range: RangeId): Series[] {
  const seed = 31 + RANGES.findIndex((r) => r.id === range) * 17 + g.name.length
  const pumps = g.classes.filter((c) => c.kind === 'pump').flatMap((c) => c.devices)
  const running = pumps.filter((d) => d.state === 'running'), speeds = running.filter((d) => d.speed !== undefined)
  const speed = speeds.length ? Math.round(speeds.reduce((a, d) => a + d.speed!, 0) / speeds.length) : 0
  const make = (id: string, label: string, unit: string, color: string, dash: string, data: number[]): Series => ({ id, label, unit, color, dash, data, now: data[59], low: Math.min(...data), high: Math.max(...data) })
  return [
    ...(g.flow ? [make('flow', 'Flow', g.flow.unit, '#0E7490', '7 4', wander(g.flow.value, g.flow.value * 0.6, g.flow.value * 1.25 + 10, seed))] : []),
    ...(pumps.length ? [make('pumps', 'Pumps running', '', '#7C3AED', '', wander(running.length, 0, pumps.length, seed + 5, true))] : []),
    ...(pumps.some((d) => d.speed !== undefined) ? [make('speed', 'VFD speed', '%', '#B45309', '2 4', wander(speed, 30, 100, seed + 9))] : []),
  ]
}
/** How far back a point on the chart is: "Now", "45 min ago", "6 h ago" */
export function agoWords(range: RangeId, index: number, points = 60): string {
  const m = Math.round(((points - 1 - index) / (points - 1)) * { '1h': 60, '8h': 480, '24h': 1440 }[range])
  return m === 0 ? 'Now' : m < 60 ? `${m} min ago` : `${m < 600 ? Math.round(m / 6) / 10 : Math.round(m / 60)} h ago`
}

/** Sample months, newest first */
const MONTHLY = [['Month', 'Station flow', 'Busiest day', 'Pump hours'], ['Nov 2026', '4,120,000 gal', 'Nov 03 · 212,000 gal', '412 h'], ['Oct 2026', '5,640,000 gal', 'Oct 09 · 268,000 gal', '566 h'], ['Sep 2026', '6,980,000 gal', 'Sep 02 · 301,000 gal', '702 h']]
/** Rows as a CSV file's text. Every value is quoted, so commas and quotes inside one are safe. */
export const csv = (rows: string[][]) => rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n'

/* ── Report pages drawn by the same screen as Settings ────────────────── */
const reports: Record<string, () => Omit<SettingsPage, 'slug'>> = {
  runtime: () => ({ role: 'Everyone', sections: [
    ...station.groups.map((g) => ({ title: g.name, columns: ['Pump', 'Class', 'Hours', 'Starts', 'Since service', 'Now'],
      table: g.classes.flatMap((c) => c.devices.filter((d) => d.type === 'pump').map((d) => [d.name, c.name, fmt(d.hours), fmt(d.starts), `${fmt(d.hoursSinceService)} h`, d.state === 'running' ? 'Running' : d.state === 'faulted' ? 'Fault' : 'Stopped'])) })),
    { title: 'Flow', ...flowCounters() },
    { title: 'Monthly Report', note: 'Totals for each month. The report is also emailed at the end of the month (Settings › Email Setup).', columns: MONTHLY[0], table: MONTHLY.slice(1) },
  ], actions: [{ id: 'exportReport', label: 'Export Monthly Report', needs: 'Operator', why: null, kind: 'export', file: () => ({ name: 'monthly-flow-report.csv', text: csv(MONTHLY), type: 'text/csv' }) }] }),
}
export function analyticsPage(slug: string): SettingsPage | null {
  const page = reports[slug]?.()
  return page ? { slug, ...page } : null
}
