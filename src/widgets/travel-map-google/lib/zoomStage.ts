import { isOverseasRegion } from "@/shared/api/country-codes"

/**
 * 지도 줌 단계.
 * 2.5는 2(시군구 색칠만)와 3(전 지역 [+]·지역명) 사이의 중간 단계로,
 * 인기지역([POPULAR_REGIONS])의 [+] 버튼·지역명만 먼저 노출한다.
 * 숫자 리터럴이라 기존 단계 비교(>= 2, < 3 등)는 2단계와 동일하게 동작한다.
 */
export type ZoomStage = 0 | 1 | 2 | 2.5 | 3

/**
 * 지역 하나에 적용할 줌 단계. 해외는 국가 하나가 지역 하나라(D-014) 더 내려갈 단계가 없다 —
 * 세계(0단계)를 벗어나면 바로 한국의 상세(3단계)처럼 [+]·진행 마커·스티커를 보인다.
 */
export function regionZoomStage(
  region: string,
  zoomStage: ZoomStage
): ZoomStage {
  return isOverseasRegion(region) && zoomStage >= 1 ? 3 : zoomStage
}
