<!-- The forced setup, for Factory, on a panel that has not been set up: five steps, each opened by a pop-up
     with its name, a picture and what it does. While it runs nothing else can be reached. Most steps are a
     pop-up over the page they fill in; Protect shows the pages themselves, with the menu and top bar held
     and a bar along the bottom to move on. Anyone who is not Factory is told setup is not finished. -->
<script lang="ts">
  import { tick } from 'svelte'
  import Icon from '../components/Icon.svelte'
  import Sections from '../components/Sections.svelte'
  import { exportName, snapshot } from '../data/config'
  import { settingsPage } from '../data/settings'
  import { classSetup, deviceSetup, groupSetup } from '../data/setup'
  import { station } from '../data/station.svelte'
  import type { Device, Endpoint, IoKind } from '../data/types'
  import { nav } from '../stores/nav.svelte'
  import { prompt } from '../stores/prompt.svelte'
  import { session } from '../stores/session.svelte'
  import { system } from '../stores/system.svelte'
  import { addEndpoint, connect, DEVICE_TYPES, disconnect, endpoints, freePorts, IO, ioLabel, ioOf, MOST_PORTS, needed, onPoint, points, portsSay, PROTOCOLS, removeEndpoint, setPorts, setType, SETPOINT, slotLabel, slotsFor, spot, targets, typeWord, UNITS, used, usedBy, type Need, type Target } from './connect'
  import { ADDONS, addOnOf, setAddOn, begin, build, building, counted, FACTORY_PHONE, finish, go, held, MOST, move, PAGES, paged, rename, setCount, startOver, STEPS, stepOf, where } from './containers.svelte'
  import { changeGoal, demoStation, goalChoices, importStart } from './flow'
  import StepArt from './StepArt.svelte'

  const w = $derived(where())
  const count = $derived(counted(w))
  const step = $derived(stepOf())
  const intro = $derived(w.kind === 'intro' ? STEPS[step - 1] : null)
  const label = $derived(`Step ${step} of ${STEPS.length} · ${STEPS[step - 1]?.name ?? ''}`)
  const stuck = $derived(held())
  const pin = $derived(building() && paged())
  const page = $derived(PAGES[build.at] ?? (w.kind === 'details' && w.g ? { title: `${w.g.name}: Details`, text: 'Say what this group is for and choose its goal with the pencils. What it reads or runs on is connected in the next step.', route: ['home', w.g.id] } : null))
  /** Where this step is, in words: "Irrigation › Mains" */
  const crumbs = $derived([w.g && w.kind !== 'groups' ? (w.kind === 'pick' ? `Group Configuration · ${w.gi + 1} of ${station.groups.length}` : w.g.name) : '', w.c ? w.c.name : '', w.d ? w.d.name : ''].filter(Boolean).join(' › '))
  const ONE = { Groups: 'Group', Classes: 'Class', Devices: 'Device' } as Record<string, string>
  const ask = (n: number, name: string) => prompt.text({ title: `${ONE[count!.word]} ${n + 1} Name`, text: '', value: name, run: (v) => rename(n, v) })
  const askType = (d: Device) => prompt.choose({ title: `${d.name}: Device Type`, text: 'What kind of equipment is it?', options: DEVICE_TYPES, value: typeWord(d), run: (v) => setType(d, v) })

  /* Protect: the page itself is used, so the menu and top bar are held and the page is kept where the step put it */
  $effect(() => { document.body.classList.toggle('setup-pin', pin); return () => document.body.classList.remove('setup-pin') })
  $effect(() => {
    if (!pin || !page) return
    if (nav.route.join('/') !== page.route.join('/')) nav.go(page.route)
    if (w.kind === 'details' && !nav.editing) nav.editing = true
  })
  // A Group's details: its own section of the page is lit and brought into view
  $effect(() => { const lit = pin && w.kind === 'details'; document.body.classList.toggle('setup-details', lit); if (lit) { void build.at; tick().then(() => document.querySelector('#setup [data-section="Group"]')?.scrollIntoView({ block: 'center' })) } return () => document.body.classList.remove('setup-details') })
  // Add-Ons: what is added shows on the group's page behind the pop-up
  $effect(() => { if (w.kind === 'addons') { void build.at; void w.g?.classes.length; tick().then(() => document.querySelector('#filterRows, .addon')?.scrollIntoView({ block: 'center' })) } })

  /* Endpoints, and Connect: the endpoint being looked at, and which kind of its ports */
  let epId = $state('board')
  $effect(() => { if (build.at === 'connect') epId = 'board' })                  // Connect opens on the board, whichever endpoint was looked at last
  const ep = $derived(endpoints().find((e) => e.id === epId) ?? endpoints()[0])
  const kinds = $derived(IO.filter((k) => ep.ports[k.io] > 0))
  let wanted = $state<IoKind>('DI')
  const tab = $derived(kinds.some((k) => k.io === wanted) ? wanted : kinds[0]?.io ?? 'DI')
  const todo = $derived(w.kind === 'connect' ? needed() : [])
  const EP_FIELDS: ['name' | 'address' | 'make' | 'model' | 'version', string, string][] = [['name', 'What it is', ''], ['address', 'Access location', 'What identifies it on its protocol: a serial port and address, an IP address, a device ID.'], ['make', 'Make', ''], ['model', 'Model', ''], ['version', 'Version', '']]
  const editEp = (e: Endpoint, k: 'name' | 'address' | 'make' | 'model' | 'version', title: string, text: string) => prompt.text({ title: `${e.name}: ${title}`, text, value: e[k], run: (v) => (e[k] = v) })
  const editProtocol = (e: Endpoint) => prompt.choose({ title: `${e.name}: Protocol`, text: 'How does the controller talk to it?', options: PROTOCOLS, value: e.protocol, run: (v) => (e.protocol = v) })
  /** A new endpoint: what it is, then its protocol. Its ports and the rest are filled in on the right. */
  const newEndpoint = () => prompt.text({ title: 'New Endpoint: What Is It?', text: 'For example "Main Pump 1 Drive" or "Remote I/O Rack".', value: '', run: (name) =>
    prompt.choose({ title: `${name}: Protocol`, text: 'How does the controller talk to it?', options: PROTOCOLS, run: (protocol) => { epId = addEndpoint(name, protocol).id } }) })
  const askPorts = (e: Endpoint, io: IoKind) => prompt.number({ title: `${e.name}: ${ioLabel(io)} Ports`, text: '', unit: '', value: e.ports[io], min: 0, max: MOST_PORTS, run: (n) => setPorts(e, io, n) })

  function tap(p: string) {
    const i = onPoint(p)
    if (i) prompt.choose({ title: `${spot(p)}: ${i.name}`, text: `Serves ${usedBy(i)}.`, options: ['Change', 'Clear'], run: (v) => { disconnect(p); if (v === 'Change') where2(p) } })
    else where2(p)
  }
  /** Starting from something that is still needed: only the free ports that could carry it are offered */
  function fix(n: Need) {
    const free = freePorts(n.io)
    if (!free.length) return prompt.info({ title: n.text, text: `There is no free ${n.io.map((k) => ioLabel(k).toLowerCase()).join(' or ')} port. Go back to Endpoints to add ports, or clear a port that is used.`, rows: [] })
    prompt.choose({ title: n.text, text: 'Which port is it wired to?', options: free.map((f) => f.label), run: (v) => what(free.find((f) => f.label === v)!.point, n.target, n.slots) })
  }
  /** Which container the point serves: those with a reference this kind of point can fill, the Groups, and the station itself */
  function where2(p: string) {
    const io = ioOf(p), list = targets().filter((t) => !t.g || (!t.c && !t.d) || slotsFor(t, io).length > 1)
    prompt.choose({ title: `${spot(p)}: Where`, text: 'Which group, class or device does it serve?', options: list.map((t) => t.label), run: (v) => what(p, list.find((t) => t.label === v)!) })
  }
  function what(p: string, t: Target, only?: string[]) {
    const all = slotsFor(t, ioOf(p)), wantedOnes = only ? all.filter((x) => only.includes(x.key)) : all, slots = wantedOnes.length ? wantedOnes : all
    if (slots.length === 1) return called(p, t, slots[0].key)
    prompt.choose({ title: `${spot(p)}: What`, text: `What does it do for ${(t.d ?? t.c ?? t.g)!.name}?`, options: slots.map((x) => x.label), run: (v) => called(p, t, slots.find((x) => x.label === v)!.key) })
  }
  function called(p: string, t: Target, slot: string) {
    const own = (t.d ?? t.c ?? t.g)?.name, want = slot === 'other' ? '' : `${own} ${slotLabel(t, slot)}`, io = ioOf(p)
    prompt.text({ title: `${spot(p)}: Instrument Name`, text: '', value: want, run: (name) => {
      if (io !== 'AI' && io !== 'PC') return void connect({ point: p, target: t, slot, name })
      prompt.choose({ title: `${name}: Unit`, text: 'What does it measure in?', options: UNITS, run: (unit) => {
        if (slot !== 'pv') return void connect({ point: p, target: t, slot, name, unit })
        prompt.number({ title: `${t.g!.name}: Setpoint`, text: 'The value this group holds.', unit, value: SETPOINT[unit] ?? 50, min: 0, max: 10000, run: (setpoint) => { connect({ point: p, target: t, slot, name, unit, setpoint }) } })
      } })
    } })
  }

  /* Whenever Next is held, the main button does the thing that is needed, so nobody is left with a button that will not press */
  const must = $derived.by((): { label: string; run: () => void } | null => {
    if (!stuck) return null
    if (w.kind === 'details' && w.g) { const g = w.g; return { label: 'Choose Goal', run: () => prompt.choose({ title: `${g.name}: Goal`, text: 'What does this group do? What it reads or runs on is connected in the Connect step.', options: goalChoices(g), run: (v) => { changeGoal(g, v) } }) } }
    if (w.kind === 'endpoints') { const e = endpoints().find((x) => !x.address.trim()); return e ? { label: 'Enter Access Location', run: () => { epId = e.id; editEp(e, 'address', 'Access location', EP_FIELDS[1][2]) } } : null }
    if (w.kind === 'connect') { const n = todo[0]; return n ? { label: 'Connect Next', run: () => fix(n) } : null }
    if (w.kind === 'signoff') { const k = system.installer.name.trim() ? 'company' : 'name'; return { label: k === 'name' ? 'Enter Your Name' : 'Enter Company', run: () => sign(k, k === 'name' ? 'Your name' : 'Company') } }
    return null
  })
  const about = $derived(w.kind === 'about' ? (settingsPage('about')?.sections ?? []).slice(0, 2) : [])
  const SIGN: [keyof typeof system.installer, string][] = [['name', 'Your name'], ['company', 'Company'], ['date', 'Date']]
  const sign = (k: keyof typeof system.installer, label: string) => prompt.text({ title: label, text: '', value: system.installer[k], run: (v) => (system.installer[k] = v) })
  function saveRecipe() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([snapshot()], { type: 'application/json' })); a.download = exportName(); a.click(); URL.revokeObjectURL(a.href)
  }

  let picker = $state<HTMLInputElement>()
  async function picked() {
    const file = picker?.files?.[0]
    if (picker) picker.value = ''
    if (!file) return
    const text = await file.text()
    prompt.confirm({ title: `Load ${file.name}?`, text: 'Its groups, classes, devices, instruments and settings are made here, all in Off. Its name, site and passcodes are not copied: set them for this unit.', yes: 'Load File', run: () => importStart(text, file.name) })
  }
  const asFactory = () => { if (session.user) session.signOut(); session.askingAs = 'Factory'; session.asking = true }
