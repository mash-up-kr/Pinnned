// 해외 국가 경계 GeoJSON — 빌드타임 산출물(scripts/build-world-geo.mjs)을 같은 오리진에서 1회 받는다.
// 대한민국은 kostat 시군구 레이어(loadKoreaGeoJson)가 따로 있어 여기엔 없다.
// 해외는 국가 하나가 지역 하나라(D-014) province도 자기 자신으로 둔다 — 도 단위 집계가
// 국가를 별도 계산 없이 한 덩어리로 묶는다.
const WORLD_GEO_URL = "/world-countries.json"

let cached: Promise<GeoJSON.FeatureCollection> | null = null

export function loadWorldGeoJson(): Promise<GeoJSON.FeatureCollection> {
  cached ??= buildWorldGeoJson().catch((e: unknown) => {
    cached = null
    throw e
  })
  return cached
}

async function buildWorldGeoJson(): Promise<GeoJSON.FeatureCollection> {
  const res = await fetch(WORLD_GEO_URL)
  if (!res.ok) {
    throw new Error(
      `세계 지도 데이터 로드 실패 (${res.status} ${res.statusText})`
    )
  }
  const geojson = (await res.json()) as GeoJSON.FeatureCollection
  for (const f of geojson.features) {
    if (f.properties) f.properties.province = f.properties.name
  }
  return geojson
}
