import { selectorOf } from "./edits"
import { FRAME } from "./frame"
import type { Target } from "./edits"

/** 화면의 고칠 수 있는 요소 하나. 피그마의 레이어처럼 보여준다 */
export interface Layer {
  el: Element
  name: string
  depth: number
}

const isImage = (el: Element) => /^(?:img|svg)$/i.test(el.tagName)

/** 화면에서 나란히 놓인 글자가 붙어 읽히지 않게 요소마다 띄운다 */
const textOf = (el: Element): string =>
  el.firstElementChild
    ? [...el.childNodes]
        .map((n) => (n.nodeType === 1 ? textOf(n as Element) : n.textContent))
        .join(" ")
    : el.textContent

/** 요소 자신에게 붙은 이름: 글자, 설명, 안내 문구, 그림 파일 이름 */
function ownName(el: Element): string {
  const text = isImage(el) ? "" : textOf(el).trim().replace(/\s+/g, " ")
  const [, icon = ""] =
    /\blucide-([\w-]+)/.exec(el.getAttribute("class") ?? "") ?? []
  const src = el.getAttribute("src") ?? ""
  const [, file = ""] =
    (!/^(?:data|blob):/.test(src) && /([\w-]+)\.\w+(?:\?.*)?$/.exec(src)) || []
  return (
    text ||
    el.getAttribute("aria-label") ||
    el.getAttribute("alt") ||
    el.getAttribute("placeholder") ||
    icon ||
    file
  )
}

export function describe(el: Element): string {
  const { width, height } = el.getBoundingClientRect()
  const isLine =
    !el.firstChild &&
    Math.max(width, height) > 2 &&
    Math.min(width, height) <= 2
  const type = isImage(el)
    ? "Image"
    : el.tagName === "BUTTON"
      ? "Button"
      : /^(?:input|textarea|select)$/i.test(el.tagName)
        ? "Input"
        : [...el.childNodes].some((n) => n.nodeType === 3)
          ? "Text"
          : isLine
            ? "Line"
            : "Frame"
  // 구글 지도 안의 안내 문구는 이름으로 쓸 수 없다
  if (el.querySelector(".gm-style")) return `${type} · 지도`
  // 이름이 없으면 안에 든 것이나, 자신이 든 버튼·카드의 이름을 빌린다
  const holder = el.closest("button,a,li,[role=button]")
  const text =
    ownName(el) ||
    [...el.querySelectorAll("*")].map(ownName).find(Boolean) ||
    (holder && ownName(holder))
  if (!text) return type
  return `${type} · ${text.length > 14 ? `${text.slice(0, 14)}…` : text}`
}

/** 닫힌 창 안에 있거나, 화면 낭독기만 읽는 1px 글자는 보이지 않는다 */
function isShown(el: Element): boolean {
  const { width, height } = el.getBoundingClientRect()
  return (
    width > 0 &&
    height > 0 &&
    Math.max(width, height) > 1 &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  )
}

/** 화면 옆으로 나간 것은 뺀다. 아래쪽은 스크롤하면 보인다 */
function isOnScreen(el: Element): boolean {
  const { left, right } = el.getBoundingClientRect()
  return right > 0 && left < FRAME.width
}

export const findLayer = (doc: Document, target: Target): Element | undefined =>
  [...doc.querySelectorAll(selectorOf(target))].find(isShown)

/** 보이는 레이어를 화면에 놓인 순서대로. depth는 고칠 수 있는 바깥 레이어의 수 */
export function readLayers(doc: Document): Array<Layer> {
  const depths = new Map<Element, number>()
  const layers: Array<Layer> = []
  for (const el of doc.querySelectorAll("[data-ds]")) {
    const parent = el.parentElement?.closest("[data-ds]")
    const depth = parent ? (depths.get(parent) ?? 0) + 1 : 0
    depths.set(el, depth)
    if (isShown(el) && isOnScreen(el))
      layers.push({ el, name: describe(el), depth })
  }
  return layers
}
