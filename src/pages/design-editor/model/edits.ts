import { round } from "./number"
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
  gap: { label: "Gap", cls: "gap", min: 0 },
  minh: { label: "Min height", css: "min-height", cls: "min-h", min: 0 },
  size: { label: "Dimensions", cls: "size", min: 1 },
  radius: { label: "Corner radius", cls: "rounded", min: 0 },
  border: { label: "Stroke weight", cls: "border", min: 0 },
} as const

export const TOKENS = {
  text: { label: "Text style" },
  color: { label: "Text fill", css: "color", cls: "text" },
  bg: { label: "Fill", css: "background-color", cls: "bg" },
  borderColor: { label: "Stroke", cls: "border" },
} as const

/** 테두리·둥글기를 한쪽에만 적은 클래스 (border-b, rounded-t-[24px]). 색이나 점선은 맞지 않는다 */
const EDGE = {
  border: /^border(?:-([trblxy]))?(?:-(\d+|\[[\d.]+px\]))?$/,
  radius: /^rounded(?:-([trbl]|[tb][lr]))?(?:-(\w+|\[[\d.]+px\]))?$/,
}

/** 클래스에 적힌 쪽 → 실제로 바뀌는 쪽들 */
const EDGES: Record<keyof typeof EDGE, Record<string, Array<string>>> = {
  border: {
    "": ["top", "right", "bottom", "left"],
    t: ["top"],
    r: ["right"],
    b: ["bottom"],
    l: ["left"],
    x: ["left", "right"],
    y: ["top", "bottom"],
  },
  radius: {
    "": ["top-left", "top-right", "bottom-left", "bottom-right"],
    t: ["top-left", "top-right"],
    r: ["top-right", "bottom-right"],
    b: ["bottom-left", "bottom-right"],
    l: ["top-left", "bottom-left"],
    tl: ["top-left"],
    tr: ["top-right"],
    bl: ["bottom-left"],
    br: ["bottom-right"],
  },
}

/** 글자 스타일 토큰에 함께 들어 있는 것. 남아 있으면 토큰을 이긴다. 글꼴(font-eng)은 토큰에 없다 */
const TYPE =
  /^(?:font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|tracking-.+|leading-.+)$/

/** 어느 화면에서나 크기가 같은 값. 화면 비율이나 계산식은 맞지 않는다 */
const FIXED = /^(?:px|[\d.]+|\[-?[\d.]+(?:px|rem)\])$/

/** 노치·홈 바를 피하는 계산식. 편집기에는 둘 다 없어 뒤의 숫자만 화면에 나온다 */
const SAFE_AREA =
  /^\[(calc\()?(var\(--safe-top\)|max\(env\(safe-area-inset-bottom\),([\d.]+)px\))(?:_?[+-]_?[\d.]+(?:px|rem)\))?\]$/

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
  /** 고치기 전에 그 화면에서 누른 것들. 메뉴나 창 안의 레이어를 다시 찾는 길이다 */
  path?: Array<string>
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

const isEdge = (prop: Prop): prop is keyof typeof EDGE => prop in EDGE

/** 테두리·둥글기를 적은 클래스마다 어느 쪽인지. 값이 있는 것이 없으면 네 방향 */
function edgesOf(cls: string, prop: keyof typeof EDGE) {
  const found = cls.split(/\s+/).flatMap((c) => {
    const [match, side = "", value = ""] = EDGE[prop].exec(c) ?? []
    const off = /^(?:0|none|\[0px\])$/.test(value)
    return match === undefined ? [] : [{ cls: c, side, value, off }]
  })
  return found.some((e) => !e.off)
    ? found
    : [{ cls: "", side: "", value: "", off: false }]
}

