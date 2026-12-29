import { round } from "./number"
import {
  GROW,
  NO_FLOW,
  STYLES,
  flowOf,
  isMain,
  readStyle,
  sizeOf,
  spacing,
  styleOf,
} from "./styles"
import type { Flow, StyleProp } from "./styles"
import type { DesignTokens, TextToken } from "./tokens"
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
  minw: { label: "Min width", css: "min-width", cls: "min-w", min: 1 },
  maxw: { label: "Max width", css: "max-width", cls: "max-w", min: 1 },
  minh: { label: "Min height", css: "min-height", cls: "min-h", min: 1 },
  maxh: { label: "Max height", css: "max-height", cls: "max-h", min: 1 },
  radius: { label: "Corner radius", cls: "rounded", min: 0 },
  border: { label: "Stroke weight", cls: "border", min: 0 },
  leading: { label: "Line height", css: "line-height", cls: "leading", min: 0 },
  tracking: {
    label: "Letter spacing",
    css: "letter-spacing",
    cls: "tracking",
    min: -10,
  },
} as const

/** 최소·최대 크기를 없애는 값. 부품이 정해 둔 것은 이 클래스로 덮는다 */
const UNLIMITED = { minw: "auto", maxw: "none", minh: "auto", maxh: "none" }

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
const FIXED =
  /^(?:px|[\d.]+|\[-?[\d.]+(?:px|r?em)?\]|none|\d?xs|sm|md|lg|\d?xl|tight(?:er)?|snug|normal|relaxed|loose|wide(?:r|st)?)$/

/** 노치·홈 바를 피하는 계산식. 편집기에는 둘 다 없어 뒤의 숫자만 화면에 나온다 */
const SAFE_AREA =
  /^\[(calc\()?(var\(--safe-top\)|max\(env\(safe-area-inset-bottom\),([\d.]+)px\))(?:_?[+-]_?[\d.]+(?:px|rem)\))?\]$/

export type LengthProp = keyof typeof LENGTHS
export type LimitProp = keyof typeof UNLIMITED
export type TokenProp = keyof typeof TOKENS
export type Prop = LengthProp | TokenProp | StyleProp
/** px 숫자, 토큰 이름, 또는 정해진 방식의 이름 */
export type Values = Partial<Record<Prop, string>>

/** 이 순서로 적용한다. 글자 스타일이 앞에 와야 따로 정한 굵기·행간·자간이 이긴다 */
const ORDER = Object.keys({ ...TOKENS, ...LENGTHS, ...STYLES }) as Array<Prop>

const entriesOf = (values: Values) =>
  ORDER.flatMap((prop): Array<[Prop, string]> => {
    const value = values[prop]
    return value === undefined ? [] : [[prop, value]]
  })

/** 요소에 심긴 표시. 공통 컴포넌트는 쓰는 쪽의 표시(OWN)와 원본의 표시(MAIN)가 다를 수 있다 */
export const OWN = "data-ds"
export const MAIN = "data-ds-main"

/** 표시 하나 = 코드에 적힌 스타일 문자열 하나 (scripts/design-source.mjs) */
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
  /** 고친 요소가 놓인 방향. 크기를 어떤 클래스로 적을지 정한다 */
  flow?: Flow
  /** 고친 화면의 주소. 목록에서 눌러 돌아갈 때 쓴다 */
  screen?: string
  /** 고치기 전에 그 화면에서 누른 것들. 메뉴나 창 안의 레이어를 다시 찾는 길이다 */
  path?: Array<string>
}

export function parseTarget(mark: string): Target {
  const [id, kind, ...cls] = mark.split("|")
  return { id, kind: kind as Target["kind"], cls: cls.join("|") }
}

const quote = (s: string) => `"${s.replace(/["\\]/g, "\\$&")}"`

const markedBy = (attr: string, { id, cls }: Target): string =>
  `[${attr}^=${quote(`${id}|`)}][${attr}$=${quote(`|${cls}`)}]`

/** 코드가 바뀌어 위치나 내용이 달라지면 아무 요소에도 맞지 않는다. */
export const selectorOf = (target: Target): string =>
  `${markedBy(OWN, target)},${markedBy(MAIN, target)}`

