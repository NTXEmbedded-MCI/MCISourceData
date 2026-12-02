/* Embedded icon set (offline): only the icons this app uses, copied from Lucide (lucide.dev, ISC licence).
   To add one, copy its node list from lucide.dev/icons into icons.json as "name": [["path", { "d": "…" }], …]. */
import data from './icons.json'

export type IconElement = [tag: string, attrs: Record<string, string | number>, children?: IconNode]
export type IconNode = IconElement[]
export const ICONS = data as unknown as Record<string, IconNode>
export const iconNode = (name: string): IconNode | undefined => ICONS[name]
