<!-- A new warning or soft fault: a banner across the top of the page. It names the warning and where it is, offers
     View, and goes away by itself. It does not flash and does not cover what the person is doing. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { announce } from '../stores/announce.svelte'
  import { nav } from '../stores/nav.svelte'
  import { severityLabel } from '../data/logic'

  const a = $derived(announce.banner!.alarm)
  const view = () => { announce.banner = null; nav.go(['alarms', 'current']) }
</script>

<div class="banner" id="alarmBanner" role="status">
  <Icon name="triangle-alert" size={20} />
  <span class="text"><strong>{severityLabel(a.severity)}: {a.name}</strong><span>{a.on}</span></span>
  <button type="button" class="view" onclick={view}>View</button>
  <button type="button" class="x" aria-label="Dismiss" onclick={() => (announce.banner = null)}><Icon name="x" size={18} /></button>
</div>

<style>
  .banner { flex: none; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 4px 8px 4px 16px; background: var(--badge-warn-bg); color: #7A4B03; border-bottom: 2px solid var(--status-warn); }
  .text { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 10px; }
  strong { font-size: 14px; font-weight: 700; }
  .text span { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .view { height: 36px; padding: 0 16px; border: 0; border-radius: var(--radius-btn); background: #7A4B03; color: #fff; font-weight: 600; cursor: pointer; }
  .x { width: 40px; height: 36px; display: grid; place-items: center; border: 0; background: transparent; color: inherit; cursor: pointer; }
</style>
