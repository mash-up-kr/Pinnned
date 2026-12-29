// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it } from "vitest"

import {
  classReason,
  parseTokens as parseNames,
} from "../../../../scripts/design-check/lib.mjs"
import {
  LENGTHS,
  applyToClass,
  classFor,
  cssOf,
  isAuto,
  isLimit,
  isLocked,
  parseTarget,
  previewCss,
  selectorOf,
} from "./edits"
import { parseTokens } from "./tokens"
import type { Edit, LengthProp, Prop, Values } from "./edits"
import type { Vars } from "./tokens"

const css = readFileSync("src/app/styles.css", "utf8")
const tokens = parseTokens(css)

describe("applyToClass", () => {
  it.each([
    [
      "flex px-2 py-3 text-h8-1",
      { pt: "8", pb: "8" },
      "flex px-2 text-h8-1 py-2",
    ],
    ["p-4", { pb: "6" }, "p-4 pb-1.5"],
    ["mt-2", { mt: "-5" }, "-mt-[5px]"],
    [
      "text-h8-1 text-fg-neutral-bold",
      { text: "b6" },
      "text-fg-neutral-bold text-b6",
    ],
    [
      "border border-stroke-neutral-weak",
      { border: "2" },
      "border-stroke-neutral-weak border-2",
    ],
    [
      "border border-stroke-neutral-weak",
      { borderColor: "neutral-300" },
      "border border-neutral-300",
    ],
    ["rounded-[24px]", { radius: "16" }, "rounded-[16px]"],
    ["w-5 h-5", { w: "24", h: "24" }, "size-6"],
    // 토큰에 굵기·자간·줄 높이가 들어 있다. 예전 것이 남으면 토큰을 이긴다
    [
      "font-eng text-[10px] leading-4 font-semibold tracking-[-0.1px]",
      { text: "h9" },
      "font-eng text-h9",
    ],
    // 한쪽에만 있는 테두리·둥글기는 그쪽만 바꾼다
    ["border-b py-2", { border: "2" }, "py-2 border-b-2"],
    ["border-7 border-b-0", { border: "5" }, "border-5 border-b-0"],
    ["border-x-[3px] border-t-[3px]", { border: "1" }, "border-x border-t"],
    ["rounded-t-[24px]", { radius: "20" }, "rounded-t-[20px]"],
    ["border-0", { border: "1" }, "border"],
    ["border", { border: "1.5" }, "border-[1.5px]"],
    ["border-b", { border: "0.5" }, "border-b-[0.5px]"],
    ["p-2", { pt: "12.5" }, "p-2 pt-[12.5px]"],
    ["rounded-none", { radius: "8" }, "rounded-[8px]"],
  ])("%s + %o", (cls, values, expected) => {
    expect(applyToClass(cls, values)).toBe(expected)
  })

  const bar = "max(env(safe-area-inset-bottom),34px)"
  it.each([
    [
      "px-4 pt-[calc(var(--safe-top)_+_0.75rem)] pb-3",
      { pt: "16", pb: "16" },
      "px-4 pt-[calc(var(--safe-top)_+_16px)] pb-4",
    ],
    ["pt-[var(--safe-top)]", { pt: "8" }, "pt-[calc(var(--safe-top)_+_8px)]"],
    ["pt-[calc(var(--safe-top)_+_17px)]", { pt: "0" }, "pt-[var(--safe-top)]"],
    ["mt-[var(--safe-top)]", { mt: "-4" }, "mt-[calc(var(--safe-top)_-_4px)]"],
    [`pb-[${bar}]`, { pb: "40" }, "pb-[max(env(safe-area-inset-bottom),40px)]"],
    [`pb-[calc(${bar}+8px)]`, { pb: "50" }, `pb-[calc(${bar}_+_16px)]`],
    // 홈 바보다 좁게 줄여도 휴대폰에서는 홈 바를 피한다
    [
      `pb-[calc(${bar}+8px)]`,
      { pb: "20" },
      "pb-[max(env(safe-area-inset-bottom),20px)]",
    ],
  ])("노치·홈 바 계산식은 남긴다: %s + %o", (cls, values, expected) => {
    expect(applyToClass(cls, values)).toBe(expected)
  })
})

