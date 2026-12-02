/* Display options. Anyone may change these, signed in or not: they change how things are shown, never how
   the station runs. Units are converted when a value is shown; what the station stores never changes. */
export type Units = 'US' | 'Metric'
export const SCREENSAVER_CHOICES = [0, 1, 5, 10, 30]          // minutes; 0 = never
export const BRIGHTNESS_CHOICES = [40, 60, 80, 100]           // %
export const LANGUAGES = [{ name: 'English', ready: true }, { name: 'Español', ready: false }]

class Display {
  /** Minutes without a touch before the screensaver shows and the person is signed out. 0: never. */
  screensaverMin = $state(10)
  /** Backlight level. The panel's backlight is set by the HMI itself; a browser on a PC ignores it. */
  brightness = $state(100)
  units = $state<Units>('US')
  language = $state('English')
  /** The customer's own logo, as loaded from a USB stick or a download. null: the FloBoy logo. Kept only
      while the page is open; the HMI will store the file itself. */
  logo = $state<string | null>(null)
  /** The screensaver is showing */
  saver = $state(false)
}
export const display = new Display()

/** Has it been long enough without a touch? */
export const isIdle = (lastTouch: number, now: number, minutes: number) => minutes > 0 && now - lastTouch >= minutes * 60_000
