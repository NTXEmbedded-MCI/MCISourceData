<!-- One Group as a card: what it is achieving against its goal, how close it is, the add-ons it has, and More Info in
     the group's own colour. Used on Home and on the Groups page. -->
<script lang="ts">
  import Badge from './Badge.svelte'
  import GoalBar from './GoalBar.svelte'
  import Icon from './Icon.svelte'
  import PumpIcon from './PumpIcon.svelte'
  import type { Group } from '../data/types'
  import { addOns, activeClass, allowedWindow, counts, fmt, goalSentence, groupStatus, say, shown, motionOf } from '../data/logic'
  import { nav } from '../stores/nav.svelte'
  import { tap } from '../tap'
  import { incomplete, setupMark, setupRunning } from '../wizard'

  let { group }: { group: Group } = $props()
  const status = $derived(groupStatus(group))
  const c = $derived(counts(group))
  const active = $derived(activeClass(group))
  const note = $derived(group.lineFill ? 'Temporary goal while the pipe fills' : status.word === 'Held Off' ? (allowedWindow(group) ?? 'A lockout is holding it off') : active ? `${active.name} is running` : group.flow ? `Flow ${say(group.flow.value, group.flow.unit)}` : (group.goal?.measure ?? ''))
  const extras = $derived(addOns(group))
  /** During the forced setup: this Group is finished, the one being set up, or still to come */
  const mark = $derived(setupMark(group))
</script>

<div class="card group" class:later={mark === 'later'} class:now={mark === 'now'} data-setup={mark} style:--btn-color={group.color} use:tap={() => nav.go(['home', group.id])}>
  <div class="head">
    <PumpIcon motion={motionOf(group, status.tone)} />
    <div class="meta"><strong>{group.name}</strong><span class="muted">{c.running} of {c.total} {c.total === 1 ? 'pump' : 'pumps'} running</span></div>
  </div>
  <div class="badges"><Badge word={status.word} tone={status.tone} /><Badge word={group.mode} />{#if mark === 'done'}<Badge word="Complete" tone="ok" />{:else if !setupRunning() && incomplete(group)}<Badge word="Incomplete" tone="warn" />{/if}</div>
  {#if group.goal}
    {@const a = shown(group.goal.actual, group.goal.unit, group.goal.decimals)}
    <div class="actual num">{fmt(a.n, a.decimals)}<small>{a.unit}</small></div>
    <div class="aim">Goal: {goalSentence(group)}</div>
    <GoalBar {group} />
    <div class="note muted">{note}</div>
  {:else}
    <!-- Its goal is simply to run. A schedule lockout says when it may. -->
    <div class="actual word">{c.running ? 'Running' : 'Off'}</div>
    <div class="aim">Goal: {goalSentence(group)}</div>
    <div class="note muted">{group.goalPending ? 'Chosen with Edit on its page' : allowedWindow(group) ?? 'Whenever it is allowed'}</div>
  {/if}
  {#if extras.length}
    <div class="addons">
      {#each extras as a (a.id)}<div><Icon name="check" size={14} /><span>{a.name}</span><b class={a.status.tone}>{a.status.word}</b></div>{/each}
    </div>
  {/if}
  <button type="button" class="btn wide more">More Info <Icon name="arrow-right" size={16} /></button>
</div>

<style>
  .group { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-top: 3px solid var(--btn-color); min-width: 0; }
  .group.later { opacity: .45; }
  .group.now { outline: 3px solid var(--action); outline-offset: -1px; }
  .head { display: flex; align-items: center; gap: 11px; }
  .meta { display: flex; flex-direction: column; min-width: 0; }
  .meta strong { font-size: 17px; font-weight: 600; line-height: 1.25; }
  .meta .muted { font-size: 12px; }
  .badges { display: flex; gap: 6px; flex-wrap: wrap; }
  .actual { font-size: 52px; font-weight: 800; letter-spacing: -2px; line-height: 1; margin-top: 8px; }
  .actual small { font-size: 15px; font-weight: 500; letter-spacing: 0; color: var(--text-secondary); margin-left: 6px; }
  .actual.word { font-size: 44px; letter-spacing: -1.5px; }
  .aim { font-size: 15px; font-weight: 600; }
  .note { font-size: 12px; line-height: 1.35; }
  .addons { display: flex; flex-direction: column; gap: 3px; padding-top: 8px; border-top: 1px solid var(--divider); font-size: 12px; }
  .addons > div { display: flex; align-items: center; gap: 6px; }
  .addons :global(svg) { color: var(--status-ok); }
  .addons span { flex: 1; font-weight: 600; }
  .addons b { font-weight: 700; font-size: 11px; letter-spacing: .5px; text-transform: uppercase; color: var(--text-secondary); }
  .addons b.ok { color: #3F7A2E; } .addons b.warn { color: #A16207; } .addons b.fault { color: var(--status-fault); } .addons b.ramp { color: var(--status-ramp); }
  .more { margin-top: auto; }
</style>
