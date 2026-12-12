import { describe, expect, it } from "vitest"

import { formatProvinceBadgeName } from "./format"

describe("formatProvinceBadgeName", () => {
  it("한국어는 접미사를 뗀 약칭", () => {
    expect(formatProvinceBadgeName("강원특별자치도")).toBe("강원")
    expect(formatProvinceBadgeName("전라남도")).toBe("전남")
  })

  it("영어는 도 약칭을 영문으로 (BE에 도 영문명이 없다)", () => {
    expect(formatProvinceBadgeName("강원도", "en")).toBe("Gangwon")
    expect(formatProvinceBadgeName("전라남도", "en")).toBe("Jeonnam")
    expect(formatProvinceBadgeName("제주특별자치도", "en")).toBe("Jeju")
    expect(formatProvinceBadgeName("경기도", "en")).toBe("Gyeonggi")
  })
})
