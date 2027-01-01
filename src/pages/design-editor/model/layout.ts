import { describe } from "./layers"
import { readStyle } from "./styles"

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** 글자 한 덩어리가 화면에 놓인 모양 */
export interface TextShape {
  text: string
  lines: number
  /** 감싼 상자에 가려 일부가 보이지 않는다 */
  clipped: boolean
  /** 화면 옆으로 벗어났다 */
  outside: boolean
  /** 옆으로 넘겨 보는 목록 안이다. 벗어나 있는 것이 정상이다 */
  sideways: boolean
  /** 몇 줄까지 보이고 말줄임하는지 */
  clamp: string
  box: Box
  /** 고정된 층(하단 탭 등)끼리만 겹침을 비교한다. 스크롤 내용은 원래 그 아래로 지나간다 */
  layer: Element | null
}

const SLACK = 1

const overlaps = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > SLACK * 2 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > SLACK * 2

/** 고칠 수 있는 요소 하나가 화면에 놓인 모양 */
export interface BoxShape extends Pick<TextShape, "outside" | "sideways"> {
  el: Element
  name: string
}

function isSideways(el: Element, win: Window): boolean {
  for (let up = el.parentElement; up; up = up.parentElement)
    if (
      up.scrollWidth > up.clientWidth + SLACK &&
      /auto|scroll/.test(win.getComputedStyle(up).overflowX)
    )
      return true
  return false
}

const isOutside = ({ left, right }: Pick<Box, "left" | "right">, win: Window) =>
  left < -SLACK || right > win.innerWidth + SLACK

export function readBoxes(doc: Document): Array<BoxShape> {
  const win = doc.defaultView
  if (!win) return []
  return [...doc.querySelectorAll("[data-ds]")].map((el) => {
    const rect = el.getBoundingClientRect()
    return {
      el,
      name: describe(el),
      outside: rect.width > 0 && isOutside(rect, win),
      sideways: isSideways(el, win),
    }
  })
}

/** 화면에 보이는 글자마다 모양을 잰다. 같은 화면이면 항상 같은 순서다. */
export function readShapes(doc: Document): Array<TextShape> {
  const win = doc.defaultView
  if (!win) return []
  const shapes: Array<TextShape> = []
  for (const el of doc.body.querySelectorAll("*")) {
    const nodes = [...el.childNodes].filter(
      (n) => n.nodeType === 3 && n.textContent?.trim()
    )
    if (nodes.length === 0 || el.closest("script,style,noscript,.gm-style"))
      continue
    const range = doc.createRange()
    const rects = nodes.flatMap((n) => {
      range.selectNodeContents(n)
      return [...range.getClientRects()].filter((r) => r.width > 0)
    })
    const box = {
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    }
    // 한 줄 안에서도 조각마다 높이가 조금씩 다를 수 있다
    let lines = 0
    let lineBottom = -Infinity
    for (const r of [...rects].sort((a, b) => a.top - b.top))
      if ((r.top + r.bottom) / 2 > lineBottom) {
        lines++
        lineBottom = r.bottom
      }
    let clipped = false
    let clamp = "none"
    let layer: Element | null = null
    for (let up: Element | null = el; up && !layer; up = up.parentElement) {
      if (clamp === "none") clamp = readStyle(up, "clamp")
      const style = win.getComputedStyle(up)
      const r = up.getBoundingClientRect()
      const hides = (overflow: string) => /hidden|clip/.test(overflow)
      if (
        (hides(style.overflowX) &&
          (box.left < r.left - SLACK || box.right > r.right + SLACK)) ||
        (hides(style.overflowY) &&
          (box.top < r.top - SLACK || box.bottom > r.bottom + SLACK))
      )
        clipped = true
      if (/fixed|sticky/.test(style.position)) layer = up
    }
    shapes.push({
      text: el.textContent.trim().replace(/\s+/g, " "),
      lines,
      clipped,
      outside: isOutside(box, win),
      sideways: isSideways(el, win),
      clamp,
      box,
      layer,
    })
  }
  return shapes
}

/** 고치기 전에는 멀쩡했는데 고친 뒤 깨진 곳만 알려준다. */
export function findBreaks(
  before: Array<TextShape>,
  after: Array<TextShape>
): Array<string> {
  const found = new Set<string>()
  const name = ({ text }: TextShape) =>
    `‘${text.length > 14 ? `${text.slice(0, 14)}…` : text}’`
  after.forEach((now, i) => {
    const old = before[i]
    // 말줄임을 켜고 끄거나 줄 수를 바꿨으면 잘리고 나뉘는 것은 일부러 한 것이다
    const isMeant = old.clamp !== now.clamp
    if (!isMeant && old.lines === 1 && now.lines > 1)
      found.add(`${name(now)} 글자가 ${now.lines}줄로 나뉘어요`)
    if (!isMeant && !old.clipped && now.clipped)
      found.add(`${name(now)} 글자가 잘려요`)
    if (!old.outside && !old.sideways && now.outside)
      found.add(`${name(now)} 글자가 화면 밖으로 나가요`)
    for (let j = i + 1; j < after.length; j++)
      if (
        now.layer === after[j].layer &&
        overlaps(now.box, after[j].box) &&
        !overlaps(old.box, before[j].box)
      )
        found.add(`${name(now)}와 ${name(after[j])} 글자가 겹쳐요`)
  })
  return [...found]
}

/** 고친 뒤 새로 화면 옆으로 벗어난 요소. 안에 든 것은 따로 알리지 않는다. */
export function findEscapes(
  before: Array<BoxShape>,
  after: Array<BoxShape>
): Array<string> {
  const escaped = after.filter(
    (now, i) => now.outside && !before[i].outside && !before[i].sideways
  )
  return escaped
    .filter(({ el }) => !escaped.some((b) => b.el !== el && b.el.contains(el)))
    .map(({ name }) => `‘${name}’ 레이어가 화면 밖으로 나가요`)
}
