<!-- One signal's set-up, opened from the instrument list on a Group, Class or Device page while Factory is
     editing: its name, where it is wired, a reading's range, and a test that proves it. It sits under the
     keypad and pick-list pop-ups, which its pencils open. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import Sections from './Sections.svelte'
  import { station } from '../data/station.svelte'
  import { instrumentValue } from '../data/logic'
  import { signalSetup, testSignal, testBlocked } from '../data/signals'
  import { open } from '../stores/edits.svelte'
  import { prompt } from '../stores/prompt.svelte'

  const i = $derived(station.instruments[open.signal])
  let result = $state('')
  function test() {
    const run = () => (result = testSignal(i))
    if (i.kind === 'command') prompt.confirm({ title: `Switch ${i.name} on for 2 s?`, text: 'The output is switched on, then off again. Make sure nobody is working on the equipment it drives.', yes: 'Switch On', run })
    else run()
  }
</script>

{#if i}
  <div class="scrim" id="signalSetup" role="dialog" aria-modal="true" aria-label={i.name}>
    <div class="card box">
      <div class="head"><h2>{i.name}</h2><button type="button" class="x" aria-label="Close" onclick={() => (open.signal = '')}><Icon name="x" size={20} /></button></div>
      <Sections sections={signalSetup(i)} slug="signal-{i.id}" canEdit />
      <div class="foot">
        <button type="button" class="btn quiet" id="signalTest" disabled={!!testBlocked(i)} onclick={test}>Test</button>
        <span class="muted" id="signalResult">{testBlocked(i) ?? (result || `Now ${instrumentValue(i)}. ${i.tested ? `Last tested ${i.tested}.` : 'Not tested yet.'}`)}</span>
        <button type="button" class="btn" id="signalDone" onclick={() => (open.signal = '')}>Done</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .scrim { position: absolute; inset: 0; z-index: 40; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 560px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h2 { font-size: 18px; font-weight: 700; }
  .x { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; margin: -6px -8px -6px 0; }
  .foot { display: flex; align-items: center; gap: 10px; }
  .foot .muted { flex: 1; font-size: 12px; }
  .foot .btn { min-height: 40px; }
</style>
