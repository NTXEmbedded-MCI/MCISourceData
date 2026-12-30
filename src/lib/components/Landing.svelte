<!-- A card for every page inside a menu section (Alarms, Analytics, Settings, System, Utilities), each
     with a clear Open button, so people can drill in from the page as well as from the menu. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { canSee, type MenuNode } from '../data/menu'
  import { session } from '../stores/session.svelte'
  import { nav } from '../stores/nav.svelte'

  let { nodes, stat }: { nodes: MenuNode[]; stat?: (n: MenuNode) => string | undefined } = $props()
  const can = (r: Parameters<typeof session.can>[0]) => session.can(r)
  const pages = (n: number) => `${n} ${n === 1 ? 'page' : 'pages'} inside`
  const shown = $derived(nodes.filter((n) => canSee(n, can)))
</script>

<div class="grid-3" id="landing">
  {#each shown as n (n.route.join('/'))}
    <button type="button" class="card tile" disabled={n.soon} onclick={() => nav.go(n.route)}>
      <span class="head"><span class="icon"><Icon name={n.icon ?? 'circle'} size={19} /></span><strong>{n.label}</strong></span>
      <span class="muted">{stat?.(n) ?? n.blurb ?? ''}</span>
      <span class="foot">
        <span class="label">{n.children ? pages(n.children.filter((c) => canSee(c, can)).length) : ''}</span>
        <span class="open">{#if n.soon}Coming next{:else}Open <Icon name="arrow-right" size={14} />{/if}</span>
      </span>
    </button>
  {/each}
</div>

<style>
  .tile { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; min-height: 128px; }
  .tile:disabled { cursor: default; color: var(--text-disabled); }
  .head { display: flex; align-items: center; gap: 10px; }
  .icon { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); background: var(--action-tint); color: var(--action); }
  strong { font-size: 14px; font-weight: 600; line-height: 1.25; }
  .muted { font-size: 12px; line-height: 1.35; flex: 1; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px solid var(--divider-soft); }
  .label { font-size: 10px; }
  .open { display: inline-flex; align-items: center; gap: 5px; height: 30px; padding: 0 12px; border-radius: var(--radius-btn); background: var(--action); color: #fff; font-size: 12px; font-weight: 600; }
  .tile:disabled .open { background: var(--btn-ghost-bg); color: var(--text-disabled); }
  .tile:disabled .icon { color: var(--text-disabled); background: var(--btn-ghost-bg); }
</style>
