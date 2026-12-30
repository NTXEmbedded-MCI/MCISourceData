<!-- Trends: one Group's reading over time against its setpoint and band, with flow, pumps running and VFD
     speed as extra lines that can be switched on together. Each extra line is scaled to its own lowest and
     highest so they share one chart. Zoom shows a shorter stretch of the range; Earlier and Later move it.
     Sample data until the controller's history is connected. -->
<script lang="ts">
  import { station } from '../data/station.svelte'
  import { agoWords, extraSeries, RANGES, trend, type RangeId } from '../data/analytics'
  import { fmt } from '../data/logic'

  const groups = station.groups.filter((g) => g.goal)
  let gid = $state(groups[0]?.id)
  let range = $state<RangeId>('1h')
  const group = $derived(groups.find((g) => g.id === gid))
  const t = $derived(group ? trend(group, range) : null)

  const W = 700, H = 200
  const lo = $derived(t ? Math.min(t.low, t.setpoint - t.band) : 0)
  const hi = $derived(t ? Math.max(t.high, t.setpoint + t.band) : 1)
  const pad = $derived((hi - lo) * 0.12 || 1)
  const y = (v: number) => H * (1 - (v - (lo - pad)) / (hi - lo + 2 * pad))
  // Zoom: 1, 2 or 4 times. `end` is the last point shown, so the newest stretch is the default.
  const N = 60
  let zoom = $state(1)
  let end = $state(N - 1)
  const span = $derived(Math.round((N - 1) / zoom))
  const start = $derived(end - span)
  function setZoom(z: number) { zoom = Math.max(1, Math.min(4, z)); end = Math.max(Math.round((N - 1) / zoom), end) }
  const move = (by: number) => (end = Math.max(span, Math.min(N - 1, end + by * Math.round(span / 2))))
  const path = (data: number[], at: (v: number) => number, step = false) => data.slice(start, end + 1).map((v, i, all) => {
    const x = ((i * W) / (all.length - 1)).toFixed(1)
    return `${i ? (step ? `H${x} V` : `L${x} `) : `M${x} `}${at(v).toFixed(1)}`
  }).join(' ')
  const line = $derived(t ? path(t.data, y) : '')
  // The extra lines: none on at first, so the chart opens as plain as before
  let on = $state<string[]>([])
  const flip = (id: string) => (on = on.includes(id) ? on.filter((x) => x !== id) : [...on, id])
  const extras = $derived(group ? extraSeries(group, range) : [])
  const scaled = (s: { low: number; high: number }) => (v: number) => H * (0.94 - 0.88 * ((v - s.low) / (s.high - s.low || 1)))
</script>

