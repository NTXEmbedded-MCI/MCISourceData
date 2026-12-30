<!-- Home's banner about setup and the walk-through.
     Factory: green "Ready to Start Up" once every Group is complete; blue-violet "Setup isn't finished" if a
     Group added later is missing something.
     Operator: the walk-through of the menu, offered until it has been walked through once. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { station } from '../data/station.svelte'
  import { session } from '../stores/session.svelte'
  import { begin, readyToStart, setupShowing } from './commission.svelte'
  import { build } from './containers.svelte'
  import { standing } from './ready'
  import { guide, start } from './tour.svelte'

  const offerTour = $derived(session.user?.role === 'Operator' && !guide.offered && station.groups.length > 0)
</script>

{#if !guide.open && !build.on}
  {#if setupShowing()}
    <div class="setup" class:ready={readyToStart()} id="setupBanner" role="status">
      <Icon name="list-checks" size={20} />
      {#if readyToStart()}
        <span class="text"><strong>Ready to Start Up</strong><span id="setupLeft">Every group is complete and in Off. Start Up checks the station and puts them in Auto.</span></span>
        <button type="button" class="btn" id="startUp" onclick={begin}>Start Up</button>
      {:else}
        <span class="text"><strong>Setup isn't finished</strong><span id="setupLeft">{standing()}</span></span>
      {/if}
    </div>
  {:else if offerTour}
    <div class="setup" id="tourBanner" role="status">
      <Icon name="list-checks" size={20} />
      <span class="text"><strong>New to this screen?</strong><span>A short walk-through of the menu shows where everything lives.</span></span>
      <button type="button" class="btn" id="setupTour" onclick={start}>Walk-Through</button>
    </div>
  {/if}
{/if}

<style>
  .setup { flex: none; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 10px 6px 14px; border-radius: var(--radius-btn); background: #E0E7FF; color: #3730A3; border-left: 4px solid #4F46E5; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  strong { font-size: 16px; font-weight: 700; }
  .text span { font-size: 14px; }
  .btn { min-height: 36px; background: #4F46E5; border-color: #4F46E5; }
  /* Green once every Group is complete: setup is done, and Start Up is all that is left */
  .ready { background: #E6F2E1; color: #2A5E1C; border-left-color: #3B7A2A; }
  .ready .btn { background: #3B7A2A; border-color: #3B7A2A; }
</style>
