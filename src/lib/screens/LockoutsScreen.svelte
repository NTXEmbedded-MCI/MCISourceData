<!-- Lockouts: every lockout on the station in one list, those engaged first, and one lockout opened to
     change it. A lockout says when a Group may not run (or may only run limited) and releases by itself.
     Open to everyone to look at. Factory can add one to a Group, switch it on or off, open it to change
     it, or delete it. An opened lockout reads top to bottom like its sentence: When (a time range or an
     instrument, with its picker right under the choice), Timing, then Then (what it does). -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import Sections from '../components/Sections.svelte'
  import { station } from '../data/station.svelte'
  import { DAYS, LOCKOUT_MAX, LOCKOUT_SHUTDOWNS, LOCKOUT_SOURCES, SOURCE_WORDS, WINDOWS_MAX, type Group, type Lockout, type TimeWindow } from '../data/types'
  import type { Meta, Row, Section } from '../data/settings'
  import { addLockout, lockoutFull, logEdit, removeLockout, setLockoutEnabled } from '../data/actions'
  import { conditionChoices, conditionNow, detail, does, instrumentChoices, instrumentParts, sentence, setInstrument, stateOf, timeChoices, timeFromWords, watches } from '../data/lockouts'
  import { clockWords, ruling, windowWords } from '../data/logic'
  import { clock } from '../stores/clock.svelte'
  import { nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  const factory = $derived(session.can('Factory'))
  const list = $derived(station.groups.flatMap((g) => g.lockouts.map((l) => ({ g, l }))).sort((a, b) => Number(b.l.engaged) - Number(a.l.engaged)))
  const engaged = $derived(list.filter((x) => x.l.engaged).length)
  const room = $derived(station.groups.filter((g) => !lockoutFull(g)))
  let openKey = $state('')
  const open = $derived(list.find((x) => x.g.id + '|' + x.l.name === openKey))
  let screen: HTMLElement
  $effect(() => { openKey; screen?.scrollTo(0, 0) })

  // Add: which Group, its name, then what it watches. It starts switched off and opens showing the matching picker.
  const add = () => prompt.choose({ title: 'Group', text: '', options: room.map((g) => g.name), run: (name) => {
    const g = station.groups.find((x) => x.name === name)
    if (g) prompt.text({ title: 'Name', text: '', value: 'New Lockout', run: (v) =>
      prompt.choose({ title: 'Source', text: 'What does it watch? This can be changed later.', options: LOCKOUT_SOURCES.map((x) => SOURCE_WORDS[x]), run: (src) => {
        const l = addLockout(g, v, LOCKOUT_SOURCES.find((x) => SOURCE_WORDS[x] === src)); if (l) openKey = g.id + '|' + l.name } }) })
  } })
  const setSource = (l: Lockout, src: Lockout['source']) => { if (l.source !== src) { logEdit(`${l.name}: source`, SOURCE_WORDS[l.source], SOURCE_WORDS[src]); l.source = src } }
  const askDelete = (g: Group, l: Lockout) => prompt.confirm({ title: `Delete ${l.name}?`, text: (l.engaged ? `It is ${l.kind === 'disable' ? `holding ${g.name} off` : `limiting ${g.name}`} right now. Deleting it lets ${g.name} run freely. ` : `It is removed from ${g.name}. `) + 'It cannot be brought back. To keep its settings and stop it acting, switch it off instead.', yes: 'Delete', run: () => { removeLockout(g, l); openKey = '' } })

  const live: Meta = { live: true }
  const num = (value: number, unit: string, min: number, max: number, set: (n: number) => void): Meta => ({ number: { value, unit, min, max }, set: (v) => set(Number(v)) })
  const YESNO = ['Yes', 'No']
  const DOES: Record<string, Lockout['kind']> = { 'Hold the group off': 'disable', 'Limit how many pumps run': 'limit', 'Limit speed': 'speed', 'Override the setpoint': 'setpoint', 'Notify only': 'notify' }
  const doesWord = (l: Lockout) => Object.keys(DOES).find((k) => DOES[k] === l.kind)!
  /** One lockout's settings, as rows with a pencil each. Only the rows that apply to its source and action show. */
  function setup(g: Group, l: Lockout): Section[] {
    const pumps = g.classes.filter((c) => c.kind === 'pump').reduce((n, c) => n + c.devices.length, 0)
    return [
      { title: 'Lockout', rows: [
        ['Name', l.name, { set: (v) => { l.name = g.lockouts.some((x) => x !== l && x.name === v) ? `${v} 2` : v; openKey = g.id + '|' + l.name } }],
        ['Group', g.name, live],
      ] },
      { title: 'Timing', note: 'Delays stop it switching back and forth.', rows: [
        ['On delay', `${l.onDelay} s`, num(l.onDelay, 's', 0, 3600, (n) => (l.onDelay = n))],
        ['Off delay', `${l.offDelay} s`, num(l.offDelay, 's', 0, 3600, (n) => (l.offDelay = n))],
        ['Stays engaged at least', `${l.minMinutes} min`, num(l.minMinutes, 'min', 0, 1440, (n) => (l.minMinutes = n))],
      ] },
      { title: 'Then', rows: [
        ['While engaged', doesWord(l), { options: Object.keys(DOES), set: (v) => (l.kind = DOES[v]) }],
        ...(l.kind === 'limit' ? [['Pumps that may run', `${l.maxDevices}`, num(l.maxDevices, 'pumps', 0, Math.max(pumps, 1), (n) => (l.maxDevices = n))] as Row] : []),
        ...(l.kind === 'speed' ? [['Speed ceiling', `${l.maxSpeed} %`, num(l.maxSpeed, '%', 0, 100, (n) => (l.maxSpeed = n))] as Row] : []),
        ...(l.kind === 'setpoint' ? [['Setpoint while engaged', `${l.setpoint} ${g.goal?.unit ?? ''}`.trim(), num(l.setpoint, g.goal?.unit ?? '', 0, 10000, (n) => (l.setpoint = n))] as Row] : []),
        ...(l.kind === 'disable' ? [['Pumps stop by', l.shutdown, { options: [...LOCKOUT_SHUTDOWNS], set: (v: string) => (l.shutdown = v as Lockout['shutdown']) }] as Row] : []),
        ['Notify when it engages', l.notifyEngage ? 'Yes' : 'No', { options: YESNO, set: (v) => (l.notifyEngage = v === 'Yes') }],
        ['Notify when it releases', l.notifyRelease ? 'Yes' : 'No', { options: YESNO, set: (v) => (l.notifyRelease = v === 'Yes') }],
      ] },
    ]
  }

  // An instrument lockout: which instrument, the condition, the threshold and the deadband
  const pickInstrument = (l: Lockout) => prompt.choose({ title: 'Instrument', text: 'A command from SCADA is listed here as an instrument.', options: instrumentChoices(), value: instrumentParts(l).instrument, run: (v) => { logEdit(`${l.name}: instrument`, instrumentParts(l).instrument, v); setInstrument(l, v) } })
  const pickIs = (l: Lockout) => prompt.choose({ title: 'Condition', text: '', options: conditionChoices(l), value: l.is, run: (v) => { logEdit(`${l.name}: condition`, l.is, v); l.is = v as Lockout['is'] } })
  const unitOf = (l: Lockout) => station.instruments[l.instrument]?.unit ?? ''
  const pickThreshold = (l: Lockout) => prompt.number({ title: 'Threshold', text: '', unit: unitOf(l), value: l.threshold, min: 0, max: 10000, run: (n) => { logEdit(`${l.name}: threshold`, String(l.threshold), String(n)); l.threshold = n } })
  const pickDeadband = (l: Lockout) => prompt.number({ title: 'Deadband', text: 'How far back past the threshold the reading must go before it releases.', unit: unitOf(l), value: l.deadband, min: 0, max: 1000, run: (n) => { logEdit(`${l.name}: deadband`, String(l.deadband), String(n)); l.deadband = n } })

  // The weekly schedule: up to two windows a day, each a start time and a length
  const pickStart = (w: TimeWindow) => prompt.choose({ title: 'Start', text: '', options: timeChoices(), value: clockWords(w.start), run: (v) => { logEdit('Window start', clockWords(w.start), v); w.start = timeFromWords(v) } })
  const pickHours = (w: TimeWindow) => prompt.number({ title: 'Length', text: 'A window may run past midnight.', unit: 'h', value: w.hours, min: 0.5, max: 24, run: (n) => { logEdit('Window length', `${w.hours} h`, `${n} h`); w.hours = n } })
  const addWindow = (l: Lockout, d: number) => { if (l.schedule[d].length < WINDOWS_MAX) { l.schedule[d].push({ start: '08:00', hours: 1 }); logEdit(`${l.name}: ${DAYS[d]}`, 'no window', 'a new window') } }
  const dropWindow = (l: Lockout, d: number, k: number) => { l.schedule[d].splice(k, 1); logEdit(`${l.name}: ${DAYS[d]}`, 'a window', 'removed') }
  const sameAllWeek = (l: Lockout, d: number) => prompt.confirm({ title: `Use ${DAYS[d]}'s times every day?`, text: 'The other six days are replaced.', yes: 'Use Every Day', run: () => { l.schedule = DAYS.map(() => l.schedule[d].map((w) => ({ ...w }))); logEdit(`${l.name}: schedule`, 'different days', `${DAYS[d]}'s times every day`) } })
</script>

<div class="screen" id="screen-lockouts" bind:this={screen}>
  {#if open && factory}
    {@const { g, l } = open}
    {@const st = stateOf(l)}
    <div class="bar">
      <button type="button" class="btn quiet" id="allLockouts" onclick={() => (openKey = '')}><Icon name="chevron-left" size={16} /> All Lockouts</button>
      <span class="state"><Badge word={st.word} tone={st.tone} /><span class="muted">{g.name}</span></span>
      <button type="button" class="switch" class:on={l.enabled} role="switch" aria-checked={l.enabled} aria-label="Switch {l.name} on or off" onclick={() => setLockoutEnabled(g, l, !l.enabled)}><i></i><b>{l.enabled ? 'On' : 'Off'}</b></button>
    </div>
    <div class="card read" id="lockoutSentence"><p>{sentence(l, g)}</p></div>
    {@const parts = setup(g, l)}
    <Sections sections={parts.slice(0, 1)} slug="lockout-{g.id}-{l.name}" canEdit />

    <!-- When: what it watches, chosen here, with what to fill in for that choice directly underneath -->
    <section id="when">
      <div class="label">When</div>
      <div class="bar">
        <span class="seg" id="source">
          {#each LOCKOUT_SOURCES as src}<button type="button" class:on={l.source === src} data-source={src} onclick={() => setSource(l, src)}>{SOURCE_WORDS[src]}</button>{/each}
        </span>
        <span class="muted" id="conditionNow">Right now this is <b>{conditionNow(l, clock.now) ? 'true' : 'false'}</b>.</span>
      </div>
      {#if l.source === 'Schedule'}
        <div id="schedule">
        <div class="card days">
          {#each DAYS as day, d}
            <div class="day" data-day={day}>
              <strong>{day}</strong>
              <span class="windows">
                {#each l.schedule[d] as w, k}
                  <span class="win">
                    <button type="button" class="chip" data-part="start" onclick={() => pickStart(w)}>{clockWords(w.start)}</button>
                    <span class="muted">for</span>
                    <button type="button" class="chip" data-part="hours" onclick={() => pickHours(w)}>{w.hours} h</button>
                    <span class="muted until">until {windowWords(w).split(' – ')[1]}</span>
                    <button type="button" class="btn danger icon" data-act="removeWindow" aria-label="Remove this window" onclick={() => dropWindow(l, d, k)}><Icon name="trash-2" size={16} /></button>
                  </span>
                {:else}<span class="muted">Not locked out</span>{/each}
              </span>
              <button type="button" class="btn quiet small" data-act="addWindow" disabled={l.schedule[d].length >= WINDOWS_MAX} onclick={() => addWindow(l, d)}><Icon name="plus" size={16} /> Add</button>
              <button type="button" class="btn quiet small" data-act="everyDay" disabled={!l.schedule[d].length} onclick={() => sameAllWeek(l, d)}>Every Day</button>
            </div>
          {/each}
        </div>
        </div>
      {:else}
        {@const p = instrumentParts(l)}
        <div id="instrument">
        <div class="card pick">
          <div class="win">
            <button type="button" class="chip wide" data-part="instrument" onclick={() => pickInstrument(l)}>{p.instrument}</button>
            <button type="button" class="chip" data-part="is" onclick={() => pickIs(l)}>{p.is}</button>
            {#if p.numeric}<button type="button" class="chip" data-part="threshold" onclick={() => pickThreshold(l)}>{p.threshold}</button>{/if}
          </div>
          {#if p.numeric}<div class="win"><span class="muted">Releases once it is back past the threshold by</span><button type="button" class="chip" data-part="deadband" onclick={() => pickDeadband(l)}>{p.deadband}</button></div>{/if}
          <p class="muted">{detail(l)}. A command from SCADA is chosen here as an instrument.</p>
        </div>
        </div>
      {/if}
    </section>

    <Sections sections={parts.slice(1)} slug="lockout-{g.id}-{l.name}" canEdit />
    <div class="bar"><span class="gap"></span><button type="button" class="btn danger" id="deleteLockout" onclick={() => askDelete(g, l)}><Icon name="trash-2" size={16} /> Delete Lockout</button></div>
  {:else}
    <p class="muted" id="lockoutCount">{engaged ? `${engaged} of ${list.length} ${list.length === 1 ? 'lockout is' : 'lockouts are'} engaged.` : `None of the ${list.length} lockouts is engaged.`} A lockout releases by itself; nothing needs to be reset. When several are engaged on a group, the most restrictive wins.</p>
    <Notice needs="Factory" to="add, change or delete a lockout" built />
    <div class="card rows" id="lockoutList">
      {#each list as { g, l } (g.id + l.name)}
        {@const st = stateOf(l)}
        <div class="row" data-lockout={l.name}>
          <span class="what">
            <strong>{l.name}</strong>
            <span class="muted"><i style:background={g.color}></i>{g.name} · {watches(l)} · {sentence(l, g)}</span>
            <span class="muted when">{detail(l)}{l.engaged && ruling(g) !== l ? ' · a stricter lockout is in force' : ''}</span>
          </span>
          <Badge word={st.word} tone={st.tone} />
          {#if factory}<button type="button" class="switch" class:on={l.enabled} role="switch" aria-checked={l.enabled} aria-label="Switch {l.name} on or off" onclick={() => setLockoutEnabled(g, l, !l.enabled)}><i></i><b>{l.enabled ? 'On' : 'Off'}</b></button>{/if}
          <button type="button" class="btn quiet" data-act="group" onclick={() => nav.go(['home', g.id])}>View Group</button>
          {#if factory}
            <button type="button" class="btn" data-act="open" onclick={() => (openKey = g.id + '|' + l.name)}>Open</button>
            <button type="button" class="btn danger icon" data-act="delete" aria-label="Delete {l.name}" onclick={() => askDelete(g, l)}><Icon name="trash-2" size={16} /></button>
          {/if}
        </div>
      {:else}
        <div><span class="muted">No lockouts are set up on this station.</span></div>
      {/each}
    </div>
    {#if factory}
      <div class="bar" id="addLockoutBar">
        <button type="button" class="btn" id="addLockout" disabled={!room.length} onclick={add}><Icon name="plus" size={16} /> Add Lockout</button>
        <span class="muted" id="addLockoutWhy">{room.length ? `A new lockout starts switched off. Up to ${LOCKOUT_MAX} on each group.` : `Every group has its ${LOCKOUT_MAX} lockouts. Delete one to add another.`}</span>
      </div>
    {/if}
  {/if}
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .row { gap: 10px; }
  .what { flex: 1; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .what strong { font-weight: 600; font-size: 15px; }
  .what .muted { font-size: 12px; }
  .what i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
  .row .btn, .small { min-height: 40px; }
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
  .days { overflow: hidden; }
  .day { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-top: 1px solid var(--divider-soft); }
  .day:first-child { border-top: 0; }
  .day strong { width: 38px; font-weight: 600; }
  .windows { flex: 1; display: flex; flex-direction: column; gap: 6px; }
  .win { display: flex; align-items: center; gap: 8px; }
  .until { flex: 1; font-size: 12px; }
  #when { gap: 8px; }
  #conditionNow b { font-weight: 600; color: var(--text-primary); }
  .pick { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .pick p { font-size: 12px; }
  .chip.wide { flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; }
  .chip { min-height: 40px; padding: 0 12px; border: 1px solid var(--action); border-radius: var(--radius-btn); background: var(--bg-surface); color: var(--action); font-weight: 600; font-size: 14px; cursor: pointer; white-space: nowrap; }
</style>
