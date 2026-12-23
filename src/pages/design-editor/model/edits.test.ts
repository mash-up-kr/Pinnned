// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import {
  classReason,
  parseTokens as parseNames,
} from "../../../../scripts/design-check/lib.mjs"
import {
  LENGTHS,
  applyToClass,
  classFor,
  isOverridden,
  parseTarget,
  previewCss,
  selectorOf,
} from "./edits"
import { parseTokens } from "./tokens"
import type { LengthProp } from "./edits"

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
    ["w-5 h-5", { size: "24" }, "size-6"],
  ])("%s + %o", (cls, values, expected) => {
    expect(applyToClass(cls, values)).toBe(expected)
  })
})

it("편집기가 만드는 클래스는 범위 검사를 통과한다 (최소 높이만 FE 확인)", () => {
  const names = parseNames(css)
  for (const prop of Object.keys(LENGTHS) as Array<LengthProp>)
    for (const px of [0, 1, 2, 5, 12, 999])
      expect(classReason(classFor(prop, String(px)), names) === null).toBe(
        prop !== "minh"
      )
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
  expect(JSON.stringify(tokens)).not.toContain("var(")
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
    previewCss([{ target, label: "", before: {}, values: { pb: "4" } }], tokens)
  ).toContain("padding-bottom:4px !important")
})

it("조건부 스타일이 이기는 값은 잠근다", () => {
  const target = parseTarget("a.tsx:1|c|px-1 text-b6")
  const list = ["px-1", "text-b6", "text-fg-neutral-solid"]
  expect(isOverridden(target, list, "color", "neutral-300")).toBe(true)
  expect(isOverridden(target, list, "pl", "4")).toBe(false)
})
