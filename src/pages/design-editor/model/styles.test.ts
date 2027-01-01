// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import {
  applyToClass,
  baseOf,
  isLocked,
  mergeValues,
  parseTarget,
  previewCss,
} from "./edits"
import { canFill, flowOf, readShadow, readStyle } from "./styles"
import { parseTokens } from "./tokens"
import type { Prop, Values } from "./edits"
import type { Flow, StyleProp } from "./styles"

const ROW: Flow = { parent: "row", own: "" }
const COL: Flow = { parent: "col", own: "" }
const BLOCK: Flow = { parent: "", own: "" }

describe("고친 값을 클래스로 바꾼다", () => {
  it.each<[string, Values, Flow, string]>([
    // 크기를 정하면 늘어나게 하던 클래스가 빠져야 그 크기가 된다
    ["w-full p-2", { w: "120" }, COL, "p-2 w-30"],
    ["min-w-0 flex-1", { w: "120" }, ROW, "min-w-0 w-30"],
    ["flex-1 p-2", { h: "50" }, COL, "p-2 h-12.5"],
    // 다른 방향으로 늘어난 것은 남는다
    ["flex-1 w-full", { w: "120" }, COL, "flex-1 w-30"],
    // 정사각형의 한쪽만 바꾸면 나머지 한쪽은 원래 크기로 남는다
    ["size-9 rounded-full", { w: "40" }, ROW, "h-9 rounded-full w-10"],
    ["size-9", { w: "40", h: "40" }, ROW, "size-10"],
    ["w-5 h-5", { w: "24", h: "24" }, ROW, "size-6"],
    ["w-[238px]", { w: "hug" }, COL, "w-fit"],
    ["flex-1 min-w-0", { w: "hug" }, ROW, "min-w-0 w-fit"],
    ["flex-1", { h: "hug" }, COL, "h-fit"],
    // Fill은 부모가 놓는 방향이면 남은 자리를 갖고, 아니면 부모를 꽉 채운다
    ["w-20 shrink-0", { w: "fill" }, ROW, "min-w-0 flex-1"],
    ["w-20", { w: "fill" }, COL, "w-full"],
    ["w-20", { w: "fill" }, BLOCK, "w-full"],
    ["h-10", { h: "fill" }, COL, "min-h-0 flex-1"],
    ["h-10", { h: "fill" }, ROW, "h-auto self-stretch"],
    ["min-w-20 w-30", { w: "fill" }, ROW, "min-w-20 flex-1"],
    ["w-30", { w: "fill", minw: "80" }, ROW, "min-w-20 flex-1"],
    ["min-w-20 w-30", { w: "fill", minw: "none" }, ROW, "min-w-0 flex-1"],
    // 가로세로를 다르게 정하면 정사각형 클래스는 남지 않는다
    ["size-9 p-1", { w: "40", h: "48" }, ROW, "p-1 w-10 h-12"],
  ])("크기 %s + %o", (cls, values, flow, expected) => {
    expect(applyToClass(cls, values, flow)).toBe(expected)
  })

  it.each<[string, Values, string]>([
    ["max-w-[280px]", { maxw: "300" }, "max-w-75"],
    ["max-w-[280px] p-2", { maxw: "none" }, "p-2"],
    ["min-w-5 p-2", { minw: "none" }, "p-2"],
    // 부품이 정한 값은 없음으로 덮는다
    ["p-2", { maxw: "none" }, "p-2 max-w-none"],
    ["p-2", { minh: "none" }, "p-2 min-h-auto"],
    [
      "flex items-center justify-center",
      { items: "start", justify: "between" },
      "flex items-start justify-between",
    ],
    [
      "text-h6 leading-5",
      { weight: "500", leading: "22", tracking: "-0.3" },
      "text-h6 leading-5.5 tracking-[-0.3px] font-medium",
    ],
    // 굵기를 먼저 고르고 스타일을 나중에 골라도 굵기가 스타일을 이긴다
    ["text-h6 font-bold", { weight: "500", text: "b6" }, "text-b6 font-medium"],
    ["font-eng text-e0", { weight: "700" }, "font-eng text-e0 font-bold"],
    [
      "text-left text-fg-neutral-bold",
      { align: "center" },
      "text-fg-neutral-bold text-center",
    ],
    ["truncate w-full", { clamp: "2" }, "w-full line-clamp-2"],
    ["whitespace-nowrap", { clamp: "2" }, "line-clamp-2"],
    ["line-clamp-2 p-1", { clamp: "1" }, "p-1 truncate"],
    // 줄바꿈을 살리는 설정이 남으면 말줄임이 되지 않는다
    ["whitespace-pre-line", { clamp: "1" }, "truncate"],
    ["truncate p-1", { clamp: "none" }, "p-1"],
    ["whitespace-nowrap p-1", { wrap: "keep" }, "p-1 break-keep"],
    ["whitespace-pre-line", { wrap: "keep" }, "whitespace-pre-line break-keep"],
    ["break-keep p-1", { wrap: "normal" }, "p-1"],
    ["break-keep p-1", { wrap: "nowrap" }, "p-1 whitespace-nowrap"],
    // 말줄임을 끄면서 정한 줄바꿈은 고른 순서와 상관없이 남는다
    ["truncate", { wrap: "nowrap", clamp: "none" }, "whitespace-nowrap"],
    [
      "shadow-[0_0_10px_rgba(142,150,169,0.12)]",
      { shadow: "0 4 20 -2 #8e96a9 12" },
      "shadow-[0px_4px_20px_-2px_rgba(142,150,169,0.12)]",
    ],
    ["shadow-xs p-1", { shadow: "none" }, "p-1"],
    ["p-1", { shadow: "none" }, "p-1 shadow-none"],
  ])("%s + %o", (cls, values, expected) => {
    expect(applyToClass(cls, values)).toBe(expected)
  })
})

