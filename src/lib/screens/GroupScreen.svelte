<!-- One Group in full: its goal and how close it is, its mode, then its Classes as numbered rows in
     order. When a Class is at maximum and the goal is still not met, the next one starts: it either
     replaces the one before (hand-off) or adds to it, as set per Class. Each row has one bar segment per Device.
     Line Fill, when the Group has it, is a temporary goal shown under the goal. Add-ons (Filters,
     Fertigation) each have their own section. With Edit (Factory), the Group's set-up shows at the top
     with a pencil beside each value. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Badge from '../components/Badge.svelte'
  import CardRow from '../components/CardRow.svelte'
  import Goal from '../components/Goal.svelte'
  import GoalBar from '../components/GoalBar.svelte'
  import Icon from '../components/Icon.svelte'
  import InstrumentList from '../components/InstrumentList.svelte'
  import Notice from '../components/Notice.svelte'
  import ClassRow from '../components/ClassRow.svelte'
  import FertNote from '../components/FertNote.svelte'
  import { detail as lockDetail, does, stateOf, watches } from '../data/lockouts'
  import { MODES, type Group, type GroupMode } from '../data/types'
  import { wizardNotice, resetGroupFlow, reprimeBlocked, reprimeNow, REPRIME_SECONDS, lineFillBlocked, setLineFill, setMode, setSetpoint, setpointLimits } from '../data/actions'
  import Sections from '../components/Sections.svelte'
  import { groupSetup } from '../data/setup'
  import { mayAct, nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { open as editsOpen } from '../stores/edits.svelte'
  import { session } from '../stores/session.svelte'
  import { changeGoal, goalChoices, addClass, addOn, addOnChoices, askDelete, missing, removeLineFill, setupHolds, setupMark, setupRunning, WIZARD } from '../wizard'
  import { activeClass, capacityNote, fmt, say, shown, toStored } from '../data/logic'

  let { group }: { group: Group } = $props()
  const fillBlocked = $derived(lineFillBlocked(group))
  const askFill = (on: boolean) => prompt.confirm({ title: on ? `Start Line Fill on ${group.name}?` : 'End Line Fill?', text: on ? 'One pump fills the empty pipe gently. This replaces the normal goal. Stay at the station until the fill is done, then end it: the group stays in Line Fill until someone does.' : 'The group goes back to its normal goal.', yes: on ? 'Start Line Fill' : 'End Line Fill', run: () => setLineFill(group, on) })
  const askFlowReset = () => prompt.confirm({ title: `Reset ${group.name} flow total?`, text: `The resettable total goes from ${fmt(group.flowTotals!.resettable)} gal to 0 and cannot be brought back. The lifetime total is not changed. The reset is recorded with your name.`, yes: 'Reset to 0', run: () => resetGroupFlow(group) })
  const held = $derived(setupHolds(group))
  const lacks = $derived(missing(group))
  /** A button beside something missing does the thing itself where it can: the goal's pick-list, Add Class, a signal's set-up */
  function fix(m: { route: string[]; fix: string; signal?: string }) {
    nav.go(m.route); nav.editing = true
    if (m.fix === 'Choose Goal') prompt.choose({ title: 'Goal', text: `What does ${group.name} do?`, options: goalChoices(group).filter((o) => o !== 'Not chosen'), run: (v) => { changeGoal(group, v) } })
    else if (m.fix === 'Add Class') addClass(group)
    else if (m.signal) editsOpen.signal = m.signal
  }
  const capacity = $derived(capacityNote(group))
  const cantReprime = $derived(group.reprime ? reprimeBlocked(group) : null)
  const askReprime = () => prompt.confirm({ title: 'Run a re-prime now?', text: `The vacuum pump runs for ${REPRIME_SECONDS} s, then stops. The group carries on as before.`, yes: 'Run Re-Prime', run: () => reprimeNow(group) })
  // The pump classes hand over to each other in order to meet the goal; the rest are add-ons
  const called = $derived(group.classes.filter((c) => c.kind === 'pump'))
  const filters = $derived(group.classes.filter((c) => c.kind === 'filter'))
  const extras = $derived(group.classes.filter((c) => c.kind !== 'pump' && c.kind !== 'filter'))
  const toggle = (id: string) => (open = open === id ? null : id)

  const MODE_MEANS: Record<GroupMode, string> = {
    Off: 'Its pumps stop and nothing starts until the mode is changed again.',
    Auto: 'The station starts and stops its pumps to meet the goal.',
    Manual: 'The station stops deciding. Pumps stay as they are until someone starts or stops them by hand.',
    Shutdown: '',
  }
  const askMode = (m: GroupMode) => prompt.confirm({ title: `Put ${group.name} in ${m}?`, text: MODE_MEANS[m], yes: `Change to ${m}`, run: () => setMode(group, m) })
  // The keypad works in the units being shown; what is saved is in the units the station stores
  function askSetpoint() {
    const g = group.goal
    if (!g) return
    const lim = setpointLimits(group), now = shown(g.target, g.unit), round = (n: number) => Math.round(n * 100) / 100
    prompt.number({ title: `${group.name} setpoint`, text: `The ${g.measure.toLowerCase()} this group holds.`, unit: now.unit, value: round(now.n),
      min: round(shown(lim.min, g.unit).n), max: round(shown(lim.max, g.unit).n), run: (n) => setSetpoint(group, toStored(n, g.unit)) })
  }
  // One Class open at a time, starting with the one doing the work
  let open = $state<string | null>(untrack(() => activeClass(group)?.id ?? null))
</script>

<div class="screen" id="screen-group">
  <div class="card top">
    <Goal {group} large />
    <GoalBar {group} />
    {#if capacity}<p class="capacity" id="capacity"><Icon name="triangle-alert" size={16} /> {capacity}</p>{/if}
    <div class="facts">
      <div><span class="label">Mode</span><strong id="groupMode">{group.mode}</strong></div>
      {#if group.goal?.adjusted !== undefined}
        <div><span class="label">Setpoint in force</span><strong>{say(group.goal.adjusted, group.goal.unit, 0, { trim: true })}</strong><span class="muted">{group.goal.adjustedWhy}</span></div>
      {/if}
      {#if group.goal}<div><span class="label">Band</span><strong>± {say(group.goal.band, group.goal.unit, 0, { gap: true, trim: true })}</strong></div>{/if}
      {#if group.flow}<div><span class="label">Flow</span><strong class="num">{say(group.flow.value, group.flow.unit)}</strong></div>{/if}
    </div>
    {#if mayAct('Operator')}
      <div class="controls" id="groupControls">
        <span class="label">Mode</span>
        <span class="modes">{#each MODES as m}<button type="button" class:on={group.mode === m} disabled={group.mode === m || (m !== 'Off' && !!held)} data-mode={m} onclick={() => askMode(m)}>{m}</button>{/each}</span>
        {#if held}<span class="muted" id="setupHold">{missing(group).length ? 'Stays in Off while incomplete.' : 'Stays in Off until Start Up is run.'}</span>{/if}
        {#if group.goal}<button type="button" class="btn quiet" id="changeSetpoint" onclick={askSetpoint}>Change Setpoint</button>{/if}
        {#if group.reprime}<button type="button" class="btn" id="reprimeNow" disabled={!!cantReprime} onclick={askReprime}>Run Re-Prime Now</button>{#if cantReprime}<span class="muted" id="reprimeWhy">{cantReprime}</span>{/if}{/if}
      </div>
    {/if}
    <Notice needs="Operator" to={group.goal ? 'change the mode or setpoint' : 'change the mode'} built />
  </div>

  <!-- What this Group still needs before it can run, each with the way to where it is put right -->
  {#if lacks.length && !setupRunning()}
    <div class="card lacks" id="incomplete">
      <div class="lhead"><Badge word="Incomplete" tone="warn" /><span class="muted">It stays in Off until nothing here is missing.</span></div>
      {#each lacks as m}
        <div class="lack"><span><Icon name="triangle-alert" size={15} /> {m.text}</span>
          {#if session.can('Factory')}<button type="button" class="btn quiet small" data-fix={m.fix} onclick={() => fix(m)}>{m.route.length > 2 ? 'Go There' : m.fix}</button>{/if}</div>
      {/each}
    </div>
  {/if}
  {#if session.user?.role === 'Factory' && !nav.editing && !setupRunning()}<p class="muted preview" id="previewHint"><Icon name="pencil" size={14} /> This is what the customer sees. Tap Edit to show the controls and set-up.</p>{/if}
  {#if nav.editing}<div class="setup" id="setup"><Sections sections={groupSetup(group)} slug="group-{group.id}" canEdit /></div>{/if}

  <!-- A temporary goal is for the people who run the station: hidden from someone signed out -->
  {#if group.lineFillSetup && session.user}
    <section id="lineFill">
      <div class="label">Line Fill</div>
      <div class="card fill">
        <div class="fillhead"><span><strong>{group.lineFill ? 'Filling the line' : 'Line Fill'}</strong><span class="muted">Fills an empty pipe gently with one pump. While it runs, it replaces the goal above.</span></span>
          <Badge word={group.lineFill ? 'Filling' : 'Not Running'} tone={group.lineFill ? 'warn' : 'standby'} />
          {#if mayAct('Operator')}
            {#if group.lineFill}<button type="button" class="btn" id="lineFillEnd" onclick={() => askFill(false)}>End Line Fill</button>
            {:else}<button type="button" class="btn quiet" id="lineFillStart" disabled={!!fillBlocked} onclick={() => askFill(true)}>Start Line Fill</button>{/if}
          {/if}
        </div>
        {#if mayAct('Operator') && !group.lineFill && fillBlocked}<p class="muted" id="lineFillWhy">{fillBlocked}</p>{/if}
        {#if nav.editing && WIZARD && !group.lineFill}<div class="addbar"><button type="button" class="btn danger end" id="removeLineFill" onclick={() => removeLineFill(group)}><Icon name="trash-2" size={16} /> Remove Line Fill</button></div>{/if}
        <div class="grid">{#each group.lineFillSetup as [k, v] (k)}<div><span class="label">{k}</span><strong>{v}</strong></div>{/each}</div>
      </div>
    </section>
  {/if}

  {#if !group.classes.length}<p class="muted" id="noClasses">This group has no classes yet.</p>{/if}
  {#if called.length || session.can('Factory')}
    <section id="classRows">
      <div class="label">{called.length > 1 ? 'Classes' : 'Class'}</div>
      <!-- Classes stand in a row of cards, three showing, like the Groups on Home and the Devices of a Class: tap one to open it, swipe for more -->
      <CardRow id="classCards" name="class" word="Classes" total={called.length} extra={session.can('Factory') ? 1 : 0}>{#each called as c, i (c.id)}<ClassRow {group} cls={c} n={called.length > 1 ? i + 1 : 0} card mark={setupMark(group, c)} open={false} ontoggle={() => {}} />{/each}
        <!-- For Factory, the place the next Class goes: a dashed card beside the others, as Add Group is on Home -->
        {#if session.can('Factory') && !setupRunning()}<button type="button" class="addcard" id="addClass" onclick={() => (WIZARD ? addClass(group) : prompt.confirm(wizardNotice('class')))}><Icon name="plus" size={22} /><strong>Add Class</strong><span class="muted">{WIZARD ? 'A collection of like devices' : 'Opens the setup wizard'}</span></button>{/if}</CardRow>
    </section>
  {/if}

  <!-- Filters look like Classes: numbered rows, since a station can have several (a PM Filter, a Jockey Filter) -->
  {#if filters.length}
    <section id="filterRows">
      <div class="label">Filters</div>
      {#each filters as c, i (c.id)}<ClassRow {group} cls={c} n={i + 1} details open={open === c.id} ontoggle={() => toggle(c.id)} />{/each}
    </section>
  {/if}
  <!-- Other add-ons: only the ones this Group has, each in its own section with its own figures -->
  {#each extras as c (c.id)}
    <section class="addon" data-addon={c.id}>
      <div class="label">{c.name}</div>
      <ClassRow {group} cls={c} details open={open === c.id} ontoggle={() => toggle(c.id)} />
      {#if c.kind === 'fertigation'}<FertNote cls={c} />{/if}
    </section>
  {/each}
  {#if nav.editing}
    <!-- Add-ons the Group does not have yet, each an empty place to tap. One it has shows as its own section above. -->
    {#if WIZARD}
      <section id="addOns">
        <div class="label">Add-Ons</div>
        <div class="slots">
          {#each addOnChoices(group) as a (a.id)}
            <button type="button" class="slot" data-addon={a.id} disabled={!!a.why} onclick={() => addOn(group, a.id)}><span class="top"><Icon name="plus" size={18} /><strong>{a.label}</strong></span><span class="muted">{a.why ?? a.blurb}</span></button>
          {:else}
            <p class="muted" id="allAddOns">This group has every add-on: filters, fertigation and Line Fill.</p>
          {/each}
        </div>
      </section>
    {/if}
  {/if}
  {#if group.flowTotals}
    {@const f = group.flowTotals}
    <section id="flowTotals">
      <div class="label">Flow</div>
      <div class="card fill">
        <div class="grid">
          <div><span class="label">Resettable total</span><strong class="num" id="flowResettable">{fmt(f.resettable)} gal</strong><span class="muted">Since {f.since} · {f.by}</span></div>
          <div><span class="label">Lifetime total</span><strong class="num">{fmt(f.total)} gal</strong><span class="muted">Never reset</span></div>
          <div><span class="label">Hours</span><strong class="num">{fmt(f.hours)} h</strong><span class="muted">With flow</span></div>
          {#if mayAct('Factory')}<div class="end"><button type="button" class="btn danger" id="flowReset" disabled={f.resettable === 0} onclick={askFlowReset}>Reset Total</button></div>{/if}
        </div>
      </div>
    </section>
  {/if}
  <section>
    <div class="label">Lockouts</div>
    <div class="card rows" id="lockouts">
      {#each group.lockouts as l}
        {@const st = stateOf(l)}
        <div>
          <span><strong>{l.name}</strong> <span class="muted">· {watches(l)} · {does(l, group)}</span></span>
          <span class="state"><span class="muted">{lockDetail(l)}</span><Badge word={st.word} tone={st.tone} /></span>
        </div>
      {:else}
        <div><span class="muted">None set up.</span></div>
      {/each}
    </div>
  </section>

  <InstrumentList ids={group.instruments} keep={group.goal ? [group.goal.instrument] : []} owner={group.name} empty="This group reads no instruments of its own. Its classes do." />
  {#if nav.editing && WIZARD && !setupRunning()}<div class="addbar"><button type="button" class="btn danger end" id="deleteGroup" onclick={() => askDelete(group)}><Icon name="trash-2" size={16} /> Delete Group</button></div>{/if}
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .top { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .capacity { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: var(--radius-btn); background: var(--badge-warn-bg); color: #A16207; font-weight: 600; }
  .facts { display: flex; gap: 28px; padding-top: 12px; border-top: 1px solid var(--divider); }
  .facts > div { display: flex; flex-direction: column; gap: 1px; }
  .facts strong { font-size: 15px; font-weight: 600; }
  .facts .label { font-size: 10px; }

  .controls { display: flex; align-items: center; gap: 12px; padding-top: 12px; border-top: 1px solid var(--divider); }
  .controls .btn { min-height: 40px; margin-left: auto; }
  .modes { display: flex; border: 1px solid var(--action); border-radius: var(--radius-btn); overflow: hidden; }
  .modes button { min-width: 76px; height: 40px; border: 0; border-left: 1px solid var(--action); background: var(--bg-surface); color: var(--action); font-weight: 600; cursor: pointer; }
  .modes button:first-child { border-left: 0; }
  .modes button.on { background: var(--action); color: #fff; cursor: default; }
  .setup { display: flex; flex-direction: column; gap: 12px; padding: 12px; border: 2px dashed var(--action); border-radius: var(--radius-card); }
  .fillhead .btn { min-height: 38px; }
  .fillhead > span:first-child { flex: 1; }
  .fill { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .fillhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .fillhead > span:first-child { display: flex; flex-direction: column; }
  .fillhead strong { font-size: 14px; font-weight: 600; }
  .fillhead .muted { font-size: 12px; }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 16px; padding-top: 10px; border-top: 1px solid var(--divider); }
  .grid > div { display: flex; flex-direction: column; gap: 1px; }
  .grid .label { font-size: 10px; }
  .grid strong { font-weight: 600; }
  #flowTotals .grid { padding-top: 0; border-top: 0; align-items: center; }
  .grid .muted { font-size: 12px; }
  .grid .end { align-items: flex-end; }
  .lacks { padding: 10px 14px; display: flex; flex-direction: column; gap: 6px; border-left: 4px solid var(--status-warn); }
  .lhead { display: flex; align-items: center; gap: 10px; }
  .lhead .muted { font-size: 12px; }
  .addcard { min-height: 132px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border: 2px dashed var(--action); border-radius: var(--radius-card); background: transparent; color: var(--action); cursor: pointer; }
  .addcard strong { font-size: 16px; font-weight: 600; }
  .addcard .muted { font-size: 12px; }
  .lack { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 36px; font-size: 15px; }
  .lack > span { display: inline-flex; align-items: center; gap: 7px; }
  .small { min-height: 36px; padding: 0 12px; font-size: 12px; }
  .slots { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .slot { display: flex; flex-direction: column; gap: 3px; min-height: 64px; padding: 10px 12px; text-align: left; border: 2px dashed var(--action); border-radius: var(--radius-card); background: transparent; color: var(--action); cursor: pointer; }
  .slot .top { display: flex; align-items: center; gap: 6px; }
  .slot strong { font-size: 14px; font-weight: 600; }
  .slot .muted { font-size: 12px; }
  .slot:disabled { border-color: var(--border-input); color: var(--text-disabled); cursor: default; }
  @container content (max-width: 499px) { .slots { grid-template-columns: minmax(0, 1fr); } }
  .state { display: flex; align-items: center; gap: 10px; }
  .rows strong { font-weight: 600; }
</style>
