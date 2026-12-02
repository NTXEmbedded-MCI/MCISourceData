/* The menu, and with it every page in the app. Each item has a route; its children are the pages inside it.
   The Groups sit under Home and are built from the station itself, so the menu always matches what is
   configured: Home › Group › Class › Device. Add a page by adding an item here and a screen for its route in App.svelte. */
import { station } from './station.svelte'
import type { DeviceClass } from './types'
import type { Role } from '../stores/session.svelte'
import type { Route } from '../stores/nav.svelte'

export interface MenuNode {
  label: string
  route: Route
  icon?: string
  /** Coloured dot instead of an icon (Groups) */
  dot?: string
  /** Shown in caps above the page title: GROUP, CLASS, DEVICE */
  kind?: string
  /** One plain line under the page title */
  blurb?: string
  /** Who may see it. Left out: everyone, signed in or not. A section shows while anything inside it does. */
  see?: Role
  /** Not built yet: shown on its parent's page, marked "Coming next" */
  soon?: boolean
  children?: MenuNode[]
}

const page = (parent: Route, slug: string, label: string, icon: string, blurb: string, extra: Partial<MenuNode> = {}): MenuNode =>
  ({ label, icon, blurb, route: [...parent, slug], ...extra })

const KIND = { pump: 'Class', filter: 'Filter Class', fertigation: 'Fertigation Class' }
const ICON = { pump: 'layers', filter: 'filter', fertigation: 'droplets' }
const TYPE = { pump: 'Pump', filter: 'Filter', valve: 'Valve' }
/** The Classes of a Group and their Devices, as menu items under `base` */
const classNodes = (base: Route, classes: DeviceClass[]): MenuNode[] => classes.map((c) => ({
  get label() { return c.name }, icon: ICON[c.kind], kind: KIND[c.kind], get blurb() { return c.blurb }, route: [...base, c.id],
  children: c.devices.map((d) => ({ get label() { return d.name }, icon: d.type === 'filter' ? 'filter' : 'fan', kind: 'Device', route: [...base, c.id, d.id], get blurb() { return `${TYPE[d.type]} · ${d.drive}` } })),
}))

const groups: MenuNode[] = station.groups.map((g) => ({
  get label() { return g.name }, dot: g.color, kind: 'Group', get blurb() { return g.blurb }, route: ['home', g.id], children: classNodes(['home', g.id], g.classes),
}))

const S: Route = ['settings'], SYS: Route = ['settings', 'system'], UTIL: Route = ['settings', 'utilities']

export const MENU: MenuNode[] = [
  // The Groups live under Home: Home shows a card for each, and they drill down from there
  { label: 'Home', icon: 'house', route: ['home'], children: groups },
  { label: 'Alarms', icon: 'bell', route: ['alarms'], blurb: 'What is wrong, and what protects the station.', children: [
    page(['alarms'], 'current', 'Current Alarms', 'bell-ring', 'What is wrong right now, most important first.'),
    page(['alarms'], 'safeties', 'Station Safeties', 'shield-check', 'Every protection, what it watches and how close it is to tripping.'),
    page(['alarms'], 'lockouts', 'Lockouts', 'lock', 'Every lockout on the station, and which are holding a group off.'),
    page(['alarms'], 'maintenance', 'Maintenance Alarm Setup', 'wrench', 'Service reminders: what is due and what is coming due.'),
  ] },
  { label: 'Analytics', icon: 'chart-column', route: ['analytics'], blurb: 'What happened, and when.', children: [
    page(['analytics'], 'trends', 'Trends', 'trending-up', 'One trend screen for the whole station.'),
    page(['analytics'], 'events', 'Event History', 'history', 'Everything that happened, including alarms that have cleared.'),
    page(['analytics'], 'runtime', 'Pump Runtime Records', 'clock', 'Hours, starts and flow totals.'),
    page(['analytics'], 'io', 'I/O Diagnostics', 'cpu', 'Watch every signal live to chase a wiring fault.'),
  ] },
  { label: 'Settings', icon: 'settings', route: S, blurb: 'How the station is set up.', children: [
    page(S, 'display', 'Display', 'monitor', 'Screensaver, logo, brightness, units and language. Open to everyone.'),
    page(S, 'io-mapping', 'I/O Mapping', 'cpu', 'Every signal the station reads or writes, defined once.'),
    page(S, 'add-ons', 'Add-Ons', 'package-2', 'Every add-on on the station and the group it belongs to.'),
    page(S, 'water-quality', 'Water Quality', 'test-tube', 'Water chemistry readings and their limits.'),
    page(S, 'pid', 'P&ID Editor', 'layout-panel-left', 'Builds the station graphic.'),
    page(S, 'logic', 'Logic Blocks', 'git-branch', 'Site rules built on the screen: if, else if, otherwise.'),
    page(S, 'email', 'Email Setup', 'mail', 'Who is told when something happens.'),
    page(S, 'controller', 'Irrigation Controller', 'radio-tower', 'The link to the system that asks for water.'),
    { label: 'System', icon: 'server', route: SYS, blurb: 'About this panel.', children: [
      page(SYS, 'about', 'About', 'info', 'What this panel is, who built it and who to call.'),
      page(SYS, 'cloud', 'Cloud Connection Status', 'cloud', 'Whether the panel is talking to everything it depends on.'),
      page(SYS, 'documents', 'Cloud Document Management', 'file-text', 'Manuals in, reports out.'),
      page(SYS, 'maintenance-log', 'Maintenance Log', 'clipboard-list', 'What was done to this station, by whom and when.'),
      page(SYS, 'network', 'Network', 'network', 'How the panel is connected.'),
      page(SYS, 'data', 'Data', 'database', 'How long records are kept.'),
    ] },
    { label: 'Utilities', icon: 'wrench', route: UTIL, blurb: 'Deliberate, out-of-the-ordinary actions.', children: [
      page(UTIL, 'remote-shutdown', 'Remote Shutdown', 'power-off', 'Whether something outside the panel told the station to stop.'),
      page(UTIL, 'flow-totals', 'Reset Flow Totals', 'rotate-ccw', 'Zeroes the flow counters. These numbers are billed against.'),
      page(UTIL, 'reboot', 'PC Reboot', 'refresh-cw', 'Restarts the screen. The pumps keep running.'),
      page(UTIL, 'setup-files', 'Setup Files', 'file-cog', 'Templates, backups and the setup wizard.'),
    ] },
  ] },
]

