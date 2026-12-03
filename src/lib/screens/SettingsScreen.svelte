<!-- One screen for every Settings, System and Utilities page (and the Analytics report pages). What a page
     shows comes from src/lib/data/settings.ts. Someone who may change the page sees a pencil beside each
     value that can be changed, and the page's own buttons (Restart Screen, Back Up Now, …) under it.
     A button that cannot be pressed says why. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import Sections from '../components/Sections.svelte'
  import type { PageAction, SettingsPage } from '../data/settings'
  import { exportName, importText, snapshot } from '../data/config'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  let { page }: { page: SettingsPage } = $props()
  const canEdit = $derived(page.role !== 'Everyone' && session.can(page.role))
  const actions = $derived((page.actions ?? []).filter((a) => session.can(a.needs)))
  const editable = $derived(page.sections.some((s) => s.editable || s.rows?.some((r) => r[2] && !r[2].live) || (s.rows && s.rows.some((r) => !r[2]))))
  let picker = $state<HTMLInputElement>()

  // Export: the configuration as a file. On the panel it is written to the USB stick; a browser saves it.
  function exportFile(action: PageAction) {
    const f = action.file?.() ?? { name: exportName(), text: snapshot(), type: 'application/json' }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([f.text], { type: f.type }))
    a.download = f.name
    a.click()
    URL.revokeObjectURL(a.href)
  }
  async function picked() {
    const file = picker?.files?.[0]
    if (picker) picker.value = ''
    if (!file) return
    const text = await file.text()
    prompt.confirm({ title: `Load ${file.name}?`, text: 'It replaces how this station is set up. It is checked first, and refused if it is for a different station layout. The pumps keep doing what they are doing.', yes: 'Load', run: () => importText(text, file.name) })
  }
  function press(a: PageAction) {
    if (a.kind === 'export') return exportFile(a)
    if (a.kind === 'import') return picker?.click()
    if (a.confirm) prompt.confirm({ ...a.confirm, run: () => a.run?.() })
    else a.run?.()
  }
</script>

<div class="screen" id="screen-settings">
  {#if page.role === 'Everyone'}<Notice text="This page only reports. Nothing here changes the station." />
  {:else}<Notice needs={page.role} to="change what is on this page" built />{/if}
  {#if canEdit && editable}<p class="how" id="editHint"><Icon name="pencil" size={14} /> Tap a pencil to change a value. Values with no pencil are readings.</p>{/if}
  <Sections sections={page.sections} slug={page.slug} {canEdit} />
  {#if actions.length}
    <div class="actions" id="pageActions">
      {#each actions as a (a.id)}
        <span class="act"><button type="button" class="btn" class:danger={a.danger} id={a.id} disabled={!!a.why} onclick={() => press(a)}>{#if a.danger}<Icon name="trash-2" size={16} />{/if}{a.label}</button>
          {#if a.why}<span class="muted why">{a.why}</span>{/if}</span>
      {/each}
      <input type="file" accept=".json,application/json" id="configFile" bind:this={picker} onchange={picked} hidden />
    </div>
  {/if}
</div>

<style>
  .how { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--action); }
  .actions { display: flex; flex-wrap: wrap; gap: 10px 12px; align-items: center; }
  .act { display: inline-flex; align-items: center; gap: 8px; }
  .why { font-size: 12px; }
</style>
