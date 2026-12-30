<!-- The Group cards in a row, three showing at a time. With more than three, swipe sideways or use the
     arrows; the count says which ones are showing. Home is the only list of Groups; a station with one pump shows one card.
     `lead` is whatever sits at the left of the line above the cards (Home puts the station name there). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import CardRow from './CardRow.svelte'
  import GroupCard from './GroupCard.svelte'
  import Icon from './Icon.svelte'
  import { station } from '../data/station.svelte'
  import { wizardNotice } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { addGroup, WIZARD } from '../wizard'

  let { lead }: { lead?: Snippet } = $props()
</script>

<CardRow id="groupCards" name="group" word="Groups" total={station.groups.length} extra={session.can('Factory') ? 1 : 0} tall {lead}>
  {#each station.groups as g (g.id)}<GroupCard group={g} />{/each}
  {#if session.can('Factory')}
    <button type="button" class="addcard" id="addGroup" onclick={() => (WIZARD ? addGroup() : prompt.confirm(wizardNotice('group')))}><Icon name="plus" size={22} /><strong>Add Group</strong><span class="muted">{WIZARD ? 'A named container for classes' : 'Opens the setup wizard'}</span></button>
  {/if}
</CardRow>

<style>
  /* An empty place for a new Group: a dashed outline, the same size as a card */
  .addcard { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border: 2px dashed var(--action); border-radius: var(--radius-card); background: transparent; color: var(--action); cursor: pointer; }
  .addcard strong { font-size: 16px; font-weight: 600; }
  .addcard .muted { font-size: 12px; }
</style>
