import * as React from "react"

import { cn } from "@/shared/lib/utils"

/** 피그마의 숫자 칸: 직접 입력, ↑↓(Shift는 10씩), 아이콘을 좌우로 끌어 조절 */
export function NumberField({
  icon,
  label,
  value,
  min,
  disabled,
  changed,
  title,
  onChange,
}: {
  icon: string
  label: string
  value: number
  min: number
  disabled: boolean
  changed: boolean
  title: string
  onChange: (value: number) => void
}) {
  // 지우고 다시 쓰는 동안에는 빈 칸을 그대로 둔다
  const [draft, setDraft] = React.useState<string | null>(null)
  const drag = React.useRef<{ x: number; from: number } | null>(null)
  const commit = (n: number) =>
    onChange(Math.min(999, Math.max(min, Math.round(n))))

  return (
    <div
      title={title}
      className={cn(
        "flex h-6 min-w-0 items-center rounded-[5px] border border-transparent bg-bg-neutral-solid focus-within:border-[#0d99ff] hover:border-stroke-neutral-weak focus-within:hover:border-[#0d99ff]",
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
          drag.current = { x: e.clientX, from: value }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const next = drag.current.from + (e.clientX - drag.current.x) / 4
          if (Math.round(next) !== value) commit(next)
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
        disabled={disabled}
        value={draft ?? String(value)}
        className={cn(
          "h-full w-full min-w-0 bg-transparent pr-1 outline-none",
          changed && "font-semibold text-[#0d99ff]"
        )}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setDraft(e.target.value)
          if (/^-?\d+$/.test(e.target.value.trim()))
            commit(Number(e.target.value))
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
          e.preventDefault()
          setDraft(null)
          commit(value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1))
        }}
      />
    </div>
  )
}
