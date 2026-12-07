// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://www.pinnned.co.kr/"}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { initializeGoogleAnalytics } from "./google-analytics"

const { initializeAnalyticsMock, logEventMock, setUserPropertiesMock } =
  vi.hoisted(() => ({
    initializeAnalyticsMock: vi.fn(),
    logEventMock: vi.fn(),
    setUserPropertiesMock: vi.fn(),
  }))

vi.mock("firebase/analytics", () => ({
  initializeAnalytics: initializeAnalyticsMock,
  logEvent: logEventMock,
  setUserProperties: setUserPropertiesMock,
}))

const FIREBASE_ENV = {
  VITE_FIREBASE_API_KEY: "test-api-key",
  VITE_FIREBASE_PROJECT_ID: "test-project",
  VITE_FIREBASE_APP_ID: "1:1:web:test",
  VITE_FIREBASE_MEASUREMENT_ID: "G-TEST",
}

describe("Google Analytics initialization", () => {
  beforeEach(() => {
    vi.stubEnv("PROD", true)
    window.history.replaceState(null, "", "/")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.getElementById("google-analytics")?.remove()
    delete window.dataLayer
    delete window.gtag
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    initializeAnalyticsMock.mockReset()
  })

  it("does not load in development", () => {
    vi.stubEnv("PROD", false)
    expect(initializeGoogleAnalytics()).toBe(false)
    expect(window.gtag).toBeUndefined()
    expect(document.getElementById("google-analytics")).toBeNull()
  })

  it.each(["/login/callback", "/login/callback/"])(
    "waits for authentication to leave %s before loading once",
    (pathname) => {
      window.history.replaceState(null, "", `${pathname}?code=private-code`)
      expect(initializeGoogleAnalytics()).toBe(false)
      expect(window.gtag).toBeUndefined()
      expect(document.getElementById("google-analytics")).toBeNull()

      window.history.replaceState(null, "", "/signup")
      expect(initializeGoogleAnalytics()).toBe(true)
      expect(initializeGoogleAnalytics()).toBe(true)
      window.history.replaceState(null, "", "/pot-start")
      initializeGoogleAnalytics()

      expect(document.querySelectorAll("#google-analytics")).toHaveLength(1)
      expect(window.dataLayer?.map((command) => command[0])).toEqual([
        "js",
        "set",
        "config",
      ])
      expect(Array.from(window.dataLayer![1])).toEqual([
        "set",
        "user_properties",
        { app_platform: "web" },
      ])
      expect(Array.from(window.dataLayer![2])).toEqual([
        "config",
        "G-0D3HZ92ZME",
        { page_referrer: "" },
      ])
      const script = document.getElementById("google-analytics")
      expect(script?.getAttribute("src")).toBe(
        "https://www.googletagmanager.com/gtag/js?id=G-0D3HZ92ZME"
      )
      expect((script as HTMLScriptElement).async).toBe(true)
    }
  )

  it("removes sensitive referrer paths and queries", () => {
    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://www.pinnned.co.kr/login/callback?code=private-code"
    )
    initializeGoogleAnalytics()
    expect(window.dataLayer?.[2][2]).toEqual({
      page_referrer: "https://www.pinnned.co.kr",
    })
  })

  it("uses Firebase Analytics instead of the manual loader when configured", () => {
    Object.entries(FIREBASE_ENV).forEach(([key, value]) =>
      vi.stubEnv(key, value)
    )
    vi.spyOn(document, "referrer", "get").mockReturnValue(
      "https://www.pinnned.co.kr/login/callback?code=private-code"
    )
    initializeAnalyticsMock.mockReturnValue({ app: "analytics" })

    expect(initializeGoogleAnalytics()).toBe(true)
    // SDK가 넘겨준 config 객체를 초기화 중 제자리에서 바꾼다(firebase_origin·update·firebase_id 추가).
    // 경로가 바뀔 때마다 새 옵션으로 다시 부르면 analytics/already-initialized로 던지므로 한 번만 불러야 한다.
    expect(initializeGoogleAnalytics()).toBe(true)

    expect(initializeAnalyticsMock).toHaveBeenCalledTimes(1)
    expect(initializeAnalyticsMock.mock.calls[0][0]?.options).toMatchObject({
      projectId: "test-project",
      measurementId: "G-TEST",
    })
    expect(initializeAnalyticsMock.mock.calls[0][1]).toEqual({
      config: { page_referrer: "https://www.pinnned.co.kr" },
    })
    expect(setUserPropertiesMock).toHaveBeenCalledWith(
      { app: "analytics" },
      { app_platform: "web" }
    )
    expect(window.gtag).toBeUndefined()
    expect(document.getElementById("google-analytics")).toBeNull()
  })

  it("marks visits from the Pinnned app WebView as app", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 PinnnedApp"
    )
    const ga = await freshModule()
    ga.initializeGoogleAnalytics()
    expect(Array.from(window.dataLayer![1])).toEqual([
      "set",
      "user_properties",
      { app_platform: "app" },
    ])
  })

  it("does not access browser APIs during SSR", () => {
    vi.stubGlobal("window", undefined)
    expect(initializeGoogleAnalytics).not.toThrow()
  })
})

