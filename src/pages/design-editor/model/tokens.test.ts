// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { applyVars } from "../../../../scripts/design-pr.mjs"
import {
  aliasOf,
  aliasTo,
  groupColors,
  mergeVars,
  nameProblem,
  newVars,
  parseTokens,
  recolor,
  sharersOf,
  tokenChanges,
  tokensOnly,
  usageOf,
  withoutMissing,
} from "./tokens"
import type { Edit } from "./edits"
import type { Vars } from "./tokens"

const css = readFileSync("src/app/styles.css", "utf8")
const base = parseTokens(css)
const colorOf = (vars: Vars, name: string) =>
  parseTokens(css, vars).colors.find((c) => c.name === name)?.value

const NEW_STYLE = {
  "text-h10": "12px",
  "text-h10--line-height": "16px",
  "text-h10--font-weight": "600",
  "text-h10--letter-spacing": "-0.1px",
}

describe("토큰을 고치면", () => {
  it("그 토큰을 가리키는 다른 토큰도 함께 바뀐다", () => {
    const vars = { "color-neutral-800": "#101010" }
    expect(colorOf(vars, "neutral-800")).toBe("#101010")
    expect(colorOf(vars, "fg-neutral-bold")).toBe("#101010")
    expect(colorOf(vars, "bg-neutral-weak")).toBe("#ffffff")
  })

  it("새 토큰은 원래 있던 것과 같은 목록에 나온다", () => {
    const vars = {
      "color-mint-500": "#00c2a8",
      "color-bg-accent-weak": "var(--color-mint-500)",
      ...NEW_STYLE,
    }
    expect(colorOf(vars, "mint-500")).toBe("#00c2a8")
    expect(colorOf(vars, "bg-accent-weak")).toBe("#00c2a8")
    expect(parseTokens(css, vars).texts.at(-1)).toEqual({
      name: "h10",
      size: "12px",
      lineHeight: "16px",
      weight: "600",
      letterSpacing: "-0.1px",
    })
  })

  it("원래 값으로 돌아온 것은 고친 것에서 빠진다", () => {
    const once = mergeVars({}, { "color-blue-500": "#5cb0f0" }, base)
    expect(once).toEqual({ "color-blue-500": "#5cb0f0" })
    expect(
      mergeVars(once, { "color-blue-500": "#6cbcf9", "text-h5": "19px" }, base)
    ).toEqual({ "text-h5": "19px" })
  })

  it("화면에서 본 값과 코드를 고친 뒤의 값이 모든 토큰에서 같다", () => {
    const vars: Vars = { ...NEW_STYLE, "color-mint-500": "#00c2a8" }
    for (const { name } of base.colors)
      vars[`color-${name}`] = /^(?:bg|fg|stroke)-/.test(name)
        ? "color-mix(in srgb, var(--color-mint-500) 40%, transparent)"
        : "#123456"
    for (const { name } of base.texts) {
      vars[`text-${name}`] = "17px"
      vars[`text-${name}--line-height`] = "21px"
      vars[`text-${name}--font-weight`] = "400"
      vars[`text-${name}--letter-spacing`] = "0.5px"
    }
    const seen = parseTokens(css, vars)
    const real = parseTokens(applyVars(css, vars))
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name)
    expect(real.colors.sort(byName)).toEqual(seen.colors.sort(byName))
    expect(real.texts.sort(byName)).toEqual(seen.texts.sort(byName))
  })
})

it.each([
  ["var(--color-blue-500)", { name: "blue-500", opacity: 100 }],
  [
    "color-mix(in srgb, var(--color-neutral-900) 50%, transparent)",
    { name: "neutral-900", opacity: 50 },
  ],
])("다른 토큰을 가리키는 값을 읽고 다시 적는다: %s", (raw, alias) => {
  expect(aliasOf(raw)).toEqual(alias)
  expect(aliasTo(alias)).toBe(raw)
})

it("색을 직접 적은 값은 다른 토큰을 가리키지 않는다", () => {
  expect(aliasOf("#6cbcf9")).toBeNull()
})

describe("새 토큰의 이름", () => {
  it.each([
    ["palette", "mint-500"],
    ["palette", "blue-550"],
    ["semantic", "bg-accent-weak"],
    ["semantic", "fg-success-solid"],
    ["text", "h10"],
    ["text", "b6-1"],
  ] as const)("쓸 수 있다: %s %s", (kind, name) => {
    expect(nameProblem(kind, name, base)).toBe("")
  })
  it.each([
    ["palette", ""],
    ["palette", "mint"],
    ["palette", "Mint-500"],
    ["palette", "민트-500"],
    ["palette", "blue-500"],
    // border-b-5(아래 테두리), bg-linear-45(그러데이션)로 읽힌다
    ["palette", "b-5"],
    ["palette", "linear-45"],
    // 쓰임새 색의 이름은 쓰임새 색으로만 만든다
    ["palette", "bg-5"],
    ["semantic", "mint-500"],
    ["semantic", "bg-"],
    ["semantic", "bg-accent"],
    ["semantic", "bg-brand-solid"],
    // 꺼진 상태의 색은 코드에서 조건과 함께 쓰인다
    ["semantic", "bg-accent-weak-disabled"],
    ["text", "h5"],
    ["text", "title"],
    ["text", "h5-"],
  ] as const)("쓸 수 없다: %s %s", (kind, name) => {
    expect(nameProblem(kind, name, base)).not.toBe("")
  })
})

