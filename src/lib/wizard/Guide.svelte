<!-- The walk-through: a tour of the menu, for whoever is signed in (it is offered to the Operator; see
     SetupBanner). Running, everything but the part of the menu it means goes behind a dark overlay, with an
     edge round the lit part, and a blue-violet bar floats along the bottom naming the stop and offering
     Back, Next and Close. Touching anything else pauses it: the dark lifts, the page works as always, and
     the bar offers Continue. Left paused, the bar goes by itself after a few minutes. -->
<script lang="ts">
  import { tick, untrack } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import { nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { clock } from '../stores/clock.svelte'
  import { close, current, finished, goTo, guide, move, onStep, pause, resume, steps, tick as expire, WHERE } from './tour.svelte'

  const list = $derived(steps())
  const step = $derived(current(list))
  const n = $derived(list.findIndex((s) => s.id === step.id) + 1)
  const here = $derived(onStep(step))
  const touring = $derived(guide.open && !guide.paused && here && !!session.user)

  /* The lit area: where it is on the screen, so the dark can be laid around it as four plain panels.
     'all': the whole screen is dark (a stop with no section of its own, like Passcodes).
     null: nothing is dark. That is the case while the section is not on the page, for example while one
     safety is open in place of the list, so Factory is never left with a screen that cannot be used. */
  let room = $state<HTMLElement>()
  let hole = $state<{ x: number; y: number; w: number; h: number } | 'all' | null>(null)
  let barHeight = $state(0)
  let shownFor = '', frame = 0
  const PAD = 6
  function measure() {
    frame = 0
    document.querySelectorAll('[data-guide]').forEach((e) => e.removeAttribute('data-guide'))
    const base = room?.offsetParent?.getBoundingClientRect()
    if (!touring || !base) { hole = null; shownFor = ''; return }
    if (!step.target) { hole = 'all'; return }
    // Every part of the target that is on the page, lit together as one area
    const lit = [...document.querySelectorAll(step.target)].filter((e) => (e as HTMLElement).offsetParent !== null)
    if (!lit.length) { hole = null; shownFor = ''; return }
    lit.forEach((e) => e.setAttribute('data-guide', 'here'))
    if (shownFor !== step.id) { shownFor = step.id; lit[lit.length - 1].scrollIntoView({ block: 'nearest' }); lit[0].scrollIntoView({ block: lit.length > 1 ? 'nearest' : 'center' }) }   // only when arriving, so the page stays where Factory scrolled it
    // Only what is showing in its page counts: a part that has scrolled out of sight is not lit
    const page = (lit[0].closest('.screen') ?? document.body).getBoundingClientRect(), rects = lit.map((e) => e.getBoundingClientRect())
    const x = Math.max(Math.min(...rects.map((q) => q.left)) - PAD, page.left), y = Math.max(Math.min(...rects.map((q) => q.top)) - PAD, page.top)
    const right = Math.min(Math.max(...rects.map((q) => q.right)) + PAD, page.right), bottom = Math.min(Math.max(...rects.map((q) => q.bottom)) + PAD, page.bottom)
    const next = right > x && bottom > y ? { x: Math.round(x - base.left), y: Math.round(y - base.top), w: Math.round(right - x), h: Math.round(bottom - y) } : ('all' as const)
    const now = hole
    if (next === 'all' || !now || now === 'all' || now.x !== next.x || now.y !== next.y || now.w !== next.w || now.h !== next.h) hole = next   // unchanged: leave it, so nothing is redrawn
  }
  const later = () => { if (!frame) frame = requestAnimationFrame(measure) }
  // Measure again whenever the stop, the page or what is on it changes: rows added, a safety opened or closed, the window resized
  $effect(() => {
    void touring; void step; void nav.editing; void list.length; void barHeight
    tick().then(measure)
    if (!touring) return
    const page = document.querySelector('main.content')
    const watch = new MutationObserver(later), size = new ResizeObserver(later)
    if (page) { watch.observe(page, { childList: true, subtree: true }); size.observe(page) }
    return () => { watch.disconnect(); size.disconnect() }
  })

  // The walk-through is no longer offered by itself: a panel that is not set up goes through the forced setup
  // (BuildPanel). It is started from Home's banner or from Settings.
  // Signing out closes the tour
  $effect(() => { if (!session.user && guide.open) close() })
  // A paused tour goes by itself after a while
  $effect(() => { expire(clock.now) })
  /** A touch anywhere but the bar (or a pop-up the bar opened) pauses the tour. The touch still does what it would do.
      A touch on the dark is left to the dark itself, so that it only lifts the dark. */
  function touched(e: PointerEvent) {
    if (!guide.open || guide.paused || !session.user) return
    const t = e.target as Element | null
    if (t?.closest?.('#guide, .dark, #prompt, #signIn, #signalSetup, #startUpPanel')) return
    pause()
  }
  function finish() {
    finished(); nav.go(['home'])
    prompt.info({ title: 'Walk-Through Completed', text: `That is where everything lives. The walk-through stays in ${WHERE}, to take again whenever you like.`, rows: [] })
  }
  const line = (s: (typeof list)[number], i: number) => `${i + 1}. ${s.title}`
  const steplist = () => prompt.choose({ title: 'Walk-Through', text: 'Tap a step to go to it.', options: list.map(line), value: line(step, n - 1), run: (v) => { const s = list[parseInt(v) - 1]; if (s) goTo(s) } })
</script>

<svelte:window onscrollcapture={later} onresize={later} onpointerdowncapture={touched} />

{#if session.user && guide.open}
  <!-- Room under the page for the floating bar, so it never covers the last row -->
  <div class="room" style:height="{barHeight + 20}px" bind:this={room}></div>
  {#if touring && hole}
    <!-- The dark: four panels round the lit area, or one over everything. A tap on it lifts it and pauses the tour. -->
    {#if hole !== 'all'}
      <button type="button" class="dark" aria-label="Pause the walk-through" style:left="0" style:top="0" style:right="0" style:height="{hole.y}px" onclick={() => pause()}></button>
      <button type="button" class="dark" aria-label="Pause the walk-through" style:left="0" style:top="{hole.y + hole.h}px" style:right="0" style:bottom="0" onclick={() => pause()}></button>
      <button type="button" class="dark" aria-label="Pause the walk-through" style:left="0" style:top="{hole.y}px" style:width="{hole.x}px" style:height="{hole.h}px" onclick={() => pause()}></button>
      <button type="button" class="dark" aria-label="Pause the walk-through" style:left="{hole.x + hole.w}px" style:top="{hole.y}px" style:right="0" style:height="{hole.h}px" onclick={() => pause()}></button>
      <div class="ring" style:left="{hole.x}px" style:top="{hole.y}px" style:width="{hole.w}px" style:height="{hole.h}px"></div>
    {:else}
      <button type="button" class="dark" id="guideDark" aria-label="Pause the walk-through" style:inset="0" onclick={() => pause()}></button>
    {/if}
  {/if}
  <div class="bar" class:paused={guide.paused} id="guide" bind:clientHeight={barHeight}>
    {#if guide.paused}
      <span class="count still"><span class="label">Step</span><strong class="num">{n} of {list.length}</strong></span>
      <span class="what"><strong id="guideTitle">Walk-through paused</strong><span class="muted" id="guideText">Carry on when you are ready. It is also in {WHERE}.</span></span>
      <span class="btns">
        <button type="button" class="btn" id="guideResume" onclick={resume}>Continue</button>
        <button type="button" class="btn quiet" id="guideClose" onclick={close}>Close</button>
      </span>
    {:else}
      <button type="button" class="count" id="guideSteps" onclick={steplist} aria-label="All steps"><span class="label">Step</span><strong class="num">{n} of {list.length}</strong></button>
      <span class="what"><strong id="guideTitle">{step.title}</strong><span class="muted" id="guideText">{step.text}</span>
      </span>
      <span class="btns">
        {#if !here}<button type="button" class="btn" id="guideResume" onclick={() => goTo(step)}>Continue</button>
        {:else}
          <button type="button" class="btn quiet" id="guideBack" disabled={n === 1} onclick={() => move(-1)}>Back</button>
          {#if n === list.length}<button type="button" class="btn" id="guideFinish" onclick={finish}>Finish</button>
          {:else}<button type="button" class="btn" id="guideNext" onclick={() => move(1)}>Next</button>{/if}
        {/if}
        <button type="button" class="btn quiet" id="guideClose" onclick={close}>Close</button>
      </span>
    {/if}
  </div>
{/if}

<style>
  .room { flex: none; }
  /* The dark sits over the whole screen, menu and top bar included; pop-ups and the bar sit above it */
  .dark { position: absolute; z-index: 30; padding: 0; border: 0; background: rgba(0, 0, 0, .62); cursor: pointer; }
  /* A violet edge round the lit section. It takes no touches: what is inside it is the page's own. */
  .ring { position: absolute; z-index: 31; pointer-events: none; border: 3px solid #A5B4FC; border-radius: 10px; }
  /* The bar floats: full width, clear of every edge, above the dark. Blue-violet, like the banner on Home. */
  .bar { position: absolute; z-index: 35; left: 12px; right: 12px; bottom: 12px; display: flex; align-items: flex-start; gap: 12px; padding: 10px 12px; border-radius: var(--radius-card); background: #4338CA; color: #fff; }
  .bar .what { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
  /* Read at arm's length on the 7-inch panel: the stop's name and what it says are the largest text on the screen after the readings */
  .what strong { font-weight: 700; font-size: 18px; }
  .bar .muted { font-size: 15px; color: #E0E7FF; }
  .count { flex: none; display: flex; flex-direction: column; align-items: flex-start; min-width: 74px; padding: 4px 10px; border: 1px solid #A5B4FC; border-radius: var(--radius-btn); background: #4F46E5; color: #fff; cursor: pointer; }
  .count.still { cursor: default; }
  .count .label { font-size: 11px; color: #C7D2FE; white-space: nowrap; }
  .count strong { font-size: 15px; font-weight: 700; white-space: nowrap; }
  .btns { flex: none; display: flex; align-items: center; gap: 8px; }
  /* On violet, the main button is white and the others are outlined in white */
  .bar .btn { min-height: 44px; font-size: 15px; background: #fff; color: #4338CA; border: 1px solid #fff; }
  .bar .btn.quiet { background: transparent; color: #fff; border-color: #C7D2FE; }
  .bar .btn:disabled { background: transparent; color: #A5B4FC; border-color: #6366F1; }
  @media (max-width: 599px) { .bar { flex-wrap: wrap; } .btns { width: 100%; justify-content: flex-end; } }
</style>
