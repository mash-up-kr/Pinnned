import * as React from "react"

import {
  composeStories,
  isOpened,
  labelOf,
  loadStories,
  shownIn,
} from "../model/stories"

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
      className="flex min-h-dvh flex-wrap content-start gap-x-4 gap-y-8 bg-bg-neutral-weak p-4"
    >
      {stories.map(({ name, Story }) => (
        // 앱에서처럼 휴대폰 너비까지만 늘린다. 예시 자체가 더 넓으면 옆과 겹치지 않게 그만큼 준다
        <section
          key={name}
          className="flex max-w-[min(100%,375px)] flex-[1_1_320px] flex-col gap-3 min-[420px]:min-w-min"
        >
          <h2 className="border-b border-stroke-neutral-weak pb-2 text-[13px] leading-5 font-semibold text-fg-neutral-bold">
            {labelOf(name)}
          </h2>
          <div className="flex flex-col items-center">
            <Story />
          </div>
        </section>
      ))}
    </main>
  )
}
