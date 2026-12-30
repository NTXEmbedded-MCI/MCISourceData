<!-- Start Up, for Factory: the checks, the signal proof, which Groups to put in Auto, and the record.
     Opened from the Home banner once every Group is complete, and from Settings › Utilities › Walk-Through. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte'
  import { station } from '../data/station.svelte'
  import { nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { guide } from './tour.svelte'
  import { build } from './containers.svelte'
  import { notes } from './ready'
  import { checking, checksFailed, failedOutputs, finish, judge, offer, readyToStart, recordRows, runChecks, shut, signalOf, skip, startup, switchOff, switchOn, toProof } from './commission.svelte'

  // Arriving on Home with everything complete: ask once, in the middle of the screen. A new sign-in is asked again.
  $effect(() => {
    if (!session.user) { startup.asked = false; return }
    if (session.can('Factory') && nav.route.length === 1 && nav.route[0] === 'home' && !build.on && readyToStart() && !startup.asked && !startup.open && !prompt.current && !session.asking && !guide.open) offer()
  })

  const MARK = { pass: 'check', fail: 'x', skip: 'circle', running: 'refresh-cw', waiting: 'circle' } as const
  const proof = $derived(startup.outputs[startup.at])
  const signal = $derived(proof && signalOf(proof))
  const warnings = $derived([...failedOutputs().map((n) => `${n} failed its test.`), ...notes()])
</script>

{#if startup.open}
  <div class="scrim" id="startUpPanel" role="dialog" aria-modal="true" aria-label="Start Up">
    <div class="card box">
      <div class="head"><h2>{startup.stage === 'done' ? 'Commissioned' : 'Start Up'}</h2><button type="button" class="x" aria-label="Close" onclick={shut}><Icon name="x" size={20} /></button></div>

      {#if startup.stage === 'checks'}
        <ul class="list" id="startChecks">
          {#each startup.checks as c (c.id)}
            <li class={c.state} data-check={c.id} data-state={c.state}><span class="mark"><Icon name={MARK[c.state]} size={16} /></span><span class="what">{c.label}</span><span class="detail">{c.state === 'running' ? 'Checking…' : c.detail}</span></li>
          {/each}
        </ul>
        {#if checksFailed() && !checking()}<p class="bad" id="startFailed">Put right what failed, then run the checks again.</p>{/if}
        <div class="foot">
          <button type="button" class="btn quiet" onclick={shut}>Close</button>
          {#if checksFailed() && !checking()}<button type="button" class="btn" id="startAgain" onclick={runChecks}>Run Again</button>
          {:else}<button type="button" class="btn" id="startNext" disabled={checking()} onclick={toProof}>Next</button>{/if}
        </div>

      {:else if startup.stage === 'proof' && signal}
        <p class="muted">Output {startup.at + 1} of {startup.outputs.length}. Someone must be at the equipment to see it run.</p>
        <div class="one" id="startProof">
          <strong id="proofName">{signal.name}</strong><span class="muted">{signal.terminal}</span>
          <span class="muted" id="proofSays">{proof.on ? 'It is ON. Switch it off when you have seen it run.' : proof.result === 'tested' ? 'Off again. Did it run?' : 'Off. Make sure nobody is working on it, then switch it on.'}</span>
          <span class="onoff"><button type="button" class:lit={proof.on} id="proofOn" disabled={proof.on} onclick={switchOn}>On</button><button type="button" class:lit={!proof.on} id="proofOff" disabled={!proof.on} onclick={switchOff}>Off</button></span>
        </div>
        <div class="foot three">
          <button type="button" class="btn quiet" id="proofSkipAll" onclick={() => skip(true)}>Skip All</button>
          <button type="button" class="btn quiet" id="proofSkip" onclick={() => skip()}>Skip</button>
          <button type="button" class="btn quiet fail" id="proofFail" disabled={proof.result !== 'tested' || proof.on} onclick={() => judge(false)}>Fail</button>
          <button type="button" class="btn" id="proofPass" disabled={proof.result !== 'tested' || proof.on} onclick={() => judge(true)}>Pass</button>
        </div>

      {:else if startup.stage === 'finish'}
        {#if warnings.length}
          <p class="title">Worth knowing</p>
          <ul class="list warn" id="startWarnings">{#each warnings as w}<li><span class="mark"><Icon name="triangle-alert" size={16} /></span><span class="what">{w}</span></li>{/each}</ul>
        {/if}
        <p class="title">Put in Auto now</p>
        <div class="groups" id="startGroups">
          {#each station.groups as g (g.id)}
            <button type="button" class:on={startup.auto[g.id]} data-group={g.id} aria-pressed={!!startup.auto[g.id]} onclick={() => (startup.auto[g.id] = !startup.auto[g.id])}><span>{g.name}</span><span class="muted">{startup.auto[g.id] ? 'Auto' : 'Stays in Off'}</span></button>
          {/each}
        </div>
        <div class="foot">
          <button type="button" class="btn quiet" onclick={shut}>Close</button>
          <button type="button" class="btn go" id="startFinish" onclick={finish}>Finish Start Up</button>
        </div>

      {:else if startup.record}
        <table class="facts" id="startRecord"><tbody>{#each recordRows(startup.record) as r}<tr><th>{r[0]}</th><td>{r[1]}</td></tr>{/each}</tbody></table>
        <p class="muted">Kept in Event History and in Settings › Utilities › Walk-Through.</p>
        <div class="foot"><span></span><button type="button" class="btn" id="startDone" onclick={shut}>Done</button></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .scrim { position: absolute; inset: 0; z-index: 40; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 560px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h2 { font-size: 18px; font-weight: 700; }
  .x { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; margin: -6px -8px -6px 0; }
  .list { list-style: none; margin: 0; padding: 0; }
  .list li { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 0; border-top: 1px solid var(--card-border); font-size: 16px; }
  .list li:first-child { border-top: 0; }
  .mark { width: 24px; height: 24px; flex: none; display: grid; place-items: center; border-radius: 50%; color: var(--text-secondary); }
  .pass .mark { background: var(--status-ok); color: #fff; }
  .fail .mark { background: var(--status-fault); color: #fff; }
  .warn .mark { color: var(--status-warn); }
  .what { flex: 1; min-width: 0; font-weight: 600; }
  .waiting .what { color: var(--text-secondary); font-weight: 400; }
  .detail { font-size: 14px; color: var(--text-secondary); text-align: right; }
  .fail .detail, .bad { color: var(--status-fault); }
  .bad { font-size: 13px; font-weight: 600; }
  .title { font-size: 12px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
  .one { display: flex; flex-direction: column; gap: 4px; padding: 14px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); }
  .one strong { font-size: 18px; }
  .groups { display: flex; flex-direction: column; gap: 6px; }
  .groups button { min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-weight: 600; cursor: pointer; text-align: left; }
  .groups button.on { border-color: var(--action); }
  .groups button.on .muted { color: var(--action); font-weight: 700; }
  .facts { width: 100%; border-collapse: collapse; font-size: 15px; }
  .box > .muted, .one .muted { font-size: 15px; }
  .facts th, .facts td { padding: 7px 0; border-top: 1px solid var(--card-border); text-align: left; font-weight: 400; }
  .facts td { text-align: right; font-weight: 600; }
  .foot { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
  .foot.three { grid-template-columns: 1fr 1fr 1fr 1fr; }
  /* On and Off: two large keys, the one that is true now filled in */
  .onoff { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
  .onoff button { min-height: 56px; border: 2px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-size: 18px; font-weight: 700; cursor: pointer; }
  .onoff button:disabled { cursor: default; opacity: 1; }
  .onoff #proofOn.lit { background: var(--status-ok); border-color: var(--status-ok); color: #fff; }
  .onoff #proofOff.lit { background: var(--text-secondary); border-color: var(--text-secondary); color: #fff; }
  .foot .btn { min-height: 44px; }
  .btn.go { background: #3B7A2A; border-color: #3B7A2A; }
  .fail.btn:not(:disabled) { color: var(--status-fault); border-color: var(--status-fault); }
</style>