export const isLength = (prop: Prop): prop is LengthProp => prop in LENGTHS

export const isLimit = (prop: Prop): prop is LimitProp => prop in UNLIMITED

export const isStyle = (prop: Prop): prop is StyleProp => prop in STYLES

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
  if (isStyle(prop)) return [...STYLES[prop].css]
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
  // 자간은 칸으로 적을 수 없다
  if (prop === "tracking") return `${cls}-[${px}px]`
  return `${px < 0 ? "-" : ""}${cls}-${spacing(Math.abs(px))}`
}

export function classFor(prop: Prop, value: string): string {
  if (isLength(prop)) return lengthClass(prop, Number(value))
  if (isStyle(prop))
    return styleOf(prop, value, { list: [], flow: NO_FLOW }).add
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

/** 최소·최대 크기를 없앨 때, 적혀 있는 클래스를 지우기만 하면 되는지 */
const isErasable = (list: Array<string>, prop: LimitProp, isPart: boolean) =>
  !isPart && list.some((c) => c.startsWith(`${LENGTHS[prop].cls}-`))

/** 고친 값을 반영한 클래스 문자열. 부딪히는 기존 클래스는 빠진다. */
export function applyToClass(
  cls: string,
  values: Values,
  flow: Flow = NO_FLOW,
  kind: Target["kind"] = "s"
): string {
  const isPart = kind === "p"
  const rest = { ...values }
  // size-9의 한쪽만 정하면 나머지 한쪽은 원래 크기로 남긴다
  const others = (["w", "h"] as const).filter((axis) => !(axis in values))
  const list = cls
    .split(/\s+/)
    .flatMap((c) =>
      others.length < 2 && c.startsWith("size-")
        ? others.map((axis) => axis + c.slice("size".length))
        : [c]
    )
  const added: Array<string> = []
  const dropped = values.text ? [TYPE] : []
  for (const [prop, value] of entriesOf(rest)) {
    if (!isLength(prop)) continue
    const kept = keepSafeArea(valueOf(list, prop), Number(value))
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
  for (const [prop, value] of entriesOf(rest)) {
    if (isEdge(prop))
      for (const { cls: old, side, off } of edgesOf(cls, prop))
        added.push(
          off ? old : lengthClass(prop, Number(value), side && `-${side}`)
        )
    else if (isLimit(prop) && value === "none") {
      const name = `${LENGTHS[prop].cls}-`
      if (isErasable(list, prop, isPart)) dropped.push(new RegExp(`^${name}`))
      else added.push(name + UNLIMITED[prop])
    } else if (isStyle(prop)) {
      const place = { list, flow, values, isPart }
      const { add, drop } = styleOf(prop, value, place)
      added.push(add)
      if (drop) dropped.push(drop)
    } else added.push(classFor(prop, value))
  }
  const kept = list.filter((c) => !dropped.some((old) => old.test(c)))
  const next = cn(kept, ...added)
  // 정사각형은 w-10 h-10 대신 size-10
  return values.w && values.h
    ? next.replace(/(^| )w-(\S+) h-\2(?= |$)/, "$1size-$2")
    : next
}

/** 이 값을 적는 클래스의 보기. 다른 클래스와 부딪히는지 볼 때 쓴다 */
const sampleOf = (prop: Prop): string =>
  classFor(
    prop,
    isStyle(prop)
      ? STYLES[prop].sample
      : prop === "text"
        ? "b6"
        : isLength(prop)
          ? "4"
          : "neutral-0"
  )

/** CSS 속성마다 그것을 정하는 클래스의 보기. 뒤에 붙은 클래스가 이기는지 볼 때 쓴다 */
const SETTERS: Partial<Record<string, string>> = {
  width: "w-4",
  height: "h-4",
  "flex-grow": "grow",
  "flex-shrink": "shrink",
  "flex-basis": "basis-4",
  "align-self": "self-start",
  "align-items": "items-start",
  "justify-content": "justify-start",
  "row-gap": "gap-y-4",
  "column-gap": "gap-x-4",
  "font-size": "text-b6",
  "font-weight": "font-normal",
  "text-align": "text-left",
  overflow: "overflow-hidden truncate",
  "text-overflow": "truncate",
  "white-space": "whitespace-normal truncate",
  "word-break": "break-normal",
  "overflow-wrap": "break-normal",
  display: "block",
  "-webkit-box-orient": "line-clamp-2",
  "-webkit-line-clamp": "line-clamp-2",
  "--tw-shadow": "shadow-sm",
  "box-shadow": "shadow-sm",
  color: "text-neutral-0",
  "background-color": "bg-neutral-0",
}

function settersOf(name: string): Array<string> {
  const length = Object.entries(LENGTHS).find(
    ([, l]) => "css" in l && l.css === name
  )
  if (length) return [lengthClass(length[0] as LengthProp, 4)]
  const edge = name
    .replace(/^border-(.)\w+-(.)\w+-radius$/, "rounded-$1$2-lg")
    .replace(/^border-(.)\w+-width$/, "border-$1-4")
    .replace(/^border-(.)\w+-color$/, "border-$1-neutral-0")
  return (SETTERS[name] ?? edge).split(" ")
}

/** 고친 값 하나가 바꾸는 CSS. 세미콜론으로 잇는다 */
function cssFor(
  prop: Prop,
  value: string,
  { target, values, flow = NO_FLOW }: Edit,
  { texts, colors }: DesignTokens
): string {
  const list = target.cls.split(/\s+/)
  const isPart = target.kind === "p"
  if (isStyle(prop))
    return styleOf(prop, value, { list, flow, values, isPart }).css
  if (prop === "text") {
    const token = texts.find((t) => t.name === value)
    return token
      ? `font-size:${token.size};line-height:${token.lineHeight};font-weight:${token.weight};letter-spacing:${token.letterSpacing}`
      : ""
  }
  // 지운 클래스 대신 이미지의 max-width: 100% 같은 바탕 스타일로 돌아간다
  const shown =
    isLimit(prop) && value === "none"
      ? isErasable(list, prop, isPart)
        ? "revert-layer"
        : UNLIMITED[prop]
      : isLength(prop)
        ? `${value}px`
        : colors.find((c) => c.name === value)?.value
  return shown
    ? cssOf(target.cls, prop)
        .map((name) => `${name}:${shown}`)
        .join(";")
    : ""
}

/**
 * 코드에 반영하기 전 화면에 보여줄 CSS. 실제로 바뀔 클래스와 같은 세기로 넣어,
 * 꺼진 버튼처럼 코드에서 다른 스타일이 이기는 곳은 여기서도 진다.
 * @param root 뒤에 붙은 스타일은 요소마다 달라, 보여줄 화면에서 찾아 비켜 간다
 */
export function previewCss(
  edits: Array<Edit>,
  tokens: DesignTokens,
  root: ParentNode
): string {
  const rulesIn = (attr: string) => (edit: Edit) => {
    const { target } = edit
    const marked = markedBy(attr, target)
    const own = target.cls.split(/\s+/)
    const later =
      target.kind === "c"
        ? [...root.querySelectorAll(marked)].flatMap((el) =>
            [...el.classList].filter((c) => !own.includes(c))
          )
        : []
    const rules: Array<{ except: string; lines: Array<string> }> = []
    for (const [prop, value] of entriesOf(edit.values))
      for (const line of cssFor(prop, value, edit, tokens).split(";")) {
        if (!line) continue
        // 글자 스타일이 통째로 바뀌면 그 안의 굵기·행간·자간도 바뀐다
        const setters = [
          ...settersOf(line.slice(0, line.indexOf(":"))),
          ...(prop === "text" ? [sampleOf(prop)] : []),
        ]
        const winners = [...new Set(later)].filter((c) =>
          setters.some((setter) => cn(setter, c) === c)
        )
        const except =
          winners.length > 0
            ? `:not(${winners.map((c) => `[class~=${quote(c)}]`).join()})`
            : ""
        const last = rules.at(-1)
        if (last?.except === except) last.lines.push(line)
        else rules.push({ except, lines: [line] })
      }
    return rules.map(
      ({ except, lines }) =>
        `@layer utilities{[data-ds]:where(${marked}${except}){${lines.join(";")}}}`
    )
  }
  // 아직 쓰지 않아 화면에 없는 토큰을 가리킬 수도 있어 실제 값으로 넣는다
  const vars = Object.entries(tokens.vars).map(
    ([name, raw]) =>
      `--${name}:${tokens.colors.find((c) => `color-${c.name}` === name)?.value ?? raw}`
  )
  // 코드에서처럼 쓰는 쪽에서 고친 것이 원본에서 고친 것을 이기게 뒤에 넣는다
  return [
    ...(vars.length > 0 ? [`:root{${vars.join(";")}}`] : []),
    ...edits.filter((e) => e.target.kind === "c").flatMap(rulesIn(MAIN)),
    ...edits.flatMap(rulesIn(OWN)),
  ].join("\n")
}

/**
 * 따로 고치지 않으면 갖는 값. 글자 스타일을 바꿨으면 굵기·행간·자간은 그
 * 스타일을 따르고, 여러 줄로 말줄임하면 한 줄로 묶던 것이 풀린다.
 */
export function baseOf(
  before: Values,
  { text, clamp }: Values,
  texts: Array<TextToken>
): Values {
  const style =
    text === before.text ? undefined : texts.find((t) => t.name === text)
  const px = (value: string) => String(parseFloat(value) || 0)
  return {
    ...before,
    ...(style && {
      weight: style.weight,
      leading: px(style.lineHeight),
      tracking: px(style.letterSpacing),
    }),
    ...(Number(clamp) > 1 && before.wrap === "nowrap" && { wrap: "normal" }),
  }
}

/** 고친 값에 새 값을 더한다. 원래대로 돌아온 것과 쓸모없어진 것은 뺀다. */
export function mergeValues(
  values: Values,
  next: Values,
  before: Values,
  texts: Array<TextToken>
): Values {
  const merged = { ...values, ...next }
  if (next.text !== undefined)
    for (const prop of ["weight", "leading", "tracking"] as const)
      delete merged[prop]
  // 한 줄로 말줄임하면 나눌 줄이 없고, 여러 줄이면 한 줄일 수 없다
  const lines = Number(merged.clamp ?? before.clamp)
  if (lines === 1 || (lines > 1 && merged.wrap === "nowrap")) delete merged.wrap
  const base = baseOf(before, merged, texts)
  for (const [prop, value] of entriesOf(merged))
    if (value === base[prop]) delete merged[prop]
  return merged
}

/** 글자 줄 안에 섞인 글자에는 듣지 않는 것 */
const BLOCK_ONLY = /^(?:w|h|(?:min|max)[wh]|align|clamp)$/
const REPLACED = /^(?:img|svg|video|canvas|input|textarea|select|button)$/i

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
  const next = sampleOf(prop)
  const stronger = [
    ...(kind === "c" ? others : []),
    ...list
      .filter((c) => c.startsWith("disabled:") && el.matches(":disabled"))
      .map((c) => c.slice("disabled:".length)),
  ]
  if (stronger.some((c) => cn(next, c) === c || cn(c, next) === next))
    return true

  if (
    BLOCK_ONLY.test(prop) &&
    !REPLACED.test(el.tagName) &&
    el.ownerDocument.defaultView?.getComputedStyle(el).display === "inline"
  )
    return true
  if (prop === "w" || prop === "h") {
    const size = sizeOf(list, prop)
    return (
      (isMain(prop, flowOf(el)) && others.some((c) => GROW.test(c))) ||
      !(
        size === "" ||
        FIXED.test(size) ||
        /^(?:full|fit|min|max|auto)$/.test(size)
      )
    )
  }
  // 부품이 정한 것은 지울 수 없고, 함께 남으면 서로 부딪힌다
  if (prop === "clamp" || prop === "wrap")
    return others.some((c) =>
      /^(?:truncate$|line-clamp-|whitespace-|break-)/.test(c)
    )
  if (prop === "shadow")
    return (
      readStyle(el, prop) === "" ||
      list.some((c) => /^(?:drop-shadow|ring|inset-(?:shadow|ring))/.test(c))
    )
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
