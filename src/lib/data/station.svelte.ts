/* Sample station (prototype values). In the real HMI this comes from the controller, and the actions in
   actions.ts send commands to it; here they change these sample values directly.
   An apartment complex in Dallas that waters its grounds from a retention pond, with four Groups (the factory sets how many, and their order):
     Irrigation  holds the sprinkler line at 100 psi  (PM pump → jockey → mains, plus its filters)
     Pond Fill   keeps the pond at 12 ft               (two well pumps)
     Vacuum Re-Prime  keeps the vacuum tank near 60 %   (one vacuum pump)
     Courtyard Fountain    runs whenever it is allowed  (one pump; a schedule lockout allows 8 AM – 6 PM)
   In Irrigation only one Class runs at a time: each hands over to the next when it is at maximum.
   Filters, Fertigation and Line Fill are add-ons of the Irrigation group. */
import { NETWORK, RANGE_HIGH, TERMINALS, type Device, type DeviceClass, type Group, type Instrument, type InstrumentKind, type Lockout, type Safety, type Station, type TimeWindow } from './types'

const instruments: Record<string, Instrument> = {}
let next = 1
/** Define an instrument and get its id back */
function I(name: string, kind: InstrumentKind, value: number | boolean, unit?: string, quality: Instrument['quality'] = 'ok'): string {
  const id = `I${next++}`
  // The sample station is wired and proved: each signal takes the next free terminal of its kind, then the network
  const taken = Object.values(instruments).filter((i) => i.kind === kind).length
  instruments[id] = { id, name, kind, value, unit, quality, terminal: TERMINALS[kind][taken] ?? NETWORK, tested: 'Nov 12 · M. Chen',
    ...(kind === 'reading' ? { low: 0, high: RANGE_HIGH[unit ?? ''] ?? 100 } : {}) }
  return id
}

/** The id of an instrument already defined, by its name */
const byName = (name: string) => Object.values(instruments).find((i) => i.name === name)?.id ?? ''

/** A safety with the usual settings: on, shuts its group down, latches at once, may be bypassed */
export const safety = (name: string, level: Safety['level'], assignedTo: string, watches: string, o: Partial<Safety> = {}): Safety => ({ name, level, assignedTo, watches, enabled: true, delay: 0,
  reading: '—', closeness: 0, action: 'Shut down the group', restartDelay: 0, maxRestarts: 0, state: 'clear', allowBypass: true, ...o })
/** The same window every day of the week */
const daily = (start: string, hours: number): TimeWindow[][] => Array.from({ length: 7 }, () => [{ start, hours }])
/** A lockout with the usual settings: on, watching a schedule, holding the group off */
export const lockout = (name: string, o: Partial<Lockout> = {}): Lockout => ({ name, enabled: true, source: 'Schedule', schedule: Array.from({ length: 7 }, () => []), instrument: '', is: 'is below', threshold: 0, deadband: 0,
  onDelay: 0, offDelay: 0, minMinutes: 0, kind: 'disable', maxDevices: 1, maxSpeed: 80, setpoint: 0, shutdown: 'Group default', notifyEngage: false, notifyRelease: false, engaged: false, ...o })

type DevOpts = Partial<Omit<Device, 'id' | 'name' | 'type' | 'instruments'>> & { extra?: string[] }
/** Define a device with its run command and running confirmation */
function device(id: string, name: string, type: Device['type'], o: DevOpts): Device {
  const running = o.state === 'running'
  const { extra = [], ...rest } = o
  return {
    id, name, type, drive: 'Across-the-line', state: 'stopped', hours: 0, starts: 0, hoursSinceService: 0, protections: [],
    ...rest,
    instruments: [
      I(`${name} ${type === 'pump' ? 'Run Command' : 'Open Command'}`, 'command', running),
      I(`${name} ${type === 'pump' ? 'Running' : 'Open'}`, 'contact', running),
      ...extra,
    ],
  }
}

