<!-- A small picture for each step of the setup, so an abstract job has something to hang on:
     1 boxes inside boxes, 2 a board with its ports, 3 a plug going into a socket, 4 sliders being set, 5 a shield, 6 a signed sheet. -->
<script lang="ts">
  let { n }: { n: number } = $props()
</script>

<svg viewBox="0 0 160 96" width="160" height="96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if n === 1}
    <rect x="12" y="8" width="136" height="80" rx="8" />
    <rect x="24" y="24" width="52" height="52" rx="6" /><rect x="84" y="24" width="52" height="52" rx="6" />
    <rect x="32" y="36" width="14" height="14" rx="3" class="fill" /><rect x="52" y="36" width="14" height="14" rx="3" class="fill" /><rect x="32" y="56" width="14" height="14" rx="3" class="fill" />
    <rect x="92" y="36" width="14" height="14" rx="3" class="fill" /><rect x="112" y="36" width="14" height="14" rx="3" class="fill" />
  {:else if n === 2}
    <rect x="36" y="20" width="88" height="56" rx="8" /><rect x="58" y="36" width="44" height="24" rx="4" class="fill" />
    <path d="M52 20V8M72 20V8M92 20V8M112 20V8M52 88V76M72 88V76M92 88V76M112 88V76M36 38H22M36 58H22M138 38h-14M138 58h-14" />
  {:else if n === 3}
    <rect x="104" y="18" width="44" height="60" rx="8" /><circle cx="118" cy="40" r="4" class="fill" /><circle cx="134" cy="40" r="4" class="fill" /><path d="M120 60h12" />
    <path d="M12 48h22" /><rect x="34" y="34" width="30" height="28" rx="6" class="fill" /><path d="M64 42h16M64 54h16" /><path d="M86 48h10" stroke-dasharray="2 6" />
  {:else if n === 4}
    <path d="M20 24h120M20 48h120M20 72h120" /><circle cx="56" cy="24" r="9" class="fill" /><circle cx="104" cy="48" r="9" class="fill" /><circle cx="72" cy="72" r="9" class="fill" />
  {:else if n === 5}
    <path d="M80 8l44 14v24c0 22-18 36-44 44-26-8-44-22-44-44V22z" /><path d="M62 48l13 13 24-26" />
  {:else}
    <rect x="40" y="8" width="80" height="80" rx="8" /><path d="M56 28h48M56 42h48M56 56h24" /><path d="M58 76c8-12 12 6 20-4s10 4 22-4" />
  {/if}
</svg>

<style>
  svg { color: var(--action); }
  .fill { fill: var(--action-tint); }
</style>
