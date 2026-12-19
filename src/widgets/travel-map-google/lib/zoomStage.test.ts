import { describe, expect, it } from "vitest"

import { canShowAvailableRegionMarker } from "./availableRegionMarkers"
import { regionZoomStage } from "./zoomStage"

describe("regionZoomStage", () => {
  it("해외 국가는 세계(0단계)를 벗어나면 바로 상세(3단계)다", () => {
    expect(regionZoomStage("일본", 0)).toBe(0)
    expect(regionZoomStage("일본", 1)).toBe(3)
    expect(regionZoomStage("강릉시", 1)).toBe(1)
  })

  it("해외 국가 [+]는 1단계부터 보인다", () => {
    const show = (zoomStage: 0 | 1) =>
      canShowAvailableRegionMarker({
        zoomStage,
        hasTrip: false,
        region: "태국",
      })
    expect(show(0)).toBe(false)
    expect(show(1)).toBe(true)
  })
})
