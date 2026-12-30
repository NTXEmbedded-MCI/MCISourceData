/* Where we are. A route is a path of names, e.g. ['home', 'irrigation', 'main-pumps', 'main-1'].
   Going "back" drops the last name: a device's parent is its class, a class's parent is its group. */
export type Route = string[]

import { session, type Role } from './session.svelte'

class Nav {
  route = $state<Route>(['home'])
  /** The menu shows names (true) or icons only (false) */
  menuOpen = $state(true)

  /** Set-up values on the page can be changed (Factory, on a Group, Class or Device page) */
  editing = $state(false)

  /** Counts up when a page must be shown afresh even though it is already the one showing (the setup tour arriving at a
      stop): whatever was opened inside it, such as one safety, is closed again */
  fresh = $state(0)

  /** Menu sections the person has folded shut while on them, by route */
  shut = $state<Record<string, boolean>>({})

  /** The window is phone-width: the menu starts as icons and closes again once it has taken you somewhere */
  narrow = $state(false)

  go(route: Route) { this.route = route; this.editing = false; if (this.narrow) this.menuOpen = false }
  /** A tap on a menu item. Going somewhere new opens its section. Tapping the section you are already on
      folds its list away, and tapping it again unfolds it; you stay on the page either way. */
  tap(route: Route, hasChildren: boolean) {
    const key = route.join('/')
    if (hasChildren && this.is(route)) this.shut[key] = !this.shut[key]
    else { this.shut[key] = false; this.go(route) }
  }
  back() { if (this.route.length > 1) this.go(this.route.slice(0, -1)) }
  /** True when `route` is the current page or one of its parents */
  within(route: Route) { return route.every((part, i) => this.route[i] === part) }
  is(route: Route) { return route.length === this.route.length && this.within(route) }
}

/* Factory sees a page the way a customer does until Edit is tapped: the controls on a Group, Class or
   Device page (mode, setpoint, manual, Line Fill, flush, re-prime) show only while editing. An Operator has
   no Edit and sees their controls straight away. Alarms can always be acknowledged and reset. */
export const mayAct = (needs: Role): boolean => session.can(needs) && (session.user?.role !== 'Factory' || nav.editing)

export const nav = new Nav()
