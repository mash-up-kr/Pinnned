import { describe, expect, it } from "vitest"

import { computeFeatureBBox, computeMainlandBBox } from "./geo"

const square = (x: number, y: number, size: number) => [
  [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
    [x, y],
  ],
]

// 본토(경도 0~8) + 멀리 떨어진 작은 해외 영토(경도 -60)
const country: GeoJSON.Feature = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "MultiPolygon",
    coordinates: [square(-60, 3, 1), square(0, 42, 8)],
  },
}

describe("computeMainlandBBox", () => {
  it("가장 큰 폴리곤(본토)만 감싼다", () => {
    expect(computeFeatureBBox(country)).toEqual([
      [-60, 3],
      [8, 50],
    ])
    expect(computeMainlandBBox(country)).toEqual([
      [0, 42],
      [8, 50],
    ])
  })
})
