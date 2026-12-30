<!-- The instruments (signals) a Group, Class or Device uses, with live values. Answers "where does this
     number come from". A stale or lost signal is marked, never shown as current. While Factory is editing,
     each row also says where the signal is wired and opens its set-up, and a signal can be added or removed.
     `keep`: signals that cannot be removed here (a goal's reading, a device's command and confirmation). -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { station } from '../data/station.svelte'
  import { instrumentValue } from '../data/logic'
  import { UNASSIGNED } from '../data/signals'
  import { open } from '../stores/edits.svelte'
  import { nav } from '../stores/nav.svelte'
  import { addSignal, removeSignal, WIZARD } from '../wizard'

  let { ids, empty = 'This uses no instruments of its own.', keep = [], owner = '' }: { ids: string[]; empty?: string; keep?: string[]; owner?: string } = $props()
  const KIND = { reading: 'Reading', contact: 'Contact', command: 'Command' }
  const list = $derived(ids.map((id) => station.instruments[id]).filter(Boolean))
</script>

<section id="instruments">
  <div class="label">Instruments</div>
  {#if list.length}
    <div class="card rows">
      {#each list as i (i.id)}
        <div data-signal={i.id}>
          <span><span class="id num">{i.id}</span> {i.name} <span class="muted">· {KIND[i.kind]}</span>{#if nav.editing}{' '}<span class="muted">·</span> <span class="wire" class:none={!i.terminal}>{i.terminal ?? UNASSIGNED}</span>{/if}</span>
          <span class="end">
            <span class="v num" class:off={i.quality !== 'ok'}>{instrumentValue(i)}{i.quality === 'stale' ? ' · stale' : i.quality === 'lost' ? ' · no signal' : ''}</span>
            {#if nav.editing}
              <button type="button" class="btn quiet small" data-act="setup" onclick={() => (open.signal = i.id)}>Set Up</button>
              {#if WIZARD && !keep.includes(i.id)}<button type="button" class="btn danger icon" data-act="remove" aria-label="Remove {i.name} from here" onclick={() => removeSignal(ids, i.id)}><Icon name="trash-2" size={16} /></button>{/if}
            {/if}
          </span>
        </div>
      {/each}
    </div>
  {:else}
    <p class="muted">{empty}</p>
  {/if}
  {#if nav.editing && WIZARD}<div class="addbar"><button type="button" class="btn quiet" id="addSignal" onclick={() => addSignal(ids, owner)}><Icon name="plus" size={16} /> Add Instrument</button></div>{/if}
</section>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .id { display: inline-block; min-width: 30px; color: var(--text-secondary); font-size: 11px; font-weight: 600; }
  .off { color: var(--text-disabled); }
  .end { display: flex; align-items: center; gap: 10px; }
  .wire { color: var(--text-secondary); }
  .wire.none { color: #A16207; font-weight: 600; }
  .small { min-height: 36px; padding: 0 12px; font-size: 12px; }
</style>
