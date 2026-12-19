// 해외 국가 경계 전처리 — Natural Earth(퍼블릭 도메인) 50m 국가 경계를 받아
// `public/world-countries.json`(GeoJSON)과 `src/shared/api/country-codes.ts`(이름↔코드 표)로 굽는다.
//
// 실행: pnpm geo:world (원본이 갱신될 때만 다시 돌리면 된다. 산출물은 커밋한다)
//
// - 코드: ISO 3166-1 alpha-2 (ISO_A2_EH — 프랑스·노르웨이처럼 ISO_A2가 -99인 나라도 채워진 열)
// - 이름: NAME_KO (지도 feature name = 앱 지역 식별자), 영어는 NAME_EN
// - 대한민국은 kostat 시군구 레이어가 따로 있어 뺀다. 북한·남극은 기록 대상이 아니라 뺀다.
// - 코소보(XK)는 ISO 정식 코드가 아니라 BE 국가 목록에 없다 — 기록하면 REGION_NOT_FOUND라 뺀다.
import { writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const SOURCE =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson"

const EXCLUDED_CODES = new Set(["KR", "KP", "AQ", "XK"])

// NAME_KO가 공식 국호라 평소 부르는 이름과 다른 나라 — 앱에 보이는 이름이자 식별자라 맞춘다
const NAME_OVERRIDES = { CN: "중국", TW: "대만", AU: "호주", TR: "튀르키예" }

// 길고 휜 나라는 면적 중심이 이웃 나라 안에 떨어져 핀이 남의 땅에 찍힌다 — 원본의 이름표 좌표를 쓴다
const LABEL_CENTER_CODES = new Set(["VN", "IL"])

// 단순화 허용 오차(도) — 약 2km. 국가 단위 색칠은 최대 줌에서도 차이가 거의 안 보이고,
// 원본 그대로면 한국 시군구 데이터의 3배(1.3MB)라 첫 로딩이 늦어진다
const SIMPLIFY_TOLERANCE = 0.02

// 소수 둘째 자리(약 1km) — 국가 단위는 최대 줌(9.5)에서도 경계가 거의 어긋나 보이지 않고,
// 셋째 자리 대비 파일이 절반 이하로 준다
const PRECISION = 100

const round = (n) => Math.round(n * PRECISION) / PRECISION

// Douglas–Peucker — 의존성 추가 없이 링 하나를 단순화한다 (닫힌 링의 끝점은 항상 남는다)
function simplifyRing(ring) {
  if (ring.length <= 4) return ring
  const keep = new Uint8Array(ring.length)
  keep[0] = keep[ring.length - 1] = 1
  const stack = [[0, ring.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = ring[a]
    const [bx, by] = ring[b]
    const dx = bx - ax
    const dy = by - ay
    const len = Math.hypot(dx, dy)
    let max = 0
    let idx = -1
    for (let i = a + 1; i < b; i++) {
      const [px, py] = ring[i]
      const d =
        len === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len
      if (d > max) {
        max = d
        idx = i
      }
    }
    if (idx !== -1 && max > SIMPLIFY_TOLERANCE) {
      keep[idx] = 1
      stack.push([a, idx], [idx, b])
    }
  }
  return ring.filter((_, i) => keep[i])
}

function cleanRing(ring) {
  const out = []
  for (const [x, y] of simplifyRing(ring)) {
    const p = [round(x), round(y)]
    const last = out[out.length - 1]
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p)
  }
  // 반올림으로 퇴화한 초소형 섬은 버린다 (Google Data 레이어는 4점 미만 링을 거부)
  if (new Set(out.map(([x, y]) => `${x},${y}`)).size < 3) return null
  const [fx, fy] = out[0]
  const [lx, ly] = out[out.length - 1]
  if (fx !== lx || fy !== ly) out.push([fx, fy])
  return out
}

function cleanPolygon(poly) {
  const outer = cleanRing(poly[0])
  if (!outer) return null
  return [outer, ...poly.slice(1).map(cleanRing).filter(Boolean)]
}

function cleanGeometry(g) {
  if (g.type === "Polygon") {
    const poly = cleanPolygon(g.coordinates)
    return poly ? { type: "Polygon", coordinates: poly } : null
  }
  const polys = g.coordinates.map(cleanPolygon).filter(Boolean)
  if (polys.length === 0) return null
  return polys.length === 1
    ? { type: "Polygon", coordinates: polys[0] }
    : { type: "MultiPolygon", coordinates: polys }
}

// 가장 큰 폴리곤의 면적(제곱도, 위도 보정) — 순서를 정하는 용도라 근사로 충분하다
function mainlandArea(g) {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates
  return Math.max(
    ...polys.map(([ring]) => {
      let area = 0
      for (let i = 0; i < ring.length - 1; i++) {
        const [x0, y0] = ring[i]
        const [x1, y1] = ring[i + 1]
        area += x0 * y1 - x1 * y0
      }
      return Math.abs(area / 2) * Math.cos((ring[0][1] * Math.PI) / 180)
    })
  )
}

const res = await fetch(SOURCE)
if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${SOURCE}`)
const source = await res.json()

const features = []
const seen = new Set()
// 본토(HOMEPART 1)를 먼저 — 호주령 인도양 지역처럼 본국 코드를 같이 쓰는 속령은 뒤에서 버려진다
const ordered = [...source.features].sort(
  (a, b) => b.properties.HOMEPART - a.properties.HOMEPART
)
for (const f of ordered) {
  const p = f.properties
  const code = p.ISO_A2_EH
  const name = NAME_OVERRIDES[code] ?? p.NAME_KO
  if (!code || code === "-99" || !name || EXCLUDED_CODES.has(code)) continue
  if (seen.has(code)) continue
  if (seen.has(name)) throw new Error(`이름이 같은 국가: ${code} ${name}`)
  const geometry = cleanGeometry(f.geometry)
  if (!geometry) continue
  seen.add(code)
  seen.add(name)
  features.push({
    type: "Feature",
    properties: {
      name,
      code,
      nameEn: p.NAME_EN,
      center: LABEL_CENTER_CODES.has(code)
        ? [round(p.LABEL_X), round(p.LABEL_Y)]
        : undefined,
    },
    geometry,
  })
}
features.sort((a, b) => a.properties.code.localeCompare(b.properties.code))

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const geoOut = join(root, "public/world-countries.json")
const geoJson = JSON.stringify({
  type: "FeatureCollection",
  // 넓은 나라부터 — 좁은 화면에서 [+]가 겹치면 앞에 있는 나라를 남긴다
  features: [...features]
    .sort((a, b) => mainlandArea(b.geometry) - mainlandArea(a.geometry))
    .map(({ properties: { name, code, center }, ...rest }) => ({
      ...rest,
      properties: { name, code, center },
    })),
})
writeFileSync(geoOut, geoJson)

const entries = (pick) =>
  features.map((f) => `  ${pick(f.properties)},`).join("\n")
const ts = `// 해외 국가 지역명 ↔ regionCode (자동 생성 데이터 — 수기 편집 금지, pnpm geo:world)
//
// 코드는 ISO 3166-1 alpha-2로, BE region 테이블의 국가 코드와 같다 (be#50 V13 마이그레이션).
// 출처: Natural Earth 50m admin 0 countries (퍼블릭 도메인)

/** 국가명(한국어, 지도 feature name) → regionCode */
export const COUNTRY_CODE_BY_NAME: Record<string, string> = {
${entries(({ name, code }) => `${JSON.stringify(name)}: ${JSON.stringify(code)}`)}
}

/** regionCode → 국가명(한국어) */
export const COUNTRY_NAME_BY_CODE: Record<string, string> = {
${entries(({ name, code }) => `${JSON.stringify(code)}: ${JSON.stringify(name)}`)}
}

/** regionCode → 국가명(영어) — BE regions에는 국가 자체가 없어 영어 화면은 이 표를 쓴다 */
export const COUNTRY_NAME_EN_BY_CODE: Record<string, string> = {
${entries(({ nameEn, code }) => `${JSON.stringify(code)}: ${JSON.stringify(nameEn)}`)}
}

/** 해외 국가(국가 하나 = 지역 하나)인지 — 지역 식별자(지도 feature name) 기준 */
export function isOverseasRegion(name: string): boolean {
  return Object.hasOwn(COUNTRY_CODE_BY_NAME, name)
}
`
writeFileSync(join(root, "src/shared/api/country-codes.ts"), ts)

console.log(
  `world-countries.json: ${features.length}개국, ${(geoJson.length / 1024).toFixed(0)}KB`
)
