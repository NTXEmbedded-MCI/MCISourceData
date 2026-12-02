/* The time now, updated once a second. One timer for the whole app: the clock in the top bar, the idle
   timer and every countdown (a safety bypass, a forced signal) read this. */
class Clock {
  now = $state(Date.now())
  /** Start ticking; returns a function that stops it */
  start() { const t = setInterval(() => (this.now = Date.now()), 1000); return () => clearInterval(t) }
}
export const clock = new Clock()

/** 754 000 ms → "12:34" */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
