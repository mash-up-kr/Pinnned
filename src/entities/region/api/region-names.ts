import { useQuery } from "@tanstack/react-query"
import type { Locale } from "@/shared/lib/locale"
import { USE_MOCK, gqlClient } from "@/shared/api/client"

interface RegionName {
  regionCode: string
  name: string
  nameKo: string
}

const REGION_NAMES_QUERY = /* GraphQL */ `
  query RegionNames {
    regions(countryCode: "KR") {
      regionCode
      name
      nameKo
    }
  }
`

export function useRegionNames(locale: Locale, authenticated: boolean) {
  return useQuery({
    queryKey: ["region-names", locale],
    enabled: authenticated && !USE_MOCK,
    staleTime: Infinity,
    queryFn: async () => {
      const { regions } = await gqlClient.request<{
        regions: Array<RegionName>
      }>({
        document: REGION_NAMES_QUERY,
        requestHeaders: { "Accept-Language": locale },
      })
      const names = new Map<string, string>()
      for (const { regionCode, name, nameKo } of regions) {
        names.set(regionCode, name)
        names.set(nameKo, name)
      }
      return names
    },
  })
}
