/* Settings › Utilities › Walk-Through: where the walk-through of the menu lives, for anyone signed in. For
   Factory the page also says where the station's setup stands and holds Start Up. */
import { station } from '../data/station.svelte'
import type { Row, SettingsPage } from '../data/settings'
import { cameFrom } from './store.svelte'
import { session } from '../stores/session.svelte'
import { guide, start } from './tour.svelte'
import { missing, notes } from './ready'
import { begin, recordRows, startBlocked, startup } from './commission.svelte'

export function tourPage(): Omit<SettingsPage, 'slug'> {
  const worth = notes(), factory = session.can('Factory')
  const tour: Row[] = [['What it is', 'A short tour of the menu: where everything lives.', { live: true }], ['Taken', guide.offered ? 'Yes. It can be taken again.' : 'Not yet', { live: true }]]
  return { role: 'Operator', sections: [
    { title: 'Walk-Through', rows: tour },
    ...(factory ? [
      { title: 'Groups', note: 'A group that is missing something stays in Off. Each one says what it needs on its own page.',
        rows: station.groups.length ? station.groups.map((g): Row => { const m = missing(g); return [g.name, m.length ? `Incomplete: ${m.map((x) => x.text).join(' ')}` : 'Complete', { live: true }] }) : [['Groups', 'None yet.', { live: true }] as Row] },
      { title: 'Start Up', note: 'Checks the station, proves each output and puts the groups in Auto. No group leaves Off until it has been run once.',
        rows: startup.record ? recordRows(startup.record).map((r): Row => [r[0], r[1], { live: true }]) : [['Status', startBlocked() ? 'Not run yet' : 'Ready to run', { live: true }] as Row] },
      { title: 'Worth Doing', note: 'None of these stops a group running.', rows: worth.length ? worth.map((x, i): Row => [`${i + 1}`, x, { live: true }]) : [['Nothing', 'Everything here has been done.', { live: true }] as Row] },
      { title: 'Station', rows: [['Came from', cameFrom(), { live: true }] as Row] },
    ] : []),
  ], actions: [{ id: 'tourStart', label: 'Start the Walk-Through', needs: 'Operator', why: null, run: () => start() },
    ...(factory ? [{ id: 'tourStartUp', label: startup.record ? 'Run Start Up Again' : 'Start Up', needs: 'Factory' as const, why: startBlocked(), run: () => begin() }] : [])] }
}
