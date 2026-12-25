import { previewCss, selectorOf } from "../model/edits"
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

const WIDTH = 375
const HEIGHT = 812
const SCALE = 0.62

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
        style={{ width: WIDTH * SCALE, height: HEIGHT * SCALE }}
      >
        <iframe
          title={title}
          tabIndex={-1}
          // 같은 출처 권한만 준다. 스크립트는 돌지 않는다
          sandbox="allow-same-origin"
          srcDoc={snapshot.html.replace(
            "</head>",
            () =>
              `<style>*{animation:none !important}html{scrollbar-width:none}${css}</style></head>`
          )}
          className="pointer-events-none origin-top-left"
          style={{
            width: WIDTH,
            height: HEIGHT,
            transform: `scale(${SCALE})`,
          }}
          onLoad={(e) => {
            const win = e.currentTarget.contentWindow
            const rect = win?.document
              .querySelector(selectorOf(edit.target))
              ?.getBoundingClientRect()
            // scrollIntoView는 바깥 창까지 움직인다
            if (rect && rect.bottom > HEIGHT)
              win?.scrollTo(0, rect.top - HEIGHT / 2)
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
  // 한 화면에서 고친 것들은 한 장으로 보여준다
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
    if (shown) shown.labels.push(edit.label)
    else if (edit.target.id in snapshots)
      shots.push({
        snapshot: snapshots[edit.target.id],
        edit,
        labels: [edit.label],
      })
    else missing.push(edit.label)
  }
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
          새로고침해서 비교 화면이 없어요: {missing.join(", ")}. 해당 화면을 연
          뒤 다시 수정 PR 올리기를 누르면 보여요.
        </p>
      )}
    </div>
  )
}
