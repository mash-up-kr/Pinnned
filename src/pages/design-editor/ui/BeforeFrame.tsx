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
    const from = elementsOf(doc)
    const to = elementsOf(win.document)
    const follow = (el: Element) => {
      const twin = to.at(from.indexOf(el))
      if (el.isConnected && twin)
        twin.scrollTo({
          left: el.scrollLeft,
          top: el.scrollTop,
          behavior: "instant",
        })
    }
    for (const el of from) if (el.scrollTop || el.scrollLeft) follow(el)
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
