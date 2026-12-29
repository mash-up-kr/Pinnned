import { LENGTHS, TOKENS, isLength, isStyle } from "./edits"
import { STYLES, WEIGHTS, WRAPS } from "./styles"
import type { Edit, Prop } from "./edits"
import type { Flow } from "./styles"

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
  ["Dimensions", ["w", "h"]],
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

/** 이 정렬이 가로인지. 가로로 놓으면 justify가, 세로로 쌓으면 items가 가로다 */
const isHorizontal = (prop: Prop, flow?: Flow) =>
  (prop === "justify") === (flow?.own !== "col")

function labelOf(prop: Prop, flow?: Flow): string {
  if (prop === "items" || prop === "justify")
    return isHorizontal(prop, flow) ? "Horizontal align" : "Vertical align"
  if (isStyle(prop)) return STYLES[prop].label
  return isLength(prop) ? LENGTHS[prop].label : TOKENS[prop].label
}

const capital = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1)

function textOf(prop: Prop, value = "", flow?: Flow): string {
  if (value === "" || value === "none") return "없음"
  switch (prop) {
    case "items":
    case "justify": {
      const [start, end] = isHorizontal(prop, flow)
        ? ["Left", "Right"]
        : ["Top", "Bottom"]
      if (/^(?:start|stretch)$/.test(value)) return start
      if (value === "end") return end
      return value === "between" ? "Space between" : capital(value)
    }
    case "w":
    case "h":
    case "align":
      return capital(value)
    case "weight":
      return WEIGHTS[value] ?? value
    case "clamp":
      return `${value}줄`
    case "wrap":
      return WRAPS[value as keyof typeof WRAPS]
    case "shadow":
      return `${value}%`
    default:
      return colorText(value)
  }
}

/** 값들의 이름. 마주 보는 쪽이 함께 있으면 하나로 묶는다 */
export const labelsOf = (props: Array<Prop>): Array<string> =>
  groupChanges({
    values: Object.fromEntries(props.map((prop) => [prop, ""])),
    before: {},
  }).map(({ label }) => label)

export function groupChanges({
  values,
  before,
  flow,
}: Pick<Edit, "values" | "before" | "flow">): Array<Change> {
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
    const [label, props] = group ?? [labelOf(prop, flow), [prop]]
    for (const p of props) left.delete(p)
    changes.push({
      label,
      props,
      from: textOf(prop, before[prop], flow),
      to: textOf(prop, values[prop], flow),
    })
  }
  return changes
}
