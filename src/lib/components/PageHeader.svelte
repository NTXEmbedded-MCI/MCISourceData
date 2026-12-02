<!-- Back button, where the page sits, its title and one plain line about it. Every page but Home.
     On a Group, Class or Device page, Factory also gets Edit, which shows that page's set-up. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { findNode } from '../data/menu'
  import { nav } from '../stores/nav.svelte'
  import { session } from '../stores/session.svelte'

  const found = $derived(findNode(nav.route))
  const node = $derived(found?.node)
  const eyebrow = $derived([...(found?.trail.map((t) => t.label) ?? []), ...(node?.kind ? [node.kind] : [])].join(' › '))
  const parent = $derived(found?.trail.at(-1))
  // Factory can change the set-up of a Group, Class or Device right on its page
  const canEdit = $derived(nav.route[0] === 'home' && nav.route.length > 1 && session.can('Factory'))
  $effect(() => { if (!canEdit) nav.editing = false })
</script>

{#if node && !nav.is(['home'])}
  <div class="page-head" id="pageHead">
    {#if parent}
      <button type="button" class="back" aria-label="Back to {parent.label}" onclick={() => nav.back()}><Icon name="arrow-left" size={20} /></button>
    {/if}
    <div class="text">
      {#if eyebrow}<div class="label" id="pageEyebrow">{eyebrow}</div>{/if}
      <h1 id="pageTitle">{node.label}</h1>
      {#if node.blurb}<p class="muted">{node.blurb}</p>{/if}
    </div>
    {#if canEdit}
      <button type="button" class="edit" class:on={nav.editing} id="editToggle" onclick={() => (nav.editing = !nav.editing)}><Icon name={nav.editing ? 'check' : 'pencil'} size={16} /> {nav.editing ? 'Done' : 'Edit'}</button>
    {/if}
  </div>
{/if}

<style>
  .page-head { display: flex; align-items: center; gap: 14px; padding: 12px 16px 8px; flex: none; }
  .back { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); border: 1px solid var(--action);
    background: transparent; color: var(--action); cursor: pointer; }
  .text { min-width: 0; flex: 1; }
  .edit { display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 16px; flex: none; border-radius: var(--radius-btn); border: 1px solid var(--action); background: var(--bg-surface); color: var(--action); font-weight: 600; cursor: pointer; }
  .edit.on { background: var(--action); color: #fff; }
  h1 { font-size: 24px; font-weight: 700; letter-spacing: -.4px; line-height: 1.2; margin-top: 1px; }
  p { margin-top: 2px; }
</style>
