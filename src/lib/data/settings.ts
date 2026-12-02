/* What each Settings, System and Utilities page shows. Every page is a list of sections; a section is
   either label/value rows or a small table. One screen (SettingsScreen.svelte) draws them all, so adding
   a page is adding an entry here.

   The set-up of a Group, Class or Device is not here: it is changed on its own page (src/lib/data/setup.ts).

   Editing: someone with the page's role sees a pencil beside every value they may change. Nothing can be
   added or removed here (the setup wizard does that); values can be changed.
     live     a reading or a state, never editable
     set      writes the value to the station, so every other screen follows
     options  pick from a list instead of typing
     number   type a number on the keypad, within a range
   A value with none of these is typed on the keyboard and kept by the screen (edits store).
   Values are sample values until the controller is connected. */
import { station } from './station.svelte'
import { addOns, goalSentence, instrumentValue, usedBy } from './logic'

export interface Meta {
  live?: boolean
  set?: (value: string) => void
  options?: string[]
  number?: { value: number; unit: string; min: number; max: number }
}
export type Row = [label: string, value: string, meta?: Meta]
export interface Section {
  title: string
  note?: string
  rows?: Row[]
  columns?: string[]
  table?: string[][]
  /** Columns that are readings or identities, never editable. Left out: the whole table is fixed. */
  editable?: string[]
  /** Writes a table cell to the station. Without it, the screen keeps the change. */
  setCell?: (row: number, column: string, value: string) => void
  /** Pick-lists for columns */
  choices?: Record<string, string[]>
}
/** Who may change what is on the page. Everyone: the page only reports. */
export interface SettingsPage { slug: string; role: 'Everyone' | 'Operator' | 'Factory'; sections: Section[] }

const KIND = { reading: 'Reading in', contact: 'Contact in', command: 'Command out' }
const live: Meta = { live: true }
const YESNO = ['Yes', 'No']
const devicesOf = () => station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices))

