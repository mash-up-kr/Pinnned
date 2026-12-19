import { describe, expect, it } from "vitest"

import { formatProvinceBadgeName, formatRegionName } from "./format"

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

  it("해외 국가는 국가명을 그대로, 영어는 영문 국가명", () => {
    expect(formatProvinceBadgeName("일본")).toBe("일본")
    expect(formatProvinceBadgeName("일본", "en")).toBe("Japan")
  })
})

describe("formatRegionName", () => {
  it("국가명은 행정 접미사처럼 보여도 자르지 않는다", () => {
    expect(formatRegionName("방글라데시")).toBe("방글라데시")
    expect(formatRegionName("강릉시")).toBe("강릉")
  })

  it("FE 지도에 없는 국가 코드는 코드 대신 국가명으로 보인다", () => {
    expect(formatRegionName("VA")).toBe("바티칸 시국")
    expect(formatRegionName("VA", "en")).toBe("Vatican City")
  })
})
