import { createContext, useContext } from "react"
import { formatRegionName } from "./format"

export const RegionNameContext = createContext<
  (name: string, fallback?: string) => string
>((name, fallback) => fallback ?? formatRegionName(name))

export function useRegionName() {
  return useContext(RegionNameContext)
}
