<!-- One line saying whether the person at the screen may change what is on it, and who can.
     needs: the role it takes. to: what that role can do here, e.g. "acknowledge alarms".
     With no role, `text` is shown as it is (pages that only report).
     built: the page has its controls, so someone who may use them needs no notice. -->
<script lang="ts">
  import Icon from './Icon.svelte'
  import { session, type Role } from '../stores/session.svelte'
  let { needs, to = '', text = '', built = false }: { needs?: Role; to?: string; text?: string; built?: boolean } = $props()

  const line = $derived.by(() => {
    if (!needs) return text
    const who = session.user?.name
    if (!who) return `View only. Sign in${needs === 'Factory' ? ' as Factory' : ''} to ${to}.`
    if (!session.can(needs)) return `Signed in as ${who}. Only Factory can ${to}.`
    return `Signed in as ${who}. The controls to ${to} are added in the next update.`
  })
  const open = $derived(!!needs && session.can(needs))
</script>

{#if !(open && built)}<p class="notice" class:open><Icon name={open ? 'check' : 'lock'} size={14} /> {line}</p>{/if}

<style>
  .notice { display: flex; align-items: center; gap: 7px; color: var(--text-secondary); font-size: 12px; }
  .open { color: #3F7A2E; }
</style>
