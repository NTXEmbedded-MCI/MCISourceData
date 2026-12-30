<!-- One Device: its state as a sentence, why it is or isn't running, its runtime, its own protections and
     the instruments wired to it. -->
<script lang="ts">
  import { askDelete, WIZARD } from '../wizard'
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import InstrumentList from '../components/InstrumentList.svelte'
  import Notice from '../components/Notice.svelte'
  import PumpIcon from '../components/PumpIcon.svelte'
  import type { Device, DeviceClass, Group } from '../data/types'
  import { deviceStatus, fmt, motionOf, nextUp } from '../data/logic'
  import Sections from '../components/Sections.svelte'
  import { deviceSetup } from '../data/setup'
  import { mayAct, nav } from '../stores/nav.svelte'
  import { station } from '../data/station.svelte'
  import { acknowledge, manualBlocked, needsReset, reset, resetBlocked, runByHand } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  let { group, cls, device }: { group: Group; cls: DeviceClass; device: Device } = $props()
  const s = $derived(deviceStatus(device))
  const sentence = $derived.by(() => {
    if (device.fault) return device.fault
    if (device.retries) return `Soft fault: it failed to start and is trying again by itself (try ${device.retries.count} of ${device.retries.of}). After ${device.retries.of} failures it is shut down.`
    if (device.type === 'filter') return device.state === 'running' ? 'Flushing now.' : `Not flushing. Last flush ${device.lastFlush}. Mode: ${device.filterMode}.`
    if (device.state === 'running') return `Running${group.goal ? ` for ${group.name}` : ''}${device.atMaximum ? ', at its maximum' : device.speed !== undefined ? `, at ${device.speed} % speed` : ''}.`
    if (device.state === 'resting') return `Resting for another ${device.restSeconds ?? 0} s before it may start again.`
    if (device.state === 'off') return 'Switched off.'
    return group.goal && cls.kind === 'pump' && nextUp(group)?.id === device.id ? `Standing by. It is next to start when ${group.name} asks for more.` : 'Standing by.'
  })
  const TONE = { clear: 'ok', warning: 'warn', tripped: 'fault' } as const
  const alarm = $derived(station.alarms.find((a) => a.route.at(-1) === device.id && a.route.at(-2) === cls.id))
  const blocked = $derived(manualBlocked(group, device))
  const running = $derived(device.state === 'running')
  const cantReset = $derived(alarm && needsReset(alarm) ? resetBlocked(alarm) : null)
  const askReset = () => alarm && prompt.confirm({ title: `Reset ${device.name}?`, text: `${alarm.name}. Only reset it once the pump has been checked. It may then be called on again.`, yes: 'Reset', run: () => reset(alarm) })
  const askRun = (run: boolean) => prompt.confirm({ title: `${run ? 'Start' : 'Stop'} ${device.name} by hand?`, text: run ? 'It runs until someone stops it. Its own protections still apply.' : 'It stops now.', yes: run ? 'Start' : 'Stop', run: () => runByHand(group, device, run) })
</script>

