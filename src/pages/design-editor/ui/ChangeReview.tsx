import { X } from "lucide-react"

import { itemsOf } from "../model/pr"
import { ChangeShots, findShots } from "./ChangeShots"
import { ScreenList } from "./PrDialog"
import type { ShotSource } from "./ChangeShots"
import type { Subject } from "./Comparison"

/** 수정마다 그것 때문에 바뀌는 화면을 Before·After로 쭉 늘어놓는다 */
export function ChangeReview({
  css,
  subjects,
  edits,
  tokens,
  base,
  snapshots,
  usage,
  shots,
  onOpenScreen,
  onClose,
}: ShotSource & {
  subjects: Array<Subject>
  onOpenScreen: (path: string) => void
  onClose: () => void
}) {
  const items = itemsOf(edits, tokens, base).flatMap((item) => {
    const subject = subjects.find(({ id }) => id === item.id)
    return subject ? [{ ...item, subject }] : []
  })

  return (
    <section
      aria-label="바뀌는 곳 미리보기"
      className="absolute inset-y-0 right-0 left-60 z-10 overflow-y-auto bg-bg-neutral-solid"
    >
      <header className="sticky top-0 z-10 flex h-12 items-center justify-between border-b border-stroke-neutral-weak bg-bg-neutral-weak px-6">
        <h2 className="text-[13px] font-semibold">
          바뀌는 곳 미리보기
          <span className="pl-2 text-[11px] font-normal text-fg-neutral-solid">
            묶음마다 그 수정만 적용한 모습이에요. 점선은 바뀌는 곳을 알려주는
            표시예요.
          </span>
        </h2>
        <button
          type="button"
          aria-label="닫기"
          title="닫기 (Esc)"
          className="flex size-7 items-center justify-center rounded-[5px] hover:bg-bg-neutral-solid"
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      </header>
      <ol className="mx-auto flex w-fit flex-col gap-6 p-6">
        {items.map(({ id, key, label, changes, subject }, i) => {
          const found = findShots(
            { id, key, subject },
            { css, edits, tokens, base, snapshots, usage, shots }
          )
          const { screens, opened, waiting, isDone } = found
          const rest = (screens ?? []).filter(
            ({ name, open, everywhere }) =>
              !everywhere &&
              (!open || shots.has(open)) &&
              !opened.some((s) => s.name === name)
          )
          return (
            <li
              key={id}
              className="flex w-[712px] flex-col gap-4 rounded-xl bg-bg-neutral-weak p-6"
            >
              <div>
                <h3 className="text-[15px] leading-6 font-semibold">
                  {i + 1}. {label}
                </h3>
                <ul className="text-[13px] leading-5">
                  {changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
                <p role="status" className="pt-1 text-fg-neutral-solid">
                  {isDone
                    ? opened.length > 0
                      ? `화면 ${opened.length}개에서 바뀌어요.`
                      : "화면을 처음 열었을 때는 바뀌는 곳이 안 보여요."
                    : `쓰는 화면을 여는 중이에요${screens ? ` (${waiting}개 남음)` : ""}…`}
                </p>
              </div>
              <ChangeShots found={found} onOpenScreen={onOpenScreen} />
              {isDone && rest.length > 0 && (
                <div className="flex flex-col gap-2 text-fg-neutral-solid">
                  <p>
                    아래 화면은 확인 창이나 메뉴를 열어야 바뀌는 곳이 보여요.
                    이름을 누르면 그 화면이 열려요. 점선은 앱에서 직접 들어가야
                    해요.
                  </p>
                  <ScreenList screens={rest} onOpen={onOpenScreen} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