// 모듈 상태(초기화 여부·대기 이벤트)를 테스트마다 새로 시작한다.
async function freshModule() {
  vi.resetModules()
  return import("./google-analytics")
}

describe("Google Analytics custom events", () => {
  beforeEach(() => {
    vi.stubEnv("PROD", true)
    window.history.replaceState(null, "", "/")
  })

  afterEach(() => {
    document.getElementById("google-analytics")?.remove()
    delete window.dataLayer
    delete window.gtag
    vi.unstubAllEnvs()
    initializeAnalyticsMock.mockReset()
    logEventMock.mockReset()
  })

  const gtagEvents = () =>
    (window.dataLayer ?? [])
      .map((command) => Array.from(command))
      .filter((command) => command[0] === "event")

  it("sends the event once with its params through gtag", async () => {
    const ga = await freshModule()
    ga.initializeGoogleAnalytics()
    ga.sendGoogleAnalyticsEvent("travel_record_created", { region: "seoul" })

    expect(gtagEvents()).toEqual([
      ["event", "travel_record_created", { region: "seoul" }],
    ])
  })

  it("holds events from the login callback until GA loads, then sends them once", async () => {
    const ga = await freshModule()
    window.history.replaceState(null, "", "/login/callback?code=private-code")
    expect(ga.initializeGoogleAnalytics()).toBe(false)
    ga.sendGoogleAnalyticsEvent("login_completed")
    expect(window.dataLayer).toBeUndefined()

    window.history.replaceState(null, "", "/map-google")
    ga.initializeGoogleAnalytics()
    ga.initializeGoogleAnalytics()

    expect(gtagEvents()).toEqual([["event", "login_completed", {}]])
  })

  it("uses Firebase logEvent when Firebase Analytics is configured", async () => {
    vi.stubEnv("VITE_FIREBASE_API_KEY", "test-api-key")
    vi.stubEnv("VITE_FIREBASE_PROJECT_ID", "test-project")
    vi.stubEnv("VITE_FIREBASE_APP_ID", "1:1:web:test")
    const instance = { app: "analytics" }
    initializeAnalyticsMock.mockReturnValue(instance)
    const ga = await freshModule()

    ga.sendGoogleAnalyticsEvent("pot_created")
    expect(logEventMock).not.toHaveBeenCalled()
    ga.initializeGoogleAnalytics()
    ga.sendGoogleAnalyticsEvent("pot_joined")

    expect(logEventMock.mock.calls).toEqual([
      [instance, "pot_created", {}],
      [instance, "pot_joined", {}],
    ])
    expect(window.gtag).toBeUndefined()
  })

  it("does nothing outside production", async () => {
    vi.stubEnv("PROD", false)
    const ga = await freshModule()
    ga.sendGoogleAnalyticsEvent("pot_created")
    vi.stubEnv("PROD", true)
    ga.initializeGoogleAnalytics()

    expect(gtagEvents()).toEqual([])
  })
})
