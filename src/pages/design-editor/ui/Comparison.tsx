import { previewCss, selectorOf } from "../model/edits"
import { FRAME } from "../model/frame"
import { findBreaks, findEscapes, readBoxes, readShapes } from "../model/layout"
import type { Edit } from "../model/edits"
import type { DesignTokens } from "../model/tokens"

/** 고칠 때의 화면을 그대로 떠 둔 것. 스크립트 없이 모양만 다시 그린다 */
export interface Snapshot {
  html: string
  marks: Array<string>
}

export function takeSnapshot(doc: Document): Snapshot {
  const root = doc.documentElement.cloneNode(true) as HTMLElement
  for (const el of root.querySelectorAll(
    `script,iframe,link[rel*=preload],[data-testid="tanstack_devtools"]`
  ))
    el.remove()
  return {
    html: `<!doctype html>${root.outerHTML}`,
    marks: [...doc.querySelectorAll("[data-ds]")].map(
      (el) => el.getAttribute("data-ds") ?? ""
    ),
  }
}

const markMatches = (mark: string, { target }: Edit) =>
  mark.startsWith(`${target.id}|`) && mark.endsWith(`|${target.cls}`)

const SCALE = 0.62

const pageOf = (snapshot: Snapshot, css: string) =>
  snapshot.html.replace(
    "</head>",
    () =>
      `<style>*{animation:none !important}html{scrollbar-width:none}${css}</style></head>`
  )

/** 한 화면에서 고친 것들은 한 장으로 묶는다. 떠 둔 화면이 없으면 missing */
function groupShots(
  edits: Array<Edit>,
  snapshots: Partial<Record<string, Snapshot>>
) {
  const shots: Array<{
    snapshot: Snapshot
    edit: Edit
    labels: Array<string>
  }> = []
  const missing: Array<string> = []
  for (const edit of edits) {
    const shown = shots.find(({ snapshot }) =>
      snapshot.marks.some((m) => markMatches(m, edit))
    )
    const snapshot = snapshots[edit.target.id]
    if (shown) shown.labels.push(edit.label)
    else if (snapshot) shots.push({ snapshot, edit, labels: [edit.label] })
    else missing.push(edit.label)
  }
  return { shots, missing }
}

/** 기준 화면과 좁은 안드로이드 휴대폰 */
const WIDTHS = [FRAME.width, 360]

/** 고치기 전후 화면을 휴대폰 너비마다 보이지 않게 그려 보고, 깨진 곳을 찾는다. */
export async function checkLayout(
  edits: Array<Edit>,
  tokens: DesignTokens,
  snapshots: Record<string, Snapshot>
): Promise<Array<string>> {
  const css = previewCss(edits, tokens)
  const { missing } = groupShots(edits, snapshots)
  // 공통 요소는 화면마다 다르게 깨질 수 있어 떠 둔 화면을 모두 본다
  const pages = [
    ...new Set(
      edits.flatMap((e) =>
        e.target.id in snapshots ? [snapshots[e.target.id]] : []
      )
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
        style.textContent = css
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
      ...missing.map(
        (label) =>
          `${label}: 편집기를 다시 열어서 화면이 깨지는지 확인하지 못했어요. 그 화면을 연 뒤 다시 눌러 주세요`
      ),
    ]),
  ]
}

function Shot({
  snapshot,
  edit,
  css,
  title,
}: {
  snapshot: Snapshot
  edit: Edit
  css: string
  title: string
}) {
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="text-fg-neutral-solid">{title}</figcaption>
      <div
        className="overflow-hidden border border-stroke-neutral-weak"
        style={{ width: FRAME.width * SCALE, height: FRAME.height * SCALE }}
      >
        <iframe
          title={title}
          tabIndex={-1}
          // 같은 출처 권한만 준다. 스크립트는 돌지 않는다
          sandbox="allow-same-origin"
          srcDoc={pageOf(snapshot, css)}
          className="pointer-events-none origin-top-left"
          style={{
            width: FRAME.width,
            height: FRAME.height,
            transform: `scale(${SCALE})`,
          }}
          onLoad={(e) => {
            const win = e.currentTarget.contentWindow
            const rect = win?.document
              .querySelector(selectorOf(edit.target))
              ?.getBoundingClientRect()
            // scrollIntoView는 바깥 창까지 움직인다
            if (rect && rect.bottom > FRAME.height)
              win?.scrollTo(0, rect.top - FRAME.height / 2)
          }}
        />
      </div>
    </figure>
  )
}

export function Comparison({
  edits,
  tokens,
  snapshots,
}: {
  edits: Array<Edit>
  tokens: DesignTokens
  snapshots: Record<string, Snapshot>
}) {
  const { shots, missing } = groupShots(edits, snapshots)
  const after = previewCss(edits, tokens)

  return (
    <div className="flex flex-col gap-4">
      {shots.map(({ snapshot, edit, labels }) => (
        <div key={edit.target.id}>
          <p className="pb-2 font-semibold">{labels.join(", ")}</p>
          <div className="flex gap-4">
            <Shot snapshot={snapshot} edit={edit} css="" title="Before" />
            <Shot snapshot={snapshot} edit={edit} css={after} title="After" />
          </div>
        </div>
      ))}
      {missing.length > 0 && (
        <p className="text-fg-neutral-solid">
          편집기를 다시 열어서 비교 화면이 없어요: {missing.join(", ")}. 해당
          화면을 연 뒤 다시 수정 PR 올리기를 누르면 보여요.
        </p>
      )}
    </div>
  )
}
