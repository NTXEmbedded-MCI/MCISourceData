/* Values a Factory user has changed in Settings that have no home in the station model yet (most of the
   sample values). Keyed by page, section and row. Values that do belong to the station (its name, a
   group's goal, a device's name) are written straight to the station instead, so every screen follows. */
class Edits {
  values = $state<Record<string, string>>({})
  get(key: string, fallback: string) { return this.values[key] ?? fallback }
  set(key: string, value: string) { this.values[key] = value }
}
export const edits = new Edits()

/* Signals a Factory user is forcing on or off for a test, from I/O Diagnostics. A forced signal is
   time-boxed: it goes back to what it was when the time runs out. */
export const FORCE_MINUTES = 15
class Forces {
  list = $state<Record<string, { value: boolean; was: boolean; until: number }>>({})
  get count() { return Object.keys(this.list).length }
}
export const forces = new Forces()

/** The signal whose set-up pop-up is open ('' when none) */
class Open { signal = $state('') }
export const open = new Open()
