<!-- The Group cards in a row, three showing at a time. With more than three, swipe sideways or use the
     arrows; the count says which ones are showing. Home is the only list of Groups; a station with one pump shows one card.
     `lead` is whatever sits at the left of the line above the cards (Home puts the station name there). -->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import GroupCard from './GroupCard.svelte'
  import Icon from './Icon.svelte'
  import { station } from '../data/station.svelte'

  let { lead }: { lead?: Snippet } = $props()
  const SHOWN = 3
  const total = station.groups.length

  // The row scrolls by itself under a finger; the arrows move it one card at a time. `first` is the
  // leftmost card showing, kept in step with the row however it was moved.
  let row = $state<HTMLElement>()
  let first = $state(0)
  const step = () => (row ? (row.scrollWidth + 12) / total : 0)
  const move = (by: number) => row?.scrollTo({ left: Math.max(0, Math.min(total - SHOWN, first + by)) * step() })
  const onscroll = () => (first = Math.round((row?.scrollLeft ?? 0) / step()))
</script>

{#if lead || total > SHOWN}
  <div class="top">
    {@render lead?.()}
    {#if total > SHOWN}
      <span class="pager" id="groupPager">
        <span class="muted" id="groupCount">Groups {first + 1}–{first + SHOWN} of {total}</span>
        <button type="button" aria-label="Earlier groups" disabled={first === 0} onclick={() => move(-1)}><Icon name="chevron-left" size={20} /></button>
        <button type="button" aria-label="More groups" disabled={first >= total - SHOWN} onclick={() => move(1)}><Icon name="chevron-right" size={20} /></button>
      </span>
    {/if}
  </div>
{/if}
<div class="cards" id="groupCards" bind:this={row} {onscroll} style:--n={total === 1 ? 2 : Math.min(total, SHOWN)}>
  {#each station.groups as g (g.id)}<GroupCard group={g} />{/each}
</div>

<style>
  .top { display: flex; align-items: center; gap: 10px; min-height: 36px; }
  .pager { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .pager button { width: 44px; height: 36px; display: grid; place-items: center; border-radius: var(--radius-btn); border: 1px solid var(--action); background: var(--bg-surface); color: var(--action); cursor: pointer; }
  .pager button:disabled { border-color: var(--border-input); color: var(--text-disabled); cursor: default; }
  /* Each card stops at the left edge */
  .cards { flex: 1; min-height: 0; display: flex; gap: 12px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .cards::-webkit-scrollbar { display: none; }
  .cards > :global(*) { flex: 0 0 calc((100% - (var(--n) - 1) * 12px) / var(--n)); scroll-snap-align: start; }
</style>
