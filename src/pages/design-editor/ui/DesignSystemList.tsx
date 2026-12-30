import * as React from "react"

import {
  COMPONENTS,
  FOUNDATIONS,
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

/** 색·글자 스타일과 공통 컴포넌트 목록. 열어야 보이는 컴포넌트는 스토리까지 펼쳐 하나씩 고른다 */
export function DesignSystemList({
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
      aria-label="Design system"
      className="w-44 shrink-0 overflow-y-auto border-r border-stroke-neutral-weak bg-bg-neutral-weak p-2"
    >
      <h2 className="flex h-7 items-center px-2 font-semibold text-fg-neutral-solid">
        Foundations
      </h2>
      <ul>
        {FOUNDATIONS.map((name) => (
          <Row
            key={name}
            isOn={name === component}
            onClick={() => onOpen({ component: name })}
          >
            {titleOf(name)}
          </Row>
        ))}
      </ul>
      <h2 className="mt-3 flex h-7 items-center px-2 font-semibold text-fg-neutral-solid">
        Components
      </h2>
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
