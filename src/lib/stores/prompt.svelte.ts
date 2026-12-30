/* One pop-up at a time, asked for by any screen: a yes/no confirmation, a number typed on a keypad,
   words typed on an on-screen keyboard, or a pick from a list.
   Prompt.svelte draws it. Nothing is changed until the person confirms. */
export interface Confirm { kind: 'confirm'; title: string; text: string; yes: string; run: () => void
  /** What the other button says, when "Cancel" is not the right word */
  no?: string
  /** 'go': a green edge and a green button, for Start Up */
  tone?: 'go' }
export interface NumberEntry { kind: 'number'; title: string; text: string; unit: string; value: number; min: number; max: number; run: (n: number) => void }

export interface TextEntry { kind: 'text'; title: string; text: string; value: string; run: (s: string) => void }
export interface Choose { kind: 'choose'; title: string; text: string; options: string[]; value?: string; run: (s: string) => void
  /** With this, tapping an option only marks it, and a button with this label submits it. Without it, tapping an option chooses it. */
  confirm?: string }
/** Something to read, with nothing to decide: rows of facts and a Close button */
export interface Info { kind: 'info'; title: string; text: string; rows: string[][] }

class Prompt {
  current = $state<Confirm | NumberEntry | TextEntry | Choose | Info | null>(null)
  confirm(p: Omit<Confirm, 'kind'>) { this.current = { kind: 'confirm', ...p } }
  number(p: Omit<NumberEntry, 'kind'>) { this.current = { kind: 'number', ...p } }
  text(p: Omit<TextEntry, 'kind'>) { this.current = { kind: 'text', ...p } }
  choose(p: Omit<Choose, 'kind'>) { this.current = { kind: 'choose', ...p } }
  info(p: Omit<Info, 'kind'>) { this.current = { kind: 'info', ...p } }
  close() { this.current = null }
}
export const prompt = new Prompt()
