<!-- Screensaver: the water scene (waves, falling drops and ripples) with the logo, the time and a line
     saying whether anything is wrong and which groups are running. Shown after the idle time set in
     Display settings; any touch wakes it. The scene is only built while the screensaver is showing. -->
<script lang="ts">
  import WaterScene from './WaterScene.svelte'
  import logo from '../assets/floboy-logo-white.png'
  import { station } from '../data/station.svelte'
  import { counts, sortAlarms } from '../data/logic'
  import { clock } from '../stores/clock.svelte'
  import { display } from '../stores/display.svelte'

  const time = $derived(new Date(clock.now).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))
  const alarms = $derived(sortAlarms(station.alarms))
  const kind = $derived(!alarms.length ? 'ok' : alarms[0].severity === 'warning' ? 'warn' : 'fault')
  const alarmText = $derived(alarms.length ? `${alarms.length} active ${alarms.length === 1 ? 'alarm' : 'alarms'}` : 'No active alarms')
  const running = $derived(station.groups.filter((g) => counts(g).running).map((g) => g.name))
</script>

<button type="button" class="saver" id="screensaver" aria-label="Screensaver. Touch to wake." onclick={() => (display.saver = false)}>
  <WaterScene />
  <!-- Logo, clock and status stay still on the dark sky; the water moves behind them -->
  <span class="hud">
    <img src={display.logo ?? logo} alt={display.logo ? 'Logo' : 'FloBoy'} />
    <span class="clock num" id="saverClock">{time}</span>
    <span class="name">{station.name}</span>
    <span class="status" id="saverStatus"><i class={kind}></i>{alarmText}<span class="sep">·</span>{running.length ? `Running: ${running.join(', ')}` : 'No groups running'}</span>
  </span>
  <span class="wake">TOUCH TO WAKE</span>
</button>

<style>
  .saver { position: absolute; inset: 0; z-index: 100; width: 100%; padding: 0; border: 0; background: #000; overflow: hidden; cursor: pointer; text-align: center; }
  .hud { position: absolute; left: 0; right: 0; top: 70px; display: flex; flex-direction: column; align-items: center; gap: 10px; z-index: 5; }
  img { max-width: 210px; max-height: 70px; height: auto; }
  .clock { font-size: 64px; font-weight: 300; letter-spacing: -1px; color: #F4F7FA; line-height: 1; }
  .name { font-size: 15px; color: #F4F7FA; }
  .status { display: inline-flex; align-items: center; font-size: 15px; color: var(--nav-inactive); white-space: nowrap; }
  .status i { width: 10px; height: 10px; border-radius: 50%; margin-right: 8px; background: var(--status-ok); }
  .status i.warn { background: var(--status-warn); }
  .status i.fault { background: var(--status-fault); }
  .sep { opacity: .5; margin: 0 8px; }
  .wake { position: absolute; bottom: 16px; left: 0; right: 0; font-size: 11px; letter-spacing: .18em; color: #5C6670; z-index: 5; }
</style>
