<!-- Home: one look says whether the station is doing its job and whether anything needs you.
     A card per Group, three across; with more than three, swipe sideways or use the arrows.
     Then two tiles, Needs Attention and Service, each with a status dot (green, yellow or red).
     Everything is built from the station, so it changes with each site's set-up. -->
<script lang="ts">
  import GroupCarousel from '../components/GroupCarousel.svelte'
  import Icon from '../components/Icon.svelte'
  import WinterBanner from '../components/WinterBanner.svelte'
  import { station } from '../data/station.svelte'
  import { attention, serviceSummary } from '../data/logic'
  import { nav } from '../stores/nav.svelte'
  import { SetupBanner, setupShowing, StartCard } from '../wizard'

  const tiles = $derived([
    { id: 'attention', label: 'Needs Attention', icon: 'bell-ring', route: ['alarms', 'current'], ...attention(station) },
    { id: 'service', label: 'Service', icon: 'wrench', route: ['alarms', 'maintenance'], ...serviceSummary(station) },
  ])

</script>

<div class="screen home" id="screen-home">
  <GroupCarousel>
    {#snippet lead()}<strong class="name">{station.name}</strong><span class="muted">{station.site}</span>{/snippet}
  </GroupCarousel>
  {#if SetupBanner}<SetupBanner />{/if}
  {#if station.groups.length && !setupShowing()}<WinterBanner />{/if}

  <!-- A station with no Groups yet has nothing to report: it offers the ways to start instead -->
  {#if !station.groups.length && StartCard}<StartCard />{:else}
  <div class="grid-2" id="homeTiles">
    {#each tiles as t (t.id)}
      <button type="button" class="card tile" data-tile={t.id} onclick={() => nav.go(t.route)}>
        <span class="icon"><Icon name={t.icon} size={18} /></span>
        <span class="body"><span class="label"><i class="dot {t.tone}"></i>{t.label}</span><strong>{t.title}</strong>{#if t.detail}<span class="muted">{t.detail}</span>{/if}</span>
        <Icon name="chevron-right" size={18} />
      </button>
    {/each}
  </div>
  {/if}
</div>

<style>
  .home { position: relative; padding-top: 10px; padding-bottom: 12px; }
  .name { font-size: 15px; font-weight: 600; }
  .tile { display: flex; align-items: center; gap: 10px; padding: 8px 12px; min-height: 64px; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; background: var(--status-ok); }
  .dot.warn { background: var(--status-warn); }
  .dot.fault { background: var(--status-fault); }
  .dot.standby { background: var(--status-standby); }
  .tile > :global(svg) { color: var(--action); }
  .icon { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); background: var(--action-tint); color: var(--action); }
  .body { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.3; }
  .body .label { font-size: 10px; }
  .body strong { font-weight: 600; font-size: 13px; }
  .body .muted { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
