<!-- A Group's goal: what it is achieving (the biggest thing shown) against what it is aiming for. -->
<script lang="ts">
  import Badge from './Badge.svelte'
  import type { Group } from '../data/types'
  import { fmt, allowedWindow, counts, goalSentence, groupStatus, shown } from '../data/logic'

  let { group, large = false }: { group: Group; large?: boolean } = $props()
  const status = $derived(groupStatus(group))
</script>

<div class="goal" class:large>
  {#if group.goal}
    {@const a = shown(group.goal.actual, group.goal.unit, group.goal.decimals)}
    <div class="actual num">{fmt(a.n, a.decimals)}<small>{a.unit}</small></div>
    <div class="aim">
      <span class="label">{group.lineFill ? 'Temporary goal: Line Fill' : group.goal.measure}</span>
      <strong>Goal: {goalSentence(group)}</strong>
    </div>
  {:else}
    <div class="actual">{counts(group).running ? 'On' : 'Off'}</div>
    <div class="aim"><span class="label">Runs when allowed</span><strong>Goal: {goalSentence(group)}</strong><span class="muted">{allowedWindow(group) ?? ''}</span></div>
  {/if}
  <Badge word={status.word} tone={status.tone} />
</div>

<style>
  .goal { display: flex; align-items: center; gap: 14px; }
  .actual { font-size: 40px; font-weight: 800; letter-spacing: -1px; line-height: 1; white-space: nowrap; }
  .large .actual { font-size: 56px; }
  .actual small { font-size: 14px; font-weight: 500; letter-spacing: 0; color: var(--text-secondary); margin-left: 5px; }
  .aim { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
  strong { font-size: 14px; font-weight: 600; }
  .large strong { font-size: 16px; }
</style>
