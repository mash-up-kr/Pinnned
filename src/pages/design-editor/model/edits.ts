import type { DesignTokens } from "./tokens"
import { cn } from "@/shared/lib/utils"

/** px로 조절하는 값. css: 미리보기에 쓸 속성, cls: Tailwind 클래스 앞부분 */
export const LENGTHS = {
  pt: { label: "Padding top", css: "padding-top", cls: "pt", min: 0 },
  pr: { label: "Padding right", css: "padding-right", cls: "pr", min: 0 },
  pb: { label: "Padding bottom", css: "padding-bottom", cls: "pb", min: 0 },
  pl: { label: "Padding left", css: "padding-left", cls: "pl", min: 0 },
  mt: { label: "Margin top", css: "margin-top", cls: "mt", min: -200 },
  mr: { label: "Margin right", css: "margin-right", cls: "mr", min: -200 },
  mb: { label: "Margin bottom", css: "margin-bottom", cls: "mb", min: -200 },
  ml: { label: "Margin left", css: "margin-left", cls: "ml", min: -200 },
  gap: { label: "Gap", css: "gap", cls: "gap", min: 0 },
  minh: { label: "Min height", css: "min-height", cls: "min-h", min: 0 },
  size: { label: "Dimensions", css: "width", cls: "size", min: 1 },
  radius: {
    label: "Corner radius",
    css: "border-top-left-radius",
    cls: "rounded",
    min: 0,
  },
  border: {
    label: "Stroke weight",
    css: "border-top-width",
    cls: "border",
    min: 0,
  },
} as const

export const TOKENS = {
  text: { label: "Text style" },
  color: { label: "Text fill", css: "color", cls: "text" },
  bg: { label: "Fill", css: "background-color", cls: "bg" },
  borderColor: { label: "Stroke", css: "border-color", cls: "border" },
} as const

export type LengthProp = keyof typeof LENGTHS
export type TokenProp = keyof typeof TOKENS
export type Prop = LengthProp | TokenProp
/** px 숫자 또는 토큰 이름 */
export type Values = Partial<Record<Prop, string>>

/** data-ds 하나 = 코드에 적힌 스타일 문자열 하나 (scripts/design-source.mjs) */
export interface Target {
  id: string
  kind: "s" | "c" | "p"
  cls: string
}

export interface Edit {
  target: Target
  label: string
  values: Values
  before: Values
  /** 고친 화면의 주소. 목록에서 눌러 돌아갈 때 쓴다 */
  screen?: string
}

export function parseTarget(mark: string): Target {
  const [id, kind, ...cls] = mark.split("|")
  return { id, kind: kind as Target["kind"], cls: cls.join("|") }
}

/** 코드가 바뀌어 위치나 내용이 달라지면 아무 요소에도 맞지 않는다. */
export function selectorOf({ id, cls }: Target): string {
  const quote = (s: string) => s.replace(/["\\]/g, "\\$&")
  return `[data-ds^="${quote(id)}|"][data-ds$="|${quote(cls)}"]`
}

export const isLength = (prop: Prop): prop is LengthProp => prop in LENGTHS

function lengthClass(prop: LengthProp, px: number): string {
  const { cls } = LENGTHS[prop]
  if (prop === "radius") return px >= 999 ? "rounded-full" : `rounded-[${px}px]`
  if (prop === "border") return px === 1 ? "border" : `border-${px}`
  const abs = Math.abs(px)
  // 간격 1칸 = 4px. 2px 단위까지는 칸으로, 나머지는 px로 적는다
  const step = abs % 2 === 0 ? String(abs / 4) : `[${abs}px]`
  return `${px < 0 ? "-" : ""}${cls}-${step}`
}

export function classFor(prop: Prop, value: string): string {
  if (isLength(prop)) return lengthClass(prop, Number(value))
  return prop === "text" ? `text-${value}` : `${TOKENS[prop].cls}-${value}`
}

/** 고친 값을 반영한 클래스 문자열. 부딪히는 기존 클래스는 빠진다. */
export function applyToClass(cls: string, values: Values): string {
  const rest = { ...values }
  const added: Array<string> = []
  // 마주 보는 쪽이 같으면 pt-2 pb-2 대신 py-2
  for (const [a, b, both] of [
    ["pt", "pb", "py"],
    ["pl", "pr", "px"],
    ["mt", "mb", "my"],
    ["ml", "mr", "mx"],
  ] as const) {
    if (rest[a] === undefined || rest[a] !== rest[b]) continue
    added.push(classFor(a, rest[a]).replace(a, both))
    delete rest[a]
    delete rest[b]
  }
  for (const prop of Object.keys(rest) as Array<Prop>) {
    const value = rest[prop]
    if (value !== undefined) added.push(classFor(prop, value))
  }
  return cn(cls, ...added)
}

/** 코드에 반영하기 전 화면에 보여줄 CSS */
export function previewCss(
  edits: Array<Edit>,
  { texts, colors }: DesignTokens
): string {
  return edits
    .map(({ target, values }) => {
      const lines: Array<string> = []
      for (const prop of Object.keys(values) as Array<Prop>) {
        const value = values[prop]
        if (value === undefined) continue
        if (prop === "text") {
          const token = texts.find((t) => t.name === value)
          if (token)
            lines.push(
              `font-size:${token.size}`,
              `line-height:${token.lineHeight}`,
              `font-weight:${token.weight}`,
              `letter-spacing:${token.letterSpacing}`
            )
        } else if (!isLength(prop)) {
          const color = colors.find((c) => c.name === value)
          if (color) lines.push(`${TOKENS[prop].css}:${color.value}`)
        } else if (prop === "size") {
          lines.push(`width:${value}px`, `height:${value}px`)
        } else if (prop === "radius") {
          lines.push(`border-radius:${value}px`)
        } else if (prop === "border") {
          lines.push(`border-width:${value}px`, "border-style:solid")
        } else {
          lines.push(`${LENGTHS[prop].css}:${value}px`)
        }
      }
      return `${selectorOf(target)}{${lines.map((l) => `${l} !important`).join(";")}}`
    })
    .join("\n")
}

/** 뒤에 붙는 조건부 스타일이 이 값을 정하고 있으면, 고쳐도 화면이 바뀌지 않는다. */
export function isOverridden(
  { kind, cls }: Target,
  classList: Array<string>,
  prop: Prop,
  sample: string
): boolean {
  if (kind !== "c") return false
  const own = new Set(cls.split(/\s+/))
  const next = classFor(prop, sample)
  return classList.some((c) => !own.has(c) && cn(c, next) === next)
}
