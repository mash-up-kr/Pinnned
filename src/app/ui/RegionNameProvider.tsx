import { useCallback } from "react"
import type { ReactNode } from "react"
import {
  RegionNameContext,
  formatRegionName,
  useRegionNames,
} from "@/entities/region"
import { useSessionStore } from "@/entities/user"
import { REGION_CODE_BY_NAME } from "@/shared/api/region-codes"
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
      formatRegionName(name),
    [names]
  )
  return (
    <RegionNameContext.Provider value={displayName}>
      {children}
    </RegionNameContext.Provider>
  )
}
