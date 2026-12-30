import * as React from "react"
import { X } from "lucide-react"

import { previewCss } from "../model/edits"
import { FRAME } from "../model/frame"
import { fetchScreens, itemsOf } from "../model/pr"
import { tokensOnly } from "../model/tokens"
import { captureScreens } from "./captureScreens"
import { Shot } from "./Comparison"
import { ScreenList } from "./PrDialog"
import type { Edit } from "../model/edits"
import type { AppScreen } from "../model/pr"
import type { DesignTokens } from "../model/tokens"
import type { Snapshot, Subject } from "./Comparison"

const SCALE = 0.8

/** 화면이 많아 보일 때가 되어야 그린다 */
function Pair({
  snapshot,
  selector,
  edits,
  tokens,
}: {
  snapshot: Snapshot
  selector: string
  edits: Array<Edit>
  tokens: DesignTokens
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [isSeen, setSeen] = React.useState(false)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      if (isIntersecting) setSeen(true)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const mark = `${selector}{outline:2px dashed #f0288a !important;outline-offset:3px !important}`
  return (
    <div
      ref={ref}
      className="flex gap-6"
      style={{ minHeight: FRAME.height * SCALE }}
    >
      {isSeen && (
        <>
          <Shot
            snapshot={snapshot}
            selector={selector}
            css={mark}
            title="Before"
            scale={SCALE}
          />
          <Shot
            snapshot={snapshot}
            selector={selector}
            css={previewCss(edits, tokens, snapshot.root) + mark}
            title="After"
            scale={SCALE}
          />
        </>
      )}
    </div>
  )
}

/** 수정마다 그것 때문에 바뀌는 화면을 Before·After로 쭉 늘어놓는다 */
export function ChangeReview({
  css,
  subjects,
  edits,
  tokens,
  base,
  snapshots,
  screenShots,
  onOpenScreen,
  onClose,
}: {
  /** 코드에 적힌 styles.css */
  css: string
  subjects: Array<Subject>
  edits: Array<Edit>
  tokens: DesignTokens
  base: DesignTokens
  /** 고칠 때 떠 둔 화면 */
  snapshots: Record<string, Snapshot>
  /** 주소 → 떠 둔 화면. 못 열었으면 null. 닫았다 열어도 다시 열지 않게 바깥에서 들고 있다 */
  screenShots: Map<string, Snapshot | null>
  onOpenScreen: (path: string) => void
  onClose: () => void
}) {
  const [usage, setUsage] = React.useState<Record<string, Array<AppScreen>>>({})
  const [, redraw] = React.useReducer((n: number) => n + 1, 0)
  const items = itemsOf(edits, tokens, base).flatMap((item) => {
    const subject = subjects.find(({ id }) => id === item.id)
    return subject ? [{ ...item, subject }] : []
  })
  const keys = JSON.stringify(
    items.map(({ key, subject }) => [subject.isToken ? "token" : "path", key])
  )

  React.useEffect(() => {
    const stopped = new AbortController()
    const wanted = JSON.parse(keys) as Array<["token" | "path", string]>
    void (async () => {
      const found = await Promise.all(
        wanted.map(async ([by, key]) => [
          key,
          await fetchScreens(by, key).catch((): Array<AppScreen> => []),
        ])
      )
      if (stopped.signal.aborted) return
      const next = Object.fromEntries(found) as Record<string, Array<AppScreen>>
      setUsage(next)
      const paths = Object.values(next).flatMap((screens) =>
        screens.flatMap(({ open }) =>
          open && !screenShots.has(open) ? [open] : []
        )
      )
      await captureScreens(
        [...new Set(paths)],
        (path, shot) => {
          screenShots.set(path, shot)
          if (!stopped.signal.aborted) redraw()
        },
        () => stopped.signal.aborted
      )
    })()
    return () => {
      stopped.abort()
    }
  }, [keys, screenShots])

  return (
    <section
      aria-label="바뀌는 화면 모아 보기"
      className="absolute inset-y-0 right-0 left-60 z-10 overflow-y-auto bg-bg-neutral-solid"
    >
      <header className="sticky top-0 z-10 flex h-12 items-center justify-between border-b border-stroke-neutral-weak bg-bg-neutral-weak px-6">
        <h2 className="text-[13px] font-semibold">
          바뀌는 화면 모아 보기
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
        {items.map(({ id, key, label, changes, subject }) => {
          const screens = usage[key] as Array<AppScreen> | undefined
          const opened = (screens ?? []).flatMap(({ name, open }) => {
            const snapshot = open && screenShots.get(open)
            return snapshot && snapshot.root.querySelector(subject.selector)
              ? [{ name, open, snapshot }]
              : []
          })
          const waiting = (screens ?? []).filter(
            ({ open }) => open && !screenShots.has(open)
          ).length
          const isDone = screens && waiting === 0
          const rest = (screens ?? []).filter(
            ({ name, open, everywhere }) =>
              !everywhere &&
              (!open || screenShots.has(open)) &&
              !opened.some((s) => s.name === name)
          )
          const seen =
            isDone && opened.length === 0 && id in snapshots
              ? snapshots[id]
              : undefined
          // 무엇 때문에 바뀌는지 보이도록 이 변경만 적용한다
          const pair = {
            selector: subject.selector,
            edits: edits.filter((e) => e.target.id === id),
            tokens: tokensOnly(id, css, tokens.vars, base),
          }
          return (
            <li
              key={id}
              className="flex w-[672px] flex-col gap-5 rounded-xl bg-bg-neutral-weak p-6"
            >
              <div>
                <h3 className="text-[15px] leading-6 font-semibold">{label}</h3>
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
              {opened.map(({ name, open, snapshot }) => (
                <div key={name}>
                  <button
                    type="button"
                    title="이 화면을 열어 확인하기"
                    className="pb-2 text-[13px] font-semibold hover:underline"
                    onClick={() => onOpenScreen(open)}
                  >
                    {name}
                  </button>
                  <Pair snapshot={snapshot} {...pair} />
                </div>
              ))}
              {seen && (
                <div>
                  <p className="pb-2 text-[13px] font-semibold">
                    고칠 때 본 화면
                  </p>
                  <Pair snapshot={seen} {...pair} />
                </div>
              )}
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