const temp = (reading: number, limit = 200) => ({
  name: 'High Pump Temperature', watches: 'Motor temperature', limit: `${limit} °F`, reading: `${reading} °F`,
  state: (reading >= limit ? 'tripped' : reading >= limit - 20 ? 'warning' : 'clear') as 'clear' | 'warning' | 'tripped',
})
const startStop = (failed = false) => [
  { name: 'Failed to Start', watches: 'Running confirmation after a start', limit: '10 s', reading: failed ? 'No confirmation' : 'Confirmed', state: (failed ? 'tripped' : 'clear') as 'tripped' | 'clear' },
  { name: 'Too Many Starts', watches: 'Starts in the last hour', limit: '6', reading: '1', state: 'clear' as const },
]

/* ── Irrigation ───────────────────────────────────────────────────────── */
const discharge = I('Discharge Pressure', 'reading', 96, 'psi')
const flow = I('Station Flow', 'reading', 1180, 'gpm')
const inlet = I('Inlet Pressure', 'reading', 8.4, 'psi')
const irrigEnable = I('Irrigation Controller Request', 'contact', true)
const sharedSpeed = I('Main Drive Speed', 'reading', 64, '%')
const sharedFault = I('Main Drive Fault', 'contact', false)
const filterIn = I('Filter Inlet Pressure', 'reading', 103.1, 'psi')
const filterOut = I('Filter Outlet Pressure', 'reading', 96, 'psi')
const fertTank = I('Fertiliser Tank Level', 'reading', 68, '%')

const irrigation: Group = {
  id: 'irrigation', name: 'Irrigation', color: '#1D6FD1',
  blurb: 'Holds the sprinkler line at pressure.',
  goal: { measure: 'Discharge pressure', unit: 'psi', target: 100, actual: 96, band: 2, decimals: 0, instrument: discharge },
  mode: 'Auto', enabled: true, lineFill: false, flow: { value: 1180, unit: 'gpm' }, settleSeconds: 60,
  pid: { kp: 1.2, ki: 0.15, kd: 0, maxStep: 10 },
  flowTotals: { resettable: 48_210_000, since: 'Jan 01', by: 'M. Chen', total: 212_940_000, hours: 6_120 },
  lineFillSetup: [['Runs one pump from', 'Main Pumps'], ['Start speed', '50 %'], ['Done at', '70 psi, held for 30 s'], ['Gives up after', '60 min (alarm only)']],
  instruments: [discharge, flow, inlet, irrigEnable],
  lockouts: [
    lockout('Peak Demand Window', { schedule: daily('14:00', 4), kind: 'limit', maxDevices: 2, notifyEngage: true }),
    lockout('Wet Well Permissive', { source: 'Instrument', instrument: inlet, is: 'is below', threshold: 3, deadband: 1, onDelay: 5, offDelay: 30, minMinutes: 2, notifyEngage: true, notifyRelease: true }),
  ],
  classes: [
    { id: 'pm-pump', name: 'PM Pump', kind: 'pump', blurb: 'One small pump for small demands. It hands over to the Jockey Pump when it is at maximum.', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, instruments: [],
      devices: [device('pm-pump', 'PM Pump', 'pump', { state: 'stopped', temperature: 96, amps: 0, flow: 0, hours: 6120, starts: 14210, hoursSinceService: 310, protections: [...startStop(), temp(96)] })] },
    { id: 'jockey', name: 'Jockey Pump', kind: 'pump', entry: 'replace', blurb: 'One medium pump. It takes over from the PM Pump and hands over to the Main Pumps.', startType: 'Dedicated VFD', sequencing: 'Fixed order', maxOn: 1, instruments: [],
      devices: [device('jockey', 'Jockey Pump', 'pump', { drive: 'VFD', state: 'stopped', temperature: 104, amps: 0, flow: 0, hours: 3980, starts: 5230, hoursSinceService: 488, protections: [...startStop(), temp(104)],
        extra: [I('Jockey Pump Speed', 'reading', 0, '%')] })] },
    { id: 'main-pumps', name: 'Main Pumps', kind: 'pump', entry: 'replace', blurb: 'Three large pumps that add up. The last one started is the first one stopped.', startType: 'Shared VFD', sequencing: 'Least runtime', maxOn: 3,
      instruments: [sharedSpeed, sharedFault, flow],
      devices: [
        device('main-1', 'Main Pump 1', 'pump', { drive: 'VFD', state: 'running', speed: 64, reachedSpeed: true, temperature: 148, amps: 18.4, flow: 1180, hours: 4282, starts: 1904, hoursSinceService: 212, protections: [...startStop(), temp(148)],
          extra: [I('Main Pump 1 Motor Temperature', 'reading', 148, '°F')] }),
        device('main-2', 'Main Pump 2', 'pump', { state: 'stopped', temperature: 92, amps: 0, flow: 0, hours: 4310, starts: 1887, hoursSinceService: 240, protections: [...startStop(), temp(92)],
          extra: [I('Main Pump 2 Motor Temperature', 'reading', 92, '°F')] }),
        device('main-3', 'Main Pump 3', 'pump', { state: 'faulted', fault: 'Hard fault: it failed to start 3 times within an hour, so it has been shut down until it is reset.', temperature: 88, amps: 0, flow: 0, hours: 4198, starts: 1851, hoursSinceService: 198, protections: [...startStop(true), temp(88)],
          extra: [I('Main Pump 3 Motor Temperature', 'reading', 88, '°F')] }),
      ] },
    { id: 'filters', name: 'Filters', kind: 'filter', blurb: 'Self-cleaning filters on the discharge. They flush one at a time.', startType: 'Timed flush, every 4 h of running', sequencing: 'Fixed order', maxOn: 1,
      instruments: [filterIn, filterOut],
      details: [['Pressure in', '103.1 psi'], ['Pressure out', '96.0 psi'], ['Difference', '7.1 psi'], ['Flushes at', '8.0 psi for 30 s'], ['Timed flush', 'Every 4 h of running'], ['Next timed flush', 'In 2 h 15 min']],
      devices: [
        device('filter-1', 'Filter 1', 'filter', { drive: 'Solenoid', state: 'stopped', filterMode: 'Auto', lastFlush: '1 h 52 min ago', hours: 310, starts: 2204, hoursSinceService: 310 }),
        device('filter-2', 'Filter 2', 'filter', { drive: 'Solenoid', state: 'stopped', filterMode: 'Auto', lastFlush: '1 h 45 min ago', hours: 305, starts: 2198, hoursSinceService: 305 }),
      ] },
    { id: 'fertigation', name: 'Fertigation', kind: 'fertigation', blurb: 'Injects liquid fertiliser into the line in proportion to flow.', startType: 'Switched on from the screen', sequencing: 'Fixed order', maxOn: 1,
      instruments: [fertTank, flow],
      details: [['Switched', 'Off'], ['Injection rate', '2.0 gal per 1,000 gal'], ['Tank level', '68 %'], ['Stops below', '15 %'], ['Only injects while', 'The group is flowing']],
      devices: [device('injection-pump', 'Injection Pump', 'pump', { drive: 'Metering pump', state: 'off', hours: 412, starts: 96, hoursSinceService: 412, protections: startStop() })] },
  ],
}

