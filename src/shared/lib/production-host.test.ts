import { afterEach, describe, expect, it, vi } from "vitest"

import { isProductionHost } from "./production-host"

describe("isProductionHost", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each([
    ["www.pinnned.co.kr", true, true],
    ["dev.pinnned.co.kr", true, false],
    ["udumeoli-abc-inhachois-projects.vercel.app", true, false],
    ["localhost", true, false],
    ["www.pinnned.co.kr", false, false],
  ])("%s (PROD=%s) → %s", (hostname, prod, expected) => {
    vi.stubEnv("PROD", prod)
    vi.stubGlobal("location", { hostname })
    expect(isProductionHost()).toBe(expected)
  })
})
