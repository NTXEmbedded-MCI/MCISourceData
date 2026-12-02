<!-- Status badge (guide §6.2): one word, one of five tones, the same on every screen. -->
<script lang="ts">
  import type { Tone } from '../data/logic'
  let { word, tone = 'standby' }: { word: string; tone?: Tone } = $props()
</script>

<span class="badge {tone}">{word}</span>

<style>
  .badge { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; border-radius: 999px; font-size: 11px; font-weight: 600;
    letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; flex: none; }
  .ok { background: var(--badge-ok-bg); color: #3F7A2E; }
  .ramp { background: var(--badge-ramp-bg); color: var(--badge-ramp-text); }
  .standby { background: var(--badge-standby-bg); color: #6B6E6D; }
  .warn { background: var(--badge-warn-bg); color: #A16207; }
  .fault { background: var(--badge-fault-bg); color: var(--badge-fault-text); }
</style>
