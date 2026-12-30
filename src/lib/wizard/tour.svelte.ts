/* The walk-through: a short tour of the menu for whoever runs the station day to day, so they know where
   everything lives. It teaches and checks nothing. It is offered to the Operator on Home until it has been
   walked through once, and afterwards lives in Settings › Utilities › Walk-Through, where anyone signed in
   can take it again. (Setting a station up is Factory's, and is the forced setup: containers.svelte.ts.) */
import { nav } from '../stores/nav.svelte'

export interface Step {
  id: string
  title: string
  text: string
  route: string[]
  /** The page is opened with Edit on */
  edit?: boolean
  /** What to light on that page: a CSS selector. Several, separated by commas, are lit together as one area. */
  target?: string
  /** The walk-through waits here for something to be done: in place of Next, the bar has a button with this label that does it */
  wall?: string
  /** Something to add at this stop that is not there yet: the bar has a button with this label that adds it, beside Next */
  add?: string
  kind?: 'passcodes'
}

class Guide {
  /** The tour is running */
  open = $state(false)
  /** The stop it is on, by id, and its place in the list (used when that stop is no longer there, as after the first Group is added) */
  at = $state('')
  index = $state(0)
  /** Paused: Factory touched the page, so the dark has lifted and the bar offers Continue Tour. `pausedAt`: when, for the bar to go by itself. */
  paused = $state(false)
  pausedAt = $state(0)
  /** The tour has been offered on this panel (it is offered once, the first time Factory signs in) */
  offered = $state(false)
}
export const guide = new Guide()
/** Where the tour lives once it is put away, in the words used to say so */
export const WHERE = 'Settings › Utilities › Walk-Through'

const part = (r: string) => `#menu [data-route="${r}"], #menu [data-route^="${r}/"]`
/** Every stop, in order: the four parts of the menu, then where to sign out */
export function steps(): Step[] {
  return [
    { id: 'home', title: 'Home', text: 'The station at a glance: a card for each group, what needs attention, and service. Each group is listed under Home.', route: ['home'], target: part('home') },
    { id: 'alarms', title: 'Alarms', text: 'What is wrong right now, every safety and how close it is, the lockouts, and service reminders.', route: ['alarms'], target: part('alarms') },
    { id: 'analytics', title: 'Analytics', text: 'Trends, everything that has happened, and each pump\'s hours and starts.', route: ['analytics'], target: part('analytics') },
    { id: 'settings', title: 'Settings', text: 'The display, documents and the network. This walk-through stays here, under Utilities.', route: ['settings'], target: part('settings') },
    { id: 'you', title: 'You', text: 'Who is signed in. Tap here to sign out or to change your passcode.', route: ['home'], target: '#signInButton' },
  ]
}
/** The stop the tour is on. If that stop has gone (the First Group stop, once a Group exists), the one now in its place. */
export const current = (list = steps()) => list.find((s) => s.id === guide.at) ?? list[Math.min(guide.index, list.length - 1)]
const sameRoute = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])
export const onStep = (s: Step) => sameRoute(nav.route, s.route)

/** Go to a stop: its page, with Edit on where the stop shows something that is changed */
export function goTo(s: Step) {
  guide.at = s.id; guide.index = Math.max(0, steps().findIndex((x) => x.id === s.id)); guide.open = true; guide.paused = false
  nav.go(s.route); nav.fresh++                                            // the page as it first opens: nothing left open inside it
}
export function move(by: 1 | -1) {
  const list = steps(), n = list.findIndex((x) => x.id === current(list).id)
  goTo(list[Math.max(0, Math.min(list.length - 1, n + by))])
}
/** Take the walk-through from the beginning */
export function start() { goTo(steps()[0]) }
/** Walked through to the end: it is not offered again */
export function finished() { guide.offered = true; close() }
export const close = () => { guide.open = false; guide.paused = false }

/* Pausing. The tour is driven from its bar; touching anything else on the page pauses it: the dark lifts
   and the bar offers Continue Tour. Left paused, the bar goes by itself after a while, since the tour can
   always be taken again from Home or Settings. */
export const PAUSE_MINUTES = 5
export function pause(now = Date.now()) { if (guide.open && !guide.paused) { guide.paused = true; guide.pausedAt = now } }
/** Carry on from where it paused. If what the stop was waiting for was done by hand meanwhile (Edit turned on), carry on from the next stop. */
export function resume() { goTo(current()) }
/** Called every second: put a tour away that has been paused long enough */
export function tick(now: number) { if (guide.open && guide.paused && now - guide.pausedAt >= PAUSE_MINUTES * 60_000) close() }
/** Kept for the pages that add things: the walk-through no longer waits for anything */
export function carryOn(_id: string) {}

/** A panel that arrives set up (the Demo station) is never offered the tour */
export function settled() { guide.offered = true; guide.at = ''; guide.index = 0; close() }
export function forget() { guide.offered = false; guide.at = ''; guide.index = 0; close() }
// The page starts on the sample station, which is set up
settled()