it("편집기가 만드는 클래스는 범위 검사를 통과한다 (다른 화면 폭에서 깨질 수 있는 것만 FE 확인)", () => {
  const names = parseNames(css)
  for (const prop of Object.keys(LENGTHS) as Array<LengthProp>)
    for (const px of [0, 1, 2, 5, 12, 22, 999])
      expect(classReason(classFor(prop, String(px)), names) === null).toBe(
        !isLimit(prop)
      )
  for (const [prop, values, passes] of [
    ["w", ["1", "24", "24.5"], true],
    ["weight", ["400", "500", "600", "700"], true],
    ["align", ["left", "center", "right"], true],
    ["w", ["hug", "fill"], false],
    ["items", ["start", "center", "end"], false],
    ["justify", ["center", "between"], false],
    ["clamp", ["1", "2"], false],
    ["wrap", ["keep", "nowrap"], false],
    ["shadow", ["0 4 20 0 #8e96a9 12"], false],
  ] as Array<[Prop, Array<string>, boolean]>)
    for (const value of values)
      expect(classReason(classFor(prop, value), names) === null).toBe(passes)
  for (const t of tokens.texts)
    expect(classReason(`text-${t.name}`, names)).toBeNull()
  for (const c of tokens.colors)
    expect(classReason(`bg-${c.name}`, names)).toBeNull()
})

it("토큰을 실제 값으로 푼다", () => {
  expect(tokens.colors.find((c) => c.name === "fg-neutral-bold")?.value).toBe(
    "#232936"
  )
  expect(tokens.texts.find((t) => t.name === "h8-1")).toMatchObject({
    size: "14px",
    weight: "600",
  })
  expect(JSON.stringify([tokens.texts, tokens.colors])).not.toContain("var(")
})

it("같은 스타일을 쓰는 요소를 한꺼번에 고른다", () => {
  const target = parseTarget("a.tsx:10|s|p-4 mt-[5px]")
  document.body.innerHTML = ""
  for (const mark of [
    "a.tsx:10|s|p-4 mt-[5px]",
    "a.tsx:10|p|p-4 mt-[5px]",
    "a.tsx:101|s|p-4 mt-[5px]",
  ]) {
    const el = document.createElement("i")
    el.setAttribute("data-ds", mark)
    document.body.append(el)
  }
  expect(document.querySelectorAll(selectorOf(target))).toHaveLength(2)
  expect(
    previewCss(
      [{ target, label: "", before: {}, values: { pb: "4" } }],
      tokens,
      document
    )
  ).toContain("padding-bottom:4px")
})

it("고친 토큰은 실제 값으로 풀어 화면 전체에 넣는다", () => {
  const preview = (vars: Vars) =>
    previewCss([], parseTokens(css, vars), document)
  expect(
    preview({
      "color-mint-500": "#00c2a8",
      "color-bg-brand-solid": "var(--color-mint-500)",
      "text-h5": "19px",
    })
  ).toBe(
    ":root{--color-mint-500:#00c2a8;--color-bg-brand-solid:#00c2a8;--text-h5:19px}"
  )
  expect(preview({})).toBe("")
})