<div class="screen" id="screen-device">
  <div class="card top">
    <div class="state"><PumpIcon motion={motionOf(device)} filter={device.type === 'filter'} /><Badge word={s.word} tone={s.tone} /><p id="deviceSentence" class:fault={!!device.fault} class:soft={!!device.retries && !device.fault}>{sentence}</p></div>
    <div class="facts">
      <div><span class="label">Hours</span><strong class="num">{fmt(device.hours)}</strong></div>
      <div><span class="label">Starts</span><strong class="num">{fmt(device.starts)}</strong></div>
      <div><span class="label">Since service</span><strong class="num">{fmt(device.hoursSinceService)} h</strong></div>
      {#if device.type === 'pump'}
        <div><span class="label">Reached speed</span><strong>{device.reachedSpeed ? 'Yes' : '—'}</strong></div>
        <div><span class="label">At maximum</span><strong>{device.atMaximum ? 'Yes' : 'No'}</strong></div>
        <div><span class="label">At minimum</span><strong>{device.atMinimum ? 'Yes' : 'No'}</strong></div>
      {/if}
    </div>
    {#if alarm && (device.fault || device.retries)}
      <div class="controls" id="faultControls">
        {#if alarm.acknowledged}<span class="acked"><Icon name="check" size={15} /> Acknowledged</span>
        {:else if session.can('Operator')}<button type="button" class="btn quiet" id="ackFault" onclick={() => acknowledge(alarm)}>Acknowledge</button>{/if}
        {#if needsReset(alarm)}
          {#if cantReset}<span class="muted" id="resetWhy">{cantReset}</span>
          {:else}<button type="button" class="btn" id="resetFault" onclick={askReset}>Reset</button>{/if}
        {:else}<span class="muted">It clears by itself if a try works.</span>{/if}
      </div>
      <Notice needs="Operator" to="acknowledge this fault" built />
    {:else if device.type === 'pump'}
      {#if mayAct('Factory')}
        <div class="controls" id="manual">
          <span class="label">Manual</span>
          <button type="button" class="btn" data-run="start" disabled={!!blocked || running} onclick={() => askRun(true)}>Start</button>
          <button type="button" class="btn stop" data-run="stop" disabled={!!blocked || !running} onclick={() => askRun(false)}>Stop</button>
          {#if blocked}<span class="muted" id="manualWhy">{blocked}</span>{/if}
        </div>
      {/if}
      <Notice needs="Factory" to="run it by hand (Manual)" built />
    {/if}
  </div>

  {#if session.user?.role === 'Factory' && !nav.editing}<p class="muted preview" id="previewHint"><Icon name="pencil" size={14} /> This is what the customer sees. Tap Edit to show the controls and set-up.</p>{/if}
  {#if nav.editing}<div class="setup" id="setup"><Sections sections={deviceSetup(cls, device)} slug="device-{device.id}" canEdit /></div>{/if}

  {#if device.protections.length}
    <section>
      <div class="label">Protections</div>
      <div class="card rows" id="protections">
        {#each device.protections as p (p.name)}
          <div>
            <span><strong>{p.name}</strong> <span class="muted">· {p.watches}</span></span>
            <span class="prot"><span class="num">{p.reading}</span><span class="muted">limit {p.limit}</span><Badge word={p.state} tone={TONE[p.state]} /></span>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  <InstrumentList ids={device.instruments} keep={device.instruments.slice(0, 2)} owner={device.name} />
  {#if nav.editing && WIZARD}<div class="addbar"><button type="button" class="btn danger end" id="deleteDevice" onclick={() => askDelete(group, cls, device)}><Icon name="trash-2" size={16} /> Delete Device</button></div>{/if}
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .top { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .state { display: flex; align-items: center; gap: 12px; }
  .state p { font-size: 15px; font-weight: 500; line-height: 1.4; }
  .state p.fault { color: var(--status-fault); }
  .state p.soft { color: #A16207; }
  .facts { display: flex; gap: 28px; padding-top: 12px; border-top: 1px solid var(--divider); }
  .facts > div { display: flex; flex-direction: column; gap: 1px; }
  .facts strong { font-size: 15px; font-weight: 600; }
  .facts .label { font-size: 10px; }
  .controls { display: flex; align-items: center; gap: 10px; padding-top: 12px; border-top: 1px solid var(--divider); }
  .controls .btn { min-height: 40px; min-width: 96px; }
  .controls .stop:not(:disabled) { background: var(--destructive); }
  .acked { display: inline-flex; align-items: center; gap: 5px; color: #3F7A2E; font-weight: 600; }
  .setup { display: flex; flex-direction: column; gap: 12px; padding: 12px; border: 2px dashed var(--action); border-radius: var(--radius-card); }
  .prot { display: flex; align-items: center; gap: 10px; }
  .rows strong { font-weight: 600; }
</style>
