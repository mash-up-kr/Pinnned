import * as React from "react"

import {
  COMPONENTS,
  isOpened,
  labelOf,
  loadStories,
  titleOf,
} from "../model/stories"
import type { Shown } from "../model/stories"
import { cn } from "@/shared/lib/utils"

function Row({
  isOn,
  className,
  children,
  onClick,
}: {
  isOn: boolean
  className?: string
  children: string
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={isOn || undefined}
        className={cn(
          "block h-7 w-full truncate rounded-[5px] px-2 text-left",
          isOn ? "bg-[#0d99ff]/15 font-semibold" : "hover:bg-bg-neutral-solid",
          className
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </li>
  )
}

/** 공통 컴포넌트 목록. 열어야 보이는 컴포넌트는 스토리까지 펼쳐 하나씩 고른다 */
export function ComponentList({
  shown,
  onOpen,
}: {
  shown: Shown
  onOpen: (next: Shown) => void
}) {
  const { component } = shown
  const [stories, setStories] = React.useState<Array<string>>([])
  React.useEffect(() => {
    if (!isOpened(component)) return
    let stale = false
    void loadStories(component).then(
      (module) => !stale && setStories(module.__namedExportsOrder)
    )
    return () => {
      stale = true
      setStories([])
    }
  }, [component])

  return (
    <nav
      aria-label="Components"
      className="w-44 shrink-0 overflow-y-auto border-r border-stroke-neutral-weak bg-bg-neutral-weak p-2"
    >
      <ul>
        {COMPONENTS.map((name) => (
          <React.Fragment key={name}>
            <Row
              isOn={name === component && stories.length < 2}
              onClick={() => onOpen({ component: name })}
            >
              {titleOf(name)}
            </Row>
            {name === component &&
              stories.length > 1 &&
              stories.map((story, i) => (
                <Row
                  key={story}
                  isOn={shown.story ? shown.story === story : i === 0}
                  className="pl-5"
                  onClick={() => onOpen({ component, story })}
                >
                  {labelOf(story)}
                </Row>
              ))}
          </React.Fragment>
        ))}
      </ul>
    </nav>
  )
}
