<!-- Inline SVG icon from the embedded set. Each icon's shapes are built once and copied for every use. -->
<script lang="ts" module>
  import { iconNode, type IconNode } from '../icons/icons'

  const SVG_NS = 'http://www.w3.org/2000/svg'
  const shapes = new Map<string, DocumentFragment>()

  function build(nodes: IconNode, parent: Node) {
    for (const [tag, attrs, kids] of nodes) {
      const el = document.createElementNS(SVG_NS, tag)
      for (const k in attrs) el.setAttribute(k, String(attrs[k]))
      if (kids) build(kids, el)
      parent.appendChild(el)
    }
  }
  function shapesFor(name: string): DocumentFragment {
    let f = shapes.get(name)
    if (!f) { f = document.createDocumentFragment(); build(iconNode(name) ?? iconNode('circle') ?? [], f); shapes.set(name, f) }
    return f
  }
  function drawIcon(svg: SVGSVGElement, name: string) {
    const draw = (n: string) => svg.replaceChildren(shapesFor(n).cloneNode(true))
    draw(name)
    return { update: draw }
  }
</script>

<script lang="ts">
  let { name, size = 20, strokeWidth = 1.6 }: { name: string; size?: number; strokeWidth?: number } = $props()
</script>

<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" use:drawIcon={name}></svg>

<style>
  svg { flex: none; display: block; }
</style>
