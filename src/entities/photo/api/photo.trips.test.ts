import { beforeEach, describe, expect, it, vi } from "vitest"
import { fetchPhotos } from "./photo.api"

const { request } = vi.hoisted(() => ({ request: vi.fn() }))

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  USE_MOCK: false,
  gqlClient: { request },
}))

const trip = (regionCode: string, createdAt: string) => ({
  id: `trip-${regionCode}`,
  regionCode,
  createdAt,
  records: [
    {
      member: { id: "me" },
      recorded: true,
      keyword: "FOOD",
      comment: null,
      image: { id: "img", originalUrl: "o", thumbnailUrl: null },
    },
  ],
})

describe("fetchPhotos 국가별 조회", () => {
  beforeEach(() => request.mockReset())

  it("해외 방문 국가 기록을 한 번에 더 받아 등록 최신순으로 합친다", async () => {
    request
      .mockResolvedValueOnce({
        partyVisitedCountries: [
          { countryCode: "JP" },
          { countryCode: "KR" },
          { countryCode: "TH" },
        ],
        partyTrips: [trip("11", "2026-12-02T00:00:00Z")],
      })
      .mockResolvedValueOnce({
        c0: [trip("JP", "2026-12-03T00:00:00Z")],
        c1: [trip("TH", "2026-12-01T00:00:00Z")],
      })

    const photos = await fetchPhotos("pot")

    expect(photos.map((photo) => photo.region)).toEqual([
      "일본",
      "서울특별시",
      "태국",
    ])
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[1][1]).toEqual({
      partyId: "pot",
      c0: "JP",
      c1: "TH",
    })
  })

  it("국내 기록만 있으면 추가 요청을 하지 않는다", async () => {
    request.mockResolvedValueOnce({
      partyVisitedCountries: [{ countryCode: "KR" }],
      partyTrips: [trip("11", "2026-12-02T00:00:00Z")],
    })
    expect(await fetchPhotos("pot")).toHaveLength(1)
    expect(request).toHaveBeenCalledTimes(1)
  })
})