describe("공통 컴포넌트의 원본을 고치면", () => {
  const MAIN = "b.tsx:1|c|p-4 rounded-full text-h6"
  /** 화면에 나온 버튼. own은 쓰는 쪽에서 덧붙인 스타일 */
  const button = (own = "", now = "p-4 rounded-full text-h6") => {
    const el = document.createElement("button")
    el.setAttribute("data-ds", own ? `page.tsx:9|p|${own}` : MAIN)
    el.setAttribute("data-ds-main", MAIN)
    el.className = now
    document.body.append(el)
    return el
  }
  const edit = (mark: string, values: Values): Edit => ({
    target: parseTarget(mark),
    label: "",
    before: {},
    values,
  })
  /** 미리보기 CSS가 이 요소에 마지막으로 남기는 값 */
  const shown = (el: Element, edits: Array<Edit>) => {
    const now: Record<string, string> = {}
    for (const [, selector, lines] of previewCss(
      edits,
      tokens,
      document
    ).matchAll(/\[data-ds\]:where\((.*)\)\{(.*?)\}\}/g))
      if (el.matches(selector))
        for (const line of lines.split(";")) {
          const [name, value] = line.split(":")
          now[name] = value
        }
    return now
  }
  beforeEach(() => {
    document.body.innerHTML = ""
  })

  it("쓰는 쪽에서 스타일을 덧붙인 것까지 모두 고른다", () => {
    button()
    button("mt-1", "p-4 rounded-full text-h6 mt-1")
    const count = (mark: string) =>
      document.querySelectorAll(selectorOf(parseTarget(mark))).length
    expect(count(MAIN)).toBe(2)
    expect(count("page.tsx:9|p|mt-1")).toBe(1)
  })

  it("쓰는 쪽에서 따로 정한 값은 그대로 둔다", () => {
    const plain = button()
    const own = button("p-2", "rounded-full text-h6 p-2")
    const edits = [edit(MAIN, { pt: "20", radius: "12" })]
    expect(shown(plain, edits)).toMatchObject({
      "padding-top": "20px",
      "border-top-left-radius": "12px",
    })
    expect(shown(own, edits)).toMatchObject({
      "border-top-left-radius": "12px",
    })
    expect(shown(own, edits)).not.toHaveProperty("padding-top")
  })

  it("글자 스타일을 바꿔도 따로 정한 굵기는 남는다", () => {
    const own = button("font-bold", "p-4 rounded-full text-h6 font-bold")
    const now = shown(own, [edit(MAIN, { text: "b6" })])
    expect(now).toMatchObject({ "font-size": "14px", "line-height": "20px" })
    expect(now).not.toHaveProperty("font-weight")
  })

  it("쓰는 쪽에서 정한 크기는 그 속성에서만 이긴다", () => {
    const sized = (own: string, w: string) => {
      const el = button(own, `p-4 rounded-full text-h6 ${own}`)
      const flow = { parent: "row", own: "" } as const
      return shown(el, [{ ...edit(MAIN, { w }), flow }])
    }
    // 원본의 폭을 정해도 늘어나게 둔 곳은 계속 늘어난다
    expect(sized("flex-1", "200")).toEqual({ width: "200px" })
    expect(sized("w-10", "200")).toEqual({
      "flex-grow": "0",
      "flex-basis": "auto",
    })
    const { "flex-shrink": shrink, ...rest } = sized("shrink-0", "fill")
    expect(shrink).toBeUndefined()
    expect(rest).toMatchObject({ "flex-grow": "1", "flex-basis": "0%" })
  })

  it("쓰는 쪽에서 한쪽만 정한 간격·테두리·둥글기는 그쪽에서만 이긴다", () => {
    const own = "gap-x-2 border-b-0 rounded-t-none"
    const el = button(own, `p-4 rounded-full text-h6 ${own}`)
    const edits = [edit(MAIN, { gap: "12", border: "3", radius: "8" })]
    expect(shown(el, edits)).toEqual({
      "row-gap": "12px",
      "border-top-width": "3px",
      "border-right-width": "3px",
      "border-left-width": "3px",
      "border-bottom-left-radius": "8px",
      "border-bottom-right-radius": "8px",
    })
  })

  it("쓰는 쪽에서 한 줄로 말줄임한 글자는 원본을 여러 줄로 바꿔도 한 줄이다", () => {
    const el = button("truncate", "p-4 rounded-full text-h6 truncate")
    const now = shown(el, [edit(MAIN, { clamp: "2" })])
    expect(now).toMatchObject({ "-webkit-line-clamp": "2" })
    expect(now).not.toHaveProperty("white-space")
  })

  it("쓰는 쪽에서 고친 값이 먼저 고쳤어도 이긴다", () => {
    const own = button("mt-1", "p-4 rounded-full text-h6 mt-1")
    const edits = [
      edit("page.tsx:9|p|mt-1", { pt: "2" }),
      edit(MAIN, { pt: "20", pb: "20" }),
    ]
    expect(shown(own, edits)).toMatchObject({
      "padding-top": "2px",
      "padding-bottom": "20px",
    })
  })
})

it("한쪽 테두리·둥글기는 그쪽만 읽고 그쪽만 미리 보여준다", () => {
  expect(cssOf("border-b", "border")).toEqual(["border-bottom-width"])
  expect(cssOf("border-7 border-b-0", "border")).toEqual([
    "border-top-width",
    "border-right-width",
    "border-left-width",
  ])
  expect(cssOf("rounded-b-[3px]", "radius")).toEqual([
    "border-bottom-left-radius",
    "border-bottom-right-radius",
  ])
  const target = parseTarget("a.tsx:1|s|border-b")
  const preview = previewCss(
    [{ target, label: "", before: {}, values: { border: "2" } }],
    tokens,
    document
  )
  expect(preview).toContain("border-bottom-width:2px")
  expect(preview).not.toContain("border-top-width")
})