it.each<[string, Values, string, string]>([
  // 부품에 넘긴 스타일은 지우기만 하면 부품이 정한 값이 되살아난다
  ["max-w-75 p-2", { maxw: "none" }, "p-2", "p-2 max-w-none"],
  ["shadow-xs p-2", { shadow: "none" }, "p-2", "p-2 shadow-none"],
])("부품에 넘긴 스타일은 없음을 적어 둔다: %s", (cls, values, own, part) => {
  expect(applyToClass(cls, values, BLOCK, "s")).toBe(own)
  expect(applyToClass(cls, values, BLOCK, "p")).toBe(part)
})

// 지울 클래스가 없으니 푸는 클래스를 적어야 한다
it.each<[string, Values, string]>([
  ["p-1", { wrap: "normal" }, "p-1 break-normal whitespace-normal"],
  ["p-1", { wrap: "keep" }, "p-1 break-keep whitespace-normal"],
  ["p-1", { clamp: "2" }, "p-1 line-clamp-2 whitespace-normal"],
  ["truncate", { clamp: "none" }, "whitespace-normal"],
  ["whitespace-pre-line", { wrap: "keep" }, "whitespace-pre-line break-keep"],
  // 말줄임을 끄면서 한 줄로 정해 둔 것은 남긴다
  ["truncate whitespace-nowrap", { clamp: "none" }, "whitespace-nowrap"],
])("부모나 부품이 한 줄로 묶은 글자를 푼다: %s + %o", (cls, values, next) => {
  expect(applyToClass(cls, values, { ...BLOCK, hasWrap: true })).toBe(next)
  expect(applyToClass(cls, values, BLOCK, "p")).toBe(next)
})

it("미리보기도 놓인 방향에 맞게 늘리고 줄인다", () => {
  const css = (cls: string, values: Values, flow?: Flow) =>
    previewCss(
      [
        {
          target: parseTarget(`a:1|s|${cls}`),
          label: "",
          values,
          before: {},
          flow,
        },
      ],
      parseTokens(""),
      document
    )
  expect(css("flex-1", { w: "120" }, ROW)).toContain(
    "width:120px;flex-grow:0;flex-basis:auto"
  )
  expect(css("flex-1", { w: "120" }, COL)).not.toContain("flex-grow")
  expect(css("w-20", { w: "fill" }, ROW)).toContain(
    "flex-grow:1;flex-shrink:1;flex-basis:0%"
  )
  expect(css("w-20", { w: "fill" }, COL)).toContain("width:100%")
  // 지운 것은 이미지가 원래 갖던 max-width: 100%로 돌아가고, 없던 것은 없음으로 덮는다
  expect(css("max-w-20", { maxw: "none" })).toContain("max-width:revert-layer")
  expect(css("p-2", { maxw: "none" })).toContain("max-width:none")
  expect(css("p-2", { minw: "none" })).toContain("min-width:auto")
  // 말줄임이 정하는 한 줄보다 따로 고른 줄바꿈이 뒤에 온다
  expect(css("truncate", { wrap: "nowrap", clamp: "none" })).toMatch(
    /white-space:normal.*white-space:nowrap/
  )
  // 따로 한 줄로 정해 둔 글자는 말줄임을 꺼도 한 줄이다
  expect(css("truncate whitespace-nowrap", { clamp: "none" })).not.toContain(
    "white-space:normal"
  )
})