describe("새로 만든 토큰의 처음 값", () => {
  it("글자 스타일은 이름이 비슷한 스타일을 따른다", () => {
    // h9 = 13/20 SemiBold, b6 = 14/20 Medium
    expect(newVars("text", "h10", base)).toEqual({
      "text-h10": "13px",
      "text-h10--line-height": "20px",
      "text-h10--font-weight": "600",
      "text-h10--letter-spacing": "-0.1px",
    })
    expect(newVars("text", "b6-1", base)).toMatchObject({
      "text-b6-1": "14px",
      "text-b6-1--font-weight": "500",
    })
  })
  it("색은 흰색에서 시작하고, 쓰임새 색은 팔레트를 가리킨다", () => {
    expect(newVars("palette", "mint-500", base)).toEqual({
      "color-mint-500": "#ffffff",
    })
    expect(newVars("semantic", "bg-accent-weak", base)).toEqual({
      "color-bg-accent-weak": "var(--color-neutral-0)",
    })
  })
})

describe("바뀐 토큰을 목록으로 적는다", () => {
  const lines = (vars: Vars) =>
    tokenChanges(parseTokens(css, vars), base).map(({ name, changes }) => [
      name,
      ...changes.map(({ label, from, to }) => `${label} ${from}→${to}`),
    ])

  it("색은 가리키는 토큰 이름이나 색으로 적는다", () => {
    expect(
      lines({
        "color-blue-500": "#5cb0f0",
        "color-bg-brand-solid": "var(--color-blue-600)",
        "color-bg-dim-solid":
          "color-mix(in srgb, var(--color-neutral-900) 60%, transparent)",
      })
    ).toEqual([
      ["blue-500", "Value #6cbcf9→#5cb0f0"],
      ["bg-brand-solid", "Value blue-500→blue-600"],
      ["bg-dim-solid", "Value neutral-900 50%→neutral-900 60%"],
    ])
  })

  it("글자 스타일은 바뀐 값만 한 묶음으로 적는다", () => {
    expect(
      lines({
        "text-h5": "19px",
        "text-b6--font-weight": "600",
        "text-h5--letter-spacing": "0px",
      })
    ).toEqual([
      ["h5", "Size 18→19", "Letter spacing -0.2→0"],
      ["b6", "Weight Medium→SemiBold"],
    ])
  })

  it("새로 만든 것은 한 줄로 적는다", () => {
    expect(lines({ "color-mint-500": "#00c2a8", ...NEW_STYLE })).toEqual([
      ["mint-500", "New variable →#00c2a8"],
      ["h10", "New style →SemiBold · 12/16 · -0.1"],
    ])
  })
})

it("토큰을 쓰는 요소를 그 토큰을 가리키는 토큰까지 따라 찾는다", () => {
  document.body.innerHTML = `
    <i id="a" class="bg-blue-500/60"></i>
    <i id="b" class="hover:bg-bg-brand-solid"></i>
    <i id="c" class="bg-blue-50 text-h3-1"></i>
    <i id="d" class="text-h3"></i>`
  const found = (id: string) =>
    [...document.querySelectorAll(usageOf(id, base))].map((el) => el.id)
  expect(found("color-blue-500")).toEqual(["a", "b"])
  expect(found("color-bg-brand-solid")).toEqual(["b"])
  expect(found("text-h3")).toEqual(["d"])
})

it("이름이 그 토큰으로 시작하기만 하는 토큰은 쓰는 곳으로 치지 않는다", () => {
  document.body.innerHTML = `
    <i id="a" class="text-neutral-500 p-4"></i>
    <i id="b" class="p-4 text-neutral-50"></i>
    <i id="c" class="text-neutral-50 p-4"></i>
    <i id="d" class="bg-bg-neutral-weak-disabled"></i>
    <i id="e" class="hover:bg-bg-neutral-weak"></i>`
  const found = (id: string) =>
    [...document.querySelectorAll(usageOf(id, base))].map((el) => el.id)
  expect(found("color-neutral-50")).toEqual(["b", "c", "d"])
  expect(found("color-bg-neutral-weak")).toEqual(["e"])
})

