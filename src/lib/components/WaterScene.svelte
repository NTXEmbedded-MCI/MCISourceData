<!-- Screensaver background: water. Layered waves in MCI blues sliding at different speeds, light glints
     on the surface, and drops that fall and ripple out. Inline SVG + CSS only. -->
<script lang="ts">
  import { WAVES, FALLS, GLINTS } from '../display/scene'

  // The scene is drawn 1024×600 and scaled up, from its centre, to cover a larger screen
  let w = $state(1024), h = $state(600)
  const scale = $derived(Math.max(1, w / 1024, h / 600))
</script>

<svelte:window bind:innerWidth={w} bind:innerHeight={h} />

<div class="water" style:transform="translate(-50%, -50%) scale({scale})">
  <svg class="sky" viewBox="0 0 1024 600" width="1024" height="600" aria-hidden="true">
    <defs>
      <linearGradient id="ws-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000000" /><stop offset=".7" stop-color="#000A14" /><stop offset="1" stop-color="#001226" /></linearGradient>
    </defs>
    <rect width="1024" height="600" fill="url(#ws-sky)" />
  </svg>
  {#each FALLS as f}<div class="fall" style="left:{f.x}px;animation-delay:{f.t}s"></div>{/each}
  {#each WAVES as w}
    <svg class="wave" class:reverse={w.reverse} viewBox="0 0 2048 600" width="2048" height="600" aria-hidden="true"
      style="--period:-{w.period}px;animation-duration:{w.speed}s">
      {#if w.fill === 'url(#ws-deep)'}<defs><linearGradient id="ws-deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00305E" /><stop offset="1" stop-color="#000E1C" /></linearGradient></defs>{/if}
      <path d={w.d} fill={w.fill} fill-opacity={w.opacity} />
    </svg>
  {/each}
  {#each FALLS as f}
    {#each [0, 1, 2] as j}<div class="ripple" style="left:{f.x - 60}px;animation-delay:{(f.t + 1.05 + j * 0.35).toFixed(2)}s"></div>{/each}
  {/each}
  {#each GLINTS as g}<div class="glint" style="left:{g.x}px;top:{g.y}px;width:{g.w}px;animation-delay:{g.delay}s;animation-duration:{g.dur}s"></div>{/each}
</div>

<style>
  .water { position: absolute; left: 50%; top: 50%; width: 1024px; height: 600px; }
  .sky, .wave { position: absolute; left: 0; top: 0; }
  .wave { animation: slide linear infinite; }
  .wave.reverse { animation-direction: reverse; }
  @keyframes slide { from { transform: translateX(0) } to { transform: translateX(var(--period)) } }
  .fall { position: absolute; top: -30px; width: 4px; height: 16px; border-radius: 2px 2px 4px 4px; z-index: 2; opacity: 0;
    background: linear-gradient(#BFE0FF00, #BFE0FF); animation: fall 7.2s cubic-bezier(.5,0,1,1) infinite; }
  @keyframes fall { 0% { transform: translateY(0); opacity: 0 } 2% { opacity: 1 } 14.5% { transform: translateY(442px); opacity: 1 } 15%, 100% { transform: translateY(442px); opacity: 0 } }
  .ripple { position: absolute; top: 404px; width: 120px; height: 22px; margin-top: -11px; border-radius: 50%; border: 1.5px solid rgba(191,224,255,.55); z-index: 4;
    transform: scale(.1); opacity: 0; animation: ripple 7.2s ease-out infinite; }
  @keyframes ripple { 0% { transform: scale(.1); opacity: 0 } 1% { opacity: .9 } 22% { transform: scale(1.6); opacity: 0 } 100% { transform: scale(1.6); opacity: 0 } }
  .glint { position: absolute; height: 2px; border-radius: 2px; background: rgba(221,238,255,.5); z-index: 4; opacity: 0; animation: glint 6s ease-in-out infinite; }
  @keyframes glint { 0%, 100% { opacity: 0; transform: translateX(0) } 50% { opacity: .8; transform: translateX(14px) } }
  @media (prefers-reduced-motion: reduce) { .water * { animation: none !important; } .fall, .ripple { display: none; } .glint { opacity: .4; } }
</style>
