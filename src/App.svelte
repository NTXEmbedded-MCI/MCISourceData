<!-- The HMI shell: top bar, menu, page header and the current screen. Only the screen being shown is
     built, which keeps the page small for the HMI's processor. Routes come from src/lib/data/menu.ts. -->
<script lang="ts">
  import Header from './lib/components/Header.svelte'
  import Sidebar from './lib/components/Sidebar.svelte'
  import PageHeader from './lib/components/PageHeader.svelte'
  import Landing from './lib/components/Landing.svelte'
  import SignIn from './lib/components/SignIn.svelte'
  import Screensaver from './lib/components/Screensaver.svelte'
  import AlarmBanner from './lib/components/AlarmBanner.svelte'
  import AlarmModal from './lib/components/AlarmModal.svelte'
  import { announce } from './lib/stores/announce.svelte'
  import DisplayScreen from './lib/screens/DisplayScreen.svelte'
  import IoScreen from './lib/screens/IoScreen.svelte'
  import Prompt from './lib/components/Prompt.svelte'
  import InstrumentSetup from './lib/components/InstrumentSetup.svelte'
  import { open } from './lib/stores/edits.svelte'
  import { BuildPanel, Guide, setupPending, StartUp } from './lib/wizard'
  import EventsScreen from './lib/screens/EventsScreen.svelte'
  import TrendsScreen from './lib/screens/TrendsScreen.svelte'
  import AnalyticsScreen from './lib/screens/AnalyticsScreen.svelte'
  import HomeScreen from './lib/screens/HomeScreen.svelte'
  import GroupScreen from './lib/screens/GroupScreen.svelte'
  import ClassScreen from './lib/screens/ClassScreen.svelte'
  import DeviceScreen from './lib/screens/DeviceScreen.svelte'
  import CurrentAlarmsScreen from './lib/screens/CurrentAlarmsScreen.svelte'
  import SafetiesScreen from './lib/screens/SafetiesScreen.svelte'
  import MaintenanceScreen from './lib/screens/MaintenanceScreen.svelte'
  import SettingsScreen from './lib/screens/SettingsScreen.svelte'
  import { fallbackRoute, findNode, routeAllowed, type MenuNode } from './lib/data/menu'
  import { system } from './lib/stores/system.svelte'
  import LockoutsScreen from './lib/screens/LockoutsScreen.svelte'
  import LogicScreen from './lib/screens/LogicScreen.svelte'
  import { settingsPage } from './lib/data/settings'
  import { findGroup, station } from './lib/data/station.svelte'
  import { nav } from './lib/stores/nav.svelte'
  import { session } from './lib/stores/session.svelte'
  import { prompt } from './lib/stores/prompt.svelte'
  import { analyticsPage } from './lib/data/analytics'
  import { clock } from './lib/stores/clock.svelte'
  import { display, isIdle } from './lib/stores/display.svelte'
  import { expire, watchCapacity, watchLockouts } from './lib/data/actions'

  const r = $derived(nav.route)
  const node = $derived(findNode(r)?.node)
  // The Groups live under Home: Home › Group › Class › Device
  const group = $derived(r[0] === 'home' && r[1] ? findGroup(r[1]) : undefined)
  const inside = $derived(r.slice(2))
  const cls = $derived(group && inside[0] ? group.classes.find((c) => c.id === inside[0]) : undefined)
  const device = $derived(cls && inside[1] ? cls.devices.find((d) => d.id === inside[1]) : undefined)
  const settings = $derived(r[0] === 'settings' && !node?.children ? settingsPage(r[r.length - 1]) : null)

  const report = $derived(r[0] === 'analytics' && r[1] ? analyticsPage(r[1]) : null)

  // One clock for the app. Each second: end any bypass or forced signal whose time is up, and show the
  // screensaver (signing the person out) once nobody has touched the screen for the time set in Display.
  let lastTouch = Date.now()
  $effect(() => clock.start())
  $effect(() => {
    expire(clock.now)
    watchLockouts(clock.now)
    watchCapacity(clock.now)
    if (setupPending()) lastTouch = clock.now                              // no screensaver during setup: the panel says setup is not finished instead
    else if (!display.saver && isIdle(lastTouch, clock.now, display.screensaverMin)) { session.expire(display.screensaverMin); prompt.close(); open.signal = ''; nav.go(['home']); display.saver = true }   // it always wakes on Home, signed out
  })
  // A phone-width window: the menu becomes icons when the window gets that narrow, and opens again when it widens
  let width = $state(1024)
  $effect(() => { const narrow = width < 500; if (narrow !== nav.narrow) { nav.narrow = narrow; nav.menuOpen = !narrow } })

  // Any touch counts as activity
  const touched = () => (lastTouch = Date.now())

  // Signing out while on a page that needs sign-in goes up to the nearest page that does not (Settings, Analytics), never a blank one
  $effect(() => { const can = (needs: Parameters<typeof session.can>[0]) => session.can(needs); if (!routeAllowed(nav.route, can)) nav.go(fallbackRoute(nav.route, can)) })

  // A live figure on the Alarms cards, so the overview is worth a look by itself
  const alarmStat = (n: MenuNode) => {
    const slug = n.route[1]
    if (slug === 'current') return station.alarms.length ? `${station.alarms.length} active` : 'No active alarms'
    if (slug === 'safeties') return `${station.safeties.filter((s) => s.state === 'tripped').length} tripped · ${station.safeties.length} in all`
    if (slug === 'lockouts') { const all = station.groups.flatMap((g) => g.lockouts); return `${all.filter((l) => l.engaged).length} engaged · ${all.length} in all` }
    if (slug === 'maintenance') return `${station.reminders.filter((x) => x.current >= x.interval).length} overdue`
  }