/* ── Pond Fill ────────────────────────────────────────────────────────── */
const pondLevel = I('Pond Level', 'reading', 12.1, 'ft')
const wellLow = I('Wet Well Low Level', 'contact', false)

const pondFill: Group = {
  id: 'pond-fill', name: 'Pond Fill', color: '#0E7490',
  blurb: 'Keeps the retention pond topped up from the wells, so irrigation always has water to draw.',
  goal: { measure: 'Pond level', unit: 'ft', target: 12, actual: 12.1, band: 0.5, decimals: 1, instrument: pondLevel },
  mode: 'Auto', enabled: true, lineFill: false,
  pid: { kp: 0.8, ki: 0.05, kd: 0, maxStep: 100 },
  flowTotals: { resettable: 9_640_000, since: 'Jan 01', by: 'M. Chen', total: 41_300_000, hours: 1_480 },
  instruments: [pondLevel, wellLow],
  lockouts: [
    lockout('Night Fill Only', { schedule: daily('06:00', 14), engaged: true }),
  ],
  classes: [
    { id: 'well-pumps', name: 'Well Pumps', kind: 'pump', blurb: 'Two well pumps that take turns filling the pond.', startType: 'On/Off', sequencing: 'Least runtime', maxOn: 2, instruments: [wellLow],
      devices: [
        device('well-1', 'Well Pump 1', 'pump', { state: 'stopped', hours: 2210, starts: 640, hoursSinceService: 96, protections: startStop() }),
        device('well-2', 'Well Pump 2', 'pump', { state: 'stopped', hours: 2188, starts: 633, hoursSinceService: 74, protections: startStop() }),
      ] },
  ],
}

