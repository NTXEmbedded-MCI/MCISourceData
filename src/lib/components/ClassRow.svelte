<!-- One Class as a row: its number in the calling order (if it has one), a pump symbol that spins while it
     runs, a bar with one segment per Device, and its status. Tapping the row opens a quick view of its
     Devices (to look at, not to tap); View Pumps opens the Class page, which leads to each Device. `details` also shows the Class's own figures (add-ons). -->
<script lang="ts">
  import Badge from './Badge.svelte'
  import Icon from './Icon.svelte'
  import PumpIcon from './PumpIcon.svelte'
  import type { DeviceClass, Group } from '../data/types'
  import { classStatus, counts, deviceLoad, deviceStatus, motionOf, nextUp } from '../data/logic'
  import { routeOf } from '../data/station.svelte'
  import { nav } from '../stores/nav.svelte'

  let { group, cls, n = 0, open, ontoggle, details = false }:
    { group: Group; cls: DeviceClass; n?: number; open: boolean; ontoggle: () => void; details?: boolean } = $props()
  const st = $derived(classStatus(group, cls))
  const cnt = $derived(counts(cls))
  const filter = $derived(cls.kind === 'filter')
  const upNext = $derived(group.goal && cls.kind === 'pump' ? nextUp(group) : null)
</script>

<div class="card cls {st.tone}" data-class={cls.id}>
  <button type="button" class="row" aria-expanded={open} onclick={ontoggle}>
    {#if n}<span class="n">{n}</span>{/if}
    <PumpIcon motion={motionOf(cls, st.tone)} {filter} size={36} />
    <span class="name">
      <strong>{cls.name}</strong>
      <span class="muted">{filter ? `${cls.devices.length} filters · ${cnt.running ? 'flushing' : 'none flushing'}` : `${cnt.running} of ${cnt.total} running · ${cls.startType}`}</span>
    </span>
    <span class="segs">
      {#each cls.devices as d (d.id)}
        <span class="seg" class:fault={d.state === 'faulted'}><i class:full={deviceLoad(d) >= 100} style:width="{deviceLoad(d)}%"></i></span>
      {/each}
    </span>
    <span class="status"><Badge word={st.word} tone={st.tone} /></span>
    <Icon name={open ? 'chevron-down' : 'chevron-right'} size={18} />
  </button>
  {#if details && cls.details}
    <div class="facts">
      {#each cls.details as [k, v] (k)}<div><span class="label">{k}</span><strong>{v}</strong></div>{/each}
    </div>
  {/if}
  {#if open}
    <div class="quick">
      {#each cls.devices as d (d.id)}
        {@const s = deviceStatus(d)}
        <div class="qdev" data-device={d.id}>
          <PumpIcon motion={motionOf(d)} {filter} size={30} />
          <span class="name"><strong>{d.name}</strong><span class="muted">{d.drive}{upNext?.id === d.id ? ' · Next to start' : ''}</span></span>
          {#if filter}
            <span class="segs muted">Mode {d.filterMode} · Last flush {d.lastFlush}</span>
          {:else}
            <span class="segs">
              <span class="seg" class:fault={d.state === 'faulted'}><i class:full={deviceLoad(d) >= 100} style:width="{deviceLoad(d)}%"></i></span>
            </span>
          {/if}
          <span class="status"><Badge word={s.word} tone={s.tone} /></span>
        </div>
      {/each}
      <div class="foot">
        <span class="muted">{cls.blurb}</span>
        <button type="button" class="btn details" onclick={() => nav.go([...routeOf(group), cls.id])}>View {filter ? 'Filter' : 'Pump'}{cls.devices.length === 1 ? '' : 's'} <Icon name="arrow-right" size={16} /></button>
      </div>
    </div>
  {/if}
</div>

<style>
  /* The stripe, the segments and the badge all use the status colours */
  .cls { overflow: hidden; border-left: 5px solid var(--status-standby); }
  .cls.ok { border-left-color: var(--status-ok); }
  .cls.ramp { border-left-color: var(--status-ramp); }
  .cls.warn { border-left-color: var(--status-warn); }
  .cls.fault { border-left-color: var(--status-fault); }
  .row, .qdev { width: 100%; display: flex; align-items: center; gap: 12px; }
  .row { border: 0; background: transparent; text-align: left; cursor: pointer; }
  .row { min-height: 62px; padding: 8px 12px 8px 10px; }
  .row > :global(svg) { color: var(--action); }
  .n { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--text-primary); color: #fff; font-weight: 700; font-size: 12px; }
  .name { width: 178px; flex: none; display: flex; flex-direction: column; min-width: 0; }
  .name strong { font-size: 14px; font-weight: 600; }
  .name .muted { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .segs { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; font-size: 12px; }
  .seg { flex: 1; height: 12px; border-radius: 999px; background: var(--divider); overflow: hidden; }
  .seg i { display: block; height: 100%; border-radius: 999px; background: var(--status-ramp); }
  .seg i.full { background: var(--status-ok); }
  .seg.fault { background: var(--badge-fault-bg); box-shadow: inset 0 0 0 1px var(--status-fault); }
  .status { width: 108px; flex: none; display: flex; justify-content: flex-end; }

  /* An add-on's own figures */
  .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 16px; padding: 10px 14px 12px; border-top: 1px solid var(--divider); }
  .facts > div { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .facts .label { font-size: 10px; }
  .facts strong { font-weight: 600; }

  /* Quick view: one line per Device */
  .quick { border-top: 1px solid var(--divider); background: var(--bg-alt-row); padding: 2px 12px 10px 46px; }
  .qdev { min-height: 50px; border-bottom: 1px solid var(--divider); }
  .qdev .name { width: 184px; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 10px; }
  .foot .muted { font-size: 12px; }
  .details { min-height: 38px; }
</style>
