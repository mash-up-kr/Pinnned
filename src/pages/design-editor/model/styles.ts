import { readColor } from "./color"
import { round } from "./number"
import type { Values } from "./edits"

/** 가로로 놓으면 row, 세로로 쌓으면 col, 둘 다 아니면 빈 값 */
export type Direction = "row" | "col" | ""

/** 요소가 놓인 방향과 그 안을 놓는 방향. 같은 Fill이라도 방향에 따라 적는 법이 다르다 */
export interface Flow {
  parent: Direction
  own: Direction
  /** 부모가 줄바꿈을 정해 두었는지. 지울 클래스가 없어 푸는 클래스를 적어야 한다 */
  hasWrap?: boolean
  /** 함께 고친 원본이 늘어나게 바뀌었는지. 마찬가지로 되돌리는 클래스를 적어야 한다 */
  isGrown?: boolean
}

/** 저장해 둔 옛 변경처럼 방향을 모를 때 */
export const NO_FLOW: Flow = { parent: "", own: "" }

/**
 * 정해진 방식에서 고르거나 CSS 여러 개가 함께 바뀌는 값.
 * css: 바꾸는 속성, sample: 잠겼는지 볼 때 넣어 보는 값
 */
export const STYLES = {
  w: { label: "Width", css: ["width"], sample: "4" },
  h: { label: "Height", css: ["height"], sample: "4" },
  items: { label: "Align items", css: ["align-items"], sample: "start" },
  justify: {
    label: "Justify content",
    css: ["justify-content"],
    sample: "start",
  },
  weight: { label: "Weight", css: ["font-weight"], sample: "400" },
  align: { label: "Text align", css: ["text-align"], sample: "left" },
  // 줄바꿈보다 먼저 적는다. 말줄임을 끄면서 정한 줄바꿈이 이겨야 한다
  clamp: { label: "Truncate text", css: ["text-overflow"], sample: "2" },
  wrap: {
    label: "Wrap style",
    // 크롬은 white-space를 둘로 나눠 읽는다
    css: ["white-space", "text-wrap-mode", "word-break"],
    sample: "keep",
  },
  shadow: {
    label: "Drop shadow",
    css: ["box-shadow"],
    sample: "0 0 1 0 #000000 1",
  },
} as const

export type StyleProp = keyof typeof STYLES
export type Axis = "w" | "h"

/** 고를 수 있는 값과 화면에 적을 이름 */
export const WEIGHTS: Partial<Record<string, string>> = {
  "400": "Regular",
  "500": "Medium",
  "600": "SemiBold",
  "700": "Bold",
}
export const WRAPS = {
  normal: "글자 단위",
  keep: "단어 단위",
  nowrap: "한 줄",
}

const WEIGHT_CLASS: Partial<Record<string, string>> = {
  "400": "normal",
  "500": "medium",
  "600": "semibold",
  "700": "bold",
}

const AXES = {
  w: {
    css: "width",
    main: "row",
    pinned: [
      /^-?(?:inset|inset-x|left)-(?![xy]-)/,
      /^-?(?:inset|inset-x|right)-(?![xy]-)/,
    ],
  },
  h: {
    css: "height",
    main: "col",
    pinned: [
      /^-?(?:inset|inset-y|top)-(?![xy]-)/,
      /^-?(?:inset|inset-y|bottom)-(?![xy]-)/,
    ],
  },
} as const

