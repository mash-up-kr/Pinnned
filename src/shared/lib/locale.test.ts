import { describe, expect, it } from "vitest"
import { resolveLocale } from "./locale"

describe("resolveLocale", () => {
  it("uses an explicit choice over the country and browser language", () => {
    expect(resolveLocale("ko", "US", "en")).toBe("ko")
  })

  it("defaults to Korean in Korea and English in other countries", () => {
    expect(resolveLocale(undefined, "KR", "en")).toBe("ko")
    expect(resolveLocale(undefined, "JP", "ko")).toBe("en")
  })

  it("uses the preferred supported browser language when the country is unknown", () => {
    expect(resolveLocale(undefined, "XX", "en;q=0.5, ko-KR;q=0.9")).toBe("ko")
    expect(resolveLocale(undefined, undefined, "ja, ko;q=0")).toBe("en")
  })
})
