import { previewCss, selectorOf } from "../model/edits"
import { FRAME } from "../model/frame"
import { findBreaks, findEscapes, readBoxes, readShapes } from "../model/layout"
import { tokenChanges, usageOf } from "../model/tokens"
import type { Edit } from "../model/edits"
import type { DesignTokens } from "../model/tokens"

/** 비교 화면에서 찾아 보여줄 것. 고친 레이어이거나 토큰 */
export interface Subject {
  id: string
  label: string
  selector: string
  isToken?: boolean
}

export const subjectsOf = (
  edits: Array<Edit>,
  tokens: DesignTokens,
  base: DesignTokens
): Array<Subject> => [
  ...edits.map(({ target, label }) => ({
    id: target.id,
    label,
    selector: selectorOf(target),
  })),
  // 새로 만든 토큰은 그것을 쓴 레이어와 함께 보인다
  ...tokenChanges(tokens, base)
    .filter(({ id }) => id in base.all)
    .map(({ id, name }) => ({
      id,
      label: name,
      selector: usageOf(id, tokens),
      isToken: true,
    })),
]

/** 고칠 때의 화면을 그대로 떠 둔 것. 스크립트 없이 모양만 다시 그린다 */
export interface Snapshot {
  html: string
  root: Element
}

export function takeSnapshot(doc: Document): Snapshot {
  const root = doc.documentElement.cloneNode(true) as HTMLElement
  // 영상은 스크립트 없이 재생되지 않는다. 지금 장면을 그림으로 남긴다
  const videos = root.querySelectorAll("video")
  doc.querySelectorAll("video").forEach((video, i) => {
    if (video.readyState < 2) return
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext("2d")?.drawImage(video, 0, 0)
    const img = document.createElement("img")
    img.className = videos[i].className
    img.src = canvas.toDataURL("image/jpeg", 0.8)
    videos[i].replaceWith(img)
  })
  for (const el of root.querySelectorAll(
    `script,iframe,link[rel*=preload],[data-testid="tanstack_devtools"]`
  ))
    el.remove()
  return { html: `<!doctype html>${root.outerHTML}`, root }
}

const SCALE = 0.62

const pageOf = (snapshot: Snapshot, css: string) =>
  snapshot.html.replace(
    "</head>",
    () =>
      `<style>*,::before,::after{animation-delay:0s !important;animation-duration:0s !important;animation-iteration-count:1 !important}html{scrollbar-width:none}${css}</style></head>`
  )

/** 한 화면에서 고친 것들은 한 장으로 묶는다. 떠 둔 화면이 없으면 missing */
function groupShots(
  subjects: Array<Subject>,
  snapshots: Partial<Record<string, Snapshot>>
) {
  const shots: Array<{
    snapshot: Snapshot
    subject: Subject
    labels: Array<string>
  }> = []
  const missing: Array<Subject> = []
  for (const subject of subjects) {
    const shown = shots.find(({ snapshot }) =>
      snapshot.root.querySelector(subject.selector)
    )
    const snapshot = snapshots[subject.id]
    if (shown) shown.labels.push(subject.label)
    else if (snapshot)
      shots.push({ snapshot, subject, labels: [subject.label] })
    else missing.push(subject)
  }
  return { shots, missing }
}

/** 기준 화면과 좁은 안드로이드 휴대폰 */
const WIDTHS = [FRAME.width, 360]

