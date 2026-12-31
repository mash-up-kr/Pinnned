import { describe, expect, it } from "vitest"

import { SUMMARY_MAX, summaryOf } from "./pr"
import type { PrItem } from "./pr"

const item = (label: string, ...changes: Array<string>): PrItem => ({
  id: label,
  key: label,
  label,
  changes,
})

describe("summaryOf", () => {
  it("바뀐 것이 하나면 그대로 적는다", () => {
    expect(summaryOf([item("h6", "Size 16 → 26")])).toBe("h6 Size 16 → 26")
  })

  it("여럿이면 첫 변경 뒤에 나머지 수를 적는다", () => {
    expect(
      summaryOf([
        item("h6", "Size 16 → 26", "Weight Bold → Medium"),
        item("ButtonCta", "Corner radius 12 → 4"),
      ])
    ).toBe("h6 Size 16 → 26 외 2건")
  })

  it("길면 뒤를 줄여도 나머지 수는 남긴다", () => {
    const text = summaryOf([
      item("가".repeat(80), "Size 16 → 26"),
      item("h6", "Size 16 → 26"),
    ])
    expect(text).toHaveLength(SUMMARY_MAX)
    expect(text.endsWith("… 외 1건")).toBe(true)
  })
})
