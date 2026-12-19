import { describe, expect, it } from "vitest"

import { clusterPins } from "./clusterPins"

const seoul = { key: "대한민국", lat: 36.4, lng: 127.9 }
const tokyo = { key: "일본", lat: 36.2, lng: 138.3 }
const bangkok = { key: "태국", lat: 15.1, lng: 101.0 }

describe("clusterPins", () => {
  it("세계 줌에서는 가까운 나라가 앞 핀(대표) 묶음에 들어간다", () => {
    const clusters = clusterPins([seoul, tokyo, bangkok], 2, 56)
    expect(clusters.map((c) => c.members.map((m) => m.key))).toEqual([
      ["대한민국", "일본"],
      ["태국"],
    ])
    expect(clusters[0].lead).toBe(seoul)
  })

  it("줌인하면 화면 거리가 벌어져 따로 보인다", () => {
    const clusters = clusterPins([seoul, tokyo, bangkok], 4.8, 56)
    expect(clusters).toHaveLength(3)
  })
})
