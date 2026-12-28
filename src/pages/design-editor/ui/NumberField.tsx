import * as React from "react"

import { parseLength, round } from "../model/number"
import { cn } from "@/shared/lib/utils"

// 한 번 잡고 바꾼 것마다 다른 번호. 실행 취소 한 번으로 함께 돌아간다
let lastStep = 0
const ARROW_MS = 800

/** 피그마의 숫자 칸: 직접 입력(12.5, 8+4, 10px), ↑↓(Shift는 10씩), 아이콘을 좌우로 끌어 조절 */
export function NumberField({
  icon,
  label,
  value,
  min,
  max = 999,
  unit = 1,
  disabled = false,
  changed,
  title = label,
  onChange,
}: {
  icon: string
  label: string
  value: number
  min: number
  max?: number
  /** ↑↓나 끌기 한 번에 바뀌는 크기 */
  unit?: number
  disabled?: boolean
  changed: boolean
  title?: string
  onChange: (value: number, step: number) => void
}) {
  // 지우고 다시 쓰는 동안에는 빈 칸을 그대로 둔다
  const [draft, setDraft] = React.useState<string | null>(null)
  const drag = React.useRef<{ x: number; from: number } | null>(null)
  const step = React.useRef(0)
  const arrowAt = React.useRef(0)
  const begin = () => (step.current = ++lastStep)
  const commit = (n: number) =>
    onChange(Math.min(max, Math.max(min, round(n))), step.current)
  // "8+", "10p"처럼 쓰는 중인 것은 틀린 것으로 보지 않는다
  const typed = draft?.replace(/[+\-*/.\sp]+$/i, "")
  const invalid = Boolean(typed) && parseLength(typed ?? "") === null

  return (
    <div
      title={invalid ? "숫자나 8+4 같은 계산식으로 적어 주세요" : title}
      className={cn(
        "flex h-6 w-full min-w-0 items-center rounded-[5px] border border-transparent bg-bg-neutral-solid focus-within:border-[#0d99ff] hover:border-stroke-neutral-weak focus-within:hover:border-[#0d99ff]",
        invalid &&
          "border-stroke-danger-solid focus-within:border-stroke-danger-solid hover:border-stroke-danger-solid focus-within:hover:border-stroke-danger-solid",
        disabled && "opacity-40"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex h-full min-w-6 shrink-0 touch-none items-center justify-center px-1 text-fg-neutral-solid select-none",
          !disabled && "cursor-ew-resize"
        )}
        onPointerDown={(e) => {
          if (disabled) return
          e.currentTarget.setPointerCapture(e.pointerId)
          begin()
          drag.current = { x: e.clientX, from: value }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const { x, from } = drag.current
          const next = Math.round(from / unit + (e.clientX - x) / 4) * unit
          if (round(next) !== value) commit(next)
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {icon}
      </span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        aria-invalid={invalid}
        disabled={disabled}
        value={draft ?? String(value)}
        className={cn(
          "h-full w-full min-w-0 bg-transparent outline-none",
          changed && "font-semibold text-[#0d99ff]"
        )}
        onFocus={(e) => {
          begin()
          e.currentTarget.select()
        }}
        onChange={(e) => {
          setDraft(e.target.value)
          // 계산식은 다 쓴 뒤에 반영한다
          if (/^-?\d+(?:\.\d+)?$/.test(e.target.value.trim()))
            commit(Number(e.target.value))
        }}
        onBlur={() => {
          const n = draft === null ? null : parseLength(draft)
          if (n !== null && n !== value) commit(n)
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
          e.preventDefault()
          setDraft(null)
          if (Date.now() - arrowAt.current > ARROW_MS) begin()
          arrowAt.current = Date.now()
          const by =
            (e.key === "ArrowUp" ? unit : -unit) * (e.shiftKey ? 10 : 1)
          commit(value + by)
        }}
      />
    </div>
  )
}
