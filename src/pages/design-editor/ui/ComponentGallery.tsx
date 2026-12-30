import * as React from "react"

import {
  composeStories,
  isOpened,
  labelOf,
  loadStories,
  shownIn,
} from "../model/stories"
import { cn } from "@/shared/lib/utils"

/** 토스트는 3초 뒤 사라져 고를 틈이 없다. 이 창에서만 오래 남긴다 */
function keepToasts() {
  const { setTimeout } = window
  window.setTimeout = ((run: TimerHandler, ms = 0, ...rest: Array<unknown>) =>
    setTimeout(
      run,
      ms >= 3000 ? 2 ** 31 - 1 : ms,
      ...rest
    )) as typeof setTimeout
}

/** 편집기의 가운데 창에 뜨는, 공통 컴포넌트 하나의 스토리만 그리는 화면 */
export function ComponentGallery() {
  const [shown] = React.useState(() => shownIn(location.href))
  const [isFull, setFull] = React.useState(false)
  const [stories, setStories] = React.useState<
    ReturnType<typeof composeStories>
  >([])
  const rootRef = React.useRef<HTMLElement>(null)
  const opens = !!shown && isOpened(shown.component)

  React.useEffect(() => {
    if (!shown) return
    if (shown.component === "toast") keepToasts()
    void loadStories(shown.component).then((module) => {
      const all = composeStories(module)
      const one = all.find(({ name }) => name === shown.story) ?? all[0]
      setFull(module.default.parameters?.layout === "fullscreen")
      setStories(opens ? [one] : all)
    })
  }, [shown, opens])

  React.useEffect(() => {
    const button = rootRef.current?.querySelector("button")
    if (!opens || !button) return
    // 메뉴는 누르는 순간, 나머지는 눌렀다 뗄 때 열린다
    const timer = window.setTimeout(() => {
      button.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, button: 0 })
      )
      button.click()
    })
    return () => window.clearTimeout(timer)
  }, [stories, opens])

  return (
    <main
      ref={rootRef}
      className="flex min-h-dvh flex-col gap-8 bg-bg-neutral-weak py-6"
    >
      {stories.map(({ name, Story }) => (
        <section key={name} className="flex flex-col gap-3">
          <h2 className="px-4 text-[11px] leading-4 text-fg-neutral-solid">
            {labelOf(name)}
          </h2>
          <div className={cn("flex flex-col items-center", !isFull && "px-4")}>
            <Story />
          </div>
        </section>
      ))}
    </main>
  )
}
