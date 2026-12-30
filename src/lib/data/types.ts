/* The station model, in the words of the HMI Feature Design:

     Station  everything on one panel
     Group    a job with one goal ("hold 100 psi"). Owns the goal, its mode, its lockouts.
     Class    a team inside a Group: like equipment that takes turns. Pump Classes and filter Classes.
     Device   one piece of equipment: a pump, a valve or a filter.
     Instrument  one signal — a reading coming in, a contact, or a command going out.
                 Groups, Classes and Devices each use instruments, by id.

   Screens only read this model; nothing here is control logic. */

export type InstrumentKind = 'reading' | 'contact' | 'command'
export type Quality = 'ok' | 'stale' | 'lost'

export interface Instrument {
  id: string                    // I1, I2, …
  name: string
  kind: InstrumentKind
  /** A number for a reading, true/false for a contact or command */
  value: number | boolean
  unit?: string
  quality: Quality
  /** Which of its container's named references it fills (Revision 4.1): 'out1', 'out2', 'aout', 'fb', 'fb2', 'afb' on a Device; 'pv', 'onoff', 'enable', 'booster', 'flow', 'fill' on a Group; 'flow', 'bypass' on a Class */
  slot?: string
  /** 4–20 mA, 0–10 V or Discrete */
  signal?: string
  /** Where it is wired: "AI-3", "DI-7", "DO-12", or "Network" for a value that arrives over a link. Left out: not assigned yet. */
  terminal?: string
  /** A reading's range: what the lowest and highest signal mean, in its unit */
  low?: number
  high?: number
  /** When it was last proved to work, and by whom */
  tested?: string
}
/** The terminals on the I/O board, by kind of signal. A value that comes over a link is "Network", which any number of signals may use. */
export const NETWORK = 'Network'
export const TERMINALS: Record<InstrumentKind, string[]> = {
  reading: Array.from({ length: 8 }, (_, i) => `AI-${i + 1}`), contact: Array.from({ length: 16 }, (_, i) => `DI-${i + 1}`), command: Array.from({ length: 8 }, (_, i) => `DO-${i + 1}`) }
/** The I/O Control Board's points (Revision 4.1, I/O Complement): 16 digital inputs, 8 digital outputs, 8 analog inputs (1 to 4 voltage, 5 to 8 current), 2 analog outputs */
export const BOARD = { DI: 16, DO: 8, AI: 8, AO: 2, PC: 0 } as const
/** Revision 4.1's I/O types: digital in, digital out, analog in, analog out, pulse counter */
export type IoKind = keyof typeof BOARD
/** Anything the controller talks to, declared once (Revision 4.1, Endpoints). The I/O Control Board is one; so is a drive on MODBUS.
    Its ports are how many points of each kind it offers; an Instrument is one of those points. */
export interface Endpoint { id: string; name: string; protocol: string; address: string; make: string; model: string; version: string; ports: Record<IoKind, number> }
/** The usual top of the range for a unit, to start from */
export const RANGE_HIGH: Record<string, number> = { psi: 200, gpm: 2000, ft: 20, '%': 100, '°F': 300 }

export type DeviceType = 'pump' | 'valve' | 'filter'
export type DeviceState = 'running' | 'stopped' | 'faulted' | 'resting' | 'off'
export type FilterMode = 'Auto' | 'Manual' | 'Off'

export interface Protection {
  name: string
  /** What it compares, e.g. "Motor temperature" */
  watches: string
  limit: string
  reading: string
  state: 'clear' | 'warning' | 'tripped'
}

