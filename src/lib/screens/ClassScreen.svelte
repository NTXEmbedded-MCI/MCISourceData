<!-- One Class: its devices side by side so they can be compared, and which starts next. Classes swap, so a
     Class is either the one working, one that has handed over, or one still waiting. With Edit (Factory),
     its set-up shows at the top with a pencil beside each value. -->
<script lang="ts">
  import CardRow from '../components/CardRow.svelte'
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import PumpIcon from '../components/PumpIcon.svelte'
  import InstrumentList from '../components/InstrumentList.svelte'
  import type { DeviceClass, Group } from '../data/types'
  import { classStatus, compareNotes, counts, say, deviceStatus, fmt, motionOf, nextUp } from '../data/logic'
  import Sections from '../components/Sections.svelte'
  import { classSetup } from '../data/setup'
  import { routeOf } from '../data/station.svelte'
  import { tap } from '../tap'
  import { mayAct, nav } from '../stores/nav.svelte'
  import Notice from '../components/Notice.svelte'
  import FertNote from '../components/FertNote.svelte'
  import { flushBlocked, flushNow, FLUSH_SECONDS, wizardNotice } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { addDevice, askDelete, WIZARD } from '../wizard'

  let { group, cls }: { group: Group; cls: DeviceClass } = $props()
  const n = $derived(counts(cls))
  // The device that starts next, if it is one of this class's
  const next = $derived.by(() => { const d = nextUp(group); return d && cls.devices.some((x) => x.id === d.id) ? d : null })
  const status = $derived(classStatus(group, cls))
  const filter = $derived(cls.kind === 'filter')
  let compare = $state(false)
  const cantFlush = $derived(filter ? flushBlocked(cls) : null)
  const askFlush = () => prompt.confirm({ title: `Flush ${cls.name} now?`, text: `Each filter flushes in turn, about ${FLUSH_SECONDS} s each. The group keeps running.`, yes: 'Flush Now', run: () => flushNow(cls) })
  const dash = (n: number | undefined, unit: string, decimals = 0) => (n === undefined ? '—' : `${fmt(n, decimals)} ${unit}`)
</script>

