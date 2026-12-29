import { groupChanges } from "./changes"
import { applyToClass } from "./edits"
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

/** scripts/design-pr.mjs의 previewPr 결과 */
export interface PrPreview {
  title: string
  branch: string
  base: string
  body: string
  verdict: "pass" | "review" | "blocked"
  reasons: Array<string>
  /** 고친 파일이나 토큰 → 그것을 쓰는 화면 */
  screens: Record<string, Array<AppScreen>>
  files: Array<{ path: string; diff: Array<string> }>
}

export interface PrForm {
  summary: string
  reason: string
  figma: boolean
}

export const pathOf = (edit: Pick<Edit, "target">): string =>
  edit.target.id.slice(0, edit.target.id.lastIndexOf(":"))

/** PR에 적을 변경 하나. 고친 레이어이거나 토큰 */
export interface PrItem {
  id: string
  /** screens에서 쓰는 화면을 찾는 이름 */
  key: string
  label: string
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
    ...edits.map((edit) => ({
      id: edit.target.id,
      key: pathOf(edit),
      label: edit.label,
      changes: lines(groupChanges(edit)),
    })),
    ...tokenChanges(tokens, base).map(({ id, name, changes }) => ({
      id,
      key: id,
      label: name,
      changes: lines(changes),
    })),
  ]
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
  fetch(`/__design/screens?${by}=${encodeURIComponent(id)}`).then((res) =>
    read<Array<AppScreen>>(res)
  )

export const fetchPreview = (
  { edits, vars }: Changes,
  items: Array<PrItem>,
  form: PrForm,
  warnings: Array<string>
): Promise<PrPreview> =>
  fetch("/__design/pr", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...form,
      warnings,
      summary: form.summary.trim(),
      reason: form.reason.trim(),
      items,
      vars,
      edits: edits.map((edit) => ({
        path: pathOf(edit),
        at: Number(edit.target.id.slice(edit.target.id.lastIndexOf(":") + 1)),
        from: edit.target.cls,
        to: applyToClass(
          edit.target.cls,
          edit.values,
          edit.flow,
          edit.target.kind
        ),
        label: edit.label,
      })),
    }),
  }).then((res) => read<PrPreview>(res))