/* Who sees what. Signed out: Home, Alarms, Groups, Analytics (trends, history, runtime and water use are
   for anyone to look at) and a few Settings pages that only report. Operator adds what is needed on site.
   Factory sees everything, including I/O Diagnostics. */
const SEE: Record<string, Role> = {
  'analytics/io': 'Factory',
  'settings/water-quality': 'Operator', 'settings/email': 'Operator', 'settings/controller': 'Operator',
  'settings/pid': 'Factory', 'settings/logic': 'Factory',
  'settings/system/documents': 'Operator', 'settings/system/maintenance-log': 'Operator',
  'settings/system/network': 'Factory', 'settings/system/data': 'Factory',
  'settings/utilities/remote-shutdown': 'Operator', 'settings/utilities/reboot': 'Operator',
  'settings/utilities/flow-totals': 'Factory', 'settings/utilities/setup-files': 'Factory',
}
const mark = (nodes: MenuNode[]) => nodes.forEach((n) => { n.see = SEE[n.route.join('/')]; if (n.children) mark(n.children) })
mark(MENU)

/** May this person see a menu item? `can` answers for a role (session.can). */
export function canSee(n: MenuNode, can: (needs: Role) => boolean): boolean {
  if (n.see && !can(n.see)) return false
  return !n.children || n.children.some((c) => canSee(c, can))
}
/** True when the page at `route`, and every section above it, may be seen */
export function routeAllowed(route: Route, can: (needs: Role) => boolean): boolean {
  const hit = findNode(route)
  return !hit || ([...hit.trail, hit.node].every((n) => !n.see || can(n.see)) && canSee(hit.node, can))   // a section with nothing left to show is not a page
}
/** Where to go when `route` may no longer be seen (after signing out): the nearest page above it that may, else Home */
export function fallbackRoute(route: Route, can: (needs: Role) => boolean): Route {
  for (let n = route.length - 1; n > 0; n--) { const up = route.slice(0, n); if (routeAllowed(up, can)) return up }
  return ['home']
}

const same = (a: Route, b: Route) => a.length === b.length && a.every((x, i) => x === b[i])

/** The menu item for a route, with the items above it (outermost first) */
export function findNode(route: Route, nodes: MenuNode[] = MENU, trail: MenuNode[] = []): { node: MenuNode; trail: MenuNode[] } | null {
  for (const n of nodes) {
    if (same(n.route, route)) return { node: n, trail }
    if (n.children && n.route.every((x, i) => route[i] === x)) {
      const hit = findNode(route, n.children, [...trail, n])
      if (hit) return hit
    }
  }
  return null
}
