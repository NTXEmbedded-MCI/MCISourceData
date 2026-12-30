<!-- Station Safeties: every protection, what it guards, its limit next to the live reading, and how close
     it is to tripping. Tripped and bypassed safeties come first. An Operator can bypass one for a while. Factory can also switch
     one on or off, and open one to change its limit, delay, response and restarts. Up to four user-defined
     safeties can be added and deleted; the built-in ones cannot be deleted. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import Sections from '../components/Sections.svelte'
  import { faultSetup } from '../data/setup'
  import { station } from '../data/station.svelte'
  import { SAFETY_USER_MAX, type Safety } from '../data/types'
  import type { Meta, Row, Section } from '../data/settings'
  import { bypass, endBypass, BYPASS_MINUTES } from '../data/actions'
  import { addSafety, canAddSafety, limitWords, locked, readingOf, removeSafety, responsesFor, restartWords, setSafetyEnabled, setWatched, stateOf, userCount } from '../data/safeties'
  import { clock, countdown } from '../stores/clock.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  const ORDER = ['tripped', 'bypassed', 'suppressed', 'warning', 'clear', 'off']
  const factory = $derived(session.can('Factory'))
  const operator = $derived(session.can('Operator'))
  const list = $derived([...station.safeties].sort((a, b) => ORDER.indexOf(stateOf(a).key) - ORDER.indexOf(stateOf(b).key)))
  const askBypass = (s: Safety) => prompt.confirm({ title: `Bypass ${s.name}?`, text: `${s.level}: ${s.assignedTo}. For ${BYPASS_MINUTES} minutes this safety will not act (${s.action.toLowerCase()}). It goes back to watching by itself, and the bypass is recorded.`, yes: `Bypass for ${BYPASS_MINUTES} min`, run: () => bypass(s) })
  const key = (s: Safety) => s.name + '|' + s.assignedTo
  let openKey = $state('')
  const open = $derived(station.safeties.find((s) => key(s) === openKey))
  let screen: HTMLElement
  $effect(() => { openKey; screen?.scrollTo(0, 0) })

  const add = () => prompt.choose({ title: 'Group', text: '', options: station.groups.map((g) => g.name), run: (group) =>
    prompt.text({ title: 'Name', text: '', value: 'New Safety', run: (v) => { const s = addSafety(group, v); if (s) openKey = key(s) } }) })
  const askDelete = (s: Safety) => prompt.confirm({ title: `Delete ${s.name}?`, text: `It stops protecting ${s.assignedTo} and cannot be brought back. To keep its settings and stop it acting, switch it off instead.`, yes: 'Delete', run: () => { removeSafety(s); openKey = '' } })
  const askSwitch = (s: Safety) => (s.enabled
    ? prompt.confirm({ title: `Switch ${s.name} off?`, text: `${s.assignedTo} will run without this protection until it is switched on again. To ignore it only for a while, use Bypass.`, yes: 'Switch Off', run: () => setSafetyEnabled(s, false) })
    : setSafetyEnabled(s, true))

  const live: Meta = { live: true }
  const num = (value: number, unit: string, min: number, max: number, set: (n: number) => void): Meta => ({ number: { value, unit, min, max }, set: (v) => set(Number(v)) })
  /** One safety's settings. A built-in safety keeps its name and what it watches; only its numbers and response change. */
  function setup(s: Safety): Section[] {
    const readings = Object.values(station.instruments).filter((i) => i.kind !== 'command').map((i) => i.name)
    return [
      { title: 'Source', rows: [
        ['Name', s.name, s.userDefined ? { set: (v) => { s.name = station.safeties.some((x) => x !== s && x.name === v && x.assignedTo === s.assignedTo) ? `${v} 2` : v; openKey = key(s) } } : live],
        ['Protects', `${s.level}: ${s.assignedTo}`, live],
        ['Watches', s.watches, s.userDefined ? { options: readings, set: (v) => setWatched(s, v) } : live],
        ...(s.threshold !== undefined ? [
          ['Trips when the reading is', s.above ? 'Above the threshold' : 'Below the threshold', { options: ['Above the threshold', 'Below the threshold'], set: (v: string) => (s.above = v.startsWith('Above')) }],
          ['Threshold', `${s.threshold} ${s.unit ?? ''}`.trim(), num(s.threshold, s.unit ?? '', 0, 10000, (n) => (s.threshold = n))],
        ] as Row[] : [['Trips when', s.fixed ?? 'Not set', live] as Row]),
        ['Delay before it trips', `${s.delay} s`, num(s.delay, 's', 0, 3600, (n) => (s.delay = n))],
        ['Reading now', readingOf(s), live],
      ] },
      { title: 'Action', rows: [
        ['When it trips', s.action, { options: responsesFor(s), set: (v) => (s.action = v) }],
        ['Automatic restarts in an hour', s.maxRestarts ? `${s.maxRestarts}` : 'None: it latches at once', num(s.maxRestarts, 'an hour', 0, 10, (n) => (s.maxRestarts = n))],
        ...(s.maxRestarts ? [['Wait before each restart', `${s.restartDelay} s`, num(s.restartDelay, 's', 0, 3600, (n) => (s.restartDelay = n))] as Row] : []),
        ['May be bypassed for a while', s.allowBypass ? 'Yes' : 'No', locked(s) ? live : { options: ['Yes', 'No'], set: (v) => (s.allowBypass = v === 'Yes') }],
      ] },
    ]
  }
</script>