const pages: Record<string, () => Omit<SettingsPage, 'slug'>> = {
  'io-mapping': () => ({ role: 'Factory', sections: [{
    title: 'Signals', note: 'Every signal is defined once here and picked by name everywhere else.',
    columns: ['ID', 'Name', 'Kind', 'Live value', 'Used by'], editable: ['Name'],
    table: Object.values(station.instruments).map((i) => [i.id, i.name, KIND[i.kind], instrumentValue(i), usedBy(station, i.id).join(', ') || 'Not used']),
    setCell: (row, _c, v) => (Object.values(station.instruments)[row].name = v),
  }] }),

  // A summary only: each add-on is changed on its own group's page (Edit, as Factory)
  'add-ons': () => ({ role: 'Everyone', sections: [{
    title: 'Add-ons on this station', note: 'An add-on works on a group\'s water but is never called on to meet its goal. To change one, open its group and tap Edit.',
    columns: ['Add-on', 'Group', 'Devices', 'Now'],
    table: station.groups.flatMap((g) => addOns(g).map((a) => [a.name, g.name, String(g.classes.find((c) => c.id === a.id)?.devices.length ?? 0), a.status.word])),
  }] }),

  'water-quality': () => ({ role: 'Factory', sections: [
    { title: 'Readings', columns: ['Measurement', 'Reading', 'Normal range', 'In range', 'Source'], editable: ['Normal range'],
      table: [['pH', '7.2', '6.5 – 8.0', 'Yes', 'Live'], ['Conductivity', '640 µS/cm', 'Below 1,200', 'Yes', 'Live']] },
    { title: 'Limits', rows: [['pH warning', 'Below 6.5 or above 8.0'], ['Conductivity alarm', 'Above 1,200 µS/cm, shuts down the station']] },
  ] }),

  pid: () => ({ role: 'Factory', sections: [
    { title: 'Station graphic', note: 'The editor that builds the station graphic comes in a later step.', rows: [['Symbols placed', '0', live], ['Devices with no symbol', String(devicesOf().length), live]] },
  ] }),


  email: () => ({ role: 'Factory', sections: [
    { title: 'Recipients', columns: ['Name', 'Address', 'Receives'], editable: ['Name', 'Address', 'Receives'], table: [['J. Alvarez', 'j.alvarez@cedarbend.example', 'Alarms, service due'], ['M. Chen', 'm.chen@cedarbend.example', 'Alarms, warnings, daily summary']] },
    { title: 'Reports', rows: [['End-of-month flow report', 'M. Chen']] },
    { title: 'Outbound links', rows: [['Mail server', 'Reachable · last sent today 6:00 AM', live], ['Cloud broker', 'Reachable', live]] },
  ] }),

  controller: () => ({ role: 'Factory', sections: [
    { title: 'Connection', rows: [['Talking to', 'Irrigation controller, contact input', { options: ['Irrigation controller, contact input', 'Irrigation controller, network link', 'Nothing'] }], ['Link', 'Up', live], ['Last message', '4 s ago', live]] },
    { title: 'Live request', rows: [['Controller is asking for', 'Water', live], ['The station is', 'Running Irrigation', live]] },
    { title: 'Fallback', rows: [['If the link drops', 'Keep holding pressure and raise an alarm', { options: ['Keep holding pressure and raise an alarm', 'Shut down and raise an alarm'] }]] },
  ] }),

  about: () => ({ role: 'Factory', sections: [
    { title: 'Job site', rows: [['Site', station.site, { set: (v) => (station.site = v) }], ['Station', station.name, { set: (v) => (station.name = v) }], ['Purpose', 'Apartment landscape irrigation']] },
    { title: 'Software', rows: [['Screen', 'FloBoy HMI 0.18.1', live], ['Controller', '—', live], ['Match', 'Not connected to a controller (sample data)', live]] },
    { title: 'Pump sequence', note: 'Written from the configuration.',
      rows: station.groups.map((g) => [g.name, `${goalSentence(g)}. ${g.classes.filter((c) => c.kind === 'pump').map((c) => c.name).join(' hands over to ')}.`, live] as Row) },
    { title: 'Access', columns: ['Role', 'Can'], table: [['Signed out', 'See the station and change Display options; change nothing else'], ['Operator', 'Everything needed on site: acknowledge alarms, change a group\'s mode or setpoint, mark a service as done'], ['Factory', 'Everything, including manual control, Line Fill, forcing a signal, bypassing a safety, and changing set-up values with Edit on a group, class or device page']] },
  ] }),

  cloud: () => ({ role: 'Everyone', sections: [
    { title: 'Links', columns: ['Link', 'State', 'Last exchange'], table: [['Cloud', 'Up', '2 s ago'], ['Mail', 'Up', 'Today 6:00 AM'], ['Irrigation controller', 'Up', '4 s ago']] },
    { title: 'Buffer', rows: [['Waiting to send', 'Nothing']] },
  ] }),

  documents: () => ({ role: 'Everyone', sections: [
    { title: 'Documents', columns: ['Document', 'Updated', 'Held'], table: [['Operator manual', 'Mar 2026', 'On the panel'], ['Wiring drawings', 'Feb 2026', 'On the panel'], ['Pump curves', 'Feb 2026', 'Needs the cloud link']] },
  ] }),

  'maintenance-log': () => ({ role: 'Everyone', sections: [
    { title: 'Entries', columns: ['Date', 'Who', 'What was done', 'On'], table: [['Sep 30', 'M. Chen', 'Greased bearings', 'Main Pump 1'], ['Aug 14', 'J. Alvarez', 'Greased bearings', 'Jockey Pump'], ['Jul 01', 'M. Chen', 'Serviced the drive', 'Main Pumps']] },
  ] }),

  network: () => ({ role: 'Factory', sections: [{ title: 'Network', rows: [['Connection', 'Ethernet', { options: ['Ethernet', 'Wi-Fi', 'Cell modem only'] }], ['Address', '192.168.10.24'], ['Cell modem', 'Connected', live]] }] }),
  data: () => ({ role: 'Factory', sections: [{ title: 'Retention', rows: [['Flow totals', '3 years', { options: ['1 year', '3 years', '5 years'] }], ['Events, alarms and trends', '3 months', { options: ['1 month', '3 months', '6 months', '1 year'] }]] }] }),

  'remote-shutdown': () => ({ role: 'Factory', sections: [{ title: 'Current state', rows: [['Remote shutdown commanded', 'No', live], ['Last one', 'Oct 28, from the irrigation controller, for 14 min', live]] }] }),
  'flow-totals': () => ({ role: 'Factory', sections: [{ title: 'Counters', columns: ['Counter', 'Value', 'Last reset', 'By'], table: [['Station Flow, this year', '48,210,000 gal', 'Jan 01', 'M. Chen'], ['Station Flow, life to date', '212,940,000 gal', 'Never', '—']] }] }),
  reboot: () => ({ role: 'Everyone', sections: [{ title: 'Restart the screen', note: 'The pumps keep running while the screen restarts.', rows: [['Running since', '6 days ago']] }] }),
  'setup-files': () => ({ role: 'Factory', sections: [
    { title: 'This configuration', note: 'Templates, backup and restore come with the setup wizard.', rows: [['Came from', 'Template: 3 mains, jockey and PM pump', live], ['Last backup', 'Nov 12 · M. Chen', live], ['Changes since the backup', 'None', live]] },
  ] }),
}

export function settingsPage(slug: string): SettingsPage | null {
  const page = pages[slug]?.()
  return page ? { slug, ...page } : null
}
