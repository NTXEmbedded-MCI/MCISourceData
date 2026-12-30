<!-- The pop-up behind every action and every edit: "Are you sure?" with one clear button, a keypad for a
     number, an on-screen keyboard for words, or a list to pick from. Every interaction is a tap, so it
     works with a fingertip and no physical keyboard. It is only built while it is showing. -->
<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import { prompt } from '../stores/prompt.svelte'

  const p = $derived(prompt.current!)
  // A text field opens empty, with what it holds now shown in grey: typing replaces it, Save with nothing typed keeps it,
  // and tapping the grey text brings it in to be changed a letter at a time.
  let typed = $state('')
  const was = $derived(p.kind === 'text' ? p.value : '')
  let caps = $state(false)
  let picked = $state(untrack(() => (prompt.current?.kind === 'choose' ? prompt.current.value ?? '' : '')))
  const n = $derived(Number(typed))
  const valid = $derived(p.kind === 'confirm' || (p.kind === 'choose' && picked !== '') || (p.kind === 'text' && (typed.trim() || was.trim()) !== '') || (p.kind === 'number' && typed !== '' && !Number.isNaN(n) && n >= p.min && n <= p.max))
  /** Typing takes the whole screen: large keys and large text, read at arm's length on the 7-inch panel */
  const full = $derived(p.kind === 'text' || p.kind === 'number')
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
    else if (now.kind === 'text') now.run(typed.trim() || now.value.trim())
    else if (now.kind === 'choose' && value !== undefined) now.run(value)
  }
</script>