<div class="screen" id="screen-class">
  <div class="card summary">
    <div><span class="label">{filter ? 'Flushing' : 'Running'}</span><strong>{n.running} of {n.total}</strong></div>
    <div><span class="label">{filter ? 'Flushes' : 'Driven by'}</span><strong>{cls.startType}</strong></div>
    {#if !filter}
      {#if cls.devices.length > 1}
        <div><span class="label">Next to start</span><strong>{cls.sequencing}</strong></div>
        <div><span class="label">First to stop</span><strong>Last started</strong></div>
        <div><span class="label">May run at once</span><strong>{cls.maxOn}</strong></div>
      {/if}
    {/if}
    <span class="flags"><Badge word={status.word} tone={status.tone} />
      {#if filter && mayAct('Operator')}<button type="button" class="btn" id="flushNow" disabled={!!cantFlush} onclick={askFlush}>Flush Now</button>{/if}</span>
  </div>

  {#if session.user?.role === 'Factory' && !nav.editing}<p class="muted preview" id="previewHint"><Icon name="pencil" size={14} /> This is what the customer sees. Tap Edit to show the controls and set-up.</p>{/if}
  {#if filter}{#if mayAct('Operator') && cantFlush}<p class="muted" id="flushWhy">{cantFlush}</p>{:else if !session.user}<Notice needs="Operator" to="start a flush" built />{/if}{/if}
  {#if cls.kind === 'fertigation'}<FertNote {cls} />{/if}
  {#if nav.editing}<div class="setup" id="setup"><Sections sections={classSetup(group, cls)} slug="class-{cls.id}" canEdit /></div>{/if}

  <section>
    <div class="label">Devices</div>
    <CardRow id="deviceCards" name="device" word="Devices" total={cls.devices.length} extra={session.can('Factory') ? 1 : 0}>
      {#each cls.devices as d (d.id)}
        {@const s = deviceStatus(d)}
        <div class="card dev" use:tap={() => nav.go([...routeOf(group), cls.id, d.id])}>
          <span class="head"><PumpIcon motion={motionOf(d)} filter={filter} size={36} />
            <span class="meta"><strong>{d.name}</strong><span class="muted">{d.drive}{next?.id === d.id ? ' · Next to start' : ''}</span></span></span>
          <span><Badge word={s.word} tone={s.tone} /></span>
          {#if d.fault}<span class="fault">{d.fault}</span>{/if}
          <span class="stats">
            {#if filter}
              <span><span class="label">Mode</span><b>{d.filterMode}</b></span>
              <span><span class="label">Last flush</span><b>{d.lastFlush}</b></span>
              <span><span class="label">Flushes</span><b class="num">{fmt(d.starts)}</b></span>
            {:else}
              <span><span class="label">Hours</span><b class="num">{fmt(d.hours)}</b></span>
              <span><span class="label">Starts</span><b class="num">{fmt(d.starts)}</b></span>
              <span><span class="label">Since service</span><b class="num">{fmt(d.hoursSinceService)} h</b></span>
            {/if}
          </span>
          <button type="button" class="btn wide more">View Device Details <Icon name="arrow-right" size={16} /></button>
        </div>
      {/each}
      <!-- For Factory, the place the next Device goes: a dashed card at the end of the row -->
      {#if session.can('Factory')}<button type="button" class="addcard" id="addDevice" onclick={() => (WIZARD ? addDevice(group, cls) : prompt.confirm(wizardNotice('device')))}><Icon name="plus" size={22} /><strong>Add Device</strong><span class="muted">{!WIZARD ? 'Opens the setup wizard' : cls.devices.length ? `A copy of ${cls.devices[cls.devices.length - 1].name}` : 'The first in this class'}</span></button>{/if}
    </CardRow>
  </section>
  {#if !cls.devices.length}<p class="muted" id="noDevices">This class has no devices yet.</p>{/if}

  {#if !filter && cls.devices.length > 1}
    <section>
      <div class="bar"><span class="label">Compare</span>
        <button type="button" class="btn quiet" id="compareToggle" onclick={() => (compare = !compare)}>{compare ? 'Hide Comparison' : 'Compare Pumps'}</button></div>
      {#if compare}
        <div class="card" id="compare">
          <table>
            <thead><tr><th></th>{#each cls.devices as d (d.id)}<th>{d.name}</th>{/each}</tr></thead>
            <tbody>
              <tr><td>State</td>{#each cls.devices as d (d.id)}<td>{deviceStatus(d).word}</td>{/each}</tr>
              <tr><td>Speed</td>{#each cls.devices as d (d.id)}<td class="num">{d.state === 'running' ? dash(d.speed, '%') : '—'}</td>{/each}</tr>
              <tr><td>Flow share</td>{#each cls.devices as d (d.id)}<td class="num">{d.flow === undefined ? '—' : say(d.flow, 'gpm')}</td>{/each}</tr>
              <tr><td>Temperature</td>{#each cls.devices as d (d.id)}<td class="num">{d.temperature === undefined ? '—' : say(d.temperature, '°F')}</td>{/each}</tr>
              <tr><td>Amps</td>{#each cls.devices as d (d.id)}<td class="num">{dash(d.amps, 'A', 1)}</td>{/each}</tr>
              <tr><td>Hours</td>{#each cls.devices as d (d.id)}<td class="num">{fmt(d.hours)}</td>{/each}</tr>
              <tr><td>Starts</td>{#each cls.devices as d (d.id)}<td class="num">{fmt(d.starts)}</td>{/each}</tr>
              <tr><td>Since service</td>{#each cls.devices as d (d.id)}<td class="num">{fmt(d.hoursSinceService)} h</td>{/each}</tr>
            </tbody>
          </table>
          {#each compareNotes(cls) as note}<p class="note">{note}</p>{/each}
        </div>
      {/if}
    </section>
  {/if}

  <InstrumentList ids={cls.instruments} owner={cls.name} empty="This class uses no instruments of its own. Its devices do." />
  {#if nav.editing && WIZARD}<div class="addbar"><button type="button" class="btn danger end" id="deleteClass" onclick={() => askDelete(group, cls)}><Icon name="trash-2" size={16} /> Delete Class</button></div>{/if}
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .summary { display: flex; align-items: center; gap: 28px; padding: 12px 16px; }
  .summary > div { display: flex; flex-direction: column; gap: 1px; }
  .summary strong { font-size: 14px; font-weight: 600; }
  .summary .label, .stats .label { font-size: 10px; }
  .flags { margin-left: auto; display: flex; align-items: center; gap: 10px; }
  .flags .btn { min-height: 40px; }
  .setup { display: flex; flex-direction: column; gap: 12px; padding: 12px; border: 2px dashed var(--action); border-radius: var(--radius-card); }
  .addcard { min-height: 132px; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 8px; border: 2px dashed var(--action); border-radius: var(--radius-card); background: transparent; color: var(--action); cursor: pointer; }
  .addcard strong { font-size: 16px; font-weight: 600; }
  .addcard .muted { font-size: 12px; text-align: center; }
  .dev { display: flex; flex-direction: column; gap: 6px; padding: 14px; }
  .head { display: flex; align-items: center; gap: 10px; }
  .meta { display: flex; flex-direction: column; min-width: 0; }
  .more { margin-top: auto; }
  .head strong { font-size: 15px; font-weight: 600; }
  .fault { color: var(--status-fault); font-size: 12px; line-height: 1.35; }
  .stats { display: flex; gap: 16px; margin-top: 2px; margin-bottom: 4px; padding-top: 10px; border-top: 1px solid var(--divider); }
  .stats > span { display: flex; flex-direction: column; }
  .stats b { font-weight: 600; }
  .bar { display: flex; align-items: center; justify-content: space-between; }
  .bar .btn { min-height: 38px; }
  #compare { overflow: hidden; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; color: var(--text-secondary); padding: 9px 14px; background: var(--bg-alt-row); }
  td { padding: 8px 14px; border-top: 1px solid var(--divider-soft); font-weight: 600; }
  td:first-child { font-weight: 400; color: var(--text-secondary); }
  .note { padding: 10px 14px; border-top: 1px solid var(--divider); color: var(--text-secondary); }
</style>
