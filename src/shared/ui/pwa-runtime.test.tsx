// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"

import { PwaRuntime } from "./pwa-runtime"

afterEach(() => {
  vi.unstubAllEnvs()
  Reflect.deleteProperty(navigator, "serviceWorker")
})

it("서비스워커 등록이 거부돼도 처리되지 않은 오류를 남기지 않는다", async () => {
  vi.stubEnv("PROD", true)
  const registration = Promise.reject(new Error("Rejected"))
  const handled = vi.spyOn(registration, "catch")
  Object.defineProperty(navigator, "serviceWorker", {
    value: { register: () => registration },
    configurable: true,
  })

  render(<PwaRuntime />)

  expect(handled).toHaveBeenCalledTimes(1)
  await expect(handled.mock.results[0].value).resolves.toBeUndefined()
})
