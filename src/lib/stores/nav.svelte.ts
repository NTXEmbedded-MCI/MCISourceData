/* Where we are. A route is a path of names, e.g. ['home', 'irrigation', 'main-pumps', 'main-1'].
   Going "back" drops the last name: a device's parent is its class, a class's parent is its group. */
export type Route = string[]

class Nav {
  route = $state<Route>(['home'])
  /** The menu shows names (true) or icons only (false) */
  menuOpen = $state(true)

  /** Set-up values on the page can be changed (Factory, on a Group, Class or Device page) */
  editing = $state(false)

  go(route: Route) { this.route = route; this.editing = false }
  back() { if (this.route.length > 1) this.go(this.route.slice(0, -1)) }
  /** True when `route` is the current page or one of its parents */
  within(route: Route) { return route.every((part, i) => this.route[i] === part) }
  is(route: Route) { return route.length === this.route.length && this.within(route) }
}

export const nav = new Nav()
