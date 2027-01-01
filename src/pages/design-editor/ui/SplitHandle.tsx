const HALF = 0.5
/** 한쪽을 끝까지 줄여도 제목과 한두 줄은 보이게 남긴다 */
const MIN = 0.15
const clamp = (share: number) => Math.min(1 - MIN, Math.max(MIN, share))

/** 위아래 두 영역 사이의 경계선. 끌어서 나누고, 더블클릭하면 다시 반반이 된다. */
export function SplitHandle({
  share,
  onChange,
}: {
  /** 위쪽 영역의 몫 (0~1) */
  share: number
  onChange: (share: number) => void
}) {
  return (
    <div
      role="separator"
      aria-label="Layers와 Changes 높이 조절"
      aria-orientation="horizontal"
      aria-valuemin={MIN * 100}
      aria-valuemax={(1 - MIN) * 100}
      aria-valuenow={Math.round(share * 100)}
      tabIndex={0}
      title="끌어서 높이 조절 (더블클릭하면 반반)"
      // 선은 얇게 보이되 위아래 4px까지 잡힌다
      className="relative z-10 h-px shrink-0 cursor-row-resize touch-none bg-stroke-neutral-weak outline-none before:absolute before:inset-x-0 before:-inset-y-1 hover:before:bg-[#0d99ff]/40 focus-visible:before:bg-[#0d99ff]/40 active:before:bg-[#0d99ff]/40"
      onPointerDown={(e) => {
        // 앱 화면(iframe) 위로 나가도 계속 끌린다
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const el = e.currentTarget
        if (!el.hasPointerCapture(e.pointerId)) return
        const top = el.previousElementSibling?.getBoundingClientRect().top ?? 0
        const end = el.nextElementSibling?.getBoundingClientRect().bottom ?? 0
        if (end > top) onChange(clamp((e.clientY - top) / (end - top)))
      }}
      onDoubleClick={() => onChange(HALF)}
      onKeyDown={(e) => {
        const step = { ArrowUp: -0.05, ArrowDown: 0.05 }[e.key]
        if (!step) return
        e.preventDefault()
        onChange(clamp(share + step))
      }}
    />
  )
}
