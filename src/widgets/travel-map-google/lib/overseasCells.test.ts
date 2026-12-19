import { describe, expect, it } from "vitest"
import { withOverseasCells } from "./overseasCells"
import type { Photo } from "@/entities/photo"
import type { PartyMapOverview } from "@/entities/travel-pot"

const overview: PartyMapOverview = {
  memberCount: 2,
  country: {
    regionCode: "KR",
    keyword: "FOOD",
    regionCount: 1,
    recordedMemberCount: 1,
  },
  provinces: [],
  municipalities: [],
}
const photo = (
  region: string,
  uploaderId: string,
  keyword: Photo["keyword"]
): Photo => ({
  id: `${region}-${uploaderId}`,
  region,
  uploaderId,
  keyword,
  potId: "pot",
  date: "2026-12-16",
  lat: 0,
  lng: 0,
  thumbnailUrl: "test.jpg",
})

describe("withOverseasCells", () => {
  it("해외 기록을 국가 칸으로 더하고 한국 집계는 건드리지 않는다", () => {
    const result = withOverseasCells(overview, [
      photo("일본", "a", "HEALING"),
      photo("일본", "b", "HEALING"),
      photo("일본", "c", "FOOD"),
      photo("강릉시", "a", "PHOTO"),
    ])
    const japan = {
      regionCode: "JP",
      keyword: "HEALING",
      regionCount: 1,
      recordedMemberCount: 3,
    }
    expect(result?.provinces).toEqual([japan])
    expect(result?.municipalities).toEqual([japan])
    expect(result?.country).toBe(overview.country)
  })

  it("해외 기록이 없거나 집계 응답 전이면 그대로 둔다", () => {
    const korean = [photo("강릉시", "a", "PHOTO")]
    expect(withOverseasCells(overview, korean)).toBe(overview)
    expect(withOverseasCells(undefined, korean)).toBeUndefined()
  })
})
