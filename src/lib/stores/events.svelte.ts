/* Event History: everything that happened, newest first. Alarms raised and cleared, changes people made,
   sign-ins, service and manual control. Actions and sign-in add to it; the first entries are samples. */
export type EventKind = 'alarm' | 'change' | 'sign-in' | 'service' | 'manual'
export interface StationEvent { id: number; when: string; kind: EventKind; text: string; by: string }

export const KIND_LABEL: Record<EventKind, string> = { alarm: 'Alarm', change: 'Change', 'sign-in': 'Sign-in', service: 'Service', manual: 'Manual' }

const sample: Omit<StationEvent, 'id'>[] = [
  { when: 'Today 10:15 AM', kind: 'alarm', text: 'Filter Differential High raised (7.1 psi, warning limit 7.0 psi)', by: 'Station' },
  { when: 'Today 9:42 AM', kind: 'alarm', text: 'Main Pump 3 Failed to Start raised', by: 'Station' },
  { when: 'Today 8:00 AM', kind: 'change', text: 'Courtyard Fountain turned on by its schedule', by: 'Station' },
  { when: 'Today 6:04 AM', kind: 'alarm', text: 'Low Inlet Pressure cleared after 2 min', by: 'Station' },
  { when: 'Today 6:02 AM', kind: 'alarm', text: 'Low Inlet Pressure raised (2.8 psi, limit 3 psi)', by: 'Station' },
  { when: 'Today 5:00 AM', kind: 'change', text: 'Irrigation started ramping up: the irrigation controller asked for water', by: 'Station' },
  { when: 'Yesterday 4:31 PM', kind: 'sign-in', text: 'Signed out after 10 min without a touch', by: 'Operator' },
  { when: 'Yesterday 4:12 PM', kind: 'change', text: 'Irrigation setpoint changed from 95 psi to 100 psi', by: 'Operator' },
  { when: 'Yesterday 4:10 PM', kind: 'sign-in', text: 'Signed in', by: 'Operator' },
  { when: 'Yesterday 11:20 AM', kind: 'service', text: 'Grease bearings marked done on Main Pump 1', by: 'Factory' },
  { when: 'Yesterday 11:02 AM', kind: 'manual', text: 'Main Pump 1 stopped by hand', by: 'Factory' },
  { when: 'Yesterday 10:48 AM', kind: 'manual', text: 'Main Pump 1 started by hand', by: 'Factory' },
]

let next = 1
class Events {
  list = $state<StationEvent[]>(sample.map((e) => ({ id: next++, ...e })))
  /** Add an entry at the top, stamped with the time now */
  log(kind: EventKind, text: string, by: string) {
    this.list.unshift({ id: next++, when: stamp(), kind, text, by })
  }
}
export const stamp = () => `Today ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
export const events = new Events()
