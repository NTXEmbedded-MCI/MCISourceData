/* The setup wizard, switched off. `npm run build:nowizard` uses this file in place of
   src/lib/wizard (see vite.config.ts): the page then always shows the sample station, saves nothing,
   and the Add buttons say the wizard is not part of this version. */
export const WIZARD = false
const no = () => {}
export const addGroup = no, addClass: (...a: unknown[]) => void = no, addDevice: (...a: unknown[]) => void = no, askDelete: (...a: unknown[]) => void = no
export const factoryReset = () => false, importStart: (...a: unknown[]) => boolean = () => false, boot = no
export const structureBlocked = (): string | null => null
export const cameFrom = () => 'Template: 3 mains, jockey and PM pump'
export const changeGoal: (...a: unknown[]) => boolean = () => false, goalChoices = (): string[] => [], goalLabel = (): string => ''
export const addSignal: (...a: unknown[]) => void = no, removeSignal: (...a: unknown[]) => void = no, removeLineFill: (...a: unknown[]) => void = no
export const setupHolds = (..._a: unknown[]): string | null => null
export const setupShowing = () => false
export const incomplete = (..._a: unknown[]) => false, missing = (..._a: unknown[]): { text: string; route: string[]; fix: string; signal?: string }[] => []
export const Guide = null
export const addOn: (...a: unknown[]) => void = no, addOnChoices = (..._a: unknown[]): { id: string; label: string; blurb: string; why: string | null }[] => []
export const tourPage = (): null => null
export const SetupBanner = null
export const StartCard = null
export const StartUp = null
export const BuildPanel = null
export const stationEndpoints = (): { name: string; protocol: string; address: string }[] => [], portsSay = (..._a: unknown[]) => ''
export const setupPending = () => false, setupRunning = () => false, setupMark = (..._a: unknown[]): 'done' | 'now' | 'later' | null => null