<div class="screen" id="screen-trends">
  <div class="pick">
    <span class="chips" id="trendGroups">{#each groups as g (g.id)}<button type="button" class:on={gid === g.id} data-group={g.id} onclick={() => (gid = g.id)}><i style:background={g.color}></i>{g.name}</button>{/each}</span>
    <span class="chips right" id="trendRanges">{#each RANGES as r}<button type="button" class:on={range === r.id} data-range={r.id} onclick={() => (range = r.id)}>{r.label}</button>{/each}</span>
  </div>

  {#if group && t}
    <div class="card chart">
      <div class="title"><strong>{group.goal!.measure}</strong><span class="muted">{group.name} · sample data</span></div>
      <div class="plot">
        <div class="axis"><span style:top="0">{fmt(hi + pad, t.decimals)}</span><span class="sp" style:top="{(y(t.setpoint) / H) * 100}%">{fmt(t.setpoint, t.plain)} {t.unit}</span><span style:top="100%">{fmt(lo - pad, t.decimals)}</span></div>
        <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="{group.goal!.measure}, {RANGES.find((r) => r.id === range)?.label}: {t.low} to {t.high} {t.unit}">
          <rect x="0" width={W} y={y(t.setpoint + t.band)} height={y(t.setpoint - t.band) - y(t.setpoint + t.band)} class="band" />
          <line x1="0" x2={W} y1={y(t.setpoint)} y2={y(t.setpoint)} class="ref" vector-effect="non-scaling-stroke" />
          {#each extras.filter((s) => on.includes(s.id)) as s (s.id)}<path d={path(s.data, scaled(s), s.id === 'pumps')} class="line extra" data-series={s.id} style:stroke={s.color} stroke-dasharray={s.dash} vector-effect="non-scaling-stroke" />{/each}
          <path d={line} class="line" style:stroke={group.color} vector-effect="non-scaling-stroke" />
        </svg>
      </div>
      <div class="x"><span id="trendFrom">{agoWords(range, start)}</span><span class="key"><i class="band"></i>Band · <i class="dash"></i>Setpoint</span><span id="trendTo">{agoWords(range, end)}</span></div>
      <div class="tools">
        <span class="chips" id="trendLines">
          {#each extras as s (s.id)}<button type="button" class:on={on.includes(s.id)} aria-pressed={on.includes(s.id)} data-line={s.id} onclick={() => flip(s.id)}><svg class="swatch" viewBox="0 0 22 4" aria-hidden="true"><line x1="0" x2="22" y1="2" y2="2" stroke={s.color} stroke-width="3" stroke-dasharray={s.dash} /></svg>{s.label}</button>{/each}
        </span>
        <span class="chips right" id="trendZoom">
          <button type="button" data-zoom="earlier" disabled={start <= 0} onclick={() => move(-1)}>Earlier</button>
          <button type="button" data-zoom="later" disabled={end >= N - 1} onclick={() => move(1)}>Later</button>
          <button type="button" data-zoom="out" disabled={zoom === 1} onclick={() => setZoom(zoom / 2)}>Zoom Out</button>
          <button type="button" data-zoom="in" disabled={zoom === 4} onclick={() => setZoom(zoom * 2)}>Zoom In</button>
        </span>
      </div>
      {#if on.length}
        <div class="legend" id="trendLegend">
          {#each extras.filter((s) => on.includes(s.id)) as s (s.id)}<span><strong>{s.label}</strong> {fmt(s.now)} {s.unit} now · {fmt(s.low)} to {fmt(s.high)} {s.unit}</span>{/each}
          <span class="muted">Each extra line is drawn between its own lowest and highest.</span>
        </div>
      {/if}
    </div>
    <div class="card stats" id="trendStats">
      <div><span class="label">Now</span><strong class="num">{fmt(t.now, t.plain)} {t.unit}</strong></div>
      <div><span class="label">Lowest</span><strong class="num">{fmt(t.low, t.decimals)} {t.unit}</strong></div>
      <div><span class="label">Highest</span><strong class="num">{fmt(t.high, t.decimals)} {t.unit}</strong></div>
      <div><span class="label">Average</span><strong class="num">{fmt(t.average, t.decimals)} {t.unit}</strong></div>
      <div><span class="label">Within the band</span><strong class="num">{t.inBand} % of the time</strong></div>
    </div>
  {:else}
    <p class="muted">No group has a reading to chart.</p>
  {/if}
</div>

<style>
  .pick { display: flex; align-items: center; gap: 8px; }
  .chips { display: flex; gap: 6px; }
  .right { margin-left: auto; }
  .chips button { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 13px; border-radius: 999px; border: 1px solid var(--border-input); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .chips button.on { background: var(--action); border-color: var(--action); color: #fff; }
  .chips i { width: 9px; height: 9px; border-radius: 50%; }
  .chart { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
  .title { display: flex; align-items: baseline; gap: 10px; }
  .title strong { font-size: 15px; font-weight: 600; }
  .plot { display: flex; gap: 8px; }
  /* Each label sits level with the line it names */
  .axis { width: 54px; flex: none; position: relative; font-size: 11px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
  .axis span { position: absolute; right: 0; transform: translateY(-50%); white-space: nowrap; }
  .axis .sp { font-weight: 600; color: var(--text-primary); }
  svg { flex: 1; min-width: 0; height: 200px; display: block; border-left: 1px solid var(--divider); border-bottom: 1px solid var(--divider); }
  rect.band { fill: var(--badge-ok-bg); }
  .ref { stroke: var(--text-disabled); stroke-width: 1; stroke-dasharray: 6 4; }
  .line { fill: none; stroke-width: 2; stroke-linejoin: round; }
  .tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid var(--divider); }
  .tools .chips button { height: 38px; }
  .tools button:disabled { color: var(--text-disabled); cursor: default; }
  .swatch { width: 22px; height: 4px; flex: none; border: 0; }
  .chips button.on .swatch { background: #fff; outline: 2px solid #fff; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 12px; }
  .legend strong { font-weight: 600; }
  .x { display: flex; justify-content: space-between; align-items: center; padding-left: 62px; font-size: 11px; color: var(--text-secondary); }
  .key { display: inline-flex; align-items: center; gap: 6px; }
  .key i.band { width: 14px; height: 9px; background: var(--badge-ok-bg); border: 1px solid var(--status-ok); }
  .key i.dash { width: 16px; border-top: 2px dashed var(--text-disabled); }
  .stats { display: flex; gap: 28px; padding: 12px 16px; }
  .stats > div { display: flex; flex-direction: column; gap: 1px; }
  .stats .label { font-size: 10px; }
  .stats strong { font-size: 14px; font-weight: 600; }
</style>
