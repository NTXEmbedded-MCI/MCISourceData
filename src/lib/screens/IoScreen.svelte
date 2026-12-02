<!-- I/O Diagnostics (Factory): every signal live, for chasing a wiring fault. A command going out can be
     forced on or off for a test. A forced signal is marked, counts down, and goes back by itself;
     forcing is refused while a shutdown is latched.
     It also raises test alarms, one of each kind, to show how each is announced and how a soft fault
     becomes a hard fault; and it stands in for the reset switch on the panel. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import Badge from '../components/Badge.svelte'
  import { station } from '../data/station.svelte'
  import { instrumentValue, usedBy } from '../data/logic'
  import { clearTests, force, forceBlocked, panelReset, raiseTest, release, testActive, testAvailable, TEST_ALARMS } from '../data/actions'
  import { clock, countdown } from '../stores/clock.svelte'
  import { forces, FORCE_MINUTES } from '../stores/edits.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import type { Instrument } from '../data/types'

  const KIND = { reading: 'Reading in', contact: 'Contact in', command: 'Command out' }
  const QUALITY = { ok: 'OK', stale: 'Stale', lost: 'Lost' }
  let only = $state<'all' | 'command'>('all')
  const list = $derived(Object.values(station.instruments).filter((i) => only === 'all' || i.kind === 'command'))
  const refused = $derived(forceBlocked({ kind: 'command' } as Instrument))
  const ask = (i: Instrument, on: boolean) => prompt.confirm({ title: `Force ${i.name} ${on ? 'on' : 'off'}?`,
    text: `The output is driven ${on ? 'on' : 'off'} whatever the station wants, for ${FORCE_MINUTES} minutes or until you release it. Make sure the equipment is safe to operate.`, yes: `Force ${on ? 'On' : 'Off'}`, run: () => force(i, on) })
</script>

<div class="screen" id="screen-io">
  <div class="filters">
    <button type="button" class:on={only === 'all'} onclick={() => (only = 'all')}>All signals</button>
    <button type="button" class:on={only === 'command'} data-only="command" onclick={() => (only = 'command')}>Commands out</button>
    <span class="muted">{refused ?? `A forced signal goes back by itself after ${FORCE_MINUTES} min.`}</span>
  </div>
  <div class="card tests" id="testAlarms">
    <span class="what"><strong>Raise a test alarm</strong><span class="muted">Each behaves like the real thing. Press Soft Fault again for another failed try; at the limit it becomes the hard fault.</span></span>
    <span class="buttons">
      {#each TEST_ALARMS as t (t.id)}<button type="button" class="btn quiet" data-test={t.id} title={t.what} disabled={!testAvailable(t.id)} onclick={() => raiseTest(t.id)}>{t.label}</button>{/each}
      <button type="button" class="btn" id="panelReset" title="As if the reset switch on the panel was pressed" disabled={!station.alarms.some((a) => a.severity === 'fault' || a.severity === 'critical')} onclick={() => panelReset()}>Panel Reset Switch</button>
      <button type="button" class="btn danger" id="clearTests" disabled={!TEST_ALARMS.some((t) => testActive(t.id))} onclick={() => clearTests()}><Icon name="trash-2" size={16} /> Clear Tests</button>
    </span>
  </div>
  <div class="card rows" id="ioList">
    {#each list as i (i.id)}
      {@const f = forces.list[i.id]}
      <div class="row" data-signal={i.id}>
        <span class="id num">{i.id}</span>
        <span class="name"><strong>{i.name}</strong><span class="muted">{KIND[i.kind]} · {usedBy(station, i.id).join(', ') || 'Not used'}</span></span>
        <span class="val num">{instrumentValue(i)}</span>
        <span class="q">{#if f}<Badge word="Forced {countdown(f.until - clock.now)}" tone="warn" />{:else}<Badge word={QUALITY[i.quality]} tone={i.quality === 'ok' ? 'ok' : 'warn'} />{/if}</span>
        <span class="act">
          {#if i.kind === 'command'}
            {#if f}<button type="button" class="btn" data-act="release" onclick={() => release(i)}>Release</button>
            {:else}
              <button type="button" class="btn quiet" data-act="on" disabled={!!refused} onclick={() => ask(i, true)}>Force On</button>
              <button type="button" class="btn quiet" data-act="off" disabled={!!refused} onclick={() => ask(i, false)}>Force Off</button>
            {/if}
          {/if}
        </span>
      </div>
    {/each}
  </div>
</div>

<style>
  .filters { display: flex; align-items: center; gap: 6px; }
  .filters button { height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--border-input); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .filters button.on { background: var(--action); border-color: var(--action); color: #fff; }
  .filters .muted { margin-left: auto; font-size: 12px; }
  .tests { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px; }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .tests .what { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tests strong { font-weight: 600; }
  .tests .muted { font-size: 12px; }
  .tests .btn { min-height: 38px; padding: 0 14px; }
  .row { justify-content: flex-start; min-height: 50px; }
  .id { width: 30px; flex: none; color: var(--text-secondary); font-size: 12px; }
  .name { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .name strong { font-weight: 600; }
  .name .muted { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .val { width: 80px; flex: none; text-align: right; font-weight: 600; }
  .q { width: 112px; flex: none; display: flex; justify-content: flex-end; }
  .act { width: 196px; flex: none; display: flex; justify-content: flex-end; gap: 6px; }
  .act .btn { min-height: 36px; padding: 0 10px; font-size: 12px; }
</style>
