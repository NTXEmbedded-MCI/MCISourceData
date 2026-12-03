/* Display options. Anyone may change these, signed in or not: they change how things are shown, never how
   the station runs. Units are converted when a value is shown; what the station stores never changes. */
export type Units = 'US' | 'Metric'
export const SCREENSAVER_CHOICES = [0, 1, 5, 10, 30]          // minutes; 0 = never
export const BRIGHTNESS_CHOICES = [40, 60, 80, 100]           // %
/** Time zones offered, by the name people use; the value is the zone's standard name */
export const TIME_ZONES: Record<string, string> = { 'Eastern': 'America/New_York', 'Central': 'America/Chicago', 'Mountain': 'America/Denver', 'Arizona (no daylight saving)': 'America/Phoenix', 'Pacific': 'America/Los_Angeles', 'UTC': 'UTC' }
export const DATE_FORMATS = ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'] as const
export const TIME_FORMATS = ['12-hour', '24-hour'] as const
export const LANGUAGES = [{ name: 'English', ready: true }, { name: 'Español', ready: false }]

class Display {
  /** Minutes without a touch before the screensaver shows and the person is signed out. 0: never. */
  screensaverMin = $state(10)
  /** Backlight level. The panel's backlight is set by the HMI itself; a browser on a PC ignores it. */
  brightness = $state(100)
  units = $state<Units>('US')
  language = $state('English')
  /** Date and time (Settings › System › About). They change how the time is shown, in the top bar, the
      screensaver and Event History. Dallas is on Central time. */
  timeZone = $state('Central')
  dateFormat = $state<(typeof DATE_FORMATS)[number]>('MM/DD/YYYY')
  timeFormat = $state<(typeof TIME_FORMATS)[number]>('12-hour')
  /** The customer's own logo, as loaded from a USB stick or a download. null: the FloBoy logo. Kept only
      while the page is open; the HMI will store the file itself. */
  logo = $state<string | null>(null)
  /** The screensaver is showing */
  saver = $state(false)
}
export const display = new Display()

/** Has it been long enough without a touch? */
export const isIdle = (lastTouch: number, now: number, minutes: number) => minutes > 0 && now - lastTouch >= minutes * 60_000

/** The time of day as set up: "2:20:46 PM" or "14:20:46", in the station's time zone */
export function showTime(ms: number, seconds = false): string {
  return new Date(ms).toLocaleTimeString('en-US', { hour: display.timeFormat === '24-hour' ? '2-digit' : 'numeric', minute: '2-digit', second: seconds ? '2-digit' : undefined, hour12: display.timeFormat === '12-hour', timeZone: TIME_ZONES[display.timeZone] })
}
/** The date as set up: "12/02/2026", "02/12/2026" or "2026-12-02" */
export function showDate(ms: number): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONES[display.timeZone] }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return display.dateFormat === 'DD/MM/YYYY' ? `${p.day}/${p.month}/${p.year}` : display.dateFormat === 'YYYY-MM-DD' ? `${p.year}-${p.month}-${p.day}` : `${p.month}/${p.day}/${p.year}`
}
