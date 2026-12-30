<!-- Sign In / Sign Out pop-up. Pick who you are (Operator or Factory), then enter the 4-digit passcode
     on the keypad. It is only built while it is showing. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { session, USERS, type Role, type User } from '../stores/session.svelte'

  let who = $state<User | null>(USERS.find((u) => u.role === session.askingAs) ?? null)
  session.askingAs = null
  let code = $state('')
  let wrong = $state(false)

  function press(key: string) {
    wrong = false
    if (key === 'back') { code = code.slice(0, -1); return }
    if (code.length >= 4) return
    code += key
    if (code.length === 4 && who && !session.signIn(who.role, code)) { wrong = true; code = '' }
  }
  const close = () => (session.asking = false)

  // Changing a passcode: your own asks for the current one first; then the new one, twice.
  let changing = $state<Role | null>(null)
  let step = $state<'current' | 'new' | 'again'>('new')
  let first = $state('')
  let entry = $state('')
  let note = $state('')
  let done = $state('')
  function change(role: Role) { changing = role; step = session.user?.role === role ? 'current' : 'new'; entry = first = note = done = '' }
  const ASK = { current: 'Enter your current passcode.', new: 'Enter the new 4-digit passcode.', again: 'Enter the new passcode again.' }
  function type(key: string) {
    note = ''
    if (key === 'back') { entry = entry.slice(0, -1); return }
    if (entry.length >= 4) return
    entry += key
    if (entry.length < 4 || !changing) return
    const code = entry
    entry = ''
    if (step === 'current') { if (session.isMine(code)) step = 'new'; else note = 'That is not the current passcode.' }
    else if (step === 'new') { first = code; step = 'again' }
    else if (code !== first) { step = 'new'; first = ''; note = 'The two did not match. Start again.' }
    else if (session.changePasscode(changing, code)) { done = `${changing} passcode changed.`; changing = null }
  }
</script>

<div class="scrim" id="signIn" role="dialog" aria-modal="true" aria-label={session.user ? 'Sign Out' : 'Sign In'}>
  <div class="card box">
    <div class="head">
      <h2>{changing ? `${changing} Passcode` : session.user ? 'Sign Out' : who ? `Passcode for ${who.name}` : 'Sign In'}</h2>
      <button type="button" class="x" aria-label="Close" onclick={close}><Icon name="x" size={20} /></button>
    </div>

    {#if session.user && changing}
      <div class="dots" class:wrong={!!note} aria-label="{entry.length} of 4 digits entered">
        {#each [0, 1, 2, 3] as i}<span class:on={i < entry.length}></span>{/each}
      </div>
      <p class="hint" class:wrong={!!note} id="passcodeHint">{note || ASK[step]}</p>
      <div class="keys" id="passcodePad">
        {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as k}<button type="button" data-key={k} onclick={() => type(k)}>{k}</button>{/each}
        <button type="button" class="small" onclick={() => (changing = null)}>Back</button>
        <button type="button" data-key="0" onclick={() => type('0')}>0</button>
        <button type="button" class="small" aria-label="Delete last digit" onclick={() => type('back')}><Icon name="arrow-left" size={20} /></button>
      </div>
    {:else if session.user}
      <div class="me"><span class="avatar" style:background={session.user.color}>{session.user.initials}</span>
        <span><strong>{session.user.name}</strong><span class="muted">{session.user.blurb}</span></span></div>
      <p class="muted">Signed out, the screen goes back to view only.</p>
      <div class="actions"><button type="button" class="btn quiet" onclick={close}>Cancel</button><button type="button" class="btn" id="signOutNow" onclick={() => session.signOut()}>Sign Out</button></div>
      <div class="links" id="passcodeLinks">
        {#if done}<span class="ok" id="passcodeDone"><Icon name="check" size={14} /> {done}</span>{/if}
        <button type="button" class="link" data-change={session.user.role} onclick={() => change(session.user!.role)}>Change My Passcode</button>
        {#if session.user.role === 'Factory'}<button type="button" class="link" data-change="Operator" onclick={() => change('Operator')}>Change Operator Passcode</button>{/if}
      </div>
    {:else if !who}
      <p class="muted">Who is signing in?</p>
      {#each USERS as u (u.role)}
        <button type="button" class="user" data-role={u.role} onclick={() => { who = u; code = ''; wrong = false }}>
          <span class="avatar" style:background={u.color}>{u.initials}</span>
          <span><strong>{u.name}</strong><span class="muted">{u.blurb}</span></span>
          <Icon name="chevron-right" size={18} />
        </button>
      {/each}
    {:else}
      <div class="dots" class:wrong aria-label="{code.length} of 4 digits entered">
        {#each [0, 1, 2, 3] as i}<span class:on={i < code.length}></span>{/each}
      </div>
      <p class="hint" class:wrong id="signInHint">{wrong ? 'Wrong passcode. Try again.' : 'Enter the 4-digit passcode.'}</p>
      <div class="keys" id="keypad">
        {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as k}<button type="button" data-key={k} onclick={() => press(k)}>{k}</button>{/each}
        <button type="button" class="small" onclick={() => (who = null)}>Back</button>
        <button type="button" data-key="0" onclick={() => press('0')}>0</button>
        <button type="button" class="small" aria-label="Delete last digit" onclick={() => press('back')}><Icon name="arrow-left" size={20} /></button>
      </div>
    {/if}
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 50; background: var(--scrim); display: grid; place-items: center; }
  .box { width: 340px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .head { display: flex; align-items: center; justify-content: space-between; }
  h2 { font-size: 18px; font-weight: 700; }
  .x { width: 40px; height: 40px; display: grid; place-items: center; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; margin: -6px -8px -6px 0; }
  .user, .me { display: flex; align-items: center; gap: 12px; text-align: left; }
  .user { min-height: 64px; padding: 10px 12px; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-surface); cursor: pointer; }
  .user > span:nth-child(2), .me > span:nth-child(2) { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  strong { font-size: 15px; font-weight: 600; }
  .muted { font-size: 12px; }
  .avatar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 50%; color: #fff; font-weight: 700; font-size: 13px; }
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; padding-top: 8px; border-top: 1px solid var(--divider); }
  .link { min-height: 36px; padding: 0; border: 0; background: transparent; color: var(--action); font-weight: 600; font-size: 13px; text-decoration: underline; cursor: pointer; }
  .ok { width: 100%; display: flex; align-items: center; gap: 5px; color: #3F7A2E; font-weight: 600; font-size: 13px; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; }
  .dots { display: flex; justify-content: center; gap: 14px; padding: 6px 0 0; }
  .dots span { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--border-input); }
  .dots .on { background: var(--action); border-color: var(--action); }
  .dots.wrong span { border-color: var(--status-fault); }
  .hint { text-align: center; font-size: 12px; color: var(--text-secondary); }
  .hint.wrong { color: var(--status-fault); font-weight: 600; }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .keys button { height: 52px; display: grid; place-items: center; border: 1px solid var(--card-border); border-radius: var(--radius-btn); background: var(--bg-input);
    font-size: 20px; font-weight: 600; cursor: pointer; }
  .keys .small { font-size: 13px; color: var(--text-secondary); }
</style>
