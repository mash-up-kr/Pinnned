import { describe, expect, it } from "vitest"

import { COUNTRY_CODE_BY_NAME } from "./country-codes"
import { REGION_CODE_BY_NAME, REGION_NAME_BY_CODE } from "./region-codes"

describe("지역 코드 표", () => {
  it("해외 국가명·코드가 국내 지역과 겹치지 않는다 (지역을 이름으로 식별)", () => {
    const countries = Object.entries(COUNTRY_CODE_BY_NAME)
    const domesticCount =
      Object.keys(REGION_CODE_BY_NAME).length - countries.length
    // 국내 168코드 − 고성군(이름 하나·코드 둘) − 세종 29010(표시 전용). 이름이 겹치면 줄어든다
    expect(domesticCount).toBe(166)
    for (const [name, code] of countries) {
      expect(REGION_CODE_BY_NAME[name]).toBe(code)
      expect(REGION_NAME_BY_CODE[code]).toBe(name)
    }
  })
})