/** 고치기 전후 화면을 휴대폰 너비마다 보이지 않게 그려 보고, 깨진 곳을 찾는다. */
export async function checkLayout(
  subjects: Array<Subject>,
  edits: Array<Edit>,
  tokens: DesignTokens,
  snapshots: Record<string, Snapshot>
): Promise<Array<string>> {
  const { missing } = groupShots(subjects, snapshots)
  // 공통 요소는 화면마다 다르게 깨질 수 있어 떠 둔 화면을 모두 본다
  const pages = [
    ...new Set(
      subjects.flatMap(({ id }) => (id in snapshots ? [snapshots[id]] : []))
    ),
  ]
  const found = await Promise.all(
    pages.map(async (snapshot) => {
      const frame = document.createElement("iframe")
      frame.setAttribute("sandbox", "allow-same-origin")
      frame.tabIndex = -1
      frame.style.cssText = `position:fixed;left:-9999px;top:0;visibility:hidden;width:${FRAME.width}px;height:${FRAME.height}px`
      const loaded = new Promise((done) => (frame.onload = done))
      frame.srcdoc = pageOf(snapshot, "")
      document.body.append(frame)
      try {
        await loaded
        const doc = frame.contentDocument
        if (!doc) return []
        const measure = () =>
          WIDTHS.map((width) => {
            frame.style.width = `${width}px`
            return { texts: readShapes(doc), boxes: readBoxes(doc) }
          })
        await doc.fonts.ready
        const before = measure()
        const style = doc.createElement("style")
        style.textContent = previewCss(edits, tokens, doc)
        doc.head.append(style)
        // 굵기가 바뀌면 글꼴을 새로 받을 수 있다
        doc.body.getBoundingClientRect()
        await doc.fonts.ready
        const [usual, narrow] = measure().map((now, i) => [
          ...findBreaks(before[i].texts, now.texts),
          ...findEscapes(before[i].boxes, now.boxes),
        ])
        return [
          ...usual,
          ...narrow
            .filter((message) => !usual.includes(message))
            .map((message) => `폭 ${WIDTHS[1]}px 휴대폰에서 ${message}`),
        ]
      } finally {
        frame.remove()
      }
    })
  )
  return [
    ...new Set([
      ...found.flat(),
      // 토큰은 쓰는 화면이 많아 다 열어 보라고 하지 않는다
      ...missing
        .filter((subject) => !subject.isToken)
        .map(
          ({ label }) =>
            `${label}: 편집기를 다시 열어서 화면이 깨지는지 확인하지 못했어요. 그 화면을 연 뒤 다시 눌러 주세요`
        ),
    ]),
  ]
}

/** 떠 둔 화면 한 장. 눌리지 않는다 */
export function Still({
  snapshot,
  css = "",
  title,
  scale,
  size = FRAME,
  onLoad,
}: {
  snapshot: Snapshot
  css?: string
  title: string
  scale: number
  size?: typeof FRAME
  onLoad?: (win: Window) => void
}) {
  return (
    <div
      className="overflow-hidden"
      style={{ width: size.width * scale, height: size.height * scale }}
    >
      <iframe
        title={title}
        tabIndex={-1}
        // 같은 출처 권한만 준다. 스크립트는 돌지 않는다
        sandbox="allow-same-origin"
        srcDoc={pageOf(snapshot, css)}
        className="pointer-events-none block max-w-none origin-top-left bg-bg-neutral-weak"
        style={{ ...size, transform: `scale(${scale})` }}
        onLoad={(e) => {
          const win = e.currentTarget.contentWindow
          if (!win) return
          // 여러 장이 같은 그림을 한꺼번에 부르면 브라우저가 일부를 취소한다
          for (const img of win.document.images)
            if (img.complete && img.naturalWidth === 0)
              img.setAttribute("src", img.src)
          onLoad?.(win)
        }}
      />
    </div>
  )
}

export function Shot({
  snapshot,
  selector,
  css,
  title,
  scale = SCALE,
}: {
  snapshot: Snapshot
  selector: string
  css: string
  title: string
  scale?: number
}) {
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="text-fg-neutral-solid">{title}</figcaption>
      <div className="w-fit border border-stroke-neutral-weak">
        <Still
          snapshot={snapshot}
          css={css}
          title={title}
          scale={scale}
          onLoad={(win) => {
            const rect = win.document
              .querySelector(selector)
              ?.getBoundingClientRect()
            // scrollIntoView는 바깥 창까지 움직인다
            if (rect && rect.bottom > FRAME.height)
              win.scrollTo(0, rect.top - FRAME.height / 2)
          }}
        />
      </div>
    </figure>
  )
}

export function Comparison({
  subjects,
  edits,
  tokens,
  snapshots,
}: {
  subjects: Array<Subject>
  edits: Array<Edit>
  tokens: DesignTokens
  snapshots: Record<string, Snapshot>
}) {
  const { shots, missing } = groupShots(subjects, snapshots)

  return (
    <div className="flex flex-col gap-4">
      {shots.map(({ snapshot, subject: { id, selector }, labels }) => (
        <div key={id}>
          <p className="pb-2 font-semibold">{labels.join(", ")}</p>
          <div className="flex gap-4">
            <Shot
              snapshot={snapshot}
              selector={selector}
              css=""
              title="Before"
            />
            <Shot
              snapshot={snapshot}
              selector={selector}
              css={previewCss(edits, tokens, snapshot.root)}
              title="After"
            />
          </div>
        </div>
      ))}
      {missing.length > 0 && (
        <p className="text-fg-neutral-solid">
          비교 화면이 아직 없어요: {missing.map((s) => s.label).join(", ")}.
          쓰는 화면을 연 뒤 다시 수정 PR 올리기를 누르면 보여요.
        </p>
      )}
    </div>
  )
}