describe("고친 값을 모은다", () => {
  const texts = [
    {
      name: "b6",
      size: "14px",
      lineHeight: "20px",
      weight: "500",
      letterSpacing: "-0.1px",
    },
  ]
  const before = {
    text: "h6",
    weight: "700",
    leading: "28",
    tracking: "-0.2",
    clamp: "none",
    wrap: "normal",
    w: "fill",
  }
  it.each<[string, Values, Values, Values]>([
    [
      "새 값을 더한다",
      { w: "hug" },
      { weight: "600" },
      { w: "hug", weight: "600" },
    ],
    ["원래대로 돌아온 값은 뺀다", { w: "hug" }, { w: "fill" }, {}],
    [
      "글자 스타일을 고르면 따로 정한 굵기는 스타일을 따른다",
      { weight: "600", leading: "30" },
      { text: "b6" },
      { text: "b6" },
    ],
    // 원래 굵기와 같아도 새 스타일과 다르면 고친 값이다
    [
      "새 스타일에 원래 굵기를 준다",
      { text: "b6" },
      { weight: "700" },
      { text: "b6", weight: "700" },
    ],
    [
      "새 스타일의 굵기로 돌아오면 뺀다",
      { text: "b6", weight: "700" },
      { weight: "500" },
      { text: "b6" },
    ],
    [
      "원래 스타일로 돌아온다",
      { text: "b6", tracking: "0" },
      { text: "h6" },
      {},
    ],
    // 한 줄로 말줄임하면 줄바꿈이 없다
    [
      "한 줄 말줄임은 줄바꿈을 지운다",
      { wrap: "keep" },
      { clamp: "1" },
      { clamp: "1" },
    ],
    [
      "여러 줄이면 줄바꿈을 남긴다",
      { wrap: "keep" },
      { clamp: "2" },
      { wrap: "keep", clamp: "2" },
    ],
    // 여러 줄까지 보이면서 한 줄일 수는 없다
    [
      "여러 줄 말줄임은 한 줄을 지운다",
      { wrap: "nowrap" },
      { clamp: "2" },
      { clamp: "2" },
    ],
  ])("%s", (_, values, next, expected) => {
    expect(mergeValues(values, next, before, texts)).toEqual(expected)
  })
  it("원래의 한 줄 말줄임으로 돌아와도 줄바꿈을 지운다", () => {
    expect(
      mergeValues(
        { clamp: "none", wrap: "keep" },
        { clamp: "1" },
        { ...before, clamp: "1" },
        texts
      )
    ).toEqual({})
  })
  it("한 줄이던 글자를 여러 줄로 말줄임하면 글자 단위로 나뉜다", () => {
    const oneLine = { ...before, wrap: "nowrap" }
    expect(baseOf(oneLine, { clamp: "2" }, texts).wrap).toBe("normal")
    expect(baseOf(oneLine, {}, texts).wrap).toBe("nowrap")
    expect(
      mergeValues({ clamp: "2" }, { wrap: "normal" }, oneLine, texts)
    ).toEqual({ clamp: "2" })
  })
})

afterEach(() => (document.body.innerHTML = ""))

/** 부모 안에 요소 하나를 놓는다 */
function place(parent: string, cls: string, style = "", tag = "div") {
  document.body.innerHTML = `<div style="${parent}"><${tag} class="${cls}" style="${style}">글자</${tag}></div>`
  return document.body.children[0].children[0]
}
const FLEX_ROW = "display:flex;flex-direction:row"
const FLEX_COL = "display:flex;flex-direction:column"

