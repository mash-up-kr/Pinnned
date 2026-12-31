import * as React from "react"
import { X } from "lucide-react"

import { previewCss } from "../model/edits"
import { FRAME } from "../model/frame"
import { itemsOf } from "../model/pr"
import { tokensOnly } from "../model/tokens"
import { systemUrlOf } from "../model/stories"
import { Shot, Still } from "./Comparison"
import { ScreenList } from "./PrDialog"
import type { Edit } from "../model/edits"
import type { AppScreen } from "../model/pr"
import type { DesignTokens } from "../model/tokens"
import type { Snapshot, Subject } from "./Comparison"

const SCALE = 0.8
const PAIR_WIDTH = FRAME.width * SCALE
/** 디자인 시스템 항목은 작게 보여준다. 자른 둘레의 여백과 가장 긴 높이 */
const ROOM = 8
const CROP_HEIGHT = 320
const OVERLAY = "[role=dialog],[role=alertdialog],[role=menu]"

interface PairProps {
  snapshot: Snapshot
  selector: string
  edits: Array<Edit>
  tokens: DesignTokens
}

const markOf = (selector: string) =>
  `${selector}{outline:2px dashed #f0288a !important;outline-offset:3px !important}`

/** 화면이 많아 보일 때가 되어야 그린다 */
function Lazy({
  minHeight,
  children,
}: React.PropsWithChildren<{ minHeight: number }>) {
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
  return (
    <div ref={ref} className="flex gap-6" style={{ minHeight }}>
      {isSeen && children}
    </div>
  )
}

function Pair({ snapshot, selector, edits, tokens }: PairProps) {
  const mark = markOf(selector)
  return (
    <Lazy minHeight={FRAME.height * SCALE}>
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
    </Lazy>
  )
}

/** 디자인 시스템 화면에서 고친 것이 있는 부분만 잘라 보여준다 */
function Crop({
  snapshot,
  selector,
  css,
  title,
}: {
  snapshot: Snapshot
  selector: string
  css: string
  title: string
}) {
  const [box, setBox] = React.useState({ x: 0, y: 0, width: 0, height: 0 })
  return (
    <figure className="flex flex-col gap-1.5" style={{ width: PAIR_WIDTH }}>
      <figcaption className="text-fg-neutral-solid">{title}</figcaption>
      <div
        className="overflow-hidden border border-stroke-neutral-weak"
        style={{ width: box.width * SCALE, height: box.height * SCALE }}
      >
        <div
          style={{
            width: FRAME.width * SCALE,
            transform: `translate(${-box.x * SCALE}px,${-box.y * SCALE}px)`,
          }}
        >
          <Still
            snapshot={snapshot}
            css={css}
            title={title}
            scale={SCALE}
            onLoad={(win) => setBox(cropOf(win, selector))}
          />
        </div>
      </div>
    </figure>
  )
}

/** 고친 것이 든 예시 하나의 자리. 길면 고친 것 둘레만 */
function cropOf(win: Window, selector: string) {
  const seen = [...win.document.querySelectorAll(selector)].filter(
    (each) => each.getBoundingClientRect().height > 0
  )
  // 창이 열려 있으면 그 뒤에 가려진 것보다 창 안의 것을 보여준다
  const el = seen.find((each) => each.closest(OVERLAY)) ?? seen.at(0)
  if (!el) return { x: 0, y: 0, width: 0, height: 0 }
  const part = el.closest(`[data-token],main > section,${OVERLAY}`) ?? el
  win.scrollTo(0, el.getBoundingClientRect().top - FRAME.height / 2)
  const inner = el.getBoundingClientRect()
  const outer = part.getBoundingClientRect()
  const x = Math.max(0, outer.left - ROOM)
  const height = Math.min(outer.height + ROOM * 2, CROP_HEIGHT)
  const middle = inner.top + inner.height / 2 - height / 2
  return {
    x,
    y: Math.max(
      0,
      Math.min(Math.max(middle, outer.top - ROOM), outer.bottom + ROOM - height)
    ),
    width: Math.min(FRAME.width, outer.right + ROOM) - x,
    height,
  }
}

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
}: {
  /** 코드에 적힌 styles.css */
  css: string
  subjects: Array<Subject>
  edits: Array<Edit>
  tokens: DesignTokens
  base: DesignTokens
  /** 고칠 때 떠 둔 화면 */
  snapshots: Record<string, Snapshot>
  /** 변경 → 쓰는 화면들. 아직 모르면 없다 */
  usage: Partial<Record<string, Array<AppScreen>>>
  /** 주소 → 떠 둔 화면. 못 열었으면 null */
  shots: ReadonlyMap<string, Snapshot | null>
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
        {items.map(({ id, key, label, changes, subject }) => {
          const screens = usage[key]
          const opened = (screens ?? []).flatMap(({ name, open }) => {
            const snapshot = open && shots.get(open)
            return snapshot && snapshot.root.querySelector(subject.selector)
              ? [{ name, open, snapshot }]
              : []
          })
          const waiting = (screens ?? []).filter(
            ({ open }) => open && !shots.has(open)
          ).length
          const isDone = screens && waiting === 0
          const rest = (screens ?? []).filter(
            ({ name, open, everywhere }) =>
              !everywhere &&
              (!open || shots.has(open)) &&
              !opened.some((s) => s.name === name)
          )
          const systemUrl = systemUrlOf(
            key,
            edits.find((e) => e.target.id === id)?.screen
          )
          const seen =
            isDone && opened.length === 0 && !systemUrl && id in snapshots
              ? snapshots[id]
              : undefined
          const system = systemUrl && shots.get(systemUrl)
          // 색은 그 색을 쓰는 다른 색에도 걸려, 토큰은 제 칸을 찾는다
          const systemSelector = subject.isToken
            ? `[data-token="${id}"]`
            : subject.selector
          const systemMark = subject.isToken ? "" : markOf(systemSelector)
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
              {systemUrl && system !== null && (
                <div>
                  <button
                    type="button"
                    title="디자인 시스템에서 확인하기"
                    className="pb-2 text-[13px] font-semibold hover:underline"
                    onClick={() => onOpenScreen(systemUrl)}
                  >
                    디자인 시스템
                  </button>
                  {system ? (
                    <Lazy minHeight={60}>
                      <Crop
                        snapshot={system}
                        selector={systemSelector}
                        css={systemMark}
                        title="Before"
                      />
                      <Crop
                        snapshot={system}
                        selector={systemSelector}
                        css={
                          previewCss(pair.edits, pair.tokens, system.root) +
                          systemMark
                        }
                        title="After"
                      />
                    </Lazy>
                  ) : (
                    <p className="text-fg-neutral-solid">여는 중이에요…</p>
                  )}
                </div>
              )}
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
