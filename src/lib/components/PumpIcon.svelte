<!-- The pump symbol. It spins while the pump (or anything in the group or class) is running, turns slowly
     while ramping, sits grey in standby and red on a fault. Filters get a still filter symbol. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import type { Motion } from '../data/logic'
  let { motion = 'standby', filter = false, size = 40 }: { motion?: Motion; filter?: boolean; size?: number } = $props()
</script>

<span class="motor {motion}" style:width="{size}px" style:height="{size}px" aria-hidden="true">
  {#if filter}<Icon name="filter" size={size * 0.5} />
  {:else}
    <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="3" /><path d="M12 2a4 4 0 0 1 4 4c0 1.5-.5 2.8-1.3 3.8L12 12M22 12a4 4 0 0 1-4 4c-1.5 0-2.8-.5-3.8-1.3L12 12M12 22a4 4 0 0 1-4-4c0-1.5.5-2.8 1.3-3.8L12 12M2 12a4 4 0 0 1 4-4c1.5 0 2.8.5 3.8 1.3L12 12" />
    </svg>
  {/if}
</span>

<style>
  .motor { flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); background: var(--action-tint); color: var(--action); }
  .standby { color: var(--status-standby); }
  .fault { color: var(--status-fault); background: var(--badge-fault-bg); }
  .running svg { animation: pump-spin 2s linear infinite; }
  .ramping svg { animation: pump-spin 3.5s linear infinite; }
  @keyframes pump-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .motor svg { animation: none; } }
</style>
