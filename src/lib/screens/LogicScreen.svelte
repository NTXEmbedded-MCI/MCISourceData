<!-- Logic Blocks (Factory): the list of blocks, and one block opened to change it. Digital logic: a block
     is a single IF with a single output, and there is no ELSE. Blocks that drive the same output stack:
     they are checked in the order listed and the first true one decides, which is how "else if" is built.
     The list: each block with its switch, whether it is true right now, how its output stands, and its
     sentence; Add, Open, Move and Delete. An opened block: its settings, its inputs as rows of three
     buttons (input, condition, value), what it does, and the same sentence. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Icon from '../components/Icon.svelte'
  import Sections from '../components/Sections.svelte'
  import { station } from '../data/station.svelte'
  import { INPUT_MAX, LOGIC_MAX, type LogicBlock, type LogicInput } from '../data/types'
  import { addBlock, addInput, blockSetup, canAdd, conditionChoices, inputChoices, inputParts, moveBlock, outputSays, removeBlock, removeInput, sentence, setEnabled, setInput, stack, stackSays, thenWords, truth, valueUnit } from '../data/blocks'
  import { logEdit } from '../data/actions'
  import { prompt } from '../stores/prompt.svelte'

  let openId = $state('')
  let screen: HTMLElement
  // Opening or closing a block starts at the top of the page
  $effect(() => { openId; screen?.scrollTo(0, 0) })
  const open = $derived(station.logic.find((b) => b.id === openId))
  const askDelete = (b: LogicBlock) => prompt.confirm({ title: `Delete ${b.name}?`, text: 'Its logic is removed and cannot be brought back. To keep the logic and stop it acting, switch the block off instead.', yes: 'Delete', run: () => { removeBlock(b); openId = '' } })
  const add = () => { const b = addBlock(); if (b) openId = b.id }

  const pickInput = (b: LogicBlock, i: LogicInput) => prompt.choose({ title: 'Input', text: '', options: inputChoices(), value: inputParts(i).input, run: (v) => setInput(b, i, v) })
  const pickIs = (i: LogicInput) => prompt.choose({ title: 'Condition', text: '', options: conditionChoices(i), value: i.is, run: (v) => { logEdit('Condition', i.is, v); i.is = v as LogicInput['is'] } })
  const pickValue = (i: LogicInput) => prompt.number({ title: 'Value', text: '', unit: valueUnit(i), value: i.value, min: 0, max: 10000, run: (n) => { logEdit('Value', String(i.value), String(n)); i.value = n } })
  const setRule = (b: LogicBlock, rule: LogicBlock['rule']) => { if (b.rule !== rule) { logEdit('Inputs combined', `${b.rule} of these`, `${rule} of these`); b.rule = rule } }
  const setAction = (b: LogicBlock, action: LogicBlock['action']) => { if (b.action !== action) { logEdit('Then', b.action, action); b.action = action } }
</script>