it("없어진 토큰을 쓰던 변경은 함께 빠진다", () => {
  const edit = (values: Edit["values"]): Edit => ({
    target: { id: "a.tsx:1", kind: "s", cls: "" },
    label: "",
    values,
    before: {},
  })
  const used = {
    vars: {
      "color-bg-accent-weak": "var(--color-mint-500)",
      "text-h5": "19px",
    },
    edits: [
      edit({ bg: "mint-500", pt: "4" }),
      edit({ bg: "bg-accent-weak" }),
      edit({ text: "h10" }),
      edit({ color: "fg-neutral-bold" }),
    ],
  }
  expect(withoutMissing(used, css)).toEqual({
    vars: { "text-h5": "19px" },
    edits: [edit({ pt: "4" }), edit({ color: "fg-neutral-bold" })],
  })
  const kept = {
    vars: { ...used.vars, ...NEW_STYLE, "color-mint-500": "#00c2a8" },
    edits: used.edits,
  }
  expect(withoutMissing(kept, css)).toEqual(kept)
})

describe("groupColors", () => {
  it("쓰임새별로, 기본 팔레트는 색상별로 묶고 새로 만든 색도 제 묶음에 넣는다", () => {
    const { colors } = parseTokens(
      `--color-neutral-0: #ffffff; --color-red-500: #e8453a;
      --color-bg-neutral-weak: var(--color-neutral-0);
      --color-fg-neutral-bold: var(--color-neutral-0);`,
      { "color-red-700": "#000000", "color-stroke-new-weak": "#000000" }
    )
    expect(
      groupColors(colors).map(([title, of]) => [title, of.map((c) => c.name)])
    ).toEqual([
      ["bg", ["bg-neutral-weak"]],
      ["fg", ["fg-neutral-bold"]],
      ["stroke", ["stroke-new-weak"]],
      ["neutral", ["neutral-0"]],
      ["red", ["red-500", "red-700"]],
    ])
  })
})

describe("tokensOnly", () => {
  it("그 토큰의 변경과, 가리킬 수 있는 새 토큰만 남긴다", () => {
    const vars = {
      "text-h6": "26px",
      "text-h6--line-height": "30px",
      "color-blue-500": "#ff0000",
      "color-mint-500": "#00ff00",
    }
    expect(tokensOnly("text-h6", css, vars, base).vars).toEqual({
      "text-h6": "26px",
      "text-h6--line-height": "30px",
      "color-mint-500": "#00ff00",
    })
    // 레이어를 고친 것이면 있던 토큰은 모두 원래 값이다
    const layer = tokensOnly("app/a.tsx:1", css, vars, base)
    expect(layer.vars).toEqual({ "color-mint-500": "#00ff00" })
    expect(layer.all["color-blue-500"]).toBe(base.all["color-blue-500"])
  })
})

describe("쓰임새가 정해진 색에 색 코드를 넣으면", () => {
  const id = "color-bg-danger-solid"

  it("가리키는 색을 바꾸면 함께 쓰는 색도 모두 바뀐다", () => {
    expect(sharersOf("red-500", base)).toEqual([
      "bg-danger-solid",
      "fg-danger-solid",
      "stroke-danger-solid",
    ])
    const vars = recolor(id, { hex: "#aa0000" }, false, base)
    expect(vars).toEqual({ "color-red-500": "#aa0000" })
    expect(colorOf(vars, "fg-danger-solid")).toBe("#aa0000")
  })

  it("이 색만 바꾸면 새 색을 만들어 가리킨다", () => {
    const vars = recolor(id, { hex: "#aa0000" }, true, base)
    expect(vars).toEqual({
      [id]: "var(--color-red-510)",
      "color-red-510": "#aa0000",
    })
    expect(colorOf(vars, "bg-danger-solid")).toBe("#aa0000")
    expect(colorOf(vars, "fg-danger-solid")).toBe(
      colorOf({}, "fg-danger-solid")
    )
  })

  it("만든 색을 다시 고치면 또 만들지 않는다", () => {
    const made = parseTokens(css, recolor(id, { hex: "#aa0000" }, true, base))
    expect(recolor(id, { hex: "#bb0000" }, true, made)).toEqual({
      [id]: "var(--color-red-510)",
      "color-red-510": "#bb0000",
    })
  })

  it("이미 있는 이름은 건너뛰고 불투명도는 남긴다", () => {
    const taken = parseTokens(css, { "color-neutral-910": "#111111" })
    expect(
      recolor("color-bg-dim-solid", { hex: "#222222" }, true, taken)
    ).toEqual({
      "color-bg-dim-solid":
        "color-mix(in srgb, var(--color-neutral-920) 50%, transparent)",
      "color-neutral-920": "#222222",
    })
  })

  it("불투명도까지 적으면 이 색에만 넣고, 색이 같으면 새로 만들지 않는다", () => {
    expect(recolor(id, { hex: "#aa0000", opacity: 50 }, false, base)).toEqual({
      "color-red-500": "#aa0000",
      [id]: "color-mix(in srgb, var(--color-red-500) 50%, transparent)",
    })
    const same = { hex: base.all["color-red-500"], opacity: 50 }
    expect(recolor(id, same, true, base)).toEqual({
      [id]: "color-mix(in srgb, var(--color-red-500) 50%, transparent)",
    })
  })
})
