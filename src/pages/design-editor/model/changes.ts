import { LENGTHS, TOKENS, isLength } from "./edits"
import type { Edit, Prop } from "./edits"

export interface Change {
  label: string
  /** 함께 되돌릴 값들 */
  props: Array<Prop>
  from: string
  to: string
}

/** 같은 값으로 함께 바뀌면 한 줄로 보여준다. 많이 묶이는 것부터 본다 */
const GROUPS: Array<[label: string, props: Array<Prop>]> = [
  ["Padding", ["pt", "pr", "pb", "pl"]],
  ["Margin", ["mt", "mr", "mb", "ml"]],
  ["Horizontal padding", ["pl", "pr"]],
  ["Vertical padding", ["pt", "pb"]],
  ["Horizontal margin", ["ml", "mr"]],
  ["Vertical margin", ["mt", "mb"]],
]

/** 반투명한 색을 피그마처럼 #ffffff 60%로 적는다 */
export const colorText = (value: string): string =>
  value
    .replace(/^color-mix\(in srgb, (#\w{6}) (\d+%), transparent\)$/, "$1 $2")
    .replace(
      /^(#\w{6})(\w{2})$/,
      (_, hex: string, alpha: string) =>
        `${hex} ${Math.round((parseInt(alpha, 16) / 255) * 100)}%`
    )

const textOf = (value: string | undefined) => colorText(value ?? "") || "없음"

export function groupChanges({
  values,
  before,
}: Pick<Edit, "values" | "before">): Array<Change> {
  const left = new Set(Object.keys(values) as Array<Prop>)
  const changes: Array<Change> = []
  for (const prop of left) {
    const group = GROUPS.find(
      ([, props]) =>
        props.includes(prop) &&
        props.every(
          (p) =>
            left.has(p) &&
            values[p] === values[prop] &&
            before[p] === before[prop]
        )
    )
    const [label, props] = group ?? [
      isLength(prop) ? LENGTHS[prop].label : TOKENS[prop].label,
      [prop],
    ]
    for (const p of props) left.delete(p)
    changes.push({
      label,
      props,
      from: textOf(before[prop]),
      to: textOf(values[prop]),
    })
  }
  return changes
}
