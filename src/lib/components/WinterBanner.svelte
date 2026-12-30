<!-- Winterization: a blue reminder in the weeks before the date the site set (Alarms › Maintenance Alarm Setup).
     It is something to know about, not an alarm, so it is blue and never flashes. Mark Done puts it away
     until next year. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { winterDone, winterDue } from '../data/actions'
  import { clock } from '../stores/clock.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  const due = $derived(winterDue(clock.now))
  const when = $derived(due.days > 1 ? `${due.days} days away` : due.days === 1 ? 'tomorrow' : due.days === 0 ? 'today' : `${-due.days} ${due.days === -1 ? 'day' : 'days'} ago`)
  const ask = () => prompt.confirm({ title: 'Mark winterization as done?', text: 'The reminder goes away until next year and the entry is added to Event History.', yes: 'Mark Done', run: () => winterDone(clock.now) })
</script>

{#if due.show}
  <div class="winter" id="winterBanner" role="status">
    <Icon name="snowflake" size={20} />
    <span class="text"><strong>Winterization {due.days < 0 ? 'was due' : 'is due'} {due.date}</strong><span>{when} · drain and protect the station before the first freeze</span></span>
    {#if session.can('Operator')}<button type="button" class="btn" id="winterDone" onclick={ask}>Mark Done</button>{/if}
  </div>
{/if}

<style>
  .winter { flex: none; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 10px 6px 14px; border-radius: var(--radius-btn); background: #DBEAFE; color: #1E40AF; border-left: 4px solid #1D4ED8; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  strong { font-size: 14px; font-weight: 700; }
  .text span { font-size: 12px; }
  .btn { min-height: 36px; background: #1D4ED8; border-color: #1D4ED8; }
</style>