export interface Device {
  /** A valve that is driven to a position (an analog output), not opened and closed */
  modulating?: boolean
  id: string
  name: string
  type: DeviceType
  /** How it is driven: "VFD", "Across-the-line", "Solenoid" */
  drive: string
  state: DeviceState
  /** Fault as a sentence, when faulted */
  fault?: string
  /** Soft faults: it failed and is trying again by itself. After `of` failures within the window it
      becomes a hard fault and is shut down. */
  retries?: { count: number; of: number }
  /** Seconds left of its minimum rest, when resting */
  restSeconds?: number
  speed?: number                // %, VFD pumps only
  /** Live readings used to compare the pumps of a class */
  temperature?: number          // °F
  amps?: number
  flow?: number                 // gpm, this pump's share
  hours: number
  starts: number
  hoursSinceService: number
  /** Status reports of the control cascade */
  reachedSpeed?: boolean
  atMaximum?: boolean
  atMinimum?: boolean
  /** Filters only */
  filterMode?: FilterMode
  lastFlush?: string
  /** A flush asked for from the screen: when it starts and ends (filters flush one at a time) */
  flushFrom?: number
  flushUntil?: number
  /** Started from the screen for a set time (Run Re-Prime Now): when it stops again */
  runUntil?: number
  protections: Protection[]
  instruments: string[]
  /** The pump's size, and the rise in the Group's reading it is expected to give when it starts. Left out: not entered yet. */
  rating?: { hp?: number; gpm?: number; rise?: number }
}

/** pump: called on, in order, to meet the Group's goal. filter and fertigation: add-ons that work on the
    Group's water as it passes and run on their own conditions. */
export type ClassKind = 'pump' | 'filter' | 'fertigation'

export interface DeviceClass {
  id: string
  name: string
  kind: ClassKind
  /** One plain line saying what this team is */
  blurb: string
  startType: string             // "Shared VFD", "Dedicated VFD", "On/Off", "Timed flush"
  sequencing: string            // "Least runtime", "Fixed order"
  maxOn: number
  /** How this Class joins the one before it in the Group's order when it starts: 'replace' shuts the previous
      Class down first (a hand-off); 'add' leaves it running. The first Class has none before it. Pump Classes only. */
  entry?: 'add' | 'replace'
  /** Seconds between one pump stopping and the next, so a shutdown does not slam the pipe. Pump Classes only. */
  stopDelaySeconds?: number
  devices: Device[]
  instruments: string[]
  /** A device in this class is waiting to report it has reached its speed */
  waitingForSpeed?: string
  startDelaySeconds?: number
  /** An add-on's own figures, shown in its section on the Group page */
  details?: [label: string, value: string][]
}

export type GroupMode = 'Off' | 'Auto' | 'Manual' | 'Shutdown'
/** The modes a person may choose. Shutdown is something the station does to itself. */
export const MODES: GroupMode[] = ['Off', 'Auto', 'Manual']

export interface Goal {
  /** What is measured, e.g. "Discharge pressure" */
  measure: string
  unit: string
  /** Setpoint as configured */
  target: number
  /** Setpoint actually in force after lockouts and ramping, when it differs */
  adjusted?: number
  /** Why adjusted differs from target */
  adjustedWhy?: string
  actual: number
  /** Hysteresis band: inside it the Group asks for nothing */
  band: number
  decimals: number
  instrument: string
}

/** The controller's memory allows this many lockouts on one Group */
export const LOCKOUT_MAX = 6
/** A stretch of a day: when it starts ("14:00") and how long it lasts */
export interface TimeWindow { start: string; hours: number }
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
/** A schedule holds this many windows for each day of the week */
export const WINDOWS_MAX = 2
/** A lockout watches the clock or an instrument. A command from SCADA arrives as an instrument too. */
export const LOCKOUT_SOURCES = ['Schedule', 'Instrument'] as const
/** How each source is named on screen */
export const SOURCE_WORDS: Record<(typeof LOCKOUT_SOURCES)[number], string> = { Schedule: 'Time Range', Instrument: 'Instrument (SCADA)' }
export const LOCKOUT_SHUTDOWNS = ['Group default', 'Ramp down', 'Immediate'] as const
/** What a lockout does while engaged, least restrictive first. When several are engaged, the most restrictive wins. */
export const LOCKOUT_KINDS = ['notify', 'setpoint', 'speed', 'limit', 'disable'] as const
/** A Lockout answers one question: may this Group run right now, and how hard? It is not a fault and it
    never latches: it engages while its condition holds and releases by itself. Set up like a safety: a
    source, a condition, timing, and what it does. */
