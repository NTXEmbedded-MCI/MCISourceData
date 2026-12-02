<!-- Station Safeties: every protection, what it guards, its limit next to the live reading, and how close
     it is to tripping. Tripped, bypassed and suppressed safeties come first. -->
<script lang="ts">
  import Badge from '../components/Badge.svelte'
  import Notice from '../components/Notice.svelte'
  import Sections from '../components/Sections.svelte'
  import { faultSetup } from '../data/setup'
  import { station } from '../data/station.svelte'
  import type { Safety } from '../data/types'
  import type { Tone } from '../data/logic'
  import { bypass, endBypass, BYPASS_MINUTES } from '../data/actions'
  import { clock, countdown } from '../stores/clock.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'

  const ORDER: Safety['state'][] = ['tripped', 'bypassed', 'suppressed', 'warning', 'clear']
  const TONE: Record<Safety['state'], Tone> = { tripped: 'fault', bypassed: 'warn', suppressed: 'warn', warning: 'warn', clear: 'ok' }
  const list = $derived([...station.safeties].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)))
  const askBypass = (s: Safety) => prompt.confirm({ title: `Bypass ${s.name}?`, text: `${s.level}: ${s.assignedTo}. For ${BYPASS_MINUTES} minutes this safety will not act (${s.action.toLowerCase()}). It goes back to watching by itself, and the bypass is recorded.`, yes: `Bypass for ${BYPASS_MINUTES} min`, run: () => bypass(s) })
</script>

<div class="screen" id="screen-safeties">
  <Notice needs="Factory" to="bypass a safety for a while" built />
  <div class="card rows" id="safetyList">
    {#each list as s (s.name + s.assignedTo)}
      <div class="row">
        <span class="what">
          <strong>{s.name}</strong>
          <span class="muted">{s.level}: {s.assignedTo} · {s.action}</span>
        </span>
        <span class="how">
          <span class="num"><b>{s.reading}</b> <span class="muted">· trips: {s.limit}</span></span>
          <span class="bar" aria-hidden="true"><span class={TONE[s.state]} style:width="{Math.max(3, s.closeness)}%"></span></span>
        </span>
        <span class="b"><Badge word={s.state === 'bypassed' && s.bypassUntil ? `Bypassed ${countdown(s.bypassUntil - clock.now)}` : s.state} tone={TONE[s.state]} /></span>
        {#if session.can('Factory')}
          <span class="act">
            {#if s.state === 'bypassed'}<button type="button" class="btn" data-act="end" onclick={() => endBypass(s)}>End Bypass</button>
            {:else if s.allowBypass}<button type="button" class="btn quiet" data-act="bypass" onclick={() => askBypass(s)}>Bypass</button>
            {:else}<span class="muted">Cannot be bypassed</span>{/if}
          </span>
        {/if}
      </div>
    {/each}
  </div>
  <div id="faultRules"><Sections sections={faultSetup()} slug="faults" canEdit={session.can('Factory')} /></div>
</div>

<style>
  .row { min-height: 56px; }
  .b { width: 128px; flex: none; display: flex; justify-content: flex-end; }
  .act { width: 112px; flex: none; display: flex; justify-content: flex-end; font-size: 11px; text-align: right; }
  .act .btn { min-height: 36px; padding: 0 12px; font-size: 12px; }
  .what { display: flex; flex-direction: column; flex: 1; min-width: 0; }
  .what strong { font-weight: 600; }
  .what .muted { font-size: 12px; }
  .how { width: 230px; flex: none; display: flex; flex-direction: column; gap: 5px; font-size: 12px; }
  .how b { font-weight: 600; }
  .bar { height: 5px; border-radius: 3px; background: var(--divider); overflow: hidden; }
  .bar span { display: block; height: 100%; }
  .bar .ok { background: var(--status-ok); } .bar .warn { background: var(--status-warn); } .bar .fault { background: var(--status-fault); }
</style>
