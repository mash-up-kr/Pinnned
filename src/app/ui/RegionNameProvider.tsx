import { useCallback } from "react"
import type { ReactNode } from "react"
import {
  RegionNameContext,
  formatRegionName,
  useRegionNames,
} from "@/entities/region"
import { useSessionStore } from "@/entities/user"
import { REGION_CODE_BY_NAME } from "@/shared/api/region-codes"
import { COUNTRY_NAME_EN_BY_CODE } from "@/shared/api/country-codes"
import { useLocale } from "@/shared/lib/locale-context"

export function RegionNameProvider({ children }: { children: ReactNode }) {
  const locale = useLocale()
  const authenticated = useSessionStore((state) => state.isAuthenticated)
  const { data: names } = useRegionNames(locale, authenticated)
  const displayName = useCallback(
    (name: string, fallback?: string) =>
      names?.get(REGION_CODE_BY_NAME[name] ?? name) ??
      names?.get(name) ??
      fallback ??
      // BE regions는 하위 지역 사전이라 국가 자체는 없다(be#50) — 영어 화면은 FE 표로 채운다
      (locale === "en"
        ? COUNTRY_NAME_EN_BY_CODE[REGION_CODE_BY_NAME[name] ?? ""]
        : undefined) ??
      formatRegionName(name, locale),
    [locale, names]
  )
  return (
    <RegionNameContext.Provider value={displayName}>
      {children}
    </RegionNameContext.Provider>
  )
}
