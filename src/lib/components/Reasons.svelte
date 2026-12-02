<!-- "Why isn't it running?" — the conditions currently holding back the next start, most important first. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  let { reasons, clear }: { reasons: string[]; clear: string } = $props()
</script>

<section>
  <div class="label">Why the next one isn't starting</div>
  <div class="card rows" id="reasons">
    {#each reasons as r}
      <div class="why"><Icon name="clock" size={16} /> <span>{r}</span></div>
    {:else}
      <div class="why ok"><Icon name="check" size={16} /> <span>{clear}</span></div>
    {/each}
  </div>
</section>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .why { justify-content: flex-start; color: var(--text-primary); }
  .why :global(svg) { color: var(--status-warn); }
  .ok :global(svg) { color: var(--status-ok); }
</style>
