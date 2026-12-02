<!-- Lockouts: every lockout on the station in one list, those holding a Group off first. A lockout says
     when a Group may not run (or may only run limited) and releases by itself. Open to everyone to look at;
     Factory can add one to a Group, change it, or delete it. The top bar's lockout reminder opens this page. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Notice from '../components/Notice.svelte'
  import { station } from '../data/station.svelte'
  import { LOCKOUT_MAX, type Group, type Lockout } from '../data/types'
  import { addLockout, lockoutFull, logEdit, LOCKOUT_DOES, removeLockout } from '../data/actions'
  import { nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  const factory = $derived(session.can('Factory'))
  const list = $derived(station.groups.flatMap((g) => g.lockouts.map((l) => ({ g, l }))).sort((a, b) => Number(b.l.engaged) - Number(a.l.engaged)))
  const holding = $derived(list.filter((x) => x.l.engaged).length)
  const room = $derived(station.groups.filter((g) => !lockoutFull(g)))

  // Add: which Group, then its name. It starts released; its other values are set with the pencil.
  const add = () => prompt.choose({ title: 'Add a lockout to which group?', text: '', options: room.map((g) => g.name), run: (name) => {
    const g = station.groups.find((x) => x.name === name)
    if (g) prompt.text({ title: `New lockout on ${g.name}: its name`, text: '', value: 'New Lockout', run: (v) => addLockout(g, v) })
  } })
  const askDelete = (g: Group, l: Lockout) => prompt.confirm({ title: `Delete ${l.name}?`, text: l.engaged ? `It is holding ${g.name} off right now. Deleting it lets ${g.name} run. It cannot be brought back.` : `It is removed from ${g.name} and cannot be brought back.`, yes: 'Delete', run: () => removeLockout(g, l) })

  const sources = () => ['Schedule', ...Object.values(station.instruments).filter((i) => i.kind !== 'command').map((i) => i.name)]
  const does = (l: Lockout) => Object.keys(LOCKOUT_DOES).find((k) => LOCKOUT_DOES[k].kind === l.kind) ?? 'Hold the group off'
  const save = (what: string, from: string, to: string, set: () => void) => { if (from !== to && to.trim()) { set(); logEdit(what, from, to) } }
  const FIELDS = ['Name', 'Watches', 'What it does', 'Details', 'When'] as const
  function edit(g: Group, l: Lockout) {
    prompt.choose({ title: `Change ${l.name}`, text: 'Which value?', options: [...FIELDS], run: (f) => {
      if (f === 'Name') prompt.text({ title: 'Name', text: '', value: l.name, run: (v) => save('Lockout name', l.name, v, () => (l.name = g.lockouts.some((x) => x !== l && x.name === v) ? `${v} 2` : v)) })
      else if (f === 'Watches') prompt.choose({ title: 'What does it watch?', text: '', options: sources(), value: l.source, run: (v) => save(`${l.name}: watches`, l.source, v, () => (l.source = v)) })
      else if (f === 'What it does') prompt.choose({ title: 'What does it do while engaged?', text: '', options: Object.keys(LOCKOUT_DOES), value: does(l), run: (v) => save(`${l.name}: what it does`, does(l), v, () => { l.kind = LOCKOUT_DOES[v].kind; l.action = LOCKOUT_DOES[v].action }) })
      else if (f === 'Details') prompt.text({ title: 'What it does, in words', text: '', value: l.action, run: (v) => save(`${l.name}: details`, l.action, v, () => (l.action = v)) })
      else prompt.text({ title: 'When', text: '', value: l.detail, run: (v) => save(`${l.name}: when`, l.detail, v, () => (l.detail = v)) })
    } })
  }
</script>

<div class="screen" id="screen-lockouts">
  <p class="muted" id="lockoutCount">{holding ? `${holding} of ${list.length} ${list.length === 1 ? 'lockout is' : 'lockouts are'} holding a group off or limiting it.` : `None of the ${list.length} lockouts is engaged.`} A lockout releases by itself; nothing needs to be reset.</p>
  <Notice needs="Factory" to="add, change or delete a lockout" built />
  <div class="card rows" id="lockoutList">
    {#each list as { g, l } (g.id + l.name)}
      <div class="row" data-lockout={l.name}>
        <span class="what">
          <strong>{l.name}</strong>
          <span class="muted"><i style:background={g.color}></i>{g.name} · {l.source} · {l.action}</span>
          <span class="muted when">{l.detail}</span>
        </span>
        <Badge word={l.engaged ? (l.kind === 'disable' ? 'Holding Off' : 'Engaged') : 'Allowing'} tone={l.engaged ? 'warn' : 'ok'} />
        <button type="button" class="btn quiet" data-act="group" onclick={() => nav.go(['home', g.id])}>View Group</button>
        {#if factory}
          <button type="button" class="pencil" aria-label="Change {l.name}" onclick={() => edit(g, l)}><Icon name="pencil" size={16} /></button>
          <button type="button" class="btn danger" data-act="delete" onclick={() => askDelete(g, l)}><Icon name="trash-2" size={16} /> Delete</button>
        {/if}
      </div>
    {:else}
      <div><span class="muted">No lockouts are set up on this station.</span></div>
    {/each}
  </div>
  {#if factory}
    <div class="bar">
      <button type="button" class="btn" id="addLockout" disabled={!room.length} onclick={add}><Icon name="plus" size={16} /> Add Lockout</button>
      <span class="muted" id="addLockoutWhy">{room.length ? `A new lockout starts released. Up to ${LOCKOUT_MAX} on each group.` : `Every group has its ${LOCKOUT_MAX} lockouts. Delete one to add another.`}</span>
    </div>
  {/if}
</div>

<style>
  .row { gap: 10px; }
  .what { flex: 1; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .what strong { font-weight: 600; font-size: 15px; }
  .what .muted { font-size: 12px; }
  .what i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
  .row .btn { min-height: 40px; }
  .pencil { width: 40px; height: 40px; flex: none; display: inline-grid; place-items: center; border: 1px solid var(--action); border-radius: var(--radius-btn); background: var(--bg-surface); color: var(--action); cursor: pointer; }
  .bar { display: flex; align-items: center; gap: 10px; }
</style>
