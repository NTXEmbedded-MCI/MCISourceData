<!-- Event History: everything that happened, newest first, including alarms that have cleared and every
     change a person made. Filter by kind, and by where: one Group (with its Classes and Devices) or one Device. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import { events, KIND_LABEL, type EventKind } from '../stores/events.svelte'
  import type { Tone } from '../data/logic'
  import { csv } from '../data/analytics'
  import { session } from '../stores/session.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { station } from '../data/station.svelte'

  const TONE: Record<EventKind, Tone> = { alarm: 'fault', change: 'ramp', 'sign-in': 'standby', service: 'ok', manual: 'warn' }
  const KINDS = Object.keys(KIND_LABEL) as EventKind[]
  let only = $state<EventKind | null>(null)
  // Export: what is shown, as a CSV file. On the panel it is written to the USB stick; a browser saves it.
  function exportList() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv([['When', 'Kind', 'What happened', 'By'], ...list.map((e) => [e.when, KIND_LABEL[e.kind], e.text, e.by])])], { type: 'text/csv' }))
    a.download = `${only ? KIND_LABEL[only].toLowerCase() : 'event'}-history${where === ALL ? '' : '-' + where.toLowerCase().replace(/\s+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  // Where: an entry belongs to a Group when it names the Group or anything in it, and to a Device when it names the Device
  const ALL = 'Whole station'
  let where = $state(ALL)
  const places = $derived([ALL, ...station.groups.map((g) => g.name), ...station.groups.flatMap((g) => g.classes.flatMap((c) => c.devices.map((d) => d.name)))])
  const names = $derived.by(() => {
    const g = station.groups.find((x) => x.name === where)
    return g ? [g.name, ...g.classes.flatMap((c) => [c.name, ...c.devices.map((d) => d.name)])] : [where]
  })
  const pickWhere = () => prompt.choose({ title: 'Where', text: 'A group shows everything in it. A device shows only that device.', options: places, value: where, run: (v) => (where = v) })
  const list = $derived(events.list.filter((e) => (!only || e.kind === only) && (where === ALL || names.some((n) => e.text.includes(n)))).slice(0, 60))
</script>

<div class="screen" id="screen-events">
  <div class="filters" id="eventFilters">
    <button type="button" class:on={only === null} onclick={() => (only = null)}>All</button>
    {#each KINDS as k}<button type="button" class:on={only === k} data-kind={k} onclick={() => (only = k)}>{KIND_LABEL[k]}</button>{/each}
    <button type="button" class="where" class:on={where !== ALL} id="eventWhere" onclick={pickWhere}>Where: {where}</button>
    <span class="muted">{list.length} shown</span>
    {#if session.can('Operator')}<button type="button" class="btn export" id="exportEvents" disabled={!list.length} onclick={exportList}>Export {only ? KIND_LABEL[only] + ' ' : ''}History</button>{/if}
  </div>
  <div class="card rows" id="eventList">
    {#each list as e (e.id)}
      <div class="row">
        <span class="when num">{e.when}</span>
        <span class="kind"><Badge word={KIND_LABEL[e.kind]} tone={TONE[e.kind]} /></span>
        <span class="text">{e.text}</span>
        <span class="by muted">{e.by}</span>
      </div>
    {:else}
      <div><span class="muted">Nothing matches these filters.</span></div>
    {/each}
  </div>
</div>

<style>
  .export { margin-left: auto; min-height: 38px; }
  .filters { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .filters .where { border-radius: var(--radius-btn); }
  .filters button { height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--border-input); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .filters button.on { background: var(--action); border-color: var(--action); color: #fff; }
  .filters .muted { margin-left: auto; font-size: 12px; }
  .row { justify-content: flex-start; min-height: 44px; }
  .when { width: 132px; flex: none; color: var(--text-secondary); font-size: 12px; }
  .kind { width: 84px; flex: none; }
  .text { flex: 1; min-width: 0; }
  .by { width: 70px; flex: none; text-align: right; font-size: 12px; }
</style>