describe("isLocked", () => {
  // jsdom은 gap을 가로·세로로 풀지 않아 풀어서 적는다
  const { rules } = parseTokens(`
    .badge { row-gap: 8px; column-gap: 8px; padding: 8px 16px; }
    @media (min-height: 600px) {
      .badge { min-height: 40px; }
    }
    .label { font-size: 20px; }
    .label[data-fit] { margin-top: 4px; }
  `)

  /** 화면에 나온 버튼을 만든다. now는 다른 스타일까지 합쳐진 클래스 */
  const button = (
    now: string,
    { style = "", disabled = false }: { style?: string; disabled?: boolean }
  ) => {
    const el = document.createElement("button")
    el.className = now
    el.style.cssText = style
    el.disabled = disabled
    return el
  }
  type State = { now?: string; style?: string; disabled?: boolean }
  const check = (mark: string, prop: Prop, { now, ...state }: State = {}) => {
    const target = parseTarget(`a.tsx:1|${mark}`)
    return isLocked(button(now ?? target.cls, state), target, prop, { rules })
  }

  it.each<[string, string, Prop, State?]>([
    [
      "뒤에 붙는 색",
      "c|px-1 text-b6",
      "color",
      { now: "px-1 text-b6 text-fg-neutral-solid" },
    ],
    ["뒤에 붙는 더 넓은 여백", "c|flex pt-1", "pt", { now: "flex p-4" }],
    [
      "뒤에 붙는 한쪽 테두리",
      "c|border",
      "border",
      { now: "border border-b-0" },
    ],
    ["뒤에 붙는 굵기", "c|text-b6", "text", { now: "text-b6 font-bold" }],
    ["부품이 정한 굵기", "p|mt-1", "text", { now: "font-semibold mt-1" }],
    [
      "부품이 정한 한쪽 둥글기",
      "p|mt-1",
      "radius",
      { now: "rounded-t-xl mt-1" },
    ],
    [
      "부품이 정한 노치 여백",
      "p|mt-1",
      "pt",
      { now: "pt-[var(--safe-top)] mt-1" },
    ],
    ["코드가 직접 정한 색", "s|p-1", "bg", { style: "background-color: red" }],
    ["styles.css가 정한 여백", "s|badge flex", "pt"],
    ["styles.css가 정한 간격", "s|badge flex", "gap"],
    ["styles.css가 화면 높이에 따라 정한 높이", "s|badge flex", "minh"],
    ["styles.css가 정한 글자", "s|label", "text"],
    [
      "꺼진 버튼의 색",
      "s|bg-neutral-0 disabled:bg-neutral-100",
      "bg",
      { disabled: true },
    ],
    ["자동 가운데 정렬", "s|mx-auto w-full", "ml"],
    ["화면 비율로 정한 간격", "s|gap-[0.93cqw]", "gap"],
    ["가로세로가 다른 간격", "s|gap-x-[9px] gap-y-px", "gap"],
    ["화면 비율로 정한 글자", "s|text-[10.19cqw]", "text"],
    ["쪽마다 다른 굵기", "s|border-x-2 border-t-4", "border"],
    [
      "쪽마다 다른 색",
      "s|border-x-transparent border-t-neutral-0",
      "borderColor",
    ],
  ])("잠근다: %s", (_, mark, prop, state) => {
    expect(check(mark, prop, state)).toBe(true)
  })

  it.each<[string, string, Prop, State?]>([
    ["뒤에 붙은 다른 값", "c|px-1", "pl", { now: "px-1 text-b6" }],
    ["styles.css가 정하지 않은 값", "s|badge label", "mt"],
    ["부품의 기본 여백", "p|mt-1", "pl", { now: "p-4 mt-1" }],
    ["켜진 버튼의 색", "s|bg-neutral-0 disabled:bg-neutral-100", "bg"],
    ["자동 정렬의 다른 쪽", "s|mx-auto w-full", "mt"],
    ["노치 여백", "s|pt-[calc(var(--safe-top)_+_17px)]", "pt"],
    ["직접 적은 글자 크기", "s|text-[10px]", "text"],
    ["같은 굵기의 세 쪽", "s|border-x-[3px] border-t-[3px]", "border"],
    ["한쪽 테두리의 색", "s|border-b border-neutral-0", "borderColor"],
  ])("고칠 수 있다: %s", (_, mark, prop, state) => {
    expect(check(mark, prop, state)).toBe(false)
  })

  it("자동 정렬인 쪽만 Auto로 본다", () => {
    const sides = (now: string) =>
      (["mt", "mr", "mb", "ml"] as const).filter((p) =>
        isAuto(button(now, {}), p)
      )
    expect(sides("mx-auto w-full")).toEqual(["mr", "ml"])
    expect(sides("mt-auto")).toEqual(["mt"])
    expect(sides("m-auto mb-2")).toEqual(["mt", "mr", "ml"])
  })
})