export interface Lockout {
  name: string
  /** Switched off: its settings are kept and it never engages */
  enabled: boolean
  source: (typeof LOCKOUT_SOURCES)[number]
  /** Source Schedule: for each day (Sunday first), the windows during which it is locked out */
  schedule: TimeWindow[][]
  /** Source Instrument: which one, the condition that counts as locked out, and its threshold */
  instrument: string
  is: (typeof LOGIC_IS)[number]
  threshold: number
  /** How far back past the threshold a reading must go before it releases, so it does not chatter */
  deadband: number
  /** Seconds the condition must hold before it engages, and be clear before it releases */
  onDelay: number
  offDelay: number
  /** Once engaged, it stays engaged at least this long */
  minMinutes: number
  kind: (typeof LOCKOUT_KINDS)[number]
  /** kind limit: how many devices may run. speed: the speed ceiling in %. setpoint: the setpoint to hold. */
  maxDevices: number
  maxSpeed: number
  setpoint: number
  /** kind disable: how the Group's pumps stop */
  shutdown: (typeof LOCKOUT_SHUTDOWNS)[number]
  notifyEngage: boolean
  notifyRelease: boolean
  /** Right now (worked out each second from the settings above) */
  engaged: boolean
  /** When its condition last changed, while a delay is running; and when it engaged */
  condSince?: number
  engagedAt?: number
}

export interface Group {
  /** What it does has not been chosen yet (a Group made as a name only). Until it is, the Group is incomplete. */
  goalPending?: boolean
  /** Chosen in Step 1 of the setup, before anything is connected: whether it will hold a reading or run on a signal. Connect then asks for exactly that. */
  goalWant?: 'measured' | 'onoff'
  id: string
  name: string
  blurb: string
  color: string
  /** A reading to hold (pressure, level, flow). null: the goal is simply to run whenever it is allowed
      (a fountain); a lockout with a schedule then says when it is allowed. */
  goal: Goal | null
  /** How long the Group waits for the reading to settle after a Class reports at maximum, before it
      hands over to the next Class */
  settleSeconds?: number
  /** Seconds left of that wait, while it is waiting */
  settling?: number
  mode: GroupMode
  enabled: boolean
  lineFill: boolean
  /** Set when the Group can Line Fill: a temporary goal that fills an empty pipe gently before normal
      running. While `lineFill` is true it replaces the Group's goal. */
  lineFillSetup?: [label: string, value: string][]
  flow?: { value: number; unit: string }
  classes: DeviceClass[]
  lockouts: Lockout[]
  /** PID tuning: how hard the Group pushes toward its goal. Measured goals only. */
  pid?: { kp: number; ki: number; kd: number; maxStep: number }
  /** Flow through this Group: a total that can be reset (and when, by whom), a total that never can, and the hours it has run */
  flowTotals?: { resettable: number; since: string; by: string; total: number; hours: number }
  /** Pumps a lockout stopped, so they start again when it releases */
  heldPumps?: string[]
  /** A re-prime Group: someone signed in may run its pump once from the screen */
  reprime?: boolean
  /** With the last Class at maximum and the goal still not met for this long, a warning is raised (possible leak) */
  leakMinutes?: number
  /** When the Group was first seen at capacity; cleared when it no longer is */
  capacitySince?: number
  instruments: string[]
}

/** warning: reported only. soft: a soft fault, the device retries by itself. fault: a hard fault, the
    device is shut down until it is reset. critical: a shutdown of the whole Group. */
export type Severity = 'critical' | 'fault' | 'soft' | 'warning'

export interface Alarm {
  id: string
  severity: Severity
  name: string
  /** What it is on, and the route to it */
  on: string
  route: string[]
  since: string
  /** The number that tripped it and the limit it crossed */
  why: string
  consequence: string
  recovery: string
  acknowledged: boolean
}