</script>

<svelte:window bind:innerWidth={width} onpointerdowncapture={touched} onkeydowncapture={touched} />

<div class="shell">
  <Header />
  <div class="shell-body">
    <Sidebar />
    <main class="content">
      {#if announce.banner}<AlarmBanner />{/if}
      <PageHeader />
      {#key nav.fresh}
      {#if nav.is(['home'])}<HomeScreen />
      {:else if device && cls && group}<DeviceScreen {group} {cls} {device} />
      {:else if cls && group}<ClassScreen {group} {cls} />
      {:else if group}{#key group.id}<GroupScreen {group} />{/key}
      {:else if r[0] === 'alarms' && r[1] === 'current'}<CurrentAlarmsScreen />
      {:else if r[0] === 'alarms' && r[1] === 'safeties'}<SafetiesScreen />
      {:else if r[0] === 'alarms' && r[1] === 'lockouts'}<LockoutsScreen />
      {:else if r[0] === 'alarms' && r[1] === 'maintenance'}<MaintenanceScreen />
      {:else if r[0] === 'analytics' && r.length === 1}<AnalyticsScreen />
      {:else if r[0] === 'analytics' && r[1] === 'events'}<EventsScreen />
      {:else if r[0] === 'analytics' && r[1] === 'trends'}<TrendsScreen />
      {:else if r[0] === 'analytics' && r[1] === 'io'}<IoScreen />
      {:else if report}<SettingsScreen page={report} />
      {:else if r[0] === 'settings' && r[1] === 'display'}<DisplayScreen />
      {:else if r[0] === 'settings' && r[1] === 'logic'}<LogicScreen />
      {:else if settings}<SettingsScreen page={settings} />
      {:else if node?.children}<div class="screen"><Landing nodes={node.children} stat={r[0] === 'alarms' ? alarmStat : undefined} /></div>
      {:else}<div class="screen"><p class="muted">This page is coming next.</p></div>
      {/if}
      {/key}
      <!-- The setup guide sits under the page it is pointing at, so it never covers a field -->
      {#if Guide}<Guide />{/if}
    </main>
  </div>
  {#if session.asking}<SignIn />{/if}
  {#if BuildPanel}<BuildPanel />{/if}
  {#if StartUp}<StartUp />{/if}
  {#if open.signal}<InstrumentSetup />{/if}
  <!-- Rebuilt for each pop-up, so one that opens straight after another starts with its own value -->
  {#if prompt.current}{#key prompt.current}<Prompt />{/key}{/if}
  {#if announce.urgent.length}<AlarmModal />{/if}
  {#if display.saver}<Screensaver />{/if}
  {#if system.restarting}<div id="restarting"><strong>Restarting the screen…</strong><span>The pumps keep running.</span></div>{/if}
</div>

<style>
  #restarting { position: absolute; inset: 0; z-index: 200; background: #000; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 20px; }
  #restarting span { font-size: 14px; color: var(--nav-inactive); }
</style>
