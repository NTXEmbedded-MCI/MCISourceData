/* Makes a whole card tappable. The card's own button sits inside it, so a tap anywhere on the card
   (button included) does the same thing, and the button keeps it clear where to tap. */
export function tap(node: HTMLElement, fn: () => void) {
  let run = fn
  const onClick = () => run()
  node.addEventListener('click', onClick)
  node.style.cursor = 'pointer'
  return { update(next: () => void) { run = next }, destroy() { node.removeEventListener('click', onClick) } }
}