<div class="screen" id="screen-safeties" bind:this={screen}>
  {#if open && factory}
    {@const st = stateOf(open)}
    <div class="bar">
      <button type="button" class="btn quiet" id="allSafeties" onclick={() => (openKey = '')}><Icon name="chevron-left" size={16} /> All Safeties</button>
      <span class="state"><Badge word={st.word} tone={st.tone} /><span class="muted">{open.userDefined ? 'User-defined' : 'Built in'}</span></span>
      {#if locked(open)}<span class="muted" id="lockedWhy">Always on: it can never be switched off or bypassed.</span>
      {:else}<button type="button" class="switch" class:on={open.enabled} role="switch" aria-checked={open.enabled} aria-label="Switch {open.name} on or off" onclick={() => askSwitch(open)}><i></i><b>{open.enabled ? 'On' : 'Off'}</b></button>{/if}
    </div>
    <div class="card read" id="safetySentence"><p>Trips: {limitWords(open)}. Then: {open.action.toLowerCase()}. {restartWords(open)}.</p></div>
    <Sections sections={setup(open)} slug="safety-{key(open)}" canEdit />
    {#if open.userDefined}<div class="bar"><span class="gap"></span><button type="button" class="btn danger" id="deleteSafety" onclick={() => askDelete(open)}><Icon name="trash-2" size={16} /> Delete Safety</button></div>{/if}
  {:else}
    {#if operator && !factory}<p class="muted" id="safetyRole">You can bypass a safety for {BYPASS_MINUTES} minutes. Only Factory can change one.</p>{:else}<Notice needs="Operator" to="bypass a safety" built />{/if}
    <div class="card rows" id="safetyList">
      {#each list as s (key(s))}
        {@const st = stateOf(s)}
        <div class="row" data-safety={s.name}>
          <span class="what">
            <strong>{s.name}</strong>
            <span class="muted">{s.level}: {s.assignedTo} · {s.action}</span>
          </span>
          <span class="how">
            <span class="num"><b>{readingOf(s)}</b> <span class="muted">· trips: {limitWords(s)}</span></span>
            <span class="bar2" aria-hidden="true"><span class={st.tone} style:width="{Math.max(3, s.closeness)}%"></span></span>
          </span>
          <span class="b"><Badge word={s.enabled && s.state === 'bypassed' && s.bypassUntil ? `Bypassed ${countdown(s.bypassUntil - clock.now)}` : st.word} tone={st.tone} /></span>
          {#if operator}
            <span class="act">
              {#if s.state === 'bypassed'}<button type="button" class="btn" data-act="end" onclick={() => endBypass(s)}>End Bypass</button>
              {:else if s.allowBypass && s.enabled}<button type="button" class="btn quiet" data-act="bypass" onclick={() => askBypass(s)}>Bypass</button>
              {:else if !s.allowBypass}<span class="muted">Cannot be bypassed</span>{/if}
              {#if factory}<button type="button" class="btn" data-act="open" onclick={() => (openKey = key(s))}>Open</button>{/if}
            </span>
          {/if}
        </div>
      {/each}
    </div>
    {#if factory}
      <div class="bar" id="addSafetyBar">
        <button type="button" class="btn" id="addSafety" disabled={!canAddSafety()} onclick={add}><Icon name="plus" size={16} /> Add Safety</button>
        <span class="muted" id="addSafetyWhy">{canAddSafety() ? `${userCount()} of ${SAFETY_USER_MAX} user-defined safeties used. A new one starts switched off.` : `All ${SAFETY_USER_MAX} user-defined safeties are used. Delete one to add another.`}</span>
      </div>
    {/if}
    <div id="faultRules"><Sections sections={faultSetup()} slug="faults" canEdit={factory} /></div>
    <div id="remoteShutdown"><Sections sections={[{ title: 'Remote', note: 'Whether something outside the panel has told the station to stop.', rows: [['Commanded now', 'No', { live: true }], ['Last one', 'Oct 28, from the irrigation controller, for 14 min', { live: true }]] }]} slug="remote" /></div>
  {/if}
</div>

<style>
  .row { min-height: 56px; }
  .b { width: 128px; flex: none; display: flex; justify-content: flex-end; }
  .act { width: 186px; gap: 8px; align-items: center; flex: none; display: flex; justify-content: flex-end; font-size: 11px; text-align: right; }
  .act .btn { min-height: 36px; padding: 0 12px; font-size: 12px; }
  .what { display: flex; flex-direction: column; flex: 1; min-width: 0; }
  .what strong { font-weight: 600; }
  .what .muted { font-size: 12px; }
  .how { width: 196px; flex: none; display: flex; flex-direction: column; gap: 5px; font-size: 12px; }
  .how b { font-weight: 600; }
  .bar2 { height: 5px; border-radius: 3px; background: var(--divider); overflow: hidden; }
  .bar2 span { display: block; height: 100%; }
  .bar2 .ok { background: var(--status-ok); } .bar2 .warn { background: var(--status-warn); } .bar2 .fault { background: var(--status-fault); } .bar2 .standby { background: var(--status-standby); }
  .bar { display: flex; align-items: center; gap: 10px; }
  .gap { flex: 1; }
  .state { flex: 1; display: flex; align-items: center; gap: 8px; }
  .read { padding: 12px 14px; font-size: 14px; font-weight: 600; }
  .switch { flex: none; display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 4px; border: 0; background: transparent; cursor: pointer; font-size: 13px; }
  .switch i { width: 46px; height: 26px; border-radius: 13px; background: var(--status-standby); position: relative; }
  .switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; }
  .switch.on i { background: var(--status-ok); }
  .switch.on i::after { left: 23px; }
  .switch b { width: 24px; font-weight: 600; text-align: left; }
</style>
