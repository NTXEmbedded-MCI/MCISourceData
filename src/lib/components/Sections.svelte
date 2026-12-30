<!-- Sections of label/value rows or small tables, as described in src/lib/data/settings.ts. Used by every
     Settings page and by the set-up shown on a Group, Class or Device page.
     With canEdit, a pencil sits beside each value that can be changed. Tapping it opens a list, a number
     pad or the keyboard, whichever suits the value. Nothing can be added or removed. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import type { Row, Section } from '../data/settings'
  import { logEdit, logSecret } from '../data/actions'
  import { edits } from '../stores/edits.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  let { sections, slug, canEdit = false }: { sections: Section[]; slug: string; canEdit?: boolean } = $props()

  const rowKey = (s: Section, label: string) => `${slug}|${s.title}|${label}`
  const cellKey = (s: Section, row: string[], column: string) => `${slug}|${s.title}|${row[0]}|${column}`
  // A value the station holds is shown as it is; one the screen keeps shows the latest change
  const rowValue = (s: Section, [label, value, meta]: Row) => (meta?.set ? value : edits.get(rowKey(s, label), value))
  const cellValue = (s: Section, row: string[], c: number) => (s.setCell ? row[c] : edits.get(cellKey(s, row, s.columns![c]), row[c]))

  /** Ask for a new value in the way that suits it, then hand it to `save` */
  function ask(title: string, now: string, save: (v: string) => unknown, options?: string[], number?: NonNullable<Row[2]>['number'], secret = false) {
    // A password starts empty and is recorded only as having changed, never as what it was or is
    if (secret) return prompt.text({ title, text: 'It is shown as you type and hidden once saved.', value: '', run: (v) => { save(v); logSecret(title) } })
    // A save that answers false was refused (it says why itself), so nothing is recorded
    const done = (v: string) => { if (v !== now && save(v) !== false) logEdit(title, now, v) }
    if (options) prompt.choose({ title, text: '', options, value: now, run: done })
    else if (number) prompt.number({ title, text: '', ...number, run: (n) => done(String(n)) })
    else prompt.text({ title, text: '', value: now, run: done })
  }
  function editRow(s: Section, row: Row) {
    const [label, , meta] = row
    ask(label, rowValue(s, row), (v) => (meta?.set ? meta.set(v) : edits.set(rowKey(s, label), v)), meta?.options, meta?.number, meta?.secret)
  }
  function editCell(s: Section, r: number, column: string) {
    const row = s.table![r], c = s.columns!.indexOf(column)
    ask(`${row[0]}: ${column}`, cellValue(s, row, c), (v) => (s.setCell ? s.setCell(r, column, v) : edits.set(cellKey(s, row, column), v)), s.choices?.[column])
  }
  /** A table row has one pencil; with more than one value to change, it asks which */
  function editTableRow(s: Section, r: number) {
    const cols = s.editable ?? []
    if (cols.length === 1) return editCell(s, r, cols[0])
    prompt.choose({ title: `Change ${cellValue(s, s.table![r], 0)}`, text: 'Which value?', options: cols, run: (column) => editCell(s, r, column) })
  }
</script>

{#each sections as s (s.title)}
  <section data-section={s.title}>
    <div class="label">{s.title}</div>
    {#if s.note}<p class="muted">{s.note}</p>{/if}
    {#if s.table}
      <div class="card table">
        <table>
          <thead><tr>{#each s.columns ?? [] as c}<th>{c}</th>{/each}{#if canEdit && s.editable}<th class="e"></th>{/if}</tr></thead>
          <tbody>
            {#each s.table as row, r}
              <tr>{#each row as _, c}<td>{cellValue(s, row, c)}</td>{/each}
                {#if canEdit && s.editable}<td class="e"><button type="button" class="pencil" aria-label="Change {row[0]}" onclick={() => editTableRow(s, r)}><Icon name="pencil" size={16} /></button></td>{/if}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <div class="card rows">
        {#each s.rows ?? [] as row (row[0])}
          {@const b = row[2]?.button}
          <div><span class="k">{row[0]}</span><span class="v">{rowValue(s, row)}</span>
            {#if b && session.can(b.needs)}<button type="button" class="btn rowbtn" id={b.id} disabled={b.disabled} onclick={() => (b.confirm ? prompt.confirm({ ...b.confirm, run: b.run }) : b.run())}>{b.label}</button>{/if}
            {#if canEdit}{#if row[2]?.live}<span class="gap"></span>{:else}<button type="button" class="pencil" aria-label="Change {row[0]}" onclick={() => editRow(s, row)}><Icon name="pencil" size={16} /></button>{/if}{/if}</div>
        {/each}
      </div>
    {/if}
  </section>
{/each}

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .table { overflow: hidden; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; color: var(--text-secondary); padding: 9px 14px; background: var(--bg-alt-row); }
  td { padding: 9px 14px; border-top: 1px solid var(--divider-soft); vertical-align: middle; }
  td:first-child { font-weight: 600; white-space: nowrap; }
  .e { width: 52px; padding: 2px 8px 2px 0; text-align: right; }
  .rows .v { flex: 1; }
  .rowbtn { min-height: 36px; flex: none; }
  .pencil, .gap { width: 40px; height: 36px; flex: none; }
  .pencil { display: inline-grid; place-items: center; border: 1px solid var(--action); border-radius: var(--radius-btn); background: var(--bg-surface); color: var(--action); cursor: pointer; }
</style>
