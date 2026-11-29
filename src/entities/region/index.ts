export { useRegionColorStore } from "./model/color.store"
export type { RegionFill } from "./model/color.store"
export {
  formatProvinceBadgeName,
  formatRegionName,
  provinceNameByCode,
} from "./lib/format"
export { POPULAR_REGIONS } from "./model/popular-regions"
export { useRegionNames } from "./api/region-names"
export { RegionNameContext, useRegionName } from "./lib/region-name-context"
