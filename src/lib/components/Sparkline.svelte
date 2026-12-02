<!-- Small line chart of the last hour with a dashed line at the setpoint. One path, drawn once. -->
<script lang="ts">
  let { data, setpoint, unit = '' }: { data: number[]; setpoint: number; unit?: string } = $props()

  const W = 520, H = 70, PAD = 4
  const span = $derived((Math.max(...data, setpoint) - Math.min(...data, setpoint)) * 0.1 || 1)
  const min = $derived(Math.min(...data, setpoint) - span)
  const max = $derived(Math.max(...data, setpoint) + span)
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / (data.length - 1)
  const y = (v: number) => PAD + (H - 2 * PAD) * (1 - (v - min) / (max - min))
  const line = $derived(data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' '))
</script>

<span class="spark">
  <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="Last hour, {Math.min(...data)} to {Math.max(...data)} {unit}; setpoint {setpoint} {unit}">
    <line x1={PAD} x2={W - PAD} y1={y(setpoint)} y2={y(setpoint)} class="ref" vector-effect="non-scaling-stroke" />
    <path d={line} class="line" vector-effect="non-scaling-stroke" />
  </svg>
  <span class="axis"><span>60 min ago</span><span>Setpoint {setpoint} {unit} - - -</span><span>Now</span></span>
</span>

<style>
  .spark { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  svg { width: 100%; height: 70px; display: block; }
  .line { fill: none; stroke: var(--action); stroke-width: 2; stroke-linejoin: round; }
  .ref { stroke: var(--text-disabled); stroke-width: 1; stroke-dasharray: 5 4; }
  .axis { display: flex; justify-content: space-between; font-size: 10px; color: var(--text-secondary); }
</style>
