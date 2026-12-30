<!-- Top bar (guide §6.5): the buttons together on the left (alarm pill only while an alarm is active, lockout indicator
     only while a lockout is engaged, a reminder while any safety is bypassed or any signal is forced, logo, then on the right the connection state (a light and a word; tapping it opens what the panel is talking to), a pipe, and the clock). The alarm pill opens Current Alarms from anywhere. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import logo from '../assets/floboy-logo-white.png'
  import { station } from '../data/station.svelte'
  import { sortAlarms } from '../data/logic'
  import { nav } from '../stores/nav.svelte'
  import { clock, countdown } from '../stores/clock.svelte'
  import { display, showDate, showTime } from '../stores/display.svelte'
  import { forces } from '../stores/edits.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { links as LINKS } from '../data/settings'

  const alarms = $derived(sortAlarms(station.alarms))
  const worst = $derived(alarms[0]?.severity)
  const lockouts = $derived(station.groups.flatMap((g) => g.lockouts).filter((l) => l.engaged).length)

  const bypassed = $derived(station.safeties.filter((s) => s.state === 'bypassed').length)
  const forcedUntil = $derived(Math.min(...Object.values(forces.list).map((f) => f.until)))
  const links = () => prompt.info({ title: station.connected ? 'Connected' : 'Link Down', text: 'What this panel is talking to. The station keeps running its pumps without any of these.', rows: LINKS() })
  const time = $derived(showTime(clock.now, true))
  const date = $derived(showDate(clock.now))
</script>

<header class="top-bar">
  <div class="left">
    {#if alarms.length}
      <button class="pill {worst === 'warning' ? 'warn' : 'alarm'}" id="alarmPill" onclick={() => nav.go(['alarms', 'current'])}>
        <Icon name="bell" size={15} /> {alarms.length} {alarms.length === 1 ? 'Alarm' : 'Alarms'}
      </button>
    {/if}
    {#if lockouts}
      <button class="pill" id="lockoutPill" onclick={() => nav.go(['alarms', 'lockouts'])}><Icon name="lock" size={15} /> {lockouts} {lockouts === 1 ? 'Lockout' : 'Lockouts'}</button>
    {/if}
    {#if bypassed}<button class="pill warn" id="bypassPill" onclick={() => nav.go(['alarms', 'safeties'])}><Icon name="shield-off" size={15} /> {bypassed} Bypassed</button>{/if}
    {#if forces.count}<button class="pill warn" id="forcedPill" onclick={() => nav.go(['analytics', 'io'])}><Icon name="zap" size={15} /> {forces.count} Forced · {countdown(forcedUntil - clock.now)}</button>{/if}
  </div>
  <img src={display.logo ?? logo} alt={display.logo ? 'Logo' : 'FloBoy'} id="topLogo" />
  <div class="right">
    <button type="button" class="conn" id="connection" aria-label="Connection status" onclick={links}><span class="light" class:down={!station.connected}></span><span class="word">{station.connected ? 'Connected' : 'Link Down'}</span></button>
    <span class="pipe" aria-hidden="true">|</span>
    <span class="when"><span class="time num" id="clock">{time}</span><span class="date num">{date}</span></span>
  </div>
</header>

<style>
  .top-bar { height: var(--header-h); flex: none; background: var(--nav-bg); color: var(--nav-active); padding: 0 20px;
    display: grid; grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr); column-gap: 16px; align-items: center; }
  img { height: 30px; max-width: 220px; object-fit: contain; display: block; }
  .left { display: flex; gap: 8px; align-items: center; }
  .right { justify-self: end; display: flex; align-items: center; gap: 10px; }
  .when { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; }
  .pipe { color: rgba(255,255,255,.35); font-size: 18px; font-weight: 300; }
  .time { font-size: 14px; font-weight: 700; }
  .date { font-size: 11px; color: var(--nav-inactive); margin-top: 2px; }
  .pill { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 10px; border: 1px solid rgba(255,255,255,.28); border-radius: var(--radius-btn);
    background: rgba(255,255,255,.06); color: var(--nav-active); font-size: 11px; font-weight: 600; letter-spacing: .35px; text-transform: uppercase; white-space: nowrap; }
  button.pill { cursor: pointer; }
  .warn { background: rgba(245,158,11,.22); border-color: var(--status-warn); }
  .alarm { background: rgba(210,38,48,.30); border-color: var(--status-fault); }
  .conn { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid rgba(255,255,255,.28); border-radius: var(--radius-btn); background: rgba(255,255,255,.06); color: var(--nav-active); cursor: pointer; font-size: 11px; font-weight: 600; letter-spacing: .35px; text-transform: uppercase; white-space: nowrap; }
  .light { width: 8px; height: 8px; border-radius: 50%; background: var(--status-ok); }
  .light.down { background: var(--status-fault); }
  /* A phone-width window: the buttons, the light and the time. The logo, the word and the date give way. */
  @media (max-width: 599px) {
    .top-bar { padding: 0 10px; column-gap: 8px; grid-template-columns: minmax(0, 1fr) auto; }
    img, .word, .pipe, .date { display: none; }
    .left { min-width: 0; overflow: hidden; }
    .pill { padding: 0 8px; }
  }
</style>
