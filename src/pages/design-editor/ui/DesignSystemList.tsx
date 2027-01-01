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
          isOn
            ? "bg-[#0d99ff]/15 font-semibold"
            : "text-fg-neutral-solid hover:bg-bg-neutral-solid",
          className
        )}
        onClick={onClick}
      >
        {children}
      </button>
    </li>
  )
}

/** 묶음의 제목. 목록을 내려도 어느 묶음인지 보이게 위에 붙어 있다 */
function Heading({ children }: { children: string }) {
  return (
    <h2 className="sticky top-0 bg-bg-neutral-weak px-4 pt-4 pb-2 text-[13px] leading-5 font-bold">
      {children}
    </h2>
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
      className="w-44 shrink-0 overflow-y-auto border-r border-stroke-neutral-weak bg-bg-neutral-weak"
    >
      <Heading>Foundations</Heading>
      <ul className="border-b border-stroke-neutral-weak px-2 pb-3">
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
      <Heading>Components</Heading>
      <ul className="px-2 pb-3">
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
