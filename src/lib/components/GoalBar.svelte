<!-- How close a Group is to its goal: the bar is full when the goal is met. -->
<script lang="ts">
  import type { Group } from '../data/types'
  import { goalProgress } from '../data/logic'
  let { group }: { group: Group } = $props()
  const p = $derived(goalProgress(group))
</script>

{#if p}
  <div class="goalbar">
    <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={p.percent} aria-label="Progress to goal">
      <div class="fill" style:width="{p.percent}%" style:background={group.color}></div>
    </div>
    <div class="words"><span>{p.text}</span><span class="num">{p.percent}% of goal</span></div>
  </div>
{/if}

<style>
  .goalbar { display: flex; flex-direction: column; gap: 5px; }
  .track { height: 10px; border-radius: 999px; background: var(--divider); overflow: hidden; }
  .fill { height: 100%; border-radius: 999px; }
  .words { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 600; color: var(--text-secondary); }
</style>
