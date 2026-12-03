<!-- The Group cards in a row, three showing at a time. With more than three, swipe sideways or use the
     arrows; the count says which ones are showing. Home is the only list of Groups; a station with one pump shows one card.
     `lead` is whatever sits at the left of the line above the cards (Home puts the station name there). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import GroupCard from './GroupCard.svelte'
  import Icon from './Icon.svelte'
  import { station } from '../data/station.svelte'
  import { wizardNotice } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  let { lead }: { lead?: Snippet } = $props()
  const SHOWN = 3
  const total = station.groups.length

  // The row scrolls by itself under a finger; the arrows move it one card at a time. `first` is the
  // leftmost card showing, kept in step with the row however it was moved.
  let row = $state<HTMLElement>()
  let first = $state(0)
  // Factory also gets an empty card at the end for adding a Group
  const cards = $derived(total + (session.can('Factory') ? 1 : 0))
  const step = () => (row ? (row.scrollWidth + 12) / cards : 0)
  const move = (by: number) => row?.scrollTo({ left: Math.max(0, Math.min(cards - SHOWN, first + by)) * step() })
  const onscroll = () => (first = Math.round((row?.scrollLeft ?? 0) / step()))
</script>

{#if lead || cards > SHOWN}
  <div class="top">
    {@render lead?.()}
    {#if cards > SHOWN}
      <span class="pager" id="groupPager">
        <span class="muted" id="groupCount">Groups {Math.min(first + 1, total)}–{Math.min(first + SHOWN, total)} of {total}</span>
        <button type="button" aria-label="Earlier groups" disabled={first === 0} onclick={() => move(-1)}><Icon name="chevron-left" size={20} /></button>
        <button type="button" aria-label="More groups" disabled={first >= cards - SHOWN} onclick={() => move(1)}><Icon name="chevron-right" size={20} /></button>
      </span>
    {/if}
  </div>
{/if}
<div class="cards" id="groupCards" bind:this={row} {onscroll} style:--n={cards === 1 ? 2 : Math.min(cards, SHOWN)}>
  {#each station.groups as g (g.id)}<GroupCard group={g} />{/each}
  {#if session.can('Factory')}
    <button type="button" class="addcard" id="addGroup" onclick={() => prompt.confirm(wizardNotice('group'))}><Icon name="plus" size={22} /><strong>Add Group</strong><span class="muted">Opens the setup wizard</span></button>
  {/if}
</div>

<style>
  /* An empty place for a new Group: a dashed outline, the same size as a card */
  .addcard { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border: 2px dashed var(--action); border-radius: var(--radius-card); background: transparent; color: var(--action); cursor: pointer; }
  .addcard strong { font-size: 16px; font-weight: 600; }
  .addcard .muted { font-size: 12px; }
  .top { display: flex; align-items: center; gap: 10px; min-height: 36px; }
  .pager { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .pager button { width: 44px; height: 36px; display: grid; place-items: center; border-radius: var(--radius-btn); border: 1px solid var(--action); background: var(--bg-surface); color: var(--action); cursor: pointer; }
  .pager button:disabled { border-color: var(--border-input); color: var(--text-disabled); cursor: default; }
  /* Each card stops at the left edge */
  .cards { flex: 1; min-height: 0; display: flex; gap: 12px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .cards::-webkit-scrollbar { display: none; }
  .cards > :global(*) { flex: 0 0 calc((100% - (var(--n) - 1) * 12px) / var(--n)); scroll-snap-align: start; }
</style>
