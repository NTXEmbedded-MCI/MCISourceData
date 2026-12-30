/* The setup wizard, first part: building a station on the page's own screens. Everything the rest of
   the page needs from it comes through this file, and src/lib/wizard-off.ts offers the same names doing
   nothing, so the whole folder can be left out of a build (npm run build:nowizard) or deleted.

     structure.ts      adding and deleting Groups, Classes, Devices and signals
     recipes.ts        the prefilled Groups and Classes offered when adding
     flow.ts           the questions asked when a button is tapped
     store.svelte.ts   what the panel remembers; the demo, a blank station, a station from a file
     StartCard.svelte  Home while the station has no Groups
     ready.ts          whether each Group is complete, and what it is missing
     tour.svelte.ts    the setup tour: its stops
     Guide.svelte      the tour itself: the dark, the floating bar and the Review panel
     SetupBanner.svelte  Home, while setup is unfinished
     tourPage.ts       Settings › Utilities › Setup Tour
     commission.svelte.ts Start Up: the checks, the signal proof and the commissioning record
     StartUp.svelte    its panel
     containers.svelte.ts  the forced setup: every Group, Class, Device and Instrument made as names
     BuildPanel.svelte     its pop-up */
export const WIZARD = true
export { addGroup, addClass, addDevice, addOn, addOnChoices, addSignal, askDelete, changeGoal, goalChoices, importStart, removeLineFill, removeSignal } from './flow'
export { goalLabel } from './recipes'
export { structureBlocked } from './structure'
export { boot, cameFrom, factoryReset } from './store.svelte'
export { incomplete, missing } from './ready'
export { holds as setupHolds, setupShowing } from './commission.svelte'
export { default as StartUp } from './StartUp.svelte'
export { tourPage } from './tourPage'
export { default as SetupBanner } from './SetupBanner.svelte'
export { default as Guide } from './Guide.svelte'
export { default as StartCard } from './StartCard.svelte'
export { default as BuildPanel } from './BuildPanel.svelte'
export { endpoints as stationEndpoints, portsSay } from './connect'
export { building as setupRunning, markOf as setupMark, pending as setupPending } from './containers.svelte'