/** 부모가 놓는 방향으로 늘어나게 하는 클래스. 남아 있으면 정한 크기가 되지 않는다 */
export const GROW = /^(?:flex-(?:1|auto|\[.*)|grow(?:-.*)?|basis-.*)$/

const FLEX: Partial<Record<string, string>> = {
  start: "flex-start",
  end: "flex-end",
  between: "space-between",
  around: "space-around",
  evenly: "space-evenly",
}

/** 간격 1칸 = 4px. 2px 단위까지는 칸으로, 나머지는 px로 적는다 */
export const spacing = (px: number): string =>
  px % 2 === 0 ? String(px / 4) : `[${px}px]`

export const isMain = (axis: Axis, flow: Flow): boolean =>
  flow.parent === AXES[axis].main

interface Style {
  /** 코드에 넣을 클래스. 지우기만 하면 빈 값 */
  add: string
  /** 함께 빼야 하는 예전 클래스. 부딪히는 줄 tailwind-merge가 모르는 것만 적는다 */
  drop?: RegExp
  /** 클래스를 바꿨을 때와 똑같이 보이게 하는 CSS */
  css: string
}

interface Place {
  /** 코드에 적혀 있던 클래스 */
  list: Array<string>
  flow: Flow
  values?: Values
  /** 부품에 넘긴 스타일인지. 지우기만 하면 부품이 정한 값이 되살아난다 */
  isPart?: boolean
}

function sizeStyle(axis: Axis, value: string, place: Place): Style {
  const { list, flow, values, isPart } = place
  const name = AXES[axis].css
  const main = isMain(axis, flow)
  if (value !== "fill") {
    const isHug = value === "hug"
    return {
      add:
        `${axis}-${isHug ? "fit" : spacing(Number(value))}` +
        (main && isPart && flow.isGrown ? " grow-0 basis-auto" : ""),
      drop: main ? GROW : undefined,
      css:
        `${name}:${isHug ? "fit-content" : `${value}px`}` +
        (main ? ";flex-grow:0;flex-basis:auto" : ""),
    }
  }
  if (main) {
    // 긴 글자가 있어도 남은 자리만큼만 차지하게 한다. 따로 정한 최소값은 지킨다
    const min = `min-${axis}`
    const limit = values?.[`min${axis}`]
    const isLimited =
      limit === undefined
        ? list.some((c) => c.startsWith(`${min}-`))
        : limit !== "none"
    return {
      add: isLimited ? "flex-1" : `${min}-0 flex-1`,
      drop: new RegExp(`^${axis}-`),
      css: `${name}:auto;flex-grow:1;flex-shrink:1;flex-basis:0%${isLimited ? "" : `;min-${name}:0`}`,
    }
  }
  // 가로 묶음 안에서는 부모 높이가 정해져 있지 않으면 100%가 듣지 않는다
  return axis === "h" && flow.parent === "row"
    ? { add: "h-auto self-stretch", css: "height:auto;align-self:stretch" }
    : { add: `${axis}-full`, css: `${name}:100%` }
}

/** 부모나 부품이 한 줄로 묶었을 수 있으면, 여러 줄이 되게 푸는 클래스 */
const unwrapFor = ({ flow, isPart }: Place) =>
  flow.hasWrap || isPart ? " whitespace-normal" : ""

function wrapStyle(value: string, place: Place): Style {
  if (value === "nowrap")
    return {
      add: "whitespace-nowrap",
      drop: /^break-/,
      css: "white-space:nowrap;word-break:normal;overflow-wrap:normal",
    }
  // 문구에 적힌 줄바꿈을 살리는 설정은 그대로 둔다
  const isPre = place.list.some((c) => c.startsWith("whitespace-pre"))
  const space = isPre ? "" : "white-space:normal;"
  const unwrap = isPre ? "" : unwrapFor(place)
  return value === "keep"
    ? {
        add: `break-keep${unwrap}`,
        drop: /^whitespace-(?:nowrap|normal)$/,
        css: `${space}word-break:keep-all;overflow-wrap:normal`,
      }
    : {
        add: unwrap && `break-normal${unwrap}`,
        drop: /^(?:whitespace-(?:nowrap|normal)|break-keep)$/,
        css: `${space}word-break:normal`,
      }
}

/** 몇 줄까지 보이고 말줄임할지. 한 줄은 truncate, 여러 줄은 line-clamp */
function clampStyle(value: string, place: Place): Style {
  const { list } = place
  const wasLines = list.some((c) => c.startsWith("line-clamp-"))
  const unclamp = wasLines ? ";display:revert;-webkit-line-clamp:none" : ""
  if (value === "1")
    return {
      add: "truncate",
      drop: /^(?:line-clamp|whitespace)-/,
      css: `overflow:hidden;text-overflow:ellipsis;white-space:nowrap${unclamp}`,
    }
  // 줄바꿈을 따로 정해 둔 글자는 말줄임을 꺼도 그대로다
  const kept =
    value === "none" ? /^whitespace-(?:pre|nowrap)/ : /^whitespace-pre/
  const isKept = list.some((c) => kept.test(c))
  const unwrap = isKept ? "" : unwrapFor(place)
  const flow =
    (list.includes("truncate") ? ";text-overflow:clip" : "") +
    (isKept ? "" : ";white-space:normal")
  if (value === "none")
    return {
      add: unwrap.trim(),
      drop: /^(?:truncate$|line-clamp-)/,
      css: `overflow:visible${flow}${unclamp}`,
    }
  return {
    add: `line-clamp-${value}${unwrap}`,
    drop: /^(?:truncate|whitespace-nowrap)$/,
    css: `overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${value}${flow}`,
  }
}

/** Tailwind의 그림자는 테두리 링과 한 속성을 나눠 쓴다. 링은 남기고 그림자만 바꾼다 */
const shadowCss = (shadow: string) =>
  `--tw-shadow:${shadow};box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)`

function shadowStyle(value: string, { list, isPart }: Place): Style {
  if (value === "none")
    return {
      add:
        !isPart && list.some((c) => /^shadow(?:-|$)/.test(c))
          ? ""
          : "shadow-none",
      drop: /^shadow(?:-|$)/,
      css: shadowCss("0 0 #0000"),
    }
  const { hex, alpha, ...sizes } = parseShadow(value)
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const parts = [
    ...[sizes.x, sizes.y, sizes.blur, sizes.spread].map((n) => `${n}px`),
    `rgba(${[...rgb, alpha / 100].join()})`,
  ]
  return {
    add: `shadow-[${parts.join("_")}]`,
    css: shadowCss(parts.join(" ")),
  }
}

/** 값 하나를 코드에는 어떤 클래스로 적고 화면에는 어떤 CSS로 미리 보여줄지 */
export function styleOf(prop: StyleProp, value: string, place: Place): Style {
  switch (prop) {
    case "w":
    case "h":
      return sizeStyle(prop, value, place)
    case "items":
      return {
        add: `items-${value}`,
        css: `align-items:${FLEX[value] ?? value}`,
      }
    case "justify":
      return {
        add: `justify-${value}`,
        css: `justify-content:${FLEX[value] ?? value}`,
      }
    case "weight":
      return {
        add: `font-${WEIGHT_CLASS[value] ?? `[${value}]`}`,
        css: `font-weight:${value}`,
      }
    case "align":
      return { add: `text-${value}`, css: `text-align:${value}` }
    case "wrap":
      return wrapStyle(value, place)
    case "clamp":
      return clampStyle(value, place)
    case "shadow":
      return shadowStyle(value, place)
  }
}

// ---------- 화면에서 지금 값 읽기 ----------

const styleIn = (el: Element) =>
  el.ownerDocument.defaultView?.getComputedStyle(el)

function directionOf(el: Element | null): Direction {
  const style = el && styleIn(el)
  if (!style || !/flex$/.test(style.display)) return ""
  return style.flexDirection.startsWith("column") ? "col" : "row"
}

/** 자리만 묶고 자신은 화면에 없는 부모(display: contents)는 건너뛴다 */
function holderOf(el: Element): Element | null {
  let up = el.parentElement
  while (up && styleIn(up)?.display === "contents") up = up.parentElement
  return up
}

const isFloating = (el: Element) =>
  /absolute|fixed/.test(styleIn(el)?.position ?? "")

export function flowOf(el: Element): Flow {
  const outer = el.parentElement && styleIn(el.parentElement)
  const hasWrap =
    outer?.whiteSpace === "nowrap" || outer?.wordBreak === "keep-all"
  return {
    parent: isFloating(el) ? "" : directionOf(holderOf(el)),
    own: directionOf(el),
    ...(hasWrap && { hasWrap }),
  }
}

const isInGrid = (el: Element) => {
  const holder = holderOf(el)
  return holder !== null && /grid$/.test(styleIn(holder)?.display ?? "")
}

/** 부모를 채우게 할 수 있는지. 높이가 정해지지 않은 일반 상자의 높이는 채울 수 없다 */
export const canFill = (el: Element, axis: Axis): boolean =>
  !isFloating(el) && (axis === "w" || flowOf(el).parent !== "" || isInGrid(el))

/** 크기를 정하지 않으면 내용만큼만 차지하는 것 */
const SHRINKS = /^(?:img|svg|video|canvas|button|input|select|textarea)$/i

/** 이 방향의 크기를 적은 클래스에서 값만. w-20은 size-9를 이긴다 */
export function sizeOf(list: Array<string>, axis: Axis): string {
  const find = (name: string) =>
    list
      .filter((c) => c.startsWith(`${name}-`))
      .at(-1)
      ?.slice(name.length + 1)
  return find(axis) ?? find("size") ?? ""
}

/** 클래스에 적힌 크기를 px로. 화면 비율이나 이름이면 NaN */
function pxOf(value: string): number {
  if (value === "px") return 1
  const [, n, unit] = /^\[?([\d.]+)(px|rem)?\]?$/.exec(value) ?? []
  return Number(n) * (unit === "px" ? 1 : unit === "rem" ? 16 : 4)
}

/** 피그마의 Fixed·Hug·Fill 가운데 무엇으로 크기가 정해지는지 */
export function sizingOf(el: Element, axis: Axis): "fixed" | "hug" | "fill" {
  const style = styleIn(el)
  const list = [...el.classList]
  const flow = flowOf(el)
  if (isMain(axis, flow) && Number(style?.flexGrow) > 0) return "fill"
  const value = sizeOf(list, axis)
  if (value === "full") return "fill"
  if (/^(?:fit|max|min)$/.test(value)) return "hug"
  if (value !== "" && value !== "auto") return "fixed"

  if (isFloating(el))
    return AXES[axis].pinned.every((side) => list.some((c) => side.test(c)))
      ? "fill"
      : "hug"
  if (isMain(axis, flow)) return "hug"
  if (flow.parent || isInGrid(el)) {
    const holder = holderOf(el)
    const outer = holder && styleIn(holder)
    const isRow = flow.parent !== "" || axis === "h"
    const self = isRow ? style?.alignSelf : style?.justifySelf
    const items = isRow ? outer?.alignItems : outer?.justifyItems
    const how = !self || self === "auto" ? items : self
    return !how || /^(?:normal|stretch|legacy)$/.test(how) ? "fill" : "hug"
  }
  return axis === "h" ||
    SHRINKS.test(el.tagName) ||
    style?.display.startsWith("inline")
    ? "hug"
    : "fill"
}

export interface Shadow {
  x: number
  y: number
  blur: number
  spread: number
  hex: string
  /** 불투명도 0~100 */
  alpha: number
}

export function parseShadow(value: string): Shadow {
  const [x, y, blur, spread, hex, alpha] = value.split(" ")
  return {
    x: Number(x),
    y: Number(y),
    blur: Number(blur),
    spread: Number(spread),
    hex,
    alpha: Number(alpha),
  }
}

export const joinShadow = (s: Shadow): string =>
  [s.x, s.y, s.blur, s.spread, s.hex, s.alpha].join(" ")

/** 화면에 나온 그림자. 없으면 none, 둘 이상 겹쳤거나 안쪽 그림자면 빈 값 */
export function readShadow(boxShadow: string): string {
  const found = boxShadow.split(/,(?![^(]*\))/).flatMap((one) => {
    const [, color, sizes, inset] =
      /^(.+?) (-?[\d.]+px(?: -?[\d.]+px){3})( inset)?$/.exec(one.trim()) ?? []
    if (!sizes) return []
    const { hex, alpha } = readColor(color)
    if (alpha === 0) return []
    const [x, y, blur, spread] = sizes
      .split(" ")
      .map((n) => round(parseFloat(n)))
    return [{ inset, x, y, blur, spread, hex, alpha: round(alpha * 100) }]
  })
  if (found.length === 0) return "none"
  return found.length > 1 || found[0].inset ? "" : joinShadow(found[0])
}

const sideOf = (value = "") =>
  /start|left/.test(value)
    ? "start"
    : /end|right/.test(value)
      ? "end"
      : value.replace("space-", "")

/**
 * 요소의 지금 값. 크기를 정해 둔 것은 px, 아니면 hug·fill이다. 자리가 모자라
 * 줄어 보여도 코드에 적힌 크기를 읽는다.
 */
export function readStyle(el: Element, prop: StyleProp): string {
  const style = styleIn(el)
  if (!style) return ""
  switch (prop) {
    case "w":
    case "h": {
      const sizing = sizingOf(el, prop)
      if (sizing !== "fixed") return sizing
      const px = pxOf(sizeOf([...el.classList], prop))
      return String(
        round(Number.isNaN(px) ? parseFloat(style[AXES[prop].css]) || 0 : px)
      )
    }
    case "items":
      return /^(?:normal)?$/.test(style.alignItems)
        ? "stretch"
        : sideOf(style.alignItems)
    case "justify":
      return /^(?:normal)?$/.test(style.justifyContent)
        ? "start"
        : sideOf(style.justifyContent)
    case "weight":
      return style.fontWeight
    case "align":
      return style.textAlign === "center"
        ? "center"
        : /end|right/.test(style.textAlign)
          ? "right"
          : "left"
    case "wrap":
      // 말줄임 때문에 한 줄인 것은 말줄임을 끄면 다시 나뉜다
      return style.whiteSpace === "nowrap" &&
        (readStyle(el, "clamp") !== "1" ||
          el.classList.contains("whitespace-nowrap"))
        ? "nowrap"
        : style.wordBreak === "keep-all"
          ? "keep"
          : "normal"
    case "clamp": {
      const lines = style.getPropertyValue("-webkit-line-clamp")
      if (Number(lines) > 0) return lines
      return style.textOverflow === "ellipsis" && style.whiteSpace === "nowrap"
        ? "1"
        : "none"
    }
    case "shadow":
      return readShadow(style.boxShadow)
  }
}
