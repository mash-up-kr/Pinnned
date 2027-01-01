import * as React from "react"

import { previewCss } from "../model/edits"
import { FRAME } from "../model/frame"
import { systemUrlOf } from "../model/stories"
import { tokensOnly } from "../model/tokens"
import { Shot, Still } from "./Comparison"
import type { Edit } from "../model/edits"
import type { AppScreen, PrItem } from "../model/pr"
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

export interface ShotSource {
  /** 코드에 적힌 styles.css */
  css: string
  edits: Array<Edit>
  tokens: DesignTokens
  base: DesignTokens
  /** 고칠 때 떠 둔 화면 */
  snapshots: Record<string, Snapshot>
  /** 변경 → 쓰는 화면들. 아직 모르면 없다 */
  usage: Partial<Record<string, Array<AppScreen>>>
  /** 주소 → 떠 둔 화면. 못 열었으면 null */
  shots: ReadonlyMap<string, Snapshot | null>
}

/** 변경 하나가 보이는 화면들 */
export function findShots(
  { id, key, subject }: Pick<PrItem, "id" | "key"> & { subject: Subject },
  { css, edits, tokens, base, snapshots, usage, shots }: ShotSource
) {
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
  const systemUrl = systemUrlOf(
    key,
    edits.find((e) => e.target.id === id)?.screen
  )
  const seen =
    isDone && opened.length === 0 && !systemUrl && id in snapshots
      ? snapshots[id]
      : undefined
  // 색은 그 색을 쓰는 다른 색에도 걸려, 토큰은 제 칸을 찾는다
  const systemSelector = subject.isToken
    ? `[data-token="${id}"]`
    : subject.selector
  const systemMark = subject.isToken ? "" : markOf(systemSelector)
  const shot = systemUrl ? shots.get(systemUrl) : null
  // 디자인 시스템의 예시에 없는 부분을 고쳤으면 보여줄 것이 없다
  const system = shot?.root.querySelector(systemSelector) === null ? null : shot
  // 무엇 때문에 바뀌는지 보이도록 이 변경만 적용한다
  const pair = {
    selector: subject.selector,
    edits: edits.filter((e) => e.target.id === id),
    tokens: tokensOnly(id, css, tokens.vars, base),
  }

  return {
    screens,
    opened,
    waiting,
    isDone,
    systemUrl,
    system,
    systemSelector,
    systemMark,
    seen,
    pair,
  }
}

/** 변경 하나의 Before·After. 디자인 시스템 항목이 먼저, 그다음이 앱 화면 */
export function ChangeShots({
  found: { opened, systemUrl, system, systemSelector, systemMark, seen, pair },
  max,
  onOpenScreen,
}: {
  found: ReturnType<typeof findShots>
  /** 보여줄 앱 화면 수. 없으면 모두 */
  max?: number
  onOpenScreen: (path: string) => void
}) {
  return (
    <>
      {systemUrl && system !== null && (
        <div className="flex flex-col gap-3 rounded-lg bg-bg-neutral-solid p-4">
          <button
            type="button"
            title="디자인 시스템에서 확인하기"
            className="w-fit text-[13px] font-semibold hover:underline"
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
                  previewCss(pair.edits, pair.tokens, system.root) + systemMark
                }
                title="After"
              />
            </Lazy>
          ) : (
            <p className="text-fg-neutral-solid">여는 중이에요…</p>
          )}
        </div>
      )}
      {opened.slice(0, max).map(({ name, open, snapshot }) => (
        <div
          key={name}
          className="flex flex-col gap-3 rounded-lg bg-bg-neutral-solid p-4"
        >
          <button
            type="button"
            title="이 화면을 열어 확인하기"
            className="w-fit text-[13px] font-semibold hover:underline"
            onClick={() => onOpenScreen(open)}
          >
            {name}
          </button>
          <Pair snapshot={snapshot} {...pair} />
        </div>
      ))}
      {seen && (
        <div className="flex flex-col gap-3 rounded-lg bg-bg-neutral-solid p-4">
          <p className="text-[13px] font-semibold">고칠 때 본 화면</p>
          <Pair snapshot={seen} {...pair} />
        </div>
      )}
    </>
  )
}
