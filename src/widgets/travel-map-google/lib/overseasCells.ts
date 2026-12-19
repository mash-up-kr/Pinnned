import type { Photo, TravelKeywordId } from "@/entities/photo"
import type { MapCell, PartyMapOverview } from "@/entities/travel-pot"
import { compareKeywordEntries } from "@/entities/photo"
import { isOverseasRegion } from "@/shared/api/country-codes"
import { REGION_CODE_BY_NAME } from "@/shared/api/region-codes"

/**
 * 국내(KR) 서버 집계에 해외 국가 칸을 더한다. partyMapOverview는 한 번에 한 국가만 집계해서,
 * 방문 국가마다 다시 부르는 대신 이미 받은 기록으로 같은 규칙(최빈 키워드, 동률은 가나다순)을 적용한다.
 * 해외는 국가 하나가 지역 하나라 도·시군구 단계에 같은 칸이 들어간다.
 */
export function withOverseasCells(
  overview: PartyMapOverview | undefined,
  photos: Array<Photo>
): PartyMapOverview | undefined {
  if (!overview) return overview
  const photosByCountry = new Map<string, Array<Photo>>()
  for (const photo of photos) {
    if (!isOverseasRegion(photo.region)) continue
    const list = photosByCountry.get(photo.region) ?? []
    list.push(photo)
    photosByCountry.set(photo.region, list)
  }
  if (photosByCountry.size === 0) return overview

  const cells: Array<MapCell> = []
  for (const [country, records] of photosByCountry) {
    const counts = new Map<TravelKeywordId, number>()
    for (const { keyword } of records) {
      if (keyword) counts.set(keyword, (counts.get(keyword) ?? 0) + 1)
    }
    if (counts.size === 0) continue
    cells.push({
      regionCode: REGION_CODE_BY_NAME[country],
      keyword: [...counts].sort(compareKeywordEntries)[0][0],
      regionCount: 1,
      recordedMemberCount: new Set(records.map((r) => r.uploaderId)).size,
    })
  }
  return {
    ...overview,
    provinces: [...overview.provinces, ...cells],
    municipalities: [...overview.municipalities, ...cells],
  }
}
