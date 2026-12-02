<!-- The instruments (signals) a Group, Class or Device uses, with live values. Answers "where does this
     number come from". A stale or lost signal is marked, never shown as current. -->
<script lang="ts">
  import { station } from '../data/station.svelte'
  import { instrumentValue } from '../data/logic'

  let { ids, empty = 'This uses no instruments of its own.' }: { ids: string[]; empty?: string } = $props()
  const KIND = { reading: 'Reading', contact: 'Contact', command: 'Command' }
  const list = $derived(ids.map((id) => station.instruments[id]).filter(Boolean))
</script>

<section>
  <div class="label">Instruments</div>
  {#if list.length}
    <div class="card rows">
      {#each list as i (i.id)}
        <div>
          <span><span class="id num">{i.id}</span> {i.name} <span class="muted">· {KIND[i.kind]}</span></span>
          <span class="v num" class:off={i.quality !== 'ok'}>{instrumentValue(i)}{i.quality === 'stale' ? ' · stale' : i.quality === 'lost' ? ' · no signal' : ''}</span>
        </div>
      {/each}
    </div>
  {:else}
    <p class="muted">{empty}</p>
  {/if}
</section>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .id { display: inline-block; min-width: 30px; color: var(--text-secondary); font-size: 11px; font-weight: 600; }
  .off { color: var(--text-disabled); }
</style>
