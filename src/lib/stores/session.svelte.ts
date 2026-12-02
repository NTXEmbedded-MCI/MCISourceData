/* Who is signed in. Two roles. Operator does everything needed on site: acknowledge alarms,
   change a group's mode or setpoint, mark a service as done. Factory does everything, including set-up. Signed out, the app is
   view only. Demo passcode for both is 0000; real passcodes will come from the controller. */
import { events } from './events.svelte'

export type Role = 'Operator' | 'Factory'
export interface User { role: Role; name: string; initials: string; color: string; blurb: string }

export const USERS: User[] = [
  { role: 'Operator', name: 'Operator', initials: 'OP', color: 'var(--action)', blurb: 'Everything needed on site, day to day.' },
  { role: 'Factory', name: 'Factory', initials: 'FA', color: 'var(--avatar-factory)', blurb: 'Full access for set-up and service.' },
]
const PASSCODE = '0000'

class Session {
  user = $state<User | null>(null)
  /** The Sign In / Sign Out pop-up is showing */
  asking = $state(false)

  signIn(role: Role, passcode: string): boolean {
    if (passcode !== PASSCODE) return false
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
  /** May the person signed in do something that needs this role? Factory may do everything. */
  can(needs: Role): boolean { return !!this.user && (this.user.role === 'Factory' || needs === 'Operator') }
}

export const session = new Session()
