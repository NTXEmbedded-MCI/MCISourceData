<!-- Maintenance Alarm Setup: the service reminders, most urgent first. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Notice from '../components/Notice.svelte'
  import { station } from '../data/station.svelte'
  import { fmt } from '../data/logic'
  import { serviceDone } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import type { Reminder } from '../data/types'

  const list = $derived([...station.reminders].sort((a, b) => b.current / b.interval - a.current / a.interval))
  const state = (r: { current: number; interval: number }) =>
    r.current >= r.interval ? { word: 'Overdue', tone: 'fault' as const } : r.current / r.interval >= 0.9 ? { word: 'Coming Due', tone: 'warn' as const } : { word: 'OK', tone: 'ok' as const }
  const done = (r: Reminder) => prompt.confirm({ title: 'Mark this service as done?', text: `${r.item} on ${r.on}. Its count goes back to zero and the entry is added to Event History.`, yes: 'Mark Done', run: () => serviceDone(r) })
</script>

<div class="screen" id="screen-maintenance">
  <Notice needs="Operator" to="mark a service as done" built />
  <div class="card rows" id="reminderList">
    {#each list as r (r.item + r.on)}
      {@const s = state(r)}
      <div class="row">
        <span class="what"><strong>{r.item}</strong><span class="muted">{r.on} · counts {r.counts.toLowerCase()} · last serviced {r.lastServiced}</span></span>
        <span class="how">
          <span class="num"><b>{fmt(r.current)}</b> of {fmt(r.interval)} {r.unit}</span>
          <span class="bar" aria-hidden="true"><span class={s.tone} style:width="{Math.min(100, (r.current / r.interval) * 100)}%"></span></span>
        </span>
        <span class="b"><Badge word={s.word} tone={s.tone} /></span>
        {#if session.can('Operator')}<button type="button" class="btn quiet done" onclick={() => done(r)}>Mark Done</button>{/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .row { min-height: 56px; }
  .done { min-height: 36px; padding: 0 12px; font-size: 12px; }
  .b { width: 104px; flex: none; display: flex; justify-content: flex-end; }
  .what { display: flex; flex-direction: column; flex: 1; min-width: 0; }
  .what strong { font-weight: 600; }
  .what .muted { font-size: 12px; }
  .how { width: 200px; flex: none; display: flex; flex-direction: column; gap: 5px; font-size: 12px; }
  .how b { font-weight: 600; }
  .bar { height: 5px; border-radius: 3px; background: var(--divider); overflow: hidden; }
  .bar span { display: block; height: 100%; }
  .bar .ok { background: var(--status-ok); } .bar .warn { background: var(--status-warn); } .bar .fault { background: var(--status-fault); }
</style>
