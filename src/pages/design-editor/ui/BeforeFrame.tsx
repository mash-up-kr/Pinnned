import * as React from "react"

import { Still } from "./Comparison"
import type { FRAME } from "../model/frame"
import type { Snapshot } from "./Comparison"

/** 스냅샷에서 빠지는 것(takeSnapshot)을 빼고 세어야 양쪽의 순서가 같다 */
const elementsOf = (doc: Document) => [
  doc.documentElement,
  ...doc.body.querySelectorAll(
    `*:not(script,iframe,link,[data-testid="tanstack_devtools"],[data-testid="tanstack_devtools"] *)`
  ),
]

/** 고치기 전 화면. 고치는 화면을 스크롤하면 함께 움직인다 */
export function BeforeFrame({
  snapshot,
  scale,
  size,
  live,
}: {
  snapshot: Snapshot
  scale: number
  size: typeof FRAME
  live: React.RefObject<HTMLIFrameElement | null>
}) {
  const [win, setWin] = React.useState<Window | null>(null)

  React.useEffect(() => {
    const doc = live.current?.contentDocument
    if (!win || !doc) return
    const to = elementsOf(win.document)
    const twins = new Map(elementsOf(doc).map((el, i) => [el, to.at(i)]))
    const follow = (el: Element) => {
      // 스냅샷을 뜬 뒤에 생긴 것은 짝이 없다
      const twin = twins.get(el)
      if (el.isConnected && twin)
        twin.scrollTo({
          left: el.scrollLeft,
          top: el.scrollTop,
          behavior: "instant",
        })
    }
    for (const el of twins.keys()) if (el.scrollTop || el.scrollLeft) follow(el)
    const onScroll = (e: Event) =>
      follow(e.target === doc ? doc.documentElement : (e.target as Element))
    doc.addEventListener("scroll", onScroll, true)
    return () => doc.removeEventListener("scroll", onScroll, true)
  }, [win, live])

  return (
    <Still
      key={snapshot.html}
      snapshot={snapshot}
      title="고치기 전 화면"
      scale={scale}
      size={size}
      onLoad={setWin}
    />
  )
}