/* ── Vacuum Re-Prime ──────────────────────────────────────────────────── */
const vacTank = I('Vacuum Tank Level', 'reading', 62, '%')

const vacuum: Group = {
  id: 'vacuum', name: 'Vacuum Re-Prime', color: '#0F766E', reprime: true,
  blurb: 'Keeps the suction pipe full of water so the pumps never run dry.',
  goal: { measure: 'Vacuum tank level', unit: '%', target: 60, actual: 62, band: 20, decimals: 0, instrument: vacTank },
  mode: 'Auto', enabled: true, lineFill: false,
  instruments: [vacTank],
  lockouts: [],
  classes: [
    { id: 'vacuum-pump', name: 'Vacuum Pump', kind: 'pump', blurb: 'One vacuum pump. Frequent cycling means air is being drawn in.', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, instruments: [],
      devices: [device('vacuum-pump', 'Vacuum Pump', 'pump', { state: 'stopped', hours: 118, starts: 4310, hoursSinceService: 118, protections: startStop() })] },
  ],
}

/* ── Courtyard Fountain: its goal is simply to run; a schedule lockout says when it may ── */
const fountain: Group = {
  id: 'fountain', name: 'Courtyard Fountain', color: '#5B21B6',
  blurb: 'Runs the fountain by the pool during the day.',
  goal: null,
  mode: 'Auto', enabled: true, lineFill: false,
  instruments: [],
  lockouts: [
    lockout('Fountain Hours', { schedule: daily('18:00', 14) }),
  ],
  classes: [
    { id: 'fountain-pump', name: 'Fountain Pump', kind: 'pump', blurb: 'One pump for the fountain.', startType: 'On/Off', sequencing: 'Fixed order', maxOn: 1, instruments: [],
      devices: [device('fountain-pump', 'Fountain Pump', 'pump', { state: 'running', atMaximum: true, atMinimum: true, reachedSpeed: true, hours: 5402, starts: 1310, hoursSinceService: 402, protections: startStop() })] },
  ],
}

/* $state makes the station live: when an action changes it (an alarm acknowledged, a mode changed),
   every screen showing that value updates by itself. */