describe("지금 크기가 어떻게 정해지는지 읽는다", () => {
  it.each<[string, string, string, string, [string, string]]>([
    [
      "가로 묶음 안의 글자",
      FLEX_ROW + ";align-items:center",
      "",
      "",
      ["hug", "hug"],
    ],
    [
      "가로 묶음에서 늘어난 것",
      FLEX_ROW + ";align-items:center",
      "flex-1",
      "flex-grow:1",
      ["fill", "hug"],
    ],
    ["세로 묶음에 쌓인 것", FLEX_COL, "", "", ["fill", "hug"]],
    [
      "가운데로 모은 세로 묶음",
      FLEX_COL + ";align-items:center",
      "",
      "",
      ["hug", "hug"],
    ],
    [
      "세로 묶음에서 늘어난 것",
      FLEX_COL,
      "flex-1",
      "flex-grow:1",
      ["fill", "fill"],
    ],
    ["높이가 같은 가로 묶음", FLEX_ROW, "", "", ["hug", "fill"]],
    ["일반 상자", "display:block", "", "", ["fill", "hug"]],
    ["꽉 채운 것", FLEX_ROW, "size-full", "", ["fill", "fill"]],
    ["내용만큼 줄인 것", FLEX_COL, "w-fit h-fit", "", ["hug", "hug"]],
    [
      "떠 있는 것",
      "display:block",
      "absolute left-2",
      "position:absolute",
      ["hug", "hug"],
    ],
    [
      "양쪽에 붙은 떠 있는 것",
      "display:block",
      "absolute inset-x-0 top-0",
      "position:absolute",
      ["fill", "hug"],
    ],
  ])("%s", (_, parent, cls, style, expected) => {
    const el = place(parent, cls, style)
    expect([readStyle(el, "w"), readStyle(el, "h")]).toEqual(expected)
  })

  it.each([
    ["size-9", ["36", "36"]],
    ["w-[238px] h-[36.5px]", ["238", "36.5"]],
    ["w-px h-[2rem]", ["1", "32"]],
    // 뒤에 적은 한쪽이 정사각형을 이긴다
    ["size-9 w-20", ["80", "36"]],
  ])(
    "자리가 모자라 줄어 보여도 코드에 적힌 px로 읽는다: %s",
    (cls, expected) => {
      const el = place(FLEX_ROW, cls, "width:30px;height:30px")
      expect([readStyle(el, "w"), readStyle(el, "h")]).toEqual(expected)
    }
  )

  it("일반 상자 안의 버튼은 내용만큼이다", () => {
    expect(readStyle(place("display:block", "", "", "button"), "w")).toBe("hug")
  })

  it.each<[string, string, string, [boolean, boolean]]>([
    ["가로 묶음", FLEX_ROW, "", [true, true]],
    ["격자", "display:grid", "", [true, true]],
    // 높이가 정해지지 않은 일반 상자 안에서는 100%가 듣지 않는다
    ["일반 상자", "display:block", "", [true, false]],
    ["떠 있는 것", FLEX_ROW, "position:absolute", [false, false]],
  ])("부모를 채울 수 있는지: %s", (_, parent, style, expected) => {
    const el = place(parent, "", style)
    expect([canFill(el, "w"), canFill(el, "h")]).toEqual(expected)
  })

  it("놓인 방향과 안을 놓는 방향을 함께 읽는다", () => {
    expect(flowOf(place(FLEX_ROW, "", FLEX_COL))).toEqual({
      parent: "row",
      own: "col",
    })
    expect(flowOf(place(FLEX_ROW, "", "position:absolute"))).toEqual(BLOCK)
  })

  it.each(["white-space:nowrap", "word-break:keep-all"])(
    "부모가 줄바꿈을 정해 두었는지도 읽는다: %s",
    (style) => {
      expect(flowOf(place(style, ""))).toEqual({ ...BLOCK, hasWrap: true })
      // 자신이 정한 것은 지우면 되니 부모 것만 본다
      expect(flowOf(place("", "", style))).toEqual(BLOCK)
    }
  )
})

it.each<[StyleProp, string, string]>([
  ["items", "display:flex", "stretch"],
  ["items", "align-items:flex-start", "start"],
  ["justify", "display:flex", "start"],
  ["justify", "justify-content:space-between", "between"],
  ["weight", "font-weight:600", "600"],
  ["align", "text-align:start", "left"],
  ["align", "text-align:center", "center"],
  ["wrap", "white-space:nowrap", "nowrap"],
  ["wrap", "word-break:keep-all", "keep"],
  ["wrap", "white-space:pre-line", "normal"],
  ["clamp", "overflow:hidden;text-overflow:ellipsis;white-space:nowrap", "1"],
  ["clamp", "white-space:nowrap", "none"],
  // 말줄임 때문에 한 줄인 것은 말줄임을 끄면 다시 나뉜다
  [
    "wrap",
    "overflow:hidden;text-overflow:ellipsis;white-space:nowrap",
    "normal",
  ],
])("지금 값을 읽는다: %s (%s) → %s", (prop, style, expected) => {
  expect(readStyle(place("", "", style), prop)).toBe(expected)
})

