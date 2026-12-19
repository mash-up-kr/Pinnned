import { reportRestFailure } from "./error-reporter/api-failure"
import { reportApiFailure } from "./error-reporter/reporter"
import { clearTokens, getRefreshToken, setTokens } from "./token-storage"
import { getBrowserLocale } from "@/shared/lib/locale"

/** JWT의 exp가 지났는지. 못 읽으면 만료로 보지 않는다 (원인을 모르는 401로 남긴다). */
function isExpired(token: string): boolean {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    const { exp } = JSON.parse(atob(payload)) as { exp?: number }
    return exp !== undefined && exp * 1000 <= Date.now()
  } catch {
    return false
  }
}

async function doRefresh(staleToken: string | null): Promise<boolean> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  // 차례를 기다리는 동안 다른 탭이 이미 갱신했다 — 새 토큰을 그대로 쓴다
  if (refreshToken !== staleToken) return true

  let res: Response
  try {
    res = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": getBrowserLocale(),
      },
      body: JSON.stringify({ refreshToken }),
    })
  } catch (error) {
    // 네트워크 오류 — 토큰 자체가 무효인 건 아니므로 지우지 않는다
    reportRestFailure("POST", "/api/auth/refresh", { error })
    return false
  }

  if (res.status === 401) {
    // 다른 탭이 같은 토큰을 먼저 써서 난 401 — 그 탭이 저장한 새 토큰을 지우면 두 탭 다 로그아웃된다
    if (getRefreshToken() !== refreshToken) return getRefreshToken() !== null
    // INVALID_TOKEN / USER_NOT_FOUND — 세션 종료, RequireAuth 가드가 "/"로 보낸다
    // 사용자가 강제 로그아웃되는 지점이라 4xx여도 남긴다. 기간이 다 된 토큰은 정상 만료라 뺀다
    if (!isExpired(refreshToken))
      reportApiFailure({
        protocol: "rest",
        name: "POST /api/auth/refresh",
        status: 401,
      })
    clearTokens()
    return false
  }
  if (!res.ok) {
    reportRestFailure("POST", "/api/auth/refresh", { status: res.status })
    return false
  }

  const data = (await res.json()) as {
    accessToken: string
    refreshToken: string
  }
  setTokens(data)
  return true
}

const LOCK_WAIT_MS = 5_000

/** 탭끼리 localStorage의 토큰을 공유하므로 갱신도 탭을 통틀어 한 번에 하나만 한다. */
async function refreshAcrossTabs(): Promise<boolean> {
  const staleToken = getRefreshToken()
  // ponytail: 구형 브라우저(iOS 15.3 이하 등)·http엔 Web Locks가 없다. 이때는 다른 탭의 새 토큰이
  // 이미 저장된 뒤 온 401만 doRefresh가 지킨다 — 두 응답이 거의 동시에 오면 여전히 로그아웃될 수 있다
  const locks = navigator.locks as LockManager | undefined
  if (!locks) return doRefresh(staleToken)

  // 잠금을 쥔 탭이 멈추면(백그라운드로 얼어붙은 모바일 탭 등) 끝없이 기다리지 않고 잠금 없이 갱신한다
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), LOCK_WAIT_MS)
  const lock = { acquired: false }
  try {
    return await locks.request(
      "udumeoli:token-refresh",
      { signal: controller.signal },
      () => {
        lock.acquired = true
        clearTimeout(timer)
        return doRefresh(staleToken)
      }
    )
  } catch (error) {
    if (lock.acquired) throw error // 잠금이 아니라 갱신 자체의 실패 — 다시 시도하지 않는다
    return doRefresh(staleToken)
  } finally {
    clearTimeout(timer)
  }
}

let inflight: Promise<boolean> | null = null

/** refreshToken은 1회용(rotating)이라 동시 401이 나도 refresh는 한 번만 탄다. */
export function refreshTokens(): Promise<boolean> {
  inflight ??= refreshAcrossTabs().finally(() => {
    inflight = null
  })
  return inflight
}