/** 이 쪽의 값을 정하는 클래스에서 값만. 좁게 적은 쪽이 이긴다 (pt > py > p) */
function valueOf(list: Array<string>, prop: LengthProp): string {
  const name = LENGTHS[prop].cls
  const names = /^[pm][trbl]$/.test(name)
    ? [name, name[0] + (/[tb]$/.test(name) ? "y" : "x"), name[0]]
    : [name]
  for (const n of names) {
    const found = list.filter((c) => c.replace(/^-/, "").startsWith(`${n}-`))
    if (found.length > 0)
      return found[found.length - 1].replace(/^-/, "").slice(n.length + 1)
  }
  return ""
}

export const isSafeArea = (cls: string, prop: LengthProp): boolean =>
  SAFE_AREA.test(valueOf(cls.split(/\s+/), prop))

/** 화면에 나온 요소의 이쪽 여백이 자동 정렬(mx-auto)인지 */
export const isAuto = (el: Element, prop: LengthProp): boolean =>
  valueOf([...el.classList], prop) === "auto"

/** 이 값이 바꾸는 CSS 속성들. 지금 값은 첫 번째에서 읽는다 */
export function cssOf(cls: string, prop: Prop): Array<string> {
  if (prop === "text")
    return ["font-size", "line-height", "font-weight", "letter-spacing"]
  if (prop === "gap") return ["row-gap", "column-gap"]
  if (prop === "size") return ["width", "height"]
  if (prop === "borderColor")
    return EDGES.border[""].map((side) => `border-${side}-color`)
  if (isEdge(prop)) {
    const edges = edgesOf(cls, prop)
    const sides = (off: boolean) =>
      edges.filter((e) => e.off === off).flatMap((e) => EDGES[prop][e.side])
    return sides(false)
      .filter((side) => !sides(true).includes(side))
      .map((side) => `border-${side}-${prop === "border" ? "width" : prop}`)
  }
  return [isLength(prop) ? LENGTHS[prop].css : TOKENS[prop].css]
}

/** side: 한쪽만 바꿀 때 "-b"처럼 붙는다 */
function lengthClass(prop: LengthProp, px: number, side = ""): string {
  const { cls } = LENGTHS[prop]
  if (prop === "radius")
    return `rounded${side}-${px >= 999 ? "full" : `[${px}px]`}`
  // Tailwind의 테두리 굵기는 정수만 이름으로 쓸 수 있다
  if (prop === "border")
    return `border${side}${px === 1 ? "" : Number.isInteger(px) ? `-${px}` : `-[${px}px]`}`
  const abs = Math.abs(px)
  // 간격 1칸 = 4px. 2px 단위까지는 칸으로, 나머지는 px로 적는다
  const step = abs % 2 === 0 ? String(abs / 4) : `[${abs}px]`
  return `${px < 0 ? "-" : ""}${cls}-${step}`
}

export function classFor(prop: Prop, value: string): string {
  if (isLength(prop)) return lengthClass(prop, Number(value))
  return prop === "text" ? `text-${value}` : `${TOKENS[prop].cls}-${value}`
}

/** 노치·홈 바 계산식을 남긴 채 화면에 나온 숫자가 px가 되게 한다. 계산식이 아니면 null */
function keepSafeArea(value: string, px: number): string | null {
  const found = SAFE_AREA.exec(value)
  if (!found) return null
  const [, calc, area, min = "0"] = found
  const extra = round(px - Number(min))
  // 홈 바 높이까지 좁히면 최소값을 바꾼다. 휴대폰에서는 그래도 홈 바만큼 남는다
  if (area.startsWith("max") && (!calc || extra <= 0))
    return `[${area.replace(`${min}px`, `${px}px`)}]`
  return extra === 0
    ? `[${area}]`
    : `[calc(${area}_${extra < 0 ? "-" : "+"}_${Math.abs(extra)}px)]`
}

