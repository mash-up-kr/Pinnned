import type { Locale } from "@/shared/lib/locale"
import { REGION_NAME_BY_CODE } from "@/shared/api/region-codes"

/**
 * 지역명 표시용 포맷 — 행정 접미사(시/군/구, 특별시/광역시 등)를 뗀다.
 * 데이터 키(geojson feature name)는 풀네임을 유지하고 표시할 때만 사용.
 * ex. "강릉시" → "강릉", "서울특별시" → "서울", "고성군" → "고성"
 */
export function formatRegionName(name: string): string {
  return name.replace(/(특별자치시|특별자치도|특별시|광역시|[시군구])$/, "")
}

/** 도(광역시 포함) 뱃지 표시명 — 접미사를 뗀 축약형. ex. "강원특별자치도" → "강원" */
const PROVINCE_BADGE_LABELS: Record<string, string> = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "광주",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원도: "강원",
  강원특별자치도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전라북도: "전북",
  전북특별자치도: "전북",
  전라남도: "전남",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
}

// 영문 뱃지명 — BE region 테이블에는 도(31~39) 행이 없어 영문명이 오지 않는다 (광역시는 BE 이름을 쓴다)
const PROVINCE_BADGE_LABELS_EN: Record<string, string> = {
  서울: "Seoul",
  부산: "Busan",
  대구: "Daegu",
  인천: "Incheon",
  광주: "Gwangju",
  대전: "Daejeon",
  울산: "Ulsan",
  세종: "Sejong",
  경기: "Gyeonggi",
  강원: "Gangwon",
  충북: "Chungbuk",
  충남: "Chungnam",
  전북: "Jeonbuk",
  전남: "Jeonnam",
  경북: "Gyeongbuk",
  경남: "Gyeongnam",
  제주: "Jeju",
}

export function formatProvinceBadgeName(
  province: string,
  locale: Locale = "ko"
): string {
  const label = formatRegionName(PROVINCE_BADGE_LABELS[province] ?? province)
  return locale === "en" ? (PROVINCE_BADGE_LABELS_EN[label] ?? label) : label
}

const PROVINCE_NAME_BY_CODE: Record<string, string> = {
  "31": "경기도",
  "32": "강원도",
  "33": "충청북도",
  "34": "충청남도",
  "35": "전라북도",
  "36": "전라남도",
  "37": "경상북도",
  "38": "경상남도",
  "39": "제주특별자치도",
}

export function provinceNameByCode(code: string): string | undefined {
  return REGION_NAME_BY_CODE[code] ?? PROVINCE_NAME_BY_CODE[code]
}
