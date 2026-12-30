<!-- Home on a station whose Groups were all deleted: Factory gets the ways to start again. (A panel that has
     never been set up is held by the setup itself: BuildPanel.) -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { begin, build, FACTORY_PHONE } from './containers.svelte'
  import { demoStation, importStart } from './flow'

  let picker = $state<HTMLInputElement>()
  async function picked() {
    const file = picker?.files?.[0]
    if (picker) picker.value = ''
    if (!file) return
    const text = await file.text()
    prompt.confirm({ title: `Load ${file.name}?`, text: 'Its groups, classes, devices, instruments and settings are made here, all in Off. Its name, site and passcodes are not copied: set them for this unit.', yes: 'Load File', run: () => importStart(text, file.name) })
  }
</script>

{#if session.can('Factory')}
  {#if !build.on}<div class="card start" id="startCard">
    <span class="text"><strong>This station has no groups</strong><span class="muted">Set it up again, or load a configuration file.</span></span>
    <span class="ways">
      <button type="button" class="btn" id="startSetup" onclick={begin}>Start Setup</button>
      <button type="button" class="btn quiet" id="startImport" onclick={() => picker?.click()}>Load Configuration File</button>
      <button type="button" class="btn quiet" id="startDemo" onclick={demoStation}>Demo Station</button>
      <input type="file" accept=".json,application/json" id="startFile" bind:this={picker} onchange={picked} hidden />
    </span>
  </div>{/if}
{:else}
  <div class="card start" id="startCard">
    <Icon name="settings" size={20} />
    <span class="text"><strong>This station has no groups</strong><span class="muted">The factory sets it up. Call {FACTORY_PHONE}.</span></span>
  </div>
{/if}

<style>
  .start { display: flex; align-items: center; gap: 12px; padding: 12px 14px; min-height: 64px; }
  .text { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .text strong { font-weight: 600; font-size: 16px; }
  .text .muted { font-size: 14px; }
  .ways { display: flex; flex-wrap: wrap; gap: 8px; }
  .ways .btn { min-height: 44px; }
</style>
