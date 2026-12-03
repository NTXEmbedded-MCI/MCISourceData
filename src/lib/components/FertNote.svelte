<!-- Fertigation is not switched by the Group. A logic block decides when it injects, so this says which
     block, what it is deciding right now, and (for Factory) where to change it. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import type { DeviceClass } from '../data/types'
  import { blocksDriving, outputNow } from '../data/blocks'
  import { mayAct, nav } from '../stores/nav.svelte'
  import { session } from '../stores/session.svelte'

  let { cls }: { cls: DeviceClass } = $props()
  const blocks = $derived(blocksDriving(cls))
</script>

<p class="note" id="fertNote">
  <Icon name="git-branch" size={16} />
  <span>
    {#if blocks.length}
      {cls.name} is controlled by {blocks.length > 1 ? 'logic blocks' : 'a logic block'}, not by the group:
      {#each blocks as b, i}{i ? ', ' : ' '}<strong>{b.name}</strong>{/each}. Right now it is {outputNow(blocks[0]).on ? 'asked to run' : 'held off'}.
    {:else}
      {cls.name} is controlled by a logic block, not by the group. No logic block drives it yet, so it stays off.
    {/if}
    {session.can('Factory') ? '' : 'Factory sets the rule in Settings › Logic Blocks.'}
  </span>
  {#if mayAct('Factory')}<button type="button" class="btn quiet" id="openLogic" onclick={() => nav.go(['settings', 'logic'])}>Open Logic Blocks</button>{/if}
</p>

<style>
  .note { display: flex; align-items: center; gap: 9px; padding: 9px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--action-tint); font-size: 13px; line-height: 1.4; }
  .note span { flex: 1; }
  .note strong { font-weight: 600; }
  .btn { min-height: 38px; }
</style>
