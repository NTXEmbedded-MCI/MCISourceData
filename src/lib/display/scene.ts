/* Screensaver scene data. Positions are random but seeded, so the scene looks the same every time. */

function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}
const r = rng(7)
const between = (a: number, b: number) => a + r() * (b - a)

/* ── Water scene ──────────────────────────────────────────────────────── */

/** A wave strip twice the screen width, so sliding it one period loops seamlessly */
function wave(amp: number, period: number, y: number, width = 2048) {
  let d = `M0 ${y}`
  for (let x = 0; x < width; x += period) d += ` q${period / 4} ${-amp} ${period / 2} 0 t${period / 2} 0`
  return `${d} L${width} 600 L0 600 Z`
}
export const WAVES = [
  { d: wave(10, 512, 404), fill: '#002D5B', opacity: 0.55, speed: 26, reverse: false, period: 512 },
  { d: wave(14, 512, 424), fill: '#00468B', opacity: 0.35, speed: 17, reverse: true, period: 512 },
  { d: wave(8, 256, 452), fill: 'url(#ws-deep)', opacity: 1, speed: 11, reverse: false, period: 256 },
]
/** Drops fall one after another (7.2 s cycle) and ripple where they land */
export const FALLS = [[170, 0], [420, 2.4], [690, 1.1], [880, 3.6], [300, 4.8], [560, 6.0]].map(([x, t]) => ({ x, t }))
export const GLINTS = Array.from({ length: 22 }, () => ({
  x: Math.round(between(20, 990)), y: Math.round(between(418, 560)), w: Math.round(between(10, 26)),
  delay: (-between(0, 7)).toFixed(1), dur: between(5, 8).toFixed(1),
}))