it("한 줄로 정해 둔 글자는 말줄임을 꺼도 한 줄이다", () => {
  const style = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
  const el = place("", "truncate whitespace-nowrap", style)
  expect(readStyle(el, "wrap")).toBe("nowrap")
})

describe("그림자를 읽는다", () => {
  const empty = "rgba(0, 0, 0, 0) 0px 0px 0px 0px"
  it.each([
    [
      `${empty}, ${empty}, rgba(142, 150, 169, 0.12) 0px 4px 20px -2px`,
      "0 4 20 -2 #8e96a9 12",
    ],
    ["rgb(35, 41, 54) 0px 1px 2px 0px", "0 1 2 0 #232936 100"],
    ["none", "none"],
    [empty, "none"],
    // 둘 이상이거나 안쪽 그림자면 한 줄로 고칠 수 없다
    [
      `rgba(0, 0, 0, 0.1) 0px 0px 0px 1px, rgba(0, 0, 0, 0.2) 0px 0px 8px 0px`,
      "",
    ],
    ["rgba(0, 0, 0, 0.1) 0px 1px 2px 0px inset", ""],
  ])("%s", (css, expected) => {
    expect(readShadow(css)).toBe(expected)
  })
})

describe("고칠 수 없는 값은 잠근다", () => {
  /** now는 다른 스타일까지 합쳐진 클래스 */
  const locked = (
    parent: string,
    mark: string,
    prop: Prop,
    now?: string,
    style = ""
  ) => {
    const target = parseTarget(`a.tsx:1|${mark}`)
    return isLocked(place(parent, now ?? target.cls, style), target, prop, {
      rules: [],
    })
  }
  it.each<[string, string, string, Prop, string?, string?]>([
    ["화면 비율로 정한 폭", FLEX_COL, "s|w-[70%]", "w"],
    ["화면 높이로 정한 높이", FLEX_COL, "s|h-[clamp(132px,40vh,174px)]", "h"],
    ["코드가 직접 정한 폭", FLEX_COL, "s|p-1", "w", undefined, "width:40px"],
    ["뒤에 붙는 폭", FLEX_COL, "c|p-1", "w", "p-1 w-full"],
    ["뒤에 붙는 정사각형", FLEX_COL, "c|p-1", "h", "p-1 size-5"],
    ["부품이 늘려 둔 폭", FLEX_ROW, "p|p-1", "w", "flex-1 p-1"],
    [
      "글자 줄 안에 섞인 글자",
      "display:block",
      "s|p-1",
      "w",
      undefined,
      "display:inline",
    ],
    [
      "뒤에 붙는 글자 스타일이 지우는 행간",
      FLEX_COL,
      "c|leading-5",
      "leading",
      "leading-5 text-b6",
    ],
    ["카드 폭에 비례하는 행간", FLEX_COL, "s|leading-[4.63cqw]", "leading"],
    ["부품이 정한 말줄임", FLEX_COL, "p|p-1", "clamp", "truncate p-1"],
    ["부품이 정한 한 줄", FLEX_COL, "p|p-1", "wrap", "whitespace-nowrap p-1"],
    ["화면 폭에 맞춘 최대 폭", FLEX_COL, "s|max-w-[calc(100%-2rem)]", "maxw"],
    ["뒤에 붙는 정렬", FLEX_COL, "c|flex", "items", "flex items-center"],
  ])("잠근다: %s", (_, parent, mark, prop, now, style) => {
    expect(locked(parent, mark, prop, now, style)).toBe(true)
  })
  it.each<[string, string, string, Prop, string?]>([
    ["꽉 채운 폭", FLEX_COL, "s|w-full", "w"],
    ["늘어난 폭", FLEX_ROW, "s|flex-1 min-w-0", "w"],
    ["부품이 정한 폭", FLEX_COL, "p|p-1", "w", "w-full p-1"],
    ["이름으로 적은 행간", FLEX_COL, "s|leading-normal", "leading"],
    ["배수로 적은 행간", FLEX_COL, "s|leading-[1.5]", "leading"],
    ["없음으로 둔 최대 폭", FLEX_COL, "s|max-w-none", "maxw"],
    ["코드에 적은 말줄임", FLEX_COL, "s|truncate", "clamp"],
    ["부품이 정한 굵기", FLEX_COL, "p|mt-1", "weight", "font-semibold mt-1"],
  ])("고칠 수 있다: %s", (_, parent, mark, prop, now) => {
    expect(locked(parent, mark, prop, now)).toBe(false)
  })
})
