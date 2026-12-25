import { FRAME } from "./frame"

/** 화면의 고칠 수 있는 요소 하나. 피그마의 레이어처럼 보여준다 */
export interface Layer {
  el: Element
  name: string
  depth: number
}

export function describe(el: Element): string {
  if (/^(?:img|svg)$/i.test(el.tagName)) return "Image"
  const type =
    el.tagName === "BUTTON"
      ? "Button"
      : [...el.childNodes].some((n) => n.nodeType === 3)
        ? "Text"
        : "Frame"
  // 구글 지도 안의 안내 문구는 이름으로 쓸 수 없다
  if (el.querySelector(".gm-style")) return `${type} · 지도`
  const text = el.textContent.trim().replace(/\s+/g, " ")
  const name = text.length > 14 ? `${text.slice(0, 14)}…` : text
  return name ? `${type} · ${name}` : type
}

/** 투명하거나 화면 옆으로 나간 것은 뺀다. 아래쪽은 스크롤하면 보인다 */
function isVisible(el: Element): boolean {
  const { width, height, left, right } = el.getBoundingClientRect()
  return (
    width > 0 &&
    height > 0 &&
    right > 0 &&
    left < FRAME.width &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  )
}

/** 보이는 레이어를 화면에 놓인 순서대로. depth는 고칠 수 있는 바깥 레이어의 수 */
export function readLayers(doc: Document): Array<Layer> {
  const depths = new Map<Element, number>()
  const layers: Array<Layer> = []
  for (const el of doc.querySelectorAll("[data-ds]")) {
    const parent = el.parentElement?.closest("[data-ds]")
    const depth = parent ? (depths.get(parent) ?? 0) + 1 : 0
    depths.set(el, depth)
    if (isVisible(el)) layers.push({ el, name: describe(el), depth })
  }
  return layers
}
