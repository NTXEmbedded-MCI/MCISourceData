<!-- A new hard fault or shutdown: a pop-up that must be answered. It says what happened, why, what the
     station did and how it recovers. A shutdown stops a whole group, so its pop-up is larger and says so.
     Close only puts the pop-up away: it resets nothing. One at a time; if more are waiting, it says how many. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { announce } from '../stores/announce.svelte'
  import { nav } from '../stores/nav.svelte'
  import { severityLabel } from '../data/logic'
  import { acknowledge } from '../data/actions'
  import { session } from '../stores/session.svelte'

  const a = $derived(announce.urgent[0])
  const more = $derived(announce.urgent.length - 1)
  const shutdown = $derived(a.severity === 'critical')
  const close = () => announce.urgent.shift()
  const view = () => { announce.urgent = []; nav.go(['alarms', 'current']) }
</script>

<div class="scrim" id="alarmModal" role="alertdialog" aria-modal="true" aria-label="{severityLabel(a.severity)}: {a.name}">
  <div class="card box" class:shutdown>
    <div class="head"><Icon name="alert-octagon" size={shutdown ? 34 : 24} /><span><span class="kind">{shutdown ? `Shutdown · ${a.on} has stopped` : severityLabel(a.severity)}{more > 0 ? ` · ${more} more waiting` : ''}</span><h2>{a.name}</h2></span></div>
    <div class="body">
      <p class="on">{a.on} · {a.since}</p>
      <dl>
        <div><dt>Why</dt><dd>{a.why}</dd></div>
        <div><dt>Station</dt><dd>{a.consequence}</dd></div>
        <div><dt>Recovery</dt><dd>{a.recovery}</dd></div>
      </dl>
      <div class="actions" class:three={session.can('Operator')}>
        <button type="button" class="btn quiet" id="alarmClose" onclick={close}>{more > 0 ? 'Next' : 'Close'}</button>
        {#if session.can('Operator')}<button type="button" class="btn quiet" id="alarmAck" onclick={() => acknowledge(a)}>Acknowledge</button>{/if}
        <button type="button" class="btn" id="alarmView" onclick={view}>View Alarms</button>
      </div>
    </div>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 60; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 480px; max-width: calc(100vw - 16px); overflow: hidden; }
  .head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--status-fault); color: #fff; }
  .head > span { display: flex; flex-direction: column; }
  .kind { font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; }
  h2 { font-size: 20px; font-weight: 700; line-height: 1.2; }
  /* A shutdown: wider, a taller dark header, a red frame */
  .shutdown { width: 620px; border: 3px solid var(--status-fault); }
  .shutdown .head { padding: 20px; background: #7F1D1D; }
  .shutdown h2 { font-size: 28px; }
  .shutdown .kind { font-size: 13px; }
  .body { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
  .on { font-weight: 600; }
  dl { margin: 0; display: flex; flex-direction: column; gap: 6px; }
  dl > div { display: flex; gap: 10px; }
  dt { width: 72px; flex: none; color: var(--text-secondary); }
  dd { margin: 0; line-height: 1.4; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .actions.three { grid-template-columns: 1fr 1fr 1fr; }
</style>
