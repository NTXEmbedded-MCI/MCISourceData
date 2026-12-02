<!-- Analytics dashboard: one card per Analytics page with a live figure. Each card opens its page.
     Open to everyone, signed in or not; I/O Diagnostics shows only for Factory. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Sparkline from '../components/Sparkline.svelte'
  import { analyticsTiles } from '../data/analytics'
  import { canSee, findNode } from '../data/menu'
  import { nav } from '../stores/nav.svelte'
  import { session } from '../stores/session.svelte'

  // Only the cards whose page this person may open
  const tiles = $derived(analyticsTiles().filter((t) => { const n = findNode(['analytics', t.to ?? t.id])?.node; return n && canSee(n, (r) => session.can(r)) }))
</script>

<div class="screen" id="screen-analytics">
  <div class="grid-3" id="analyticsDash">
    {#each tiles as t (t.id)}
      <button type="button" class="card tile" class:wide={t.wide} data-tile={t.id} onclick={() => nav.go(['analytics', t.to ?? t.id])}>
        <span class="head"><span class="icon"><Icon name={t.icon} size={17} /></span><strong>{t.label}</strong>{#if t.chip}<Badge word={t.chip.word} tone={t.chip.tone} />{/if}</span>
        <span class="body">
          <span class="kpi"><span class="value num">{t.value}</span>{#if t.unit}<span class="unit">{t.unit}</span>{/if}<span class="sub">{t.sub}</span></span>
          {#if t.trend}<Sparkline data={t.trend.data} setpoint={t.trend.setpoint} unit={t.trend.unit} />{/if}
        </span>
        <span class="foot"><span>{t.foot}</span><span class="open">Open <Icon name="arrow-right" size={14} /></span></span>
      </button>
    {/each}
  </div>
</div>

<style>
  .tile { display: flex; flex-direction: column; gap: 8px; padding: 12px 16px; min-height: 150px; }
  .wide { grid-column: span 2; }
  .head { display: flex; align-items: center; gap: 10px; }
  .head strong { flex: 1; font-size: 14px; font-weight: 600; }
  .icon { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); background: var(--action-tint); color: var(--action); }
  .body { flex: 1; display: flex; align-items: flex-end; gap: 14px; }
  .kpi { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 5px; min-width: 0; }
  .wide .kpi { max-width: 40%; }
  .value { font-size: 30px; font-weight: 800; letter-spacing: -1px; line-height: 1; }
  .unit { color: var(--text-secondary); }
  .sub { flex-basis: 100%; color: var(--text-secondary); margin-top: 4px; }
  .foot { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text-secondary); border-top: 1px solid var(--divider-soft); padding-top: 7px; }
  .foot { align-items: center; }
  .open { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border-radius: var(--radius-btn); background: var(--action); color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; }
</style>
