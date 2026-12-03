<!-- Main menu. Collapse Menu shrinks it to icons only, which gives the page more room; tapping an icon
     then opens that section's own page, where its cards lead further in. Expanded, a section is open
     while you are on its page or a page inside it, so the menu shows where you are. Tapping the section you
     are on folds its list away, and tapping it again unfolds it, without leaving the page.
     Items a person may not see are left out until they sign in. Sign In / Sign Out is at the bottom. Built from src/lib/data/menu.ts. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { MENU, canSee, type MenuNode } from '../data/menu'
  import { nav } from '../stores/nav.svelte'
  import { session } from '../stores/session.svelte'
</script>

{#snippet item(node: MenuNode, depth: number)}
  {#if !node.soon && canSee(node, (r) => session.can(r))}
    {@const kids = !!node.children?.some((c) => !c.soon)}
    {@const open = nav.menuOpen && kids && nav.within(node.route) && !nav.shut[node.route.join('/')]}
    <button type="button" class="row d{depth}" class:current={nav.is(node.route) || (!nav.menuOpen && nav.within(node.route))} class:open
      data-route={node.route.join('/')} title={node.label} aria-expanded={kids ? open : undefined} onclick={() => nav.tap(node.route, kids && nav.menuOpen)}>
      {#if node.dot}<span class="dot" style:background={node.dot}></span>{:else}<Icon name={node.icon ?? 'circle'} size={depth ? 17 : 21} />{/if}
      {#if nav.menuOpen}
        <span class="text">{node.label}</span>
        {#if kids}<Icon name={open ? 'chevron-down' : 'chevron-right'} size={15} />{/if}
      {/if}
    </button>
    {#if open}
      {#each node.children ?? [] as child (child.route.join('/'))}{@render item(child, depth + 1)}{/each}
    {/if}
  {/if}
{/snippet}

<aside class="sidebar" class:collapsed={!nav.menuOpen} aria-label="Main menu">
  <nav id="menu">
    <button type="button" class="row toggle" id="menuToggle" aria-label={nav.menuOpen ? 'Collapse menu' : 'Expand menu'} onclick={() => (nav.menuOpen = !nav.menuOpen)}>
      <Icon name="panel-left" size={21} />{#if nav.menuOpen}<span class="text">Collapse Menu</span>{/if}
    </button>
    {#each MENU as node (node.label)}{@render item(node, 0)}{/each}
  </nav>
  <button type="button" class="who" id="signInButton" aria-label={session.user ? `${session.user.name}: sign out` : 'Sign In'} onclick={() => (session.asking = true)}>
    {#if session.user}
      <span class="avatar" style:background={session.user.color}>{session.user.initials}</span>
      {#if nav.menuOpen}<span class="names"><strong id="whoName">{session.user.name}</strong><small>Signed in · Tap to sign out</small></span>{/if}
    {:else}
      <span class="avatar"><Icon name="log-in" size={18} /></span>
      {#if nav.menuOpen}<span class="names"><strong id="whoName">Sign In</strong><small>Not signed in · View only</small></span>{/if}
    {/if}
  </button>
</aside>

<style>
  .sidebar { width: 238px; flex: none; background: var(--nav-bg-alt); color: var(--nav-inactive); display: flex; flex-direction: column; min-height: 0; }
  .collapsed { width: 68px; }
  nav { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 10px 9px; scrollbar-color: rgba(255,255,255,.22) transparent; }
  nav::-webkit-scrollbar-thumb { background: rgba(255,255,255,.22); }
  .row { width: 100%; display: flex; align-items: center; gap: 11px; min-height: 46px; padding: 0 12px; border: 0; border-radius: var(--radius-btn);
    background: transparent; color: inherit; text-align: left; cursor: pointer; font-size: 13px; font-weight: 500; }
  .collapsed .row, .collapsed .who { justify-content: center; padding: 0; }
  .toggle { margin-bottom: 4px; }
  .text { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .d1, .d2, .d3 { min-height: 40px; font-size: 12px; }
  .d1 { padding-left: 24px; } .d2 { padding-left: 38px; } .d3 { padding-left: 52px; }
  .open { color: var(--nav-active); }
  .current { background: var(--action); color: var(--nav-active); font-weight: 600; }
  .dot { width: 11px; height: 11px; border-radius: 50%; flex: none; margin: 0 3px; }
  /* On the selected row a white ring keeps the dot visible whatever its colour */
  .current .dot { box-shadow: 0 0 0 2px #fff; }
  .who { display: flex; align-items: center; gap: 11px; margin: 9px; min-height: 52px; padding: 6px 10px; border: 0; border-radius: var(--radius-btn);
    background: rgba(255,255,255,.08); color: inherit; text-align: left; cursor: pointer; }
  .avatar { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-weight: 700; font-size: 12px; }
  .names { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
  .names strong { font-size: 13px; color: var(--nav-active); font-weight: 600; }
  .names small { font-size: 10px; white-space: nowrap; }
</style>