export const station: Station = $state({
  name: 'Cedar Bend Pump Station',
  site: 'Cedar Bend Apartments, Dallas, TX',
  connected: true,
  maintenanceDue: true,
  instruments,
  groups: [irrigation, pondFill, vacuum, fountain],
  alarms: [
    { id: 'a1', severity: 'fault', name: 'Main Pump 3 Failed to Start', on: 'Irrigation › Main Pumps › Main Pump 3', route: ['home', 'irrigation', 'main-pumps', 'main-3'], since: 'Today 9:42 AM',
      why: 'It was told to run 3 times within an hour and never confirmed running within 10 s.', consequence: 'The pump is shut down. Irrigation carries on; Main Pumps has 2 of 3 available.', recovery: 'Hard fault. Check the pump, then reset it.', acknowledged: false },
    { id: 'a2', severity: 'warning', name: 'Filter Differential High', on: 'Irrigation › Filters', route: ['home', 'irrigation', 'filters'], since: 'Today 10:15 AM',
      why: 'Differential is 7.1 psi; the warning limit is 7.0 psi.', consequence: 'Station running normally. A flush is due.', recovery: 'Clears itself when the differential drops.', acknowledged: false },
  ],
  safeties: [
    safety('Low Discharge Pressure', 'Group', 'Irrigation', 'Discharge Pressure', { threshold: 70, unit: 'psi', above: false, delay: 10, reading: '96 psi', closeness: 12, restartDelay: 60, maxRestarts: 3 }),
    safety('High Discharge Pressure', 'Group', 'Irrigation', 'Discharge Pressure', { threshold: 130, unit: 'psi', above: true, delay: 2, reading: '96 psi', closeness: 22 }),
    safety('Low Inlet Pressure', 'Group', 'Irrigation', 'Inlet Pressure', { threshold: 3, unit: 'psi', above: false, delay: 5, reading: '8.4 psi', closeness: 30, restartDelay: 30, maxRestarts: 3 }),
    safety('DP Filter Fault', 'Group', 'Irrigation', 'Filter differential', { threshold: 15, unit: 'psi', above: true, delay: 5, reading: '7.1 psi', closeness: 47, state: 'warning' }),
    safety('Failed to Start', 'Device', 'Main Pump 3', 'Running confirmation', { fixed: 'No confirmation', delay: 10, reading: 'No confirmation', closeness: 100, action: 'Take the pump out of service', state: 'tripped' }),
    safety('High Pump Temperature', 'Device', 'Main Pump 1', 'Motor temperature', { threshold: 200, unit: '°F', above: true, delay: 0, reading: '148 °F', closeness: 55, action: 'Stop the pump', restartDelay: 300, maxRestarts: 2 }),
    safety('Pond Low-Low Level', 'Group', 'Pond Fill', 'Pond Level', { threshold: 2, unit: 'ft', above: false, delay: 5, reading: '12.1 ft', closeness: 8 }),
    safety('Phase Failure', 'Station', 'Whole station', 'Phase monitor', { fixed: 'Contact open', delay: 0, reading: 'OK', closeness: 0, action: 'Controlled shutdown of every group', allowBypass: false }),
  ],
  reminders: [
    { item: 'Grease bearings', on: 'Jockey Pump', counts: 'Run hours', interval: 500, current: 488, unit: 'h', lastServiced: 'Aug 14 · J. Alvarez' },
    { item: 'Tear down and inspect', on: 'Filter 1', counts: 'Run hours', interval: 300, current: 310, unit: 'h', lastServiced: 'Jun 02 · J. Alvarez' },
    { item: 'Grease bearings', on: 'Main Pump 1', counts: 'Run hours', interval: 500, current: 212, unit: 'h', lastServiced: 'Sep 30 · M. Chen' },
    { item: 'Service the drive', on: 'Main Pumps', counts: 'Days', interval: 365, current: 141, unit: 'days', lastServiced: 'Jul 01 · M. Chen' },
  ],
  // Two blocks stack on the injection pump: the stop is listed first, so it wins over the run
  logic: [
    // A chain: the first block's result is an input to the second, and only the second drives the pump
    { id: 'lb1', name: 'Fertigation Permit', enabled: true, hoa: 'Auto', rule: 'ALL', inputs: [{ input: fertTank, is: 'is above', value: 15 }, { input: sharedFault, is: 'is off', value: 0 }],
      output: '', onDelay: 0, ifUnavailable: 'Turn output off', notify: 'When it turns off' },
    { id: 'lb2', name: 'Fertigation Run', enabled: true, hoa: 'Auto', rule: 'ALL', inputs: [{ input: 'block:lb1', is: 'is on', value: 0 }, { input: flow, is: 'is above', value: 1500 }, { input: irrigEnable, is: 'is on', value: 0 }],
      output: byName('Injection Pump Run Command'), onDelay: 10, ifUnavailable: 'Turn output off', notify: 'Never' },
    { id: 'lb3', name: 'Low Water Supply', enabled: true, hoa: 'Auto', rule: 'ANY', inputs: [{ input: wellLow, is: 'is on', value: 0 }, { input: inlet, is: 'is below', value: 3 }],
      output: '', onDelay: 5, ifUnavailable: 'Turn output off', notify: 'When it turns on' },
  ],
  faults: { softLimit: 3, windowMinutes: 60, reset: 'On screen', resetBy: 'Operator' },
})

export const findGroup = (gid: string) => station.groups.find((g) => g.id === gid)
/** Where a Group's pages live */
export const routeOf = (g: Group): string[] => ['home', g.id]
export const findClass = (gid: string, cid: string) => findGroup(gid)?.classes.find((c) => c.id === cid)
export const findDevice = (gid: string, cid: string, did: string) => findClass(gid, cid)?.devices.find((d) => d.id === did)