<div class="scrim" id="prompt" role="dialog" aria-modal="true" aria-label={p.title}>
  <div class="card box" class:full class:words={p.kind === 'text'} class:go={p.kind === 'confirm' && p.tone === 'go'}>
    <div class="head"><h2>{p.title}</h2><button type="button" class="x" id={full ? 'promptClose' : undefined} aria-label="Close" onclick={() => prompt.close()}><Icon name="x" size={full ? 26 : 20} /></button></div>
    {#if p.text}<p class="muted">{p.text}</p>{/if}

    {#if p.kind === 'number'}
      <div class="entry" class:bad={typed !== '' && !valid}><span class="num" id="promptValue">{typed || '–'}</span><span class="unit">{p.unit}</span>{#if typed}<button type="button" class="clear" id="promptClear" aria-label="Clear" onclick={(e) => { e.stopPropagation(); typed = '' }}><Icon name="x" size={16} /></button>{/if}</div>
      <p class="hint">Now {p.value} {p.unit} · allowed {p.min} to {p.max} {p.unit}</p>
      <div class="keys" id="numpad">
        {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'] as k}<button type="button" data-key={k} onclick={() => press(k)}>{k}</button>{/each}
        <button type="button" aria-label="Delete last digit" data-key="back" onclick={() => press('back')}><Icon name="arrow-left" size={26} /></button>
        <button type="button" class="save" id="promptYes" disabled={!valid} onclick={() => finish()}><Icon name="check" size={26} /> Save</button>
      </div>
    {:else if p.kind === 'text'}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="entry words" id="promptField" onclick={() => { if (!typed) typed = was }}><span id="promptValue">{typed}</span><i></i>{#if !typed && was}<span class="was" id="promptWas">{was}</span>{/if}{#if typed}<button type="button" class="clear" id="promptClear" aria-label="Clear" onclick={(e) => { e.stopPropagation(); typed = '' }}><Icon name="x" size={16} /></button>{/if}</div>
      <div class="board" id="keyboard">
        {#each LETTERS as row}
          <div>{#each row as k}<button type="button" data-key={k} onclick={() => press(k)}>{caps ? k.toUpperCase() : k}</button>{/each}</div>
        {/each}
        <div>
          <!-- Clear is at the far end from Save, so a thumb aiming at one cannot land on the other -->
          <button type="button" class="fn clr" data-key="clear" onclick={() => (typed = '')}>Clear</button>
          <button type="button" class="fn" class:on={caps} data-key="caps" onclick={() => (caps = !caps)}>ABC</button>
          {#each MARKS as k}<button type="button" data-key={k} onclick={() => press(k)}>{k}</button>{/each}
          <button type="button" class="space" data-key="space" onclick={() => press(' ')}>Space</button>
          <button type="button" class="fn" aria-label="Delete last letter" data-key="back" onclick={() => press('back')}><Icon name="arrow-left" size={18} /></button>
          <button type="button" class="save" id="promptYes" aria-label="Save" disabled={!valid} onclick={() => finish()}><Icon name="check" size={34} /></button>
        </div>
      </div>
    {:else if p.kind === 'choose'}
      {#if p.confirm}
        <div class="options across" id="options">
          {#each p.options as o}<button type="button" class:on={o === picked} aria-pressed={o === picked} onclick={() => (picked = o)}>{o}</button>{/each}
        </div>
      {:else}
        <div class="options" id="options">
          {#each p.options as o}<button type="button" class:on={o === p.value} onclick={() => finish(o)}><span>{o}</span>{#if o === p.value}<Icon name="check" size={16} />{/if}</button>{/each}
        </div>
      {/if}
    {:else if p.kind === 'info'}
      <table class="facts" id="facts"><tbody>{#each p.rows as r}<tr><th>{r[0]}</th><td><strong>{r[1]}</strong>{#if r[2]}<span class="muted"> · {r[2]}</span>{/if}</td></tr>{/each}</tbody></table>
    {/if}

    {#if !full}<div class="actions" class:one={(p.kind === 'choose' && !p.confirm) || p.kind === 'info'}>
      <button type="button" class="btn quiet" id="promptClose" onclick={() => prompt.close()}>{p.kind === 'info' ? 'Close' : (p.kind === 'confirm' && p.no) || 'Cancel'}</button>
      {#if p.kind === 'choose' ? p.confirm : p.kind !== 'info'}<button type="button" class="btn" id="promptYes" disabled={!valid} onclick={() => finish(p.kind === 'choose' ? picked : undefined)}>{p.kind === 'confirm' ? p.yes : p.kind === 'choose' ? p.confirm : 'Save'}</button>{/if}
    </div>{/if}
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 50; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 340px; max-width: calc(100vw - 16px); max-height: min(580px, calc(100vh - 16px)); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  /* Start Up: green, like its banner on Home */
  .box.go { border-top: 5px solid #3B7A2A; }
  .box.go h2 { color: #2A5E1C; }
  .box.go #promptYes { background: #3B7A2A; border-color: #3B7A2A; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h2 { font-size: 18px; font-weight: 700; line-height: 1.25; }
  .x { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; margin: -6px -8px -6px 0; }
  .muted { line-height: 1.45; font-size: 15px; }
  .entry { position: relative; display: flex; align-items: baseline; justify-content: center; gap: 6px; height: 54px; border: 1px solid var(--border-input); border-radius: var(--radius-btn); background: var(--bg-input); padding-top: 6px; }
  /* Clear: empties the field in one tap, at its right-hand end */
  .clear { position: absolute; right: 6px; top: 50%; margin-top: -18px; width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--card-border); color: var(--text-secondary); cursor: pointer; }
  .entry.bad { border-color: var(--status-fault); }
  .entry .num { font-size: 32px; font-weight: 800; line-height: 1; }
  /* The cursor sits right against the last letter and blinks, as a text cursor does. steps(1) switches it on and off without fading, which costs the HMI nothing. */
  .entry.words { justify-content: flex-start; align-items: center; gap: 1px; height: 46px; padding: 0 48px 0 12px; font-size: 17px; font-weight: 600; white-space: pre; overflow: hidden; }
  .entry.words .was { color: var(--text-secondary); font-weight: 400; opacity: .7; }
  .entry.words i { width: 2px; height: 22px; flex: none; background: var(--action); animation: blink 1.1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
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
  /* The bottom row also holds ABC, Space, Delete and Clear, so its keys are narrower */
  .board > div:last-child button:not(.fn):not(.space) { width: 36px; }
  .board > div:last-child .fn { width: 56px; }
  .board > div:last-child .space { width: 72px; }
  .board > div:last-child .clr { width: 64px; font-size: 13px; font-weight: 700; color: var(--action); }
  .options { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; }
  .options button { min-height: 44px; flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px; text-align: left; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .options button.on { border-color: var(--action); color: var(--action); }
  /* A few short choices with a button to submit: side by side, the marked one filled */
  .options.across { flex-direction: row; }
  .options.across button { flex: 1 1 0; min-height: 52px; justify-content: center; padding: 6px 0; font-size: 20px; font-weight: 700; }
  .options.across button.on { background: var(--action); color: #fff; }
  .facts { width: 100%; border-collapse: collapse; font-size: 14px; }
  .facts th, .facts td { padding: 8px 0; border-top: 1px solid var(--card-border); text-align: left; font-weight: 400; }
  .facts td { text-align: right; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
  .actions.one { grid-template-columns: 1fr; }
  /* ── Typing, full screen ── */
  /* A container of its own, sized for the 7-inch panel: it nearly fills that screen, and stays this size in the middle of a larger one */
  .box.full { width: min(980px, calc(100vw - 24px)); height: min(564px, calc(100vh - 24px)); max-width: none; max-height: none; padding: 10px 14px 14px; gap: 8px; overflow: hidden; box-shadow: 0 10px 40px rgba(0, 0, 0, .35); }
  .box.full .head { flex: none; }
  .box.full h2 { font-size: 18px; color: var(--text-secondary); font-weight: 600; }
  .box.full .x { width: 52px; height: 48px; margin: -4px -6px -4px 0; color: var(--text-primary); }
  .box.full > .muted { flex: none; font-size: 15px; }
  .box.full .entry { flex: none; height: 80px; border-width: 2px; border-color: var(--action); }
  .box.full .entry.words { height: 80px; padding: 0 70px 0 18px; font-size: 40px; font-weight: 700; }
  .box.full .entry.words i { width: 3px; height: 46px; }
  .box.full .entry .num { font-size: 60px; }
  .box.full .entry .unit { font-size: 22px; }
  .box.full .entry.bad { border-color: var(--status-fault); }
  .box.full .clear { right: 12px; width: 52px; height: 52px; margin-top: -26px; }
  .box.full .hint { flex: none; font-size: 15px; }
  .box.full .board { flex: 1; min-height: 0; gap: 8px; }
  .box.full .board > div { flex: 1; min-height: 0; gap: 8px; }
  .box.full .board > div:nth-child(3) { padding: 0 4.5%; }
  .box.full .board > div:nth-child(4) { padding: 0 14%; }
  .box.full .board button, .box.full .board > div:last-child button:not(.fn):not(.space), .box.full .board > div:last-child .fn { width: auto; height: auto; flex: 1 1 0; min-width: 0; font-size: 28px; font-weight: 600; }
  .box.full .board > div:last-child .fn { flex: 1.4 1 0; font-size: 16px; }
  .box.full .board > div:last-child .space { width: auto; flex: 2.4 1 0; font-size: 16px; }
  .box.full .board > div:last-child .clr { width: auto; flex: 1.6 1 0; font-size: 17px; }
  .box.full .save { background: var(--action); border-color: var(--action); color: #fff; }
  /* Save is the widest key on the row, with a gap before it */
  .box.full .board > div:last-child button.save:not(.fn):not(.space) { flex: 2.8 1 0; margin-left: 10px; }
  .box.full .save:disabled { opacity: .4; }
  .box.full .keys { flex: 1; min-height: 0; width: min(100%, 560px); align-self: center; grid-auto-rows: 1fr; gap: 8px; }
  .box.full .keys button { height: auto; font-size: 32px; }
  .box.full .keys .save { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 24px; }
  /* A phone-width window: the keyboard's keys share the width */
  @media (max-width: 660px) {
    .board > div { gap: 3px; }
    .board button, .board .fn, .board .space, .board > div:last-child button:not(.fn):not(.space) { width: auto; flex: 1 1 0; min-width: 0; font-size: 14px; }
    .board .space { flex: 3 1 0; }
    .board .fn, .board .space { font-size: 10px; }
  }
</style>
