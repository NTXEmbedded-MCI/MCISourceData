<!-- Cards in a row, three showing at a time: Groups on Home, the Classes of a Group, the Devices of a Class.
     With more than three, swipe sideways or use the arrows; the count says which ones are showing. A card that
     is added scrolls into view. `extra` counts a card that is not one of the things themselves (Factory's
     dashed Add card). `lead` is whatever sits at the left of the line above the cards. -->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte'
  import Icon from './Icon.svelte'

  let { id, name, word, total, extra = 0, tall = false, lead, children }:
    { id: string; name: string; word: string; total: number; extra?: number; tall?: boolean; lead?: Snippet; children: Snippet } = $props()
  const SHOWN = 3
  // The row scrolls by itself under a finger; the arrows move it one card at a time. `first` is the
  // leftmost card showing, kept in step with the row however it was moved.
  let row = $state<HTMLElement>()
  let first = $state(0)
  const cards = $derived(total + extra)
  const step = () => (row && cards ? (row.scrollWidth + 12) / cards : 0)
  const move = (by: number) => row?.scrollTo({ left: Math.max(0, Math.min(cards - SHOWN, first + by)) * step() })
  const onscroll = () => (first = step() ? Math.round((row?.scrollLeft ?? 0) / step()) : 0)
  // One more than before: bring the new card into view
  let had = untrack(() => total)
  $effect(() => { const now = total; if (now > had) tick().then(() => row?.scrollTo({ left: Math.max(0, now - SHOWN) * step() })); had = now })
</script>

{#if lead || cards > SHOWN}
  <div class="rowtop">
    {@render lead?.()}
    {#if cards > SHOWN}
      <span class="pager" id="{name}Pager">
        <span class="muted" id="{name}Count">{word} {Math.min(first + 1, total)}–{Math.min(first + SHOWN, total)} of {total}</span>
        <button type="button" aria-label="Earlier {word.toLowerCase()}" disabled={first === 0} onclick={() => move(-1)}><Icon name="chevron-left" size={20} /></button>
        <button type="button" aria-label="More {word.toLowerCase()}" disabled={first >= cards - SHOWN} onclick={() => move(1)}><Icon name="chevron-right" size={20} /></button>
      </span>
    {/if}
  </div>
{/if}
<div class="cards cardrow" class:tall {id} bind:this={row} {onscroll} style:--n={cards === 1 ? 2 : Math.min(cards, SHOWN)}>
  {@render children()}
</div>

<style>
  .rowtop { display: flex; align-items: center; gap: 10px; min-height: 36px; }
  .pager { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .pager button { width: 44px; height: 36px; display: grid; place-items: center; border-radius: var(--radius-btn); border: 1px solid var(--action); background: var(--bg-surface); color: var(--action); cursor: pointer; }
  .pager button:disabled { border-color: var(--border-input); color: var(--text-disabled); cursor: default; }
  /* Each card stops at the left edge */
  .cards { display: flex; gap: 12px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .cards.tall { flex: 1; min-height: 0; }
  .cards::-webkit-scrollbar { display: none; }
  .cards > :global(*) { flex: 0 0 calc((100% - (var(--n) - 1) * 12px) / var(--n)); min-width: 0; scroll-snap-align: start; }
</style>
