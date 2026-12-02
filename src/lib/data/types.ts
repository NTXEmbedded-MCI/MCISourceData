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
}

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
  protections: Protection[]
  instruments: string[]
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
export interface Lockout {
  name: string
  source: string                // "Schedule", "Pond level", "SCADA"
  engaged: boolean
  /** What it does while engaged */
  action: string
  /** "disable" holds the Group off entirely */
  kind: 'disable' | 'limit' | 'setpoint' | 'notify'
  detail: string                // "Next: today 2:00 PM – 6:00 PM"
}

export interface Group {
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

export interface Safety {
  name: string
  level: 'Station' | 'Group' | 'Class' | 'Device'
  assignedTo: string
  watches: string
  limit: string
  reading: string
  /** 0–100: how close the reading is to the limit */
  closeness: number
  action: string
  state: 'clear' | 'warning' | 'tripped' | 'bypassed' | 'suppressed'
  /** Whether this safety may be bypassed for a while (the design's "timed override") */
  allowBypass: boolean
  /** While bypassed: when the bypass ends by itself, and the state to go back to */
  bypassUntil?: number
  stateBefore?: Safety['state']
}

/** Logic Blocks: site-specific rules built on the screen, with no code. A block is an ordered list of
    branches (IF, ELSE IF) and a last "otherwise" (ELSE). The first branch that matches decides the output. */
export const LOGIC_IS = ['is on', 'is off', 'is above', 'is below'] as const
/** The controller's memory allows this many blocks, branches in a block and inputs in a branch */
export const LOGIC_MAX = 4
export const BRANCH_MAX = 6
export const INPUT_MAX = 6
export type LogicAction = 'Turn on' | 'Turn off'
export interface LogicInput {
  /** Instrument id, or '' when not chosen yet */
  input: string
  is: (typeof LOGIC_IS)[number]
  value: number
}
export interface LogicBranch {
  /** ALL: every input must be true. ANY: one is enough. Never mixed. */
  rule: 'ALL' | 'ANY'
  inputs: LogicInput[]
  action: LogicAction
}
export interface LogicBlock {
  id: string
  name: string
  /** Switched off: the logic is kept, and the output stays off */
  enabled: boolean
  /** Hand forces the output on, Off forces it off, Auto runs the branches */
  hoa: 'Hand' | 'Off' | 'Auto'
  /** The command signal it drives, or '' when its result is only read by a safety or a lockout */
  output: string
  /** How long a branch must stay matched before the output acts */
  onDelay: number
  ifUnavailable: 'Turn output off' | 'Hold last output'
  notify: 'Never' | 'When it turns on' | 'When it turns off' | 'Both'
  branches: LogicBranch[]
  /** The last branch: what happens when no other matches */
  otherwise: LogicAction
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