/** Up to this many safeties added on the screen (the built-in ones are separate) */
export const SAFETY_USER_MAX = 4
export interface Safety {
  name: string
  level: 'Station' | 'Group' | 'Class' | 'Device'
  assignedTo: string
  watches: string
  /** Switched off: it is kept but never trips. Some can never be switched off. */
  enabled: boolean
  /** A reading compared with a number: trips above or below `threshold` (in `unit`) */
  threshold?: number
  unit?: string
  above?: boolean
  /** A safety with no number to set (a contact, a confirmation): what trips it, in words */
  fixed?: string
  /** Seconds the condition must hold before it trips */
  delay: number
  reading: string
  /** 0–100: how close the reading is to the limit */
  closeness: number
  /** What it does when it trips */
  action: string
  /** After it trips: how long before an automatic restart, and how many an hour before it latches (0: latches at once) */
  restartDelay: number
  maxRestarts: number
  state: 'clear' | 'warning' | 'tripped' | 'bypassed' | 'suppressed'
  /** Whether this safety may be bypassed for a while (the design's "timed override"). One that may not
      can also never be switched off or deleted. */
  allowBypass: boolean
  /** Added on the screen: it watches an instrument (its id) and can be deleted */
  userDefined?: boolean
  instrument?: string
  /** While bypassed: when the bypass ends by itself, and the state to go back to */
  bypassUntil?: number
  stateBefore?: Safety['state']
}

/* Logic Blocks: digital logic. One block is one IF (up to six inputs, ALL or ANY of them) with one output,
   on while the IF is true. Blocks chain: one block's result can be another block's input. There is no fixed
   number of blocks. */
export const LOGIC_IS = ['is on', 'is off', 'is above', 'is below'] as const
/** Inputs in one block */
export const INPUT_MAX = 6
export interface LogicInput {
  /** Instrument id, "block:<id>" to read another block's result (chaining), or '' when not chosen yet */
  input: string
  is: (typeof LOGIC_IS)[number]
  value: number
}
export interface LogicBlock {
  id: string
  name: string
  /** Switched off: the logic is kept and the block is skipped */
  enabled: boolean
  /** Hand counts the block as true, Off as false, Auto checks its inputs */
  hoa: 'Hand' | 'Off' | 'Auto'
  /** ALL: every input must be true. ANY: one is enough. Never mixed. */
  rule: 'ALL' | 'ANY'
  inputs: LogicInput[]
  /** The command signal it drives: on while the block is true, off otherwise. '' when its result is only read
      by another block, a safety or a lockout. */
  output: string
  /** How long the inputs must stay true before the block counts as true */
  onDelay: number
  ifUnavailable: 'Turn output off' | 'Hold last output'
  notify: 'Never' | 'When it turns on' | 'When it turns off' | 'Both'
}

export interface Reminder {
  item: string
  on: string
  counts: string                // "Run hours", "Starts", "Days"
  interval: number
  current: number
  unit: string
  lastServiced: string
}

export interface Station {
  name: string
  site: string
  connected: boolean
  maintenanceDue: boolean
  instruments: Record<string, Instrument>
  /** Left out on a station made before endpoints were declared: it has the I/O Control Board only */
  endpoints?: Endpoint[]
  groups: Group[]
  alarms: Alarm[]
  safeties: Safety[]
  reminders: Reminder[]
  logic: LogicBlock[]
  faults: FaultRules
}

/** How faults behave on this station. Chosen in the setup wizard. */
export interface FaultRules {
  /** Soft faults within the window before a device is shut down with a hard fault */
  softLimit: number
  windowMinutes: number
  /** How a hard fault is reset: a button on this screen, or the reset switch on the panel */
  reset: 'On screen' | 'Panel switch'
  /** Who may reset on screen */
  resetBy: 'Operator' | 'Factory'
}
