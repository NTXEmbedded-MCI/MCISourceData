<!-- One screen for every Settings, System and Utilities page (and the Analytics report pages). What a page
     shows comes from src/lib/data/settings.ts. Someone who may change the page sees a pencil beside each
     value that can be changed. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import Sections from '../components/Sections.svelte'
  import type { SettingsPage } from '../data/settings'
  import { session } from '../stores/session.svelte'

  let { page }: { page: SettingsPage } = $props()
  const canEdit = $derived(page.role !== 'Everyone' && session.can(page.role))
</script>

<div class="screen" id="screen-settings">
  {#if page.role === 'Everyone'}<Notice text="This page only reports. Nothing here changes the station." />
  {:else}<Notice needs={page.role} to="change what is on this page" built />{/if}
  {#if canEdit}<p class="how" id="editHint"><Icon name="pencil" size={14} /> Tap a pencil to change a value. Values with no pencil are readings.</p>{/if}
  <Sections sections={page.sections} slug={page.slug} {canEdit} />
</div>

<style>
  .how { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--action); }
</style>
