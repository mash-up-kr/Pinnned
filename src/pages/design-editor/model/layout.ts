import { FRAME } from "./frame"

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
  box: Box
  /** 고정된 층(하단 탭 등)끼리만 겹침을 비교한다. 스크롤 내용은 원래 그 아래로 지나간다 */
  layer: Element | null
}

const SLACK = 1

const overlaps = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > SLACK * 2 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > SLACK * 2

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
    let layer: Element | null = null
    for (let up: Element | null = el; up && !layer; up = up.parentElement) {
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
      outside: box.left < -SLACK || box.right > FRAME.width + SLACK,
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
    if (old.lines === 1 && now.lines > 1)
      found.add(`${name(now)} 글자가 ${now.lines}줄로 나뉘어요`)
    if (!old.clipped && now.clipped) found.add(`${name(now)} 글자가 잘려요`)
    if (!old.outside && now.outside)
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