/** 고친 값을 반영한 클래스 문자열. 부딪히는 기존 클래스는 빠진다. */
export function applyToClass(cls: string, values: Values): string {
  const rest = { ...values }
  const list = cls.split(/\s+/)
  const added: Array<string> = []
  for (const prop of Object.keys(rest) as Array<Prop>) {
    if (!isLength(prop)) continue
    const kept = keepSafeArea(valueOf(list, prop), Number(rest[prop]))
    if (!kept) continue
    added.push(`${LENGTHS[prop].cls}-${kept}`)
    delete rest[prop]
  }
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
    if (value === undefined) continue
    if (isEdge(prop))
      for (const { cls: old, side, off } of edgesOf(cls, prop))
        added.push(
          off ? old : lengthClass(prop, Number(value), side && `-${side}`)
        )
    else added.push(classFor(prop, value))
  }
  const kept = values.text ? list.filter((c) => !TYPE.test(c)) : list
  return cn(kept, ...added)
}

/**
 * 코드에 반영하기 전 화면에 보여줄 CSS. 실제로 바뀔 클래스와 같은 세기로 넣어,
 * 꺼진 버튼처럼 코드에서 다른 스타일이 이기는 곳은 여기서도 진다.
 */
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
          continue
        }
        const shown = isLength(prop)
          ? `${value}px`
          : colors.find((c) => c.name === value)?.value
        if (shown)
          for (const name of cssOf(target.cls, prop))
            lines.push(`${name}:${shown}`)
      }
      return `@layer utilities{[data-ds]:where(${selectorOf(target)}){${lines.join(";")}}}`
    })
    .join("\n")
}

/** 고쳐도 화면이 그대로 바뀌지 않거나, 고치면 원래 모양이 깨지는 값. */
export function isLocked(
  el: Element,
  { kind, cls }: Target,
  prop: Prop,
  { rules }: Pick<DesignTokens, "rules">
): boolean {
  const own = cls.split(/\s+/)
  const list = [...el.classList]
  const others = list.filter((c) => !own.includes(c))

  // 코드가 요소에 직접 넣는 스타일과 styles.css에 직접 적은 클래스는 고친 클래스를 이긴다
  const { style } = document.createElement("i")
  style.cssText = [
    ...rules.filter(([name]) => list.includes(name)).map(([, body]) => body),
    el.getAttribute("style") ?? "",
  ].join(";")
  const fixed = Array.from(style, (name) =>
    name.replace("inline-start", "left").replace("inline-end", "right")
  )
  if (cssOf(cls, prop).some((name) => fixed.includes(name))) return true

  // 뒤에 붙는 조건부 스타일과 꺼진 버튼의 스타일도 이긴다
  const next = classFor(
    prop,
    prop === "text" ? "b6" : isLength(prop) ? "4" : "neutral-0"
  )
  const stronger = [
    ...(kind === "c" ? others : []),
    ...list
      .filter((c) => c.startsWith("disabled:") && el.matches(":disabled"))
      .map((c) => c.slice("disabled:".length)),
  ]
  if (stronger.some((c) => cn(next, c) === c || cn(c, next) === next))
    return true

  if (prop === "text")
    return (
      others.some((c) => TYPE.test(c)) ||
      // 카드 너비에 비례하는 글자 (리캡)
      own.some((c) => /^text-\[[\d.]+cqw\]$/.test(c))
    )
  if (prop === "borderColor")
    return list.some((c) => /^border-[trblxy]-[a-z]/.test(c))
  if (!isLength(prop)) return false
  if (isEdge(prop)) {
    const sizes = edgesOf(cls, prop).filter((e) => !e.off)
    return (
      sizes.some((e) => e.value !== sizes[0].value) ||
      others.some((c) => EDGE[prop].exec(c)?.[1])
    )
  }
  const value = valueOf(list, prop)
  if (value === "" || FIXED.test(value)) return false
  // 부품 안쪽에 적힌 계산식은 여기서 고치면 사라진다
  return !SAFE_AREA.test(value) || valueOf(own, prop) !== value
}
