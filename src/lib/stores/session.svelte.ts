/* Who is signed in. Two roles. Operator does everything needed on site: acknowledge alarms,
   change a group's mode or setpoint, mark a service as done. Factory does everything, including set-up. Signed out, the app is
   view only. Both passcodes start as 0000 and can be changed from the Sign Out pop-up; the real HMI keeps them on the controller. */
import { events } from './events.svelte'

export type Role = 'Operator' | 'Factory'
export interface User { role: Role; name: string; initials: string; color: string; blurb: string }

export const USERS: User[] = [
  { role: 'Operator', name: 'Operator', initials: 'OP', color: 'var(--action)', blurb: 'Everything needed on site, day to day.' },
  { role: 'Factory', name: 'Factory', initials: 'FA', color: 'var(--avatar-factory)', blurb: 'Full access for set-up and service.' },
]
/** A passcode is exactly four digits */
export const validCode = (code: string) => /^\d{4}$/.test(code)

class Session {
  user = $state<User | null>(null)
  /** The Sign In / Sign Out pop-up is showing */
  asking = $state(false)
  /** Open the sign-in pop-up already on this role's keypad (the Sign In as Factory button on a new panel) */
  askingAs = $state<Role | null>(null)
  /** Each role's passcode. Both start as 0000; the real HMI keeps them on the controller, never in the page. */
  private codes = $state<Record<Role, string>>({ Operator: '0000', Factory: '0000' })

  signIn(role: Role, passcode: string): boolean {
    if (passcode !== this.codes[role]) return false
    this.user = USERS.find((u) => u.role === role) ?? null
    this.asking = false
    if (this.user) events.log('sign-in', 'Signed in', this.user.name)
    return true
  }
  signOut() {
    if (this.user) events.log('sign-in', 'Signed out', this.user.name)
    this.user = null; this.asking = false
  }
  /** Signed out by the screensaver after no touches */
  expire(minutes: number) {
    if (this.user) events.log('sign-in', `Signed out after ${minutes} min without a touch`, this.user.name)
    this.user = null; this.asking = false
  }
  /** Is this the passcode of the person signed in? Asked before they change their own. */
  isMine(code: string): boolean { return !!this.user && code === this.codes[this.user.role] }
  /** May the person signed in change this role's passcode? Their own, or (Factory) the Operator's. */
  mayChange(role: Role): boolean { return !!this.user && (this.user.role === role || this.user.role === 'Factory') }
  /** Change a passcode. Event History records that it changed and who did it, never the passcode. */
  changePasscode(role: Role, next: string): boolean {
    if (!this.mayChange(role) || !validCode(next)) return false
    this.codes[role] = next
    events.log('sign-in', `${role} passcode changed`, this.user!.name)
    return true
  }
  /** The passcodes, for the panel to keep across a restart, and to put back. The real HMI keeps them on the controller. */
  keep() { return { ...this.codes } }
  put(c: Partial<Record<Role, string>>) { for (const r of ['Operator', 'Factory'] as Role[]) if (c[r] && validCode(c[r]!)) this.codes[r] = c[r]! }
  /** The roles whose passcode is still the one every panel ships with */
  get stillDefault(): Role[] { return (['Operator', 'Factory'] as Role[]).filter((r) => this.codes[r] === '0000') }
  /** Both passcodes back to 0000: a station started from another station's file gets its own */
  resetCodes() { this.codes = { Operator: '0000', Factory: '0000' } }
  /** May the person signed in do something that needs this role? Factory may do everything. */
  can(needs: Role): boolean { return !!this.user && (this.user.role === 'Factory' || needs === 'Operator') }
}

export const session = new Session()
