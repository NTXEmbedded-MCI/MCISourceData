<!-- The pop-up behind every action and every edit: "Are you sure?" with one clear button, a keypad for a
     number, an on-screen keyboard for words, or a list to pick from. Every interaction is a tap, so it
     works with a fingertip and no physical keyboard. It is only built while it is showing. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import { prompt } from '../stores/prompt.svelte'

  const p = $derived(prompt.current!)
  let typed = $state(untrack(() => (prompt.current?.kind === 'text' ? prompt.current.value : '')))
  let caps = $state(false)
  const n = $derived(Number(typed))
  const valid = $derived(p.kind === 'confirm' || (p.kind === 'text' && typed.trim() !== '') || (p.kind === 'number' && typed !== '' && !Number.isNaN(n) && n >= p.min && n <= p.max))
  const LETTERS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm']
  const MARKS = ['.', ',', '-', ':', '/', '@', '&', '%']

  function press(key: string) {
    if (key === 'back') typed = typed.slice(0, -1)
    else if (p.kind === 'text') { if (typed.length < 60) typed += caps ? key.toUpperCase() : key }
    else if (key === '.' ? !typed.includes('.') : typed.length < 7) typed += key
  }
  function finish(value?: string) {
    const now = prompt.current
    if (!now) return
    prompt.close()                                   // close first, so what runs may open its own pop-up
    if (now.kind === 'confirm') now.run()
    else if (now.kind === 'number') now.run(n)
    else if (now.kind === 'text') now.run(typed.trim())
    else if (value !== undefined) now.run(value)
  }
</script>

<div class="scrim" id="prompt" role="dialog" aria-modal="true" aria-label={p.title}>
  <div class="card box" class:wide={p.kind === 'text'}>
    <div class="head"><h2>{p.title}</h2><button type="button" class="x" aria-label="Close" onclick={() => prompt.close()}><Icon name="x" size={20} /></button></div>
    {#if p.text}<p class="muted">{p.text}</p>{/if}

    {#if p.kind === 'number'}
      <div class="entry" class:bad={typed !== '' && !valid}><span class="num" id="promptValue">{typed || '–'}</span><span class="unit">{p.unit}</span></div>
      <p class="hint">Now {p.value} {p.unit} · allowed {p.min} to {p.max} {p.unit}</p>
      <div class="keys" id="numpad">
        {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as k}<button type="button" data-key={k} onclick={() => press(k)}>{k}</button>{/each}
        <button type="button" aria-label="Delete last digit" onclick={() => press('back')}><Icon name="arrow-left" size={20} /></button>
      </div>
    {:else if p.kind === 'text'}
      <div class="entry words"><span id="promptValue">{typed}</span><i></i></div>
      <div class="board" id="keyboard">
        {#each LETTERS as row}
          <div>{#each row as k}<button type="button" data-key={k} onclick={() => press(k)}>{caps ? k.toUpperCase() : k}</button>{/each}</div>
        {/each}
        <div>
          <button type="button" class="fn" class:on={caps} data-key="caps" onclick={() => (caps = !caps)}>ABC</button>
          {#each MARKS as k}<button type="button" data-key={k} onclick={() => press(k)}>{k}</button>{/each}
          <button type="button" class="space" data-key="space" onclick={() => press(' ')}>Space</button>
          <button type="button" class="fn" aria-label="Delete last letter" data-key="back" onclick={() => press('back')}><Icon name="arrow-left" size={18} /></button>
        </div>
      </div>
    {:else if p.kind === 'choose'}
      <div class="options" id="options">
        {#each p.options as o}<button type="button" class:on={o === p.value} onclick={() => finish(o)}><span>{o}</span>{#if o === p.value}<Icon name="check" size={16} />{/if}</button>{/each}
      </div>
    {/if}

    <div class="actions" class:one={p.kind === 'choose'}>
      <button type="button" class="btn quiet" onclick={() => prompt.close()}>Cancel</button>
      {#if p.kind !== 'choose'}<button type="button" class="btn" id="promptYes" disabled={!valid} onclick={() => finish()}>{p.kind === 'confirm' ? p.yes : 'Save'}</button>{/if}
    </div>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 50; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 340px; max-width: calc(100vw - 16px); max-height: min(580px, calc(100vh - 16px)); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .box.wide { width: 640px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h2 { font-size: 18px; font-weight: 700; line-height: 1.25; }
  .x { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; margin: -6px -8px -6px 0; }
  .muted { line-height: 1.45; }
  .entry { display: flex; align-items: baseline; justify-content: center; gap: 6px; height: 54px; border: 1px solid var(--border-input); border-radius: var(--radius-btn); background: var(--bg-input); padding-top: 6px; }
  .entry.bad { border-color: var(--status-fault); }
  .entry .num { font-size: 32px; font-weight: 800; line-height: 1; }
  .entry.words { justify-content: flex-start; align-items: center; height: 46px; padding: 0 12px; font-size: 17px; font-weight: 600; white-space: pre; overflow: hidden; }
  .entry.words i { width: 2px; height: 22px; background: var(--action); }
  .unit { color: var(--text-secondary); }
  .hint { text-align: center; font-size: 12px; color: var(--text-secondary); }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .keys button, .board button { height: 44px; display: grid; place-items: center; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-input); font-size: 18px; font-weight: 600; cursor: pointer; }
  .board { display: flex; flex-direction: column; gap: 6px; }
  .board > div { display: flex; justify-content: center; gap: 6px; }
  .board button { width: 54px; flex: none; font-size: 17px; }
  .board .fn { width: 62px; font-size: 12px; color: var(--text-secondary); }
  .board .fn.on { background: var(--action); border-color: var(--action); color: #fff; }
  .board .space { width: 96px; font-size: 12px; color: var(--text-secondary); }
  .board > div:last-child button:not(.fn):not(.space) { width: 42px; }
  .options { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; }
  .options button { min-height: 44px; flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px; text-align: left; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .options button.on { border-color: var(--action); color: var(--action); }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
  .actions.one { grid-template-columns: 1fr; }
  /* A phone-width window: the keyboard's keys share the width */
  @media (max-width: 660px) {
    .board > div { gap: 3px; }
    .board button, .board .fn, .board .space, .board > div:last-child button:not(.fn):not(.space) { width: auto; flex: 1 1 0; min-width: 0; font-size: 14px; }
    .board .space { flex: 3 1 0; }
    .board .fn, .board .space { font-size: 10px; }
  }
</style>
