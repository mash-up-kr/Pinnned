import { groupChanges } from "./changes"
import { codeOf, pathOf } from "./edits"
import { tokenChanges } from "./tokens"
import type { Edit } from "./edits"
import type { Changes, DesignTokens } from "./tokens"

export interface AppScreen {
  name: string
  /** 편집기에서 바로 열 수 있는 주소. 없으면 앱에서 직접 들어가야 한다 */
  open?: string
  /** 앱 공통 틀에 있어 화면을 하나씩 꼽을 수 없다 */
  everywhere?: boolean
}

/** scripts/design-pr.mjs의 previewPr 결과 가운데 편집기가 쓰는 것 */
export interface PrVerdict {
  verdict: "pass" | "review" | "blocked"
  reasons: Array<string>
}

/** 올린 PR. 다시 열어도 이어서 볼 수 있게 저장해 둔다 */
export interface UploadedPr {
  number: number
  url: string
  sha: string
  /** 그때 올린 변경 (changesKey) */
  changes: string
  /** 그때 고친 레이어와 토큰 */
  ids: Array<string>
}

/** scripts/design-github.mjs의 stepsOf */
export interface PrStep {
  name: string
  state: "waiting" | "running" | "done" | "failed" | "skipped"
  startedAt: string | null
  finishedAt: string | null
}

export interface PrStatus {
  state: "open" | "merged" | "closed"
  steps: Array<PrStep>
}

export interface PrForm {
  /** 비어 있으면 바뀐 내용으로 채운 제목을 쓴다 */
  summary: string
  reason: string
  figma: boolean
}

/** PR에 적을 변경 하나. 고친 레이어이거나 토큰 */
export interface PrItem {
  id: string
  /** screens에서 쓰는 화면을 찾는 이름 */
  key: string
  label: string
  /** 바뀐 속성의 이름. changes와 순서가 같다 */
  props: Array<string>
  changes: Array<string>
}

export function itemsOf(
  edits: Array<Edit>,
  tokens: DesignTokens,
  base: DesignTokens
): Array<PrItem> {
  const lines = (changes: Array<{ label: string; from: string; to: string }>) =>
    changes.map(({ label, from, to }) =>
      [label, ...(from ? [from, "→"] : []), to].join(" ")
    )
  return [
    ...edits.map((edit) => {
      const changes = groupChanges(edit)
      return {
        id: edit.target.id,
        key: pathOf(edit),
        label: edit.label,
        props: changes.map(({ label }) => label),
        changes: lines(changes),
      }
    }),
    ...tokenChanges(tokens, base).map(({ id, name, changes }) => ({
      id,
      key: id,
      label: name,
      props: changes.map(({ label }) => label),
      changes: lines(changes),
    })),
  ]
}

export const SUMMARY_MAX = 60

/** 여럿을 한꺼번에 적을 때 쓰는 말. 없으면 속성 이름에 "변경"을 붙인다 */
const KIND: Partial<Record<string, string>> = {
  Value: "색 변경",
  "New variable": "추가",
  "New style": "추가",
}

const cut = (text: string, room: number) =>
  text.length > room ? `${text.slice(0, room - 1)}…` : text

/** 디자이너가 제목을 안 써도 무슨 수정인지 알 수 있게 바뀐 내용으로 채운다 */
export function summaryOf(items: Array<PrItem>) {
  const props = items.flatMap((item) => item.props)
  if (props.length === 0) return ""
  if (props.length === 1) {
    const { label, changes } = items[0]
    return cut(`${label} ${changes[0].replace(/^Value /, "색 ")}`, SUMMARY_MAX)
  }
  const kinds = new Set(props.map((prop) => KIND[prop] ?? `${prop} 변경`))
  const kind = kinds.size === 1 ? [...kinds][0] : "스타일 변경"
  const names = [...new Set(items.map(({ label }) => label))]
  const write = (count: number) => {
    const rest = names.length - count
    return [
      names.slice(0, count).join(", "),
      ...(rest ? [`외 ${rest}개`] : []),
      kind,
    ].join(" ")
  }
  let count = names.length
  while (count > 1 && write(count).length > SUMMARY_MAX) count--
  const over = write(count).length - SUMMARY_MAX
  if (over > 0) names[0] = cut(names[0], names[0].length - over)
  return write(count)
}

/** 올린 뒤에 더 고쳤는지 비교하는 값 */
export const changesKey = ({ edits, vars }: Changes) =>
  JSON.stringify([edits.map((e) => [e.target.id, e.values]), vars])

/** 검사 전체가 지금 어떤지. 하나라도 남았으면 아직 도는 중이다 */
export function overallOf({ state, steps }: PrStatus) {
  if (state !== "open") return state
  if (steps.some((s) => s.state === "waiting" || s.state === "running"))
    return "running"
  return steps.some((s) => s.state === "failed") ? "failed" : "passed"
}

async function read<T>(res: Response): Promise<T> {
  const data = await res.json()
  if (!res.ok) throw new Error(data.message)
  return data
}

/** 파일이나 토큰 하나를 쓰는 화면들 */
export const fetchScreens = (
  by: "path" | "token",
  id: string
): Promise<Array<AppScreen>> =>
  fetch(`/api/design/screens?${by}=${encodeURIComponent(id)}`).then((res) =>
    read<Array<AppScreen>>(res)
  )

const post = (path: string, body: object) =>
  fetch(`/api/design/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })

const bodyOf = (
  { edits, vars }: Changes,
  items: Array<PrItem>,
  warnings: Array<string>
) => ({
  warnings,
  items,
  vars,
  edits: edits.map((edit) => ({
    path: pathOf(edit),
    at: Number(edit.target.id.slice(edit.target.id.lastIndexOf(":") + 1)),
    from: edit.target.cls,
    to: codeOf(edit, edits),
    label: edit.label,
  })),
})

/** 올려도 되는 수정인지 */
export const fetchVerdict = (...args: Parameters<typeof bodyOf>) =>
  post("pr", bodyOf(...args)).then((res) => read<PrVerdict>(res))

/** 이 편집기에서 PR을 올릴 수 있게 준비돼 있는지 */
export const fetchReady = () =>
  fetch("/api/design/ready").then((res) => read<{ ready: boolean }>(res))

export const fetchStatus = (pr: number) =>
  fetch(`/api/design/status?pr=${pr}`).then((res) => read<PrStatus>(res))

/** PR로 올린다. pr은 이어서 고칠 PR */
export const submitPr = (
  form: PrForm & { password: string; pr?: { number: number; sha: string } },
  ...args: Parameters<typeof bodyOf>
) =>
  post("submit", { ...bodyOf(...args), ...form }).then((res) =>
    read<Pick<UploadedPr, "number" | "url" | "sha">>(res)
  )
