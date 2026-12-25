import { LENGTHS, TOKENS, applyToClass, isLength } from "./edits"
import type { Edit, Prop } from "./edits"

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
  /** 고친 파일 → 그 스타일을 쓰는 화면 */
  screens: Record<string, Array<AppScreen>>
  files: Array<{ path: string; diff: Array<string> }>
}

export interface PrForm {
  summary: string
  reason: string
  figma: boolean
}

export const labelOf = (prop: Prop): string =>
  isLength(prop) ? LENGTHS[prop].label : TOKENS[prop].label

export const pathOf = (edit: Pick<Edit, "target">): string =>
  edit.target.id.slice(0, edit.target.id.lastIndexOf(":"))

export function changesOf({ values, before }: Edit): Array<string> {
  return (Object.keys(values) as Array<Prop>).map(
    (prop) =>
      `${labelOf(prop)} ${before[prop] || "없음"} → ${values[prop] ?? ""}`
  )
}

async function read<T>(res: Response): Promise<T> {
  const data = await res.json()
  if (!res.ok) throw new Error(data.message)
  return data
}

export const fetchScreens = (path: string): Promise<Array<AppScreen>> =>
  fetch(`/__design/screens?path=${encodeURIComponent(path)}`).then((res) =>
    read<Array<AppScreen>>(res)
  )

export const fetchPreview = (
  edits: Array<Edit>,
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
      edits: edits.map((edit) => ({
        path: pathOf(edit),
        at: Number(edit.target.id.slice(edit.target.id.lastIndexOf(":") + 1)),
        from: edit.target.cls,
        to: applyToClass(edit.target.cls, edit.values),
        label: edit.label,
        changes: changesOf(edit),
      })),
    }),
  }).then((res) => read<PrPreview>(res))
