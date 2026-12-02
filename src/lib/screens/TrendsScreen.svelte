<!-- Trends: one Group's reading over time against its setpoint and band. Pick the Group and the range.
     The chart is one line, drawn once; the line is sample data until the controller's history is connected. -->
<script lang="ts">
  import { station } from '../data/station.svelte'
  import { RANGES, trend, type RangeId } from '../data/analytics'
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
  const line = $derived(t ? t.data.map((v, i) => `${i ? 'L' : 'M'}${((i * W) / (t.data.length - 1)).toFixed(1)} ${y(v).toFixed(1)}`).join(' ') : '')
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
          <path d={line} class="line" style:stroke={group.color} vector-effect="non-scaling-stroke" />
        </svg>
      </div>
      <div class="x"><span>{RANGES.find((r) => r.id === range)?.from}</span><span class="key"><i class="band"></i>Band · <i class="dash"></i>Setpoint</span><span>Now</span></div>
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
  .x { display: flex; justify-content: space-between; align-items: center; padding-left: 62px; font-size: 11px; color: var(--text-secondary); }
  .key { display: inline-flex; align-items: center; gap: 6px; }
  .key i.band { width: 14px; height: 9px; background: var(--badge-ok-bg); border: 1px solid var(--status-ok); }
  .key i.dash { width: 16px; border-top: 2px dashed var(--text-disabled); }
  .stats { display: flex; gap: 28px; padding: 12px 16px; }
  .stats > div { display: flex; flex-direction: column; gap: 1px; }
  .stats .label { font-size: 10px; }
  .stats strong { font-size: 14px; font-weight: 600; }
</style>
