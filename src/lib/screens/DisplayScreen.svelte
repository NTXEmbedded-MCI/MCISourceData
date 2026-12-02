<!-- Display: screensaver, logo, brightness, units and language. Anyone may change these, signed in or not,
     because they change how things are shown and never how the station runs. The logo is the exception:
     it needs a sign-in, so a passer-by cannot change whose name is on the panel. -->
<script lang="ts">
  import { display, BRIGHTNESS_CHOICES, LANGUAGES, SCREENSAVER_CHOICES, type Units } from '../stores/display.svelte'
  import floboy from '../assets/floboy-logo-white.png'
  import { events } from '../stores/events.svelte'
  import { session } from '../stores/session.svelte'

  // The customer's logo replaces FloBoy's in the top bar and on the screensaver. On the HMI the file comes
  // from a USB stick or a download; a browser shows its own file picker for the same step.
  let picker = $state<HTMLInputElement>()
  let problem = $state('')
  function chosen() {
    const file = picker?.files?.[0]
    if (!file) return
    problem = ''
    if (!file.type.startsWith('image/')) { problem = 'That file is not a picture.'; return }
    if (file.size > 500_000) { problem = 'That picture is too large. Use one under 500 KB.'; return }
    const reader = new FileReader()
    reader.onload = () => { display.logo = String(reader.result); events.log('change', `Logo changed to ${file.name}`, session.user?.name ?? '') }
    reader.readAsDataURL(file)
  }
  function useFloboy() { display.logo = null; if (picker) picker.value = ''; events.log('change', 'Logo changed back to FloBoy', session.user?.name ?? '') }
  const UNITS: { id: Units; label: string; eg: string }[] = [{ id: 'US', label: 'US', eg: 'psi, ft, gpm, °F' }, { id: 'Metric', label: 'Metric', eg: 'bar, m, m³/h, °C' }]
</script>

<div class="screen" id="screen-display">
  <section>
    <div class="label">Screensaver</div>
    <div class="card opt">
      <span class="what"><strong>Show after</strong><span class="muted">With no touch for this long, the screen goes dark and anyone signed in is signed out.</span></span>
      <span class="chips" id="saverChoices">{#each SCREENSAVER_CHOICES as m}<button type="button" class:on={display.screensaverMin === m} data-min={m} onclick={() => (display.screensaverMin = m)}>{m ? `${m} min` : 'Never'}</button>{/each}</span>
      <button type="button" class="btn quiet" id="saverNow" onclick={() => (display.saver = true)}>Show It Now</button>
    </div>
  </section>
  <section>
    <div class="label">Logo</div>
    <div class="card opt">
      <span class="logo"><img src={display.logo ?? floboy} alt="Current logo" id="logoPreview" /></span>
      <span class="what"><strong>{display.logo ? 'Your logo' : 'FloBoy logo'}</strong><span class="muted">{problem || 'Shown in the top bar and on the screensaver, both on black, so a white or light logo works best.'}</span></span>
      {#if session.can('Operator')}
        <input type="file" accept="image/png,image/svg+xml,image/jpeg,image/webp" bind:this={picker} onchange={chosen} id="logoFile" hidden />
        <button type="button" class="btn quiet" id="logoPick" onclick={() => picker?.click()}>Load From USB</button>
        {#if display.logo}<button type="button" class="btn quiet" id="logoReset" onclick={useFloboy}>Use FloBoy Logo</button>{/if}
      {:else}<span class="muted">Sign in to change it</span>{/if}
    </div>
  </section>
  <section>
    <div class="label">Brightness</div>
    <div class="card opt">
      <span class="what"><strong>Backlight</strong><span class="muted">Sets the panel's backlight. A browser on a PC does not dim.</span></span>
      <span class="chips" id="brightChoices">{#each BRIGHTNESS_CHOICES as b}<button type="button" class:on={display.brightness === b} data-bright={b} onclick={() => (display.brightness = b)}>{b} %</button>{/each}</span>
    </div>
  </section>
  <section>
    <div class="label">Units</div>
    <div class="card opt">
      <span class="what"><strong>Show values in</strong><span class="muted">Only how values are shown. Setpoints and limits are not changed.</span></span>
      <span class="chips" id="unitChoices">{#each UNITS as u}<button type="button" class:on={display.units === u.id} data-units={u.id} onclick={() => (display.units = u.id)}>{u.label}<small>{u.eg}</small></button>{/each}</span>
    </div>
  </section>
  <section>
    <div class="label">Language</div>
    <div class="card opt">
      <span class="what"><strong>Screen language</strong><span class="muted">Only English is translated so far.</span></span>
      <span class="chips" id="languageChoices">{#each LANGUAGES as l}<button type="button" class:on={display.language === l.name} disabled={!l.ready} onclick={() => (display.language = l.name)}>{l.name}{#if !l.ready}<small>Not translated yet</small>{/if}</button>{/each}</span>
    </div>
  </section>
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .opt { display: flex; align-items: center; gap: 12px; padding: 12px 14px; }
  .what { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .what strong { font-weight: 600; font-size: 14px; }
  .what .muted { font-size: 12px; }
  .chips { display: flex; gap: 6px; flex: none; }
  .chips button { min-height: 40px; padding: 2px 13px; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: var(--radius-btn); border: 1px solid var(--border-input); background: var(--bg-surface); font-weight: 600; cursor: pointer; }
  .chips button.on { background: var(--action); border-color: var(--action); color: #fff; }
  .chips button:disabled { color: var(--text-disabled); cursor: default; }
  .chips small { font-size: 10px; font-weight: 500; opacity: .85; }
  .btn { min-height: 40px; }
  .logo { width: 150px; height: 44px; flex: none; display: grid; place-items: center; border-radius: var(--radius-btn); background: #000; }
  .logo img { max-width: 130px; max-height: 30px; }
</style>
