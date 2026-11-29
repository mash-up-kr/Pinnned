// 소셜 로그인 REST API (노션 스펙). 상대경로 — dev는 vite proxy, prod는 nitro가 백엔드로 프록시.
import { reportRestFailure } from "@/shared/api/error-reporter"
import { getBrowserLocale } from "@/shared/lib/locale"

export class AuthApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message)
    this.name = "AuthApiError"
  }
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  tokenType: string
  accessTokenExpiresIn: number
}

export interface ExchangeResponse {
  status: "AUTHENTICATED" | "SIGNUP_REQUIRED"
  tokens: AuthTokens | null
  signupToken: string | null
}

async function authPost<T>(path: string, body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": getBrowserLocale(),
      },
      body: JSON.stringify(body),
    })
  } catch (error) {
    reportRestFailure("POST", path, { error })
    throw error
  }
  if (!res.ok) {
    reportRestFailure("POST", path, { status: res.status })
    // 에러 공통 포맷 { code, message } — 파싱 실패(HTML 에러 페이지 등) 대비 폴백
    let code = "UNKNOWN"
    let message = ""
    try {
      const data = (await res.json()) as { code?: string; message?: string }
      code = data.code ?? code
      message = data.message ?? ""
    } catch {
      // 본문이 JSON이 아니면 상태 코드만으로 판단
    }
    throw new AuthApiError(res.status, code, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export function exchangeLoginCode(code: string): Promise<ExchangeResponse> {
  return authPost("/api/auth/exchange", { code })
}

export function requestSignupImageUpload(input: {
  signupToken: string
  contentType: string
}): Promise<{
  imageId: number
  uploadUrl: string
  // SSE-C 헤더 — PUT에 그대로 실어야 이미지별 DEK로 암호화 저장된다.
  // 배포 전 구서버 응답에는 없을 수 있어 optional
  encryptionHeaders?: Array<{ key: string; value: string }>
}> {
  return authPost("/api/auth/signup/image-upload-url", input)
}

export async function uploadImage(
  uploadUrl: string,
  file: File,
  encryptionHeaders: Array<{ key: string; value: string }> = []
): Promise<void> {
  let res: Response
  try {
    res = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": file.type,
        ...Object.fromEntries(encryptionHeaders.map((h) => [h.key, h.value])),
      },
      body: file,
    })
  } catch (error) {
    reportRestFailure("PUT", uploadUrl, { error })
    throw error
  }
  if (!res.ok) {
    reportRestFailure("PUT", uploadUrl, { status: res.status })
    throw new AuthApiError(res.status, "UPLOAD_FAILED", "")
  }
}

export function completeSignup(input: {
  signupToken: string
  nickname: string
  profileImage: number
}): Promise<AuthTokens> {
  return authPost("/api/auth/signup", input)
}

export function logoutSession(refreshToken: string): Promise<void> {
  return authPost("/api/auth/logout", { refreshToken })
}
