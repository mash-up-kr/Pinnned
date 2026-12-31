import * as React from "react"

/** 바꾼 것을 모두 되돌리기 전에 묻는 창 */
export function ResetDialog({
  count,
  onReset,
  onClose,
}: {
  count: number
  onReset: () => void
  onClose: () => void
}) {
  const ref = React.useRef<HTMLDialogElement>(null)
  React.useEffect(() => ref.current?.showModal(), [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="reset-title"
      aria-describedby="reset-note"
      className="m-auto w-[320px] rounded-xl bg-bg-neutral-weak p-5 text-[13px] leading-5 text-fg-neutral-bold shadow-xl backdrop:bg-black/40"
      onClose={onClose}
      // 창 바깥(배경)을 누르면 닫는다
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <h2 id="reset-title" className="text-[15px] leading-6 font-semibold">
        바꾼 것을 모두 되돌릴까요?
      </h2>
      <p id="reset-note" className="pt-1 text-fg-neutral-solid">
        변경 {count}개가 사라져요. 실수로 눌렀다면 Ctrl+Z로 다시 가져올 수
        있어요.
      </p>
      <div className="flex justify-end gap-2 pt-5">
        <button
          type="button"
          className="h-8 rounded-lg border border-stroke-neutral-weak px-4 hover:bg-bg-neutral-solid"
          onClick={onClose}
        >
          취소
        </button>
        <button
          type="button"
          className="h-8 rounded-lg bg-bg-danger-solid px-4 font-semibold text-white hover:opacity-90"
          onClick={onReset}
        >
          모두 되돌리기
        </button>
      </div>
    </dialog>
  )
}
