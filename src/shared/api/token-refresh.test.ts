// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { reportApiFailure } from "./error-reporter/reporter"
import { getAccessToken, getRefreshToken, setTokens } from "./token-storage"

vi.mock("./error-reporter/reporter", () => ({ reportApiFailure: vi.fn() }))

/** 모듈을 새로 불러 탭 하나를 흉내 낸다 — inflight는 탭마다 따로, localStorage는 공유. */
async function openTab() {
  vi.resetModules()
  return (await import("./token-refresh")).refreshTokens
}

/** refreshToken을 한 번만 받는 서버. 이미 쓴 토큰은 401. */
function rotatingServer(initial: string) {
  let valid = initial
  let issued = 0
  return vi.fn<typeof fetch>(async (_url, init) => {
    const { refreshToken } = JSON.parse(String(init?.body)) as {
      refreshToken: string
    }
    await Promise.resolve()
    if (refreshToken !== valid) return new Response("{}", { status: 401 })
    issued += 1
    valid = `refresh-${issued}`
    return new Response(
      JSON.stringify({ accessToken: `access-${issued}`, refreshToken: valid })
    )
  })
}

/** 이름별로 순서를 지키는 최소 Web Locks */
function fakeLocks() {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    request: (
      _name: string,
      _options: LockOptions,
      run: () => Promise<boolean>
    ) => {
      const result = tail.then(run)
      tail = result.catch(() => {})
      return result
    },
  }
}

function jwt(exp: number) {
  return `h.${btoa(JSON.stringify({ exp }))}.s`
}

describe("refreshTokens", () => {
  beforeEach(() => {
    window.localStorage.clear()
    setTokens({ accessToken: "access-0", refreshToken: "refresh-0" })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    Reflect.deleteProperty(navigator, "locks")
  })

  it("두 탭이 동시에 갱신해도 한 번만 요청하고 둘 다 로그인이 유지된다", async () => {
    Object.defineProperty(navigator, "locks", {
      value: fakeLocks(),
      configurable: true,
    })
    const server = rotatingServer("refresh-0")
    vi.stubGlobal("fetch", server)
    const [tabA, tabB] = [await openTab(), await openTab()]

    expect(await Promise.all([tabA(), tabB()])).toEqual([true, true])
    expect(server).toHaveBeenCalledTimes(1)
    expect(getRefreshToken()).toBe("refresh-1")
    expect(reportApiFailure).not.toHaveBeenCalled()
  })

  it("다른 탭이 잠금을 쥔 채 멈춰도 5초 뒤엔 직접 갱신한다", async () => {
    Object.defineProperty(navigator, "locks", {
      value: {
        request: (_name: string, { signal }: LockOptions) =>
          new Promise((_resolve, reject) => {
            signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError"))
            )
          }),
      },
      configurable: true,
    })
    vi.stubGlobal("fetch", rotatingServer("refresh-0"))
    const refreshTokens = await openTab()
    vi.useFakeTimers()
    try {
      const result = refreshTokens()
      await vi.advanceTimersByTimeAsync(5_000)
      expect(await result).toBe(true)
    } finally {
      vi.useRealTimers()
    }
    expect(getRefreshToken()).toBe("refresh-1")
  })

  it("Web Locks가 없어도 다른 탭이 이미 저장한 새 토큰은 401을 받아도 지우지 않는다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(() => {
        setTokens({ accessToken: "access-1", refreshToken: "refresh-1" })
        return Promise.resolve(new Response("{}", { status: 401 }))
      })
    )

    expect(await (await openTab())()).toBe(true)
    expect(getAccessToken()).toBe("access-1")
    expect(getRefreshToken()).toBe("refresh-1")
    expect(reportApiFailure).not.toHaveBeenCalled()
  })

  it("기간이 다 된 토큰의 401은 정상 만료라 로그아웃만 하고 보고하지 않는다", async () => {
    setTokens({ accessToken: "a", refreshToken: jwt(Date.now() / 1000 - 60) })
    vi.stubGlobal("fetch", rotatingServer("other"))

    expect(await (await openTab())()).toBe(false)
    expect(getRefreshToken()).toBeNull()
    expect(reportApiFailure).not.toHaveBeenCalled()
  })

  it("기간이 남은 토큰의 401은 원인을 찾아야 하므로 보고한다", async () => {
    setTokens({ accessToken: "a", refreshToken: jwt(Date.now() / 1000 + 3600) })
    vi.stubGlobal("fetch", rotatingServer("other"))

    expect(await (await openTab())()).toBe(false)
    expect(getRefreshToken()).toBeNull()
    expect(reportApiFailure).toHaveBeenCalledTimes(1)
  })
})
