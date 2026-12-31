// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it } from "vitest"

import {
  classReason,
  parseTokens as parseNames,
} from "../../../../scripts/design-check/lib.mjs"
import { annotate } from "../../../../scripts/design-source.mjs"
import {
  LENGTHS,
  applyToClass,
  classFor,
  codeOf,
  cssOf,
  isAuto,
  isLimit,
  isLocked,
  ownerOf,
  parseTarget,
  partsOf,
  previewCss,
  selectorOf,
  valuesOn,
} from "./edits"
import { parseTokens } from "./tokens"
import type { Edit, LengthProp, Prop, Target, Values } from "./edits"
import type { Vars } from "./tokens"
import { cn } from "@/shared/lib/utils"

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

it("표시에서 종류와 쓰는 자리의 수를 읽는다", () => {
  expect(parseTarget("a.tsx:10|p2|p-4")).toEqual({
    id: "a.tsx:10",
    kind: "p",
    uses: 2,
    cls: "p-4",
  })
  expect(parseTarget("a.tsx:10|p|p-4").uses).toBe(1)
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

it("토큰 목록에 적힌 값은 미리보기에서만 새 값으로 바뀐다", () => {
  const root = document.createElement("div")
  root.innerHTML = '<button data-token="color-bg-brand-solid"></button>'
  const vars = {
    "color-bg-brand-solid": "var(--color-red-500)",
    "text-h5": "19px",
  }
  expect(previewCss([], parseTokens(css, vars), root)).toContain(
    '[data-token="color-bg-brand-solid"]{--note:"red-500";'
  )
  // 화면에 없는 토큰은 적지 않는다
  expect(previewCss([], parseTokens(css, vars), root)).not.toContain(
    '[data-token="text-h5"]'
  )
})

/** 미리보기 CSS가 이 요소에 마지막으로 남기는 값 */
function shown(el: Element, edits: Array<Edit>) {
  const now: Record<string, string> = {}
  for (const [, selector, lines] of previewCss(
    edits,
    tokens,
    document
  ).matchAll(/\[(?:data-ds|class)\]:where\((.*)\)\{(.*?)\}\}/g))
    if (el.matches(selector))
      for (const line of lines.split(";")) {
        const [name, value] = line.split(":")
        now[name] = value
      }
  return now
}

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

  it("원본을 Fill로 함께 바꿔도 쓰는 쪽에서 정한 크기가 코드에서 이긴다", () => {
    const row = { flow: { parent: "row", own: "" }, main: "b.tsx" } as const
    const own = { ...edit("page.tsx:9|p|mt-1", { w: "120" }), ...row }
    const main = { ...edit(MAIN, { w: "fill" }), ...row }
    const size = { ...edit("b.tsx:5|v|size-4", { w: "fill" }), ...row }
    const code = (e: Edit, edits: Array<Edit>) => codeOf(e, [e, ...edits])
    expect(code(own, [main])).toBe("mt-1 w-30 grow-0 basis-auto")
    expect(code(own, [size])).toBe("mt-1 w-30 grow-0 basis-auto")
    expect(code({ ...size, values: { w: "hug" } }, [main])).toBe(
      "h-4 w-fit grow-0 basis-auto"
    )
    // 부딪힐 것이 없으면 더 적지 않는다
    expect(code(own, [])).toBe("mt-1 w-30")
    expect(code(own, [{ ...main, values: { h: "fill" } }])).toBe("mt-1 w-30")
    expect(code({ ...own, main: "c.tsx" }, [main])).toBe("mt-1 w-30")
    expect(code(main, [own])).toBe("p-4 rounded-full text-h6 min-w-0 flex-1")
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

describe("종류·상태마다 다른 스타일", () => {
  const SOURCE = `
const cta = cva("rounded-full p-4", {
  variants: {
    variant: {
      primary: "bg-neutral-0 text-neutral-900",
      danger: "bg-red-500 px-2",
      label: "text-h8 shadow-sm",
    },
  },
})
const Cta = ({ variant, className, ...props }) => (
  <button className={cn(cta({ variant }), className)} {...props} />
)`
  const out = annotate(SOURCE, "cta.tsx")
  const MAIN = /data-ds-main=\{"(.*?)"\}/.exec(out)?.[1] ?? ""
  /** 플러그인이 표시를 심은 그대로의 문자열 */
  const [primary, danger, label] = [...out.matchAll(/"(ds=[^"]+)"/g)].map(
    (m) => m[1]
  )

  /** 화면에 나온 버튼. own은 쓰는 쪽에서 덧붙인 스타일 */
  const button = (kind: string, own = "") => {
    const el = document.createElement("button")
    el.setAttribute("data-ds", own ? `page.tsx:9|p|${own}` : MAIN)
    el.setAttribute("data-ds-main", MAIN)
    el.className = cn("rounded-full p-4", kind, own)
    document.body.append(el)
    return el
  }
  const owner = (el: Element, prop: Prop, mark = MAIN) =>
    ownerOf(el, parseTarget(mark), prop, tokens)
  const edit = (target: Target | null, values: Values): Edit => {
    if (!target) throw new Error("고칠 수 없는 값")
    return { target, label: "", before: {}, values }
  }
  beforeEach(() => {
    document.body.innerHTML = ""
  })

  it("그 값을 정하는 종류의 문자열을 찾는다. 없으면 모두가 함께 쓰는 것", () => {
    const el = button(danger)
    expect(owner(el, "bg")).toMatchObject({
      name: "variant=danger",
      cls: "bg-red-500 px-2",
    })
    expect(owner(el, "pl")?.name).toBe("variant=danger")
    expect(owner(el, "pt")?.id).toBe(parseTarget(MAIN).id)
    expect(owner(el, "shadow")?.id).toBe(parseTarget(MAIN).id)
  })

  it("글자 스타일을 정하는 종류가 굵기와 자간도 정한다", () => {
    const el = button(label)
    for (const prop of ["text", "weight", "leading", "tracking"] as const)
      expect(owner(el, prop)?.name).toBe("variant=label")
    expect(owner(el, "align")?.id).toBe(parseTarget(MAIN).id)
  })

  it("쓰는 쪽에서 덮은 값과 꺼진 버튼의 색은 종류에서도 고칠 수 없다", () => {
    expect(owner(button(primary, "bg-red-500"), "bg")).toBeNull()
    const off = button(`${primary} disabled:bg-neutral-300`)
    off.disabled = true
    expect(owner(off, "bg")).toBeNull()
    expect(owner(off, "color")?.name).toBe("variant=primary")
  })

  it("쓰는 쪽을 고를 때는 원본의 종류를 건드리지 않는다", () => {
    const el = button(primary, "mt-1")
    expect(owner(el, "bg", "page.tsx:9|p|mt-1")?.id).toBe("page.tsx:9")
    // 조건에 따라 더 붙는 스타일이 있으면 어느 쪽이 이길지 모른다
    expect(owner(el, "bg", "page.tsx:9|c|mt-1")).toBeNull()
  })

  it("미리보기는 그 종류에만 넣는다. 쓰는 쪽에서 덮은 값은 그대로 둔다", () => {
    const main = button(primary)
    const over = button(primary, "bg-red-500")
    const other = button(danger)
    // 컴포넌트를 거치지 않고 같은 스타일만 가져다 쓴 링크
    const link = document.createElement("a")
    link.className = `rounded-full p-4 ${primary}`
    document.body.append(link)
    const target = owner(main, "bg")
    const edits = [edit(target, { bg: "neutral-900", color: "neutral-0" })]
    const dark = tokens.colors.find((c) => c.name === "neutral-900")?.value
    expect(shown(main, edits)).toEqual({
      "background-color": dark,
      color: "#ffffff",
    })
    expect(shown(link, edits)).toEqual(shown(main, edits))
    expect(shown(over, edits)).toEqual({ color: "#ffffff" })
    expect(shown(other, edits)).toEqual({})
    expect(document.querySelectorAll(selectorOf(edits[0].target))).toHaveLength(
      3
    )
  })

  it("쓰는 쪽 > 종류 > 모두가 함께 쓰는 것 순서로 이긴다", () => {
    const el = button(danger, "mt-1")
    const edits = [
      edit(parseTarget("page.tsx:9|p|mt-1"), { pl: "1" }),
      edit(owner(el, "pl"), { pl: "2", pr: "2" }),
      edit(parseTarget(MAIN), { pl: "3", pr: "3", pt: "3" }),
    ]
    expect(shown(el, edits)).toEqual({
      "padding-left": "1px",
      "padding-right": "2px",
      "padding-top": "3px",
    })
  })

  it("종류의 그림자를 없애면 원본의 그림자가 되살아나지 않게 적는다", () => {
    const target = owner(button(label), "shadow")
    expect(target?.name).toBe("variant=label")
    expect(
      applyToClass("text-h8 shadow-sm", { shadow: "none" }, undefined, "v")
    ).toBe("text-h8 shadow-none")
  })

  it("한 번에 바꾼 값을 저마다 적힌 문자열로 나눈다", () => {
    const el = button(danger)
    const parts = partsOf(
      el,
      parseTarget(MAIN),
      { pt: "8", pb: "8", pl: "8", pr: "8" },
      tokens
    )
    expect(parts.map(([target, values]) => [target.name, values])).toEqual([
      [undefined, { pt: "8", pb: "8" }],
      ["variant=danger", { pl: "8", pr: "8" }],
    ])
  })

  it("고친 값은 이 종류에 듣는 것만 보여준다", () => {
    const main = parseTarget(MAIN)
    const edits = [
      edit(main, { pl: "20", pt: "20" }),
      edit(owner(button(danger), "bg"), { bg: "neutral-900" }),
    ]
    expect(valuesOn(button(primary), main, edits, tokens)).toEqual({
      pl: "20",
      pt: "20",
    })
    // danger는 옆 여백을 따로 정해 두어 원본에서 고친 것이 듣지 않는다
    expect(valuesOn(button(danger), main, edits, tokens)).toEqual({
      pt: "20",
      bg: "neutral-900",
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
