<!-- Current Alarms: what is wrong right now, in the order it matters. Each row says why it tripped, what it
     means for the station and how it recovers. Acknowledge marks it as seen; Reset (hard faults and
     shutdowns only) is separate. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import { station } from '../data/station.svelte'
  import { severityLabel, severityTone, sortAlarms } from '../data/logic'
  import { nav } from '../stores/nav.svelte'
  import { session } from '../stores/session.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { acknowledge, needsReset, reset, resetBlocked } from '../data/actions'
  import type { Alarm } from '../data/types'

  const alarms = $derived(sortAlarms(station.alarms))
  // Acknowledging says "I have seen it" and resets nothing. A hard fault or a shutdown is reset separately,
  // in the way this station was set up.
  const askReset = (a: Alarm) => prompt.confirm({ title: `Reset ${a.on.split(' › ').at(-1)}?`, text: `${a.name}. Only reset it once the cause has been dealt with. It may then be called on again.`, yes: 'Reset', run: () => reset(a) })
</script>

<div class="screen" id="screen-current-alarms">
  {#if alarms.length}
    <Notice needs="Operator" to="acknowledge alarms" built />
    {#each alarms as a (a.id)}
      <div class="card alarm {severityTone(a.severity)}" data-alarm={a.id}>
        <div class="head">
          <Icon name={severityTone(a.severity) === 'warn' ? 'triangle-alert' : 'alert-octagon'} size={20} />
          <strong>{a.name}</strong>
          <Badge word={severityLabel(a.severity)} tone={severityTone(a.severity)} />
          <span class="muted since">{a.since}</span>
        </div>
        <dl>
          <div><dt>Why</dt><dd>{a.why}</dd></div>
          <div><dt>Station</dt><dd>{a.consequence}</dd></div>
          <div><dt>Recovery</dt><dd>{a.recovery}</dd></div>
        </dl>
        <div class="actions">
          <button type="button" class="where" onclick={() => nav.go(a.route)}>{a.on} <Icon name="chevron-right" size={15} /></button>
          <span class="right">
            {#if a.acknowledged}<span class="acked"><Icon name="check" size={15} /> Acknowledged</span>
            {:else if session.can('Operator')}<button type="button" class="btn quiet ack" onclick={() => acknowledge(a)}>Acknowledge</button>{/if}
            {#if needsReset(a)}
              {#if resetBlocked(a)}<span class="muted why">{resetBlocked(a)}</span>
              {:else}<button type="button" class="btn reset" onclick={() => askReset(a)}>Reset</button>{/if}
            {/if}
          </span>
        </div>
      </div>
    {/each}
  {:else}
    <div class="card clear"><Icon name="check" size={22} /> <strong>No active alarms.</strong> <span class="muted">The station has nothing to report.</span></div>
  {/if}
</div>

<style>
  .alarm { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; border-left: 4px solid var(--status-fault); }
  .alarm.warn { border-left-color: var(--status-warn); }
  .head { display: flex; align-items: center; gap: 10px; color: var(--status-fault); }
  .warn .head { color: #A16207; }
  .head strong { font-size: 15px; font-weight: 600; color: var(--text-primary); }
  .since { margin-left: auto; font-size: 12px; }
  dl { margin: 0; display: flex; flex-direction: column; gap: 4px; }
  dl > div { display: flex; gap: 10px; }
  dt { width: 72px; flex: none; color: var(--text-secondary); }
  dd { margin: 0; }
  .actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .right { display: flex; align-items: center; gap: 8px; }
  .ack, .reset { min-height: 36px; }
  .why { font-size: 12px; max-width: 230px; text-align: right; }
  .acked { display: inline-flex; align-items: center; gap: 5px; color: #3F7A2E; font-weight: 600; }
  .where { display: inline-flex; align-items: center; gap: 4px; min-height: 36px; padding: 0 12px; border-radius: var(--radius-btn);
    border: 1px solid var(--action); background: transparent; color: var(--action); font-weight: 600; cursor: pointer; }
  .clear { padding: 18px 16px; display: flex; align-items: center; gap: 10px; color: var(--status-ok); }
  .clear strong { color: var(--text-primary); }
</style>
