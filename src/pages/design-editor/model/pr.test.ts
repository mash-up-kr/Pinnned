import { describe, expect, it, vi } from "vitest"

import { SUMMARY_MAX, fetchReady, overallOf, summaryOf } from "./pr"
import type { PrItem, PrStep } from "./pr"

const item = (
  label: string,
  ...changes: Array<[prop: string, change: string]>
): PrItem => ({
  id: label,
  key: label,
  label,
  props: changes.map(([prop]) => prop),
  changes: changes.map((change) => change.join(" ")),
})

describe("summaryOf", () => {
  it("바뀐 것이 하나면 무엇에서 무엇으로 바꿨는지 적는다", () => {
    expect(summaryOf([item("h6", ["Size", "16 → 26"])])).toBe("h6 Size 16 → 26")
    expect(
      summaryOf([
        item("bg-neutral-subtle", ["Value", "neutral-50 → neutral-0"]),
      ])
    ).toBe("bg-neutral-subtle 색 neutral-50 → neutral-0")
  })

  it("여럿이면 바꾼 것의 이름을 모두 적는다", () => {
    expect(
      summaryOf([
        item("bg-neutral-subtle", ["Value", "neutral-50 → neutral-0"]),
        item("stroke-neutral-subtle", ["Value", "neutral-300 → neutral-150"]),
      ])
    ).toBe("bg-neutral-subtle, stroke-neutral-subtle 색 변경")
    expect(
      summaryOf([
        item("h6", ["Size", "16 → 26"], ["Weight", "Bold → Medium"]),
        item("ButtonCta", ["Corner radius", "12 → 4"]),
      ])
    ).toBe("h6, ButtonCta 스타일 변경")
  })

  it("같은 이름은 한 번만 적는다", () => {
    expect(
      summaryOf([
        item("Header", ["Gap", "4 → 8"]),
        item("Header", ["Gap", "2 → 6"]),
      ])
    ).toBe("Header Gap 변경")
  })

  it("다 못 적으면 들어가는 만큼만 적고 나머지 수를 적는다", () => {
    const names = [
      "bg-neutral-subtle",
      "stroke-neutral-subtle",
      "fg-neutral-subtle",
    ]
    expect(summaryOf(names.map((n) => item(n, ["Value", "a → b"])))).toBe(
      "bg-neutral-subtle, stroke-neutral-subtle 외 1개 색 변경"
    )
  })

  it("이름 하나가 너무 길면 줄인다", () => {
    const text = summaryOf([
      item("가".repeat(80), ["Size", "16 → 26"]),
      item("h6", ["Size", "16 → 26"]),
    ])
    expect(text).toHaveLength(SUMMARY_MAX)
    expect(text.endsWith("… 외 1개 Size 변경")).toBe(true)
  })
})

describe("overallOf", () => {
  const step = (state: PrStep["state"]): PrStep => ({
    name: state,
    state,
    startedAt: null,
    finishedAt: null,
  })
  const of = (...states: Array<PrStep["state"]>) =>
    overallOf({ state: "open", steps: states.map(step) })

  it("남은 검사가 있으면 하나가 실패해도 아직 도는 중이다", () => {
    expect(of("failed", "waiting")).toBe("running")
    expect(of("done", "running")).toBe("running")
  })

  it("다 끝났으면 실패가 있는지로 정한다", () => {
    expect(of("done", "skipped")).toBe("passed")
    expect(of("done", "failed", "skipped")).toBe("failed")
  })

  it("병합하거나 닫은 PR은 검사와 상관없다", () => {
    expect(overallOf({ state: "merged", steps: [step("waiting")] })).toBe(
      "merged"
    )
  })
})

it("편집기 서버와 연결이 끊기거나 답이 깨지면 알 수 있는 말로 알린다", async () => {
  const broken = [
    () => Promise.reject(new TypeError("Failed to fetch")),
    () => Promise.resolve(new Response("<html>", { status: 504 })),
  ]
  for (const send of broken) {
    vi.stubGlobal("fetch", send)
    await expect(fetchReady()).rejects.toThrow("편집기 서버가 답하지 않아요")
  }
  vi.stubGlobal("fetch", () =>
    Promise.resolve(Response.json({ message: "없는 파일" }, { status: 400 }))
  )
  await expect(fetchReady()).rejects.toThrow("없는 파일")
  vi.unstubAllGlobals()
})
