import * as React from "react"

import type { Layer } from "../model/layers"
import { cn } from "@/shared/lib/utils"

/** 지금 화면의 레이어. 눌러서 고르고, 올리면 화면에 위치가 표시된다 */
export function LayerList({
  layers,
  selected,
  onSelect,
  onHover,
}: {
  layers: Array<Layer>
  selected: Element | null
  onSelect: (el: Element) => void
  onHover: (el: Element | null) => void
}) {
  const currentRef = React.useRef<HTMLButtonElement>(null)
  // 새 Chrome의 scrollIntoView는 Promise를 돌려주므로 반환하지 않는다
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest" })
  }, [selected])
  return (
    <ul className="pb-2" onMouseLeave={() => onHover(null)}>
      {layers.map(({ el, name, depth }, i) => (
        <li key={i}>
          <button
            ref={el === selected ? currentRef : undefined}
            type="button"
            aria-pressed={el === selected}
            title={name}
            className={cn(
              "block h-6 w-full truncate pr-2 text-left",
              el === selected ? "bg-[#e5f4ff]" : "hover:bg-bg-neutral-solid"
            )}
            // 깊은 레이어도 이름이 보이도록 들여쓰기를 멈춘다
            style={{ paddingLeft: 16 + Math.min(depth, 8) * 8 }}
            onMouseEnter={() => onHover(el)}
            onClick={() => onSelect(el)}
          >
            {name}
          </button>
        </li>
      ))}
    </ul>
  )
}