</script>

{#snippet foot(nextLabel = 'Next')}
  <div class="foot">
    <button type="button" class="btn quiet" id="buildBack" onclick={() => move(-1)}>Back</button>
    {#if must}<button type="button" class="btn" id="buildMust" onclick={must.run}>{must.label}</button>
    {:else}<button type="button" class="btn" id="buildNext" disabled={!!stuck} onclick={() => move(1)}>{nextLabel}</button>{/if}
  </div>
{/snippet}

{#if build.on && !session.can('Factory')}
  <!-- Not Factory: the station cannot be used until setup is finished -->
  <div class="scrim middle" id="setupStop">
    <div class="card box welcome">
      <span class="badge"><Icon name="settings" size={28} /></span>
      <h2>{build.at === 'begin' ? 'This station is not set up yet' : 'Setup is not finished'}</h2>
      {#if build.at !== 'begin'}
        <p class="muted">It carries on from where it stopped.</p>
        <ul class="tokens" id="setupTokens">{#each STEPS as st, n (st.name)}<li class:done={!!build.done[n + 1]} class:now={n + 1 === step}><span>{n + 1}. {st.name}</span><span>{build.done[n + 1] ? `Done · ${build.done[n + 1]}` : n + 1 === step ? 'In progress' : 'To do'}</span></li>{/each}</ul>
      {/if}
      <button type="button" class="btn" id="startSignIn" onclick={asFactory}>{build.at === 'begin' ? 'Sign In as Factory' : 'Continue Setup'}</button>
      <span class="muted" id="startPhone">Not from the factory? Call <b>{FACTORY_PHONE}</b>.</span>
    </div>
  </div>
{:else if pin && page}
  <div class="pinbar" id="buildPanel" data-step={build.at}>
    <span class="count"><span class="label">Step {step} of {STEPS.length}</span><strong>{STEPS[step - 1]?.name}</strong></span>
    <span class="what"><strong id="buildTitle">{page.title}</strong><span id="buildText">{page.text}</span>{#if stuck}<b id="buildNeeds"><Icon name="triangle-alert" size={14} /> {stuck}</b>{/if}</span>
    <span class="btns">
      <button type="button" class="btn quiet" id="buildBack" onclick={() => move(-1)}>Back</button>
      {#if must}<button type="button" class="btn" id="buildMust" onclick={must.run}>{must.label}</button>
      {:else}<button type="button" class="btn" id="buildNext" disabled={!!stuck} onclick={() => move(1)}>Next</button>{/if}
    </span>
  </div>
{:else if building()}
  <div class="scrim" class:middle={build.at === 'begin' || build.at === 'done' || !!intro || w.kind === 'endpoints' || w.kind === 'connect' || w.kind === 'cfg' || w.kind === 'about'} id="buildPanel" role="dialog" aria-modal="true" aria-label="Setup" data-step={build.at}>
    <div class="card box" class:wide={w.kind === 'endpoints' || w.kind === 'connect' || w.kind === 'cfg' || w.kind === 'about'}>
      {#if build.at === 'begin'}
        <h2>Begin Setup</h2>
        <p class="muted">This panel has not been set up. Setup has six steps: {STEPS.map((x) => x.name).join(', ')}.</p>
        <div class="ways">
          <button type="button" class="btn" id="buildStart" onclick={begin}>Start Setup</button>
          <button type="button" class="btn quiet" id="buildRecipe" onclick={() => picker?.click()}>Load Configuration File</button>
          <button type="button" class="btn quiet" id="buildDemo" onclick={demoStation}>Demo Station</button>
          <input type="file" accept=".json,application/json" id="buildFile" bind:this={picker} onchange={picked} hidden />
        </div>
        <p class="muted small">A configuration file is a whole station, saved to USB from another panel. Loading one sets this panel up the same way.</p>

      {:else if intro}
        <span class="crumbs" id="buildStep">Step {step} of {STEPS.length}</span>
        <div class="art"><StepArt n={step} /></div>
        <h2 id="buildTitle">{intro.name}</h2>
        <p class="muted" id="buildText">{intro.text}</p>
        {@render foot('Begin')}

      {:else if build.at === 'done'}
        <h2>Setup Complete</h2>
        <p class="muted">Signed off by {system.installer.name}, {system.installer.company}. Now review the station: open each group and check it. When it is right, Start Up on Home checks the station and puts the groups in Auto.</p>
        <div class="ways">
          <button type="button" class="btn" id="buildFinish" onclick={finish}>Finish</button>
          <button type="button" class="btn quiet" id="buildSave" onclick={saveRecipe}>Save Configuration File</button>
        </div>
        <button type="button" class="over" id="buildBack" onclick={() => move(-1)}>Back</button>

      {:else if w.kind === 'endpoints'}
        <span class="crumbs">{label}</span>
        <h2 id="buildTitle">Endpoints</h2>
        <div class="cols">
          <div class="eps" id="buildEndpoints">
            {#each endpoints() as e (e.id)}<button type="button" class:on={e.id === ep.id} data-endpoint={e.id} onclick={() => (epId = e.id)}><strong>{e.name}</strong><span class="muted">{e.protocol}</span><span class="muted">{portsSay(e)}</span></button>{/each}
            <button type="button" class="more" id="buildAddEndpoint" onclick={newEndpoint}><Icon name="plus" size={16} /> Add Endpoint</button>
          </div>
          <div class="epform" id="buildEndpoint">
            {#each EP_FIELDS as [k, title, text] (k)}
              <button type="button" class="field" data-field={k} disabled={ep.id === 'board' && k === 'name'} onclick={() => editEp(ep, k, title, text)}><span class="n">{title}</span><span class="name">{ep[k] || '—'}</span>{#if !(ep.id === 'board' && k === 'name')}<Icon name="pencil" size={16} />{/if}</button>
              {#if k === 'name'}<button type="button" class="field" data-field="protocol" disabled={ep.id === 'board'} onclick={() => editProtocol(ep)}><span class="n">Protocol</span><span class="name">{ep.protocol}</span>{#if ep.id !== 'board'}<Icon name="pencil" size={16} />{/if}</button>{/if}
            {/each}
            <span class="label">Ports: how many of each kind</span>
            {#each IO as k (k.io)}
              <span class="port" data-port={k.io}><span>{k.label}</span>
                <button type="button" aria-label="One fewer" data-less disabled={ep.ports[k.io] <= 0} onclick={() => setPorts(ep, k.io, ep.ports[k.io] - 1)}>−</button><button type="button" class="num" data-count onclick={() => askPorts(ep, k.io)}>{ep.ports[k.io]}</button><button type="button" aria-label="One more" data-more disabled={ep.ports[k.io] >= MOST_PORTS} onclick={() => setPorts(ep, k.io, ep.ports[k.io] + 1)}>+</button></span>
            {/each}
            {#if ep.id !== 'board'}<button type="button" class="over" id="buildRemoveEndpoint" onclick={() => { removeEndpoint(ep); epId = 'board' }}>Remove this endpoint</button>{/if}
          </div>
        </div>
        {#if stuck}<p class="need" id="buildNeeds">{stuck}</p>{/if}
        {@render foot()}

      {:else if w.kind === 'connect'}
        <div class="head"><span><span class="crumbs">{label}</span><h2 id="buildTitle">{ep.name}</h2></span>
          <span class="tabs" id="buildTabs">{#each kinds as k (k.io)}<button type="button" class:on={tab === k.io} data-io={k.io} onclick={() => (wanted = k.io)}>{k.label} <b>{used(ep, k.io)}/{ep.ports[k.io]}</b></button>{/each}</span></div>
        {#if endpoints().length > 1}<div class="tabs" id="buildEps">{#each endpoints() as e (e.id)}<button type="button" class:on={e.id === ep.id} data-endpoint={e.id} onclick={() => (epId = e.id)}>{e.name}</button>{/each}</div>{/if}
        <div class="cols">
          <div class="points" id="buildPoints">
            {#each points(ep, tab) as p (p)}{@const i = onPoint(p)}
              <button type="button" class:on={!!i} data-point={p} onclick={() => tap(p)}><span class="pt">{spot(p)}</span>{#if i}<strong>{i.name}</strong><span class="muted">{usedBy(i)}</span>{:else}<span class="muted">Not used</span>{/if}</button>
            {/each}
            {#if !kinds.length}<p class="muted">This endpoint has no ports. Go back to Endpoints to give it some.</p>{/if}
          </div>
          <div class="todo" id="buildTodo">
            <span class="label">Still needed{todo.length ? ` (${todo.length})` : ''}</span>
            {#each todo as n (n.text)}<button type="button" data-need={n.text} onclick={() => fix(n)}><span>{n.text}</span><Icon name="arrow-right" size={16} /></button>{/each}
            {#if !todo.length}<p class="muted ok" id="buildNeeds">Every device and group has what it needs. Connect any other ports, then go on.</p>{:else}<p class="muted" id="buildNeeds">Tap one to pick its port.</p>{/if}
          </div>
        </div>
        {@render foot()}

      {:else if w.kind === 'cfg' && w.g}
        <span class="crumbs" id="buildWhere">{label} · {crumbs}</span>
        <h2 id="buildTitle">{(w.d ?? w.c ?? w.g).name}</h2>
        <div class="scroll" id="buildSetup"><Sections sections={w.d ? deviceSetup(w.c!, w.d) : w.c ? classSetup(w.g, w.c) : groupSetup(w.g)} slug="setup-{build.at}" canEdit /></div>
        {@render foot()}

      {:else if w.kind === 'about'}
        <span class="crumbs">{label}</span>
        <h2 id="buildTitle">The Station</h2>
        <div class="scroll" id="buildSetup"><Sections sections={about} slug="setup-about" canEdit /></div>
        {@render foot()}

      {:else if w.kind === 'signoff'}
        <span class="crumbs">{label}</span>
        <h2 id="buildTitle">Set Up By</h2>
        <div class="names" id="buildSign">
          {#each SIGN as [k, label] (k)}<button type="button" data-sign={k} onclick={() => sign(k, label)}><span class="n wide">{label}</span><span class="name">{system.installer[k] || '—'}</span><Icon name="pencil" size={16} /></button>{/each}
        </div>
        {#if stuck}<p class="need" id="buildNeeds">{stuck}</p>{/if}
        {@render foot('Sign Off')}

      {:else}
        <!-- Start Over sits up here, in the corner furthest from Next, so it is not hit by mistake -->
        <span class="toprow"><span class="crumbs" id="buildWhere">{label}{crumbs ? ` · ${crumbs}` : ''}</span><button type="button" class="over" id="buildOver" onclick={startOver}>Start Over</button></span>
        {#if count}
          <h2 id="buildTitle">Total {count.word}</h2>
          <div class="stepper" id="buildCount">
            <button type="button" aria-label="One fewer" id="buildLess" disabled={count.list.length <= 1} onclick={() => setCount(count.list.length - 1)}>−</button>
            <button type="button" class="num" id="buildNumber" aria-label="Enter the number" onclick={() => prompt.number({ title: `Total ${count.word}`, text: '', value: count.list.length, unit: '', min: 1, max: MOST, run: setCount })}>{count.list.length}</button>
            <button type="button" aria-label="One more" id="buildMore" disabled={count.list.length >= MOST} onclick={() => setCount(count.list.length + 1)}>+</button>
          </div>
          <div class="names" id="buildNames">
            {#each count.list as x, n (n)}
              <span class="pair"><button type="button" data-name={n} onclick={() => ask(n, x.name)}><span class="n">{n + 1}</span><span class="name">{x.name}</span><Icon name="pencil" size={16} /></button>
                {#if w.kind === 'devices'}<button type="button" class="kind" data-type={n} onclick={() => askType(x as Device)}>{typeWord(x as Device)}</button>{/if}</span>
            {/each}
          </div>
        {:else if w.kind === 'addons' && w.g}
          {@const g = w.g}
          <h2 id="buildTitle">Add-Ons</h2>
          <p class="muted">What else does <strong>{g.name}</strong> have? Each is connected in the next step.</p>
          <div class="asks" id="buildAddOns">
            {#each ADDONS as a (a.id)}{@const c = addOnOf(g, a.id)}
              <div class="ask" data-addon={a.id}>
                <span class="q"><strong>{a.label}</strong><span>{a.ask}</span></span>
                <span class="yn"><button type="button" class:on={!c} data-no onclick={() => setAddOn(g, a.id, 0)}>No</button><button type="button" class:on={!!c} data-yes onclick={() => { if (!c) setAddOn(g, a.id, a.many ? 2 : 1) }}>Yes</button></span>
                {#if c && a.many}
                  <span class="many"><span>How many?</span>
                    <button type="button" aria-label="One fewer" data-less disabled={c.devices.length <= 1} onclick={() => setAddOn(g, a.id, c.devices.length - 1)}>−</button><b data-count>{c.devices.length}</b><button type="button" aria-label="One more" data-more disabled={c.devices.length >= MOST} onclick={() => setAddOn(g, a.id, c.devices.length + 1)}>+</button></span>
                {/if}
              </div>
            {/each}
          </div>
        {:else if w.kind === 'pick' && w.g}
          <h2 id="buildTitle">Configure {w.g.name}</h2>
          <p class="muted">{w.gi ? `${station.groups[w.gi - 1].name} is configured. ` : ''}Group configuration: the classes, devices, add-ons and details of <strong>{w.g.name}</strong>.</p>
        {/if}
        {@render foot(w.kind === 'pick' ? 'Configure' : 'Next')}
      {/if}
    </div>
  </div>
{/if}

<style>
  /* Over everything, menu and top bar included, but light enough to watch the page fill in behind */
  .scrim { position: absolute; inset: 0; z-index: 40; background: rgba(0, 0, 0, .38); display: grid; align-items: center; justify-items: end; padding: 12px 16px; }
  .scrim.middle { justify-items: center; }
  .box { width: 330px; max-width: calc(100vw - 16px); max-height: calc(100vh - 24px); padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 10px 40px rgba(0, 0, 0, .35); }
  .middle .box { width: 440px; }
  .middle .box.wide { width: min(940px, calc(100vw - 24px)); height: min(560px, calc(100vh - 24px)); }
  h2 { font-size: 22px; font-weight: 700; line-height: 1.2; }
  .muted { font-size: 15px; line-height: 1.45; }
  .muted.small { font-size: 13px; }
  .crumbs { font-size: 13px; font-weight: 700; color: var(--action); }
  .art { display: grid; place-items: center; padding: 10px 0 4px; }
  .ways { display: flex; flex-direction: column; gap: 8px; }
  .ways .btn, .foot .btn { min-height: 48px; font-size: 16px; }
  .welcome { align-items: center; text-align: center; gap: 14px; padding: 26px 22px; }
  .welcome .btn { width: 100%; min-height: 56px; font-size: 18px; }
  .badge { width: 56px; height: 56px; display: grid; place-items: center; border-radius: 50%; background: var(--action-tint); color: var(--action); }
  .stepper { display: grid; grid-template-columns: 64px 1fr 64px; gap: 8px; }
  .stepper button { height: 64px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-input); font-size: 30px; font-weight: 700; cursor: pointer; }
  .stepper .num { font-size: 36px; font-weight: 800; background: var(--bg-surface); border: 2px solid var(--action); color: var(--action); }
  .stepper button:disabled { opacity: .35; cursor: default; }
  .names { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 0; }
  .pair { display: flex; gap: 6px; flex: none; }
  .names button { flex: 1; min-width: 0; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 4px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-size: 17px; font-weight: 600; text-align: left; cursor: pointer; color: inherit; }
  .names > button { flex: none; }
  .names .kind { flex: none; width: 104px; justify-content: center; padding: 4px 6px; font-size: 13px; text-align: center; color: var(--action); border-color: var(--action); }
  .names .n { width: 22px; flex: none; color: var(--text-secondary); font-size: 14px; }
  .names .n.wide { width: 96px; }
  .names .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .names :global(svg) { flex: none; color: var(--action); }
  .asks { display: flex; flex-direction: column; gap: 8px; }
  .ask { display: grid; grid-template-columns: 1fr auto; gap: 8px 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); }
  .q { display: flex; flex-direction: column; min-width: 0; }
  .q strong { font-size: 17px; }
  .q span { font-size: 13px; color: var(--text-secondary); }
  .yn { display: flex; }
  .yn button { min-width: 56px; min-height: 44px; border: 1px solid var(--action); background: var(--bg-surface); color: var(--action); font-size: 15px; font-weight: 700; cursor: pointer; }
  .yn button:first-child { border-radius: var(--radius-btn) 0 0 var(--radius-btn); border-right: 0; }
  .yn button:last-child { border-radius: 0 var(--radius-btn) var(--radius-btn) 0; }
  .yn button.on { background: var(--action); color: #fff; }
  .many { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; font-size: 14px; }
  .many span { flex: 1; }
  .many button { width: 48px; height: 44px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-input); font-size: 22px; font-weight: 700; cursor: pointer; }
  .many button:disabled { opacity: .35; }
  .many b { min-width: 24px; text-align: center; font-size: 20px; }
  .foot { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; margin-top: auto; }
  .foot .btn { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .toprow { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  .toprow .over { flex: none; align-self: flex-start; min-height: 32px; margin: -6px -8px 0 0; padding: 0 8px; font-size: 13px; white-space: nowrap; }
  .over { align-self: center; min-height: 36px; padding: 0 12px; border: 0; background: transparent; color: var(--text-secondary); font-size: 14px; text-decoration: underline; cursor: pointer; }
  .tokens { list-style: none; margin: 0; padding: 0; width: 100%; text-align: left; font-size: 14px; }
  .tokens li { display: flex; justify-content: space-between; gap: 10px; padding: 5px 0; border-top: 1px solid var(--card-border); color: var(--text-secondary); }
  .tokens li.done { color: var(--text-primary); }
  .tokens li.now { color: var(--action); font-weight: 700; }
  /* Endpoints and Connect: two columns */
  .cols { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 12px; }
  .eps, .epform, .todo { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 0; }
  .cols:has(.eps) { grid-template-columns: 300px minmax(0, 1fr); }
  .eps button { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; padding: 8px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); text-align: left; cursor: pointer; color: inherit; }
  .eps button.on { border: 2px solid var(--action); }
  .eps strong { font-size: 16px; }
  .eps .muted { font-size: 12px; }
  .eps .more { flex-direction: row; align-items: center; gap: 6px; min-height: 44px; border-style: dashed; color: var(--action); font-weight: 600; }
  .field { flex: none; min-height: 40px; display: flex; align-items: center; gap: 10px; padding: 2px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-size: 15px; font-weight: 600; text-align: left; cursor: pointer; color: inherit; }
  .field:disabled { cursor: default; opacity: 1; background: var(--bg-input); }
  .field .n { width: 120px; flex: none; color: var(--text-secondary); font-size: 13px; font-weight: 400; }
  .field .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .field :global(svg) { flex: none; color: var(--action); }
  .epform .label { margin-top: 4px; }
  .port { flex: none; display: grid; grid-template-columns: 1fr 48px 64px 48px; gap: 6px; align-items: center; font-size: 15px; }
  .port button { height: 40px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-input); font-size: 20px; font-weight: 700; cursor: pointer; }
  .port .num { background: var(--bg-surface); border-color: var(--action); color: var(--action); }
  .port button:disabled { opacity: .35; }
  .todo button { flex: none; min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 12px; border: 1px solid var(--status-fault); border-radius: var(--radius-btn); background: var(--bg-surface); font-size: 15px; font-weight: 600; text-align: left; cursor: pointer; color: inherit; }
  .todo button :global(svg) { flex: none; color: var(--action); }
  .todo .muted { font-size: 13px; }
  /* Connect */
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
  .head > span:first-child { display: flex; flex-direction: column; }
  .tabs { display: flex; gap: 6px; }
  .tabs button { min-height: 44px; padding: 0 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); font-size: 14px; font-weight: 600; cursor: pointer; color: inherit; }
  .tabs button.on { background: var(--action); border-color: var(--action); color: #fff; }
  .tabs b { font-weight: 700; opacity: .8; margin-left: 4px; }
  .points { min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: minmax(74px, auto); gap: 8px; align-content: start; }
  .points button { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 1px; padding: 6px 10px; border: 1px dashed var(--border-input); border-radius: var(--radius-btn); background: var(--bg-surface); text-align: left; cursor: pointer; color: inherit; min-width: 0; }
  .points button.on { border: 2px solid var(--action); }
  .points .pt { font-size: 12px; font-weight: 700; color: var(--action); }
  .points strong { font-size: 14px; font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .points .muted { font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .need { font-size: 14px; font-weight: 600; color: var(--status-fault); }
  .scroll { flex: 1; min-height: 0; overflow-y: auto; }
  /* Protect: a bar along the bottom, with the menu and top bar held */
  .pinbar { position: absolute; z-index: 35; left: 12px; right: 12px; bottom: 12px; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: var(--radius-card); background: var(--action); color: #fff; box-shadow: 0 8px 30px rgba(0, 0, 0, .35); }
  .pinbar .count { flex: none; display: flex; flex-direction: column; padding: 4px 10px; border: 1px solid rgba(255, 255, 255, .5); border-radius: var(--radius-btn); }
  .pinbar .label { font-size: 11px; color: #fff; opacity: .8; }
  .pinbar .what { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
  .pinbar .what strong { font-size: 18px; }
  .pinbar .what span { font-size: 15px; }
  .pinbar .btns { flex: none; display: flex; gap: 8px; }
  .pinbar .btn { min-height: 44px; font-size: 15px; background: #fff; color: var(--action); border: 1px solid #fff; }
  .pinbar .btn.quiet { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .6); }
  :global(body.setup-pin .sidebar), :global(body.setup-pin .top-bar) { pointer-events: none; opacity: .45; }
  :global(body.setup-pin main.content) { padding-bottom: 110px; }
  :global(body.setup-details #setup [data-section="Group"]) { outline: 3px solid var(--action); outline-offset: 6px; border-radius: var(--radius-card); }
  .pinbar .what b { display: flex; align-items: center; gap: 6px; margin-top: 2px; font-size: 15px; color: #FDE68A; }
  .pinbar .btn:disabled { opacity: .5; }
</style>
