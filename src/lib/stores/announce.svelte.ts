/* How a new alarm is announced. A warning or a soft fault (nothing is shut down; it clears or retries by
   itself) shows as a banner across the top of the page that goes away by itself. A hard fault (a pump
   shut down) or a shutdown (a whole group stopped) shows as a pop-up that must be answered; the shutdown
   pop-up is larger and says so. Neither flashes. */
import type { Alarm } from '../data/types'

export const BANNER_SECONDS = 12
class Announce {
  /** The warning or soft fault in the banner, and when the banner goes away */
  banner = $state<{ alarm: Alarm; until: number } | null>(null)
  /** Alarms waiting to be shown in the pop-up, oldest first */
  urgent = $state<Alarm[]>([])
  /** Stop announcing an alarm (it was acknowledged or cleared) */
  drop(id: string) {
    if (this.banner?.alarm.id === id) this.banner = null
    this.urgent = this.urgent.filter((a) => a.id !== id)
  }
}
export const announce = new Announce()