<div class="screen" id="screen-logic" bind:this={screen}>
  {#if open}
    {@const t = truth(open)}
    <div class="bar">
      <button type="button" class="btn quiet" id="allBlocks" onclick={() => (openId = '')}><Icon name="chevron-left" size={16} /> All Logic Blocks</button>
      <span class="state"><Badge word={t.true ? 'True' : 'False'} tone={t.tone} /><span class="muted">{t.why}</span></span>
      <button type="button" class="switch" class:on={open.enabled} role="switch" aria-checked={open.enabled} aria-label="Switch {open.name} on or off" onclick={() => setEnabled(open, !open.enabled)}><i></i><b>{open.enabled ? 'On' : 'Off'}</b></button>
    </div>
    <div class="card read" id="readBack"><p>{sentence(open)}</p><p class="muted" id="outputNow">{outputSays(open)}</p></div>
    <Sections sections={blockSetup(open)} slug="logic-{open.id}" canEdit />

    <section id="inputs">
      <div class="label">If</div>
      <div class="card branch" class:hit={t.true}>
        <div class="bhead">
          <span class="seg" data-part="rule">
            <button type="button" class:on={open.rule === 'ALL'} onclick={() => setRule(open, 'ALL')}>ALL of these</button>
            <button type="button" class:on={open.rule === 'ANY'} onclick={() => setRule(open, 'ANY')}>ANY of these</button>
          </span>
          {#if t.true}<span class="now">True now</span>{/if}
        </div>
        <div class="rules">
          {#each open.inputs as i, k}
            {@const p = inputParts(i)}
            {#if k}<div class="join">{open.rule === 'ALL' ? 'and' : 'or'}</div>{/if}
            <div class="input">
              <button type="button" class="chip wide" data-part="input" onclick={() => pickInput(open, i)}>{p.input}</button>
              <button type="button" class="chip" data-part="is" onclick={() => pickIs(i)}>{p.is}</button>
              {#if p.value}<button type="button" class="chip num" data-part="value" onclick={() => pickValue(i)}>{p.value}</button>{/if}
              {#if open.inputs.length > 1}<button type="button" class="btn danger icon" data-act="removeInput" aria-label="Remove this input" onclick={() => removeInput(open, k)}><Icon name="trash-2" size={16} /></button>{/if}
            </div>
          {/each}
          <div class="add">
            <button type="button" class="btn quiet small" data-act="addInput" disabled={open.inputs.length >= INPUT_MAX} onclick={() => addInput(open)}><Icon name="plus" size={16} /> Add Input</button>
            <span class="muted">{open.inputs.length} of {INPUT_MAX} inputs</span>
          </div>
        </div>
        <div class="then">
          <span class="tag">Then</span><span class="what">{thenWords(open)}</span>
          <span class="seg" data-part="action">
            <button type="button" class:on={open.action === 'Turn on'} onclick={() => setAction(open, 'Turn on')}>On</button>
            <button type="button" class:on={open.action === 'Turn off'} onclick={() => setAction(open, 'Turn off')}>Off</button>
          </span>
        </div>
      </div>
    </section>

    {#if stack(open).length > 1}
      <section id="stack">
        <div class="label">Stack</div>
        <div class="card read">
          {#each stack(open) as b, n}<p class:me={b.id === open.id}>{n + 1}. {sentence(b)}</p>{/each}
          <p class="muted">Checked in this order. The first one that is true decides. When none is true the output is off.</p>
        </div>
      </section>
    {/if}
    <div class="bar"><span class="gap"></span><button type="button" class="btn danger" id="deleteBlock" onclick={() => askDelete(open)}><Icon name="trash-2" size={16} /> Delete Block</button></div>
  {:else}
    <p class="muted" id="logicCount">{station.logic.length} of {LOGIC_MAX} logic blocks used. The controller's memory allows {LOGIC_MAX}. Each block is one IF with one output. Blocks on the same output stack, and the first true one in the list decides.</p>
    {#each station.logic as b, n (b.id)}
      {@const t = truth(b)}
      <div class="card block" data-block={b.id}>
        <div class="head">
          <span class="n">{n + 1}</span>
          <span class="meta"><strong>{b.name}</strong><span class="muted">{b.output ? `Drives ${thenWords(b).replace('turn ', '')}` : 'Result only, for a safety or a lockout to read'} · {b.hoa}</span></span>
          <Badge word={t.true ? 'True' : 'False'} tone={t.tone} />
          <button type="button" class="switch" class:on={b.enabled} role="switch" aria-checked={b.enabled} aria-label="Switch {b.name} on or off" onclick={() => setEnabled(b, !b.enabled)}><i></i><b>{b.enabled ? 'On' : 'Off'}</b></button>
        </div>
        <div class="read"><p>{sentence(b)}</p>{#if stackSays(b)}<p class="muted stacked">{stackSays(b)}</p>{/if}</div>
        <div class="foot">
          <button type="button" class="btn" data-act="open" onclick={() => (openId = b.id)}>Open</button>
          <button type="button" class="btn quiet" data-act="up" disabled={n === 0} onclick={() => moveBlock(b, -1)}>Move Up</button>
          <button type="button" class="btn quiet" data-act="down" disabled={n === station.logic.length - 1} onclick={() => moveBlock(b, 1)}>Move Down</button>
          <span class="muted why">{outputSays(b)}</span>
          <button type="button" class="btn danger" data-act="delete" onclick={() => askDelete(b)}><Icon name="trash-2" size={16} /> Delete</button>
        </div>
      </div>
    {/each}
    <div class="bar">
      <button type="button" class="btn" id="addBlock" disabled={!canAdd()} onclick={add}><Icon name="plus" size={16} /> Add Logic Block</button>
      <span class="muted" id="addWhy">{canAdd() ? `${LOGIC_MAX - station.logic.length} more can be added.` : `All ${LOGIC_MAX} are used. Delete one to add another.`}</span>
    </div>
  {/if}
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .bar, .head, .foot, .input { display: flex; align-items: center; gap: 10px; }
  .gap { flex: 1; }
  .state { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; }
  .block { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .n { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--action); color: #fff; font-weight: 700; }
  .meta { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .meta strong { font-size: 16px; font-weight: 600; }
  .meta .muted { font-size: 12px; }
  .read { display: flex; flex-direction: column; gap: 3px; font-size: 13px; line-height: 1.4; }
  .block .read { padding: 8px 10px; background: var(--bg-alt-row); border-radius: var(--radius-btn); }
  .card.read { padding: 12px 14px; }
  .me { font-weight: 600; }
  .stacked { font-size: 12px; }
  .why { flex: 1; text-align: right; font-size: 12px; }
  .foot .btn, .small { min-height: 40px; }
  .switch { flex: none; display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 4px; border: 0; background: transparent; cursor: pointer; font-size: 13px; }
  .switch i { width: 46px; height: 26px; border-radius: 13px; background: var(--status-standby); position: relative; }
  .switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; }
  .switch.on i { background: var(--status-ok); }
  .switch.on i::after { left: 23px; }
  .switch b { width: 24px; font-weight: 600; text-align: left; }
  .branch { overflow: hidden; border-left: 4px solid var(--card-border); }
  .branch.hit { border-left-color: var(--status-ok); }
  .bhead, .then { display: flex; align-items: center; gap: 10px; padding: 8px 12px; }
  .tag { font-size: 12px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; min-width: 86px; }
  .now { font-size: 12px; font-weight: 700; color: #3F7A2E; }
  .rules { display: flex; flex-direction: column; gap: 4px; margin: 0 12px; padding: 10px; background: var(--bg-alt-row); border: 1px solid var(--divider); border-radius: var(--radius-btn); }
  .join { font-size: 12px; font-weight: 700; letter-spacing: .8px; text-transform: uppercase; color: var(--text-secondary); padding-left: 4px; }
  .add { display: flex; align-items: center; gap: 10px; margin-top: 6px; }
  .then .what { flex: 1; font-weight: 600; }
  .chip { min-height: 40px; padding: 0 12px; border: 1px solid var(--action); border-radius: var(--radius-btn); background: var(--bg-surface); color: var(--action); font-weight: 600; font-size: 14px; cursor: pointer; white-space: nowrap; }
  .chip.wide { flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; }
</style>
