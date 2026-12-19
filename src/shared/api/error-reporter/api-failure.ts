import { ClientError } from "graphql-request"

import { reportApiFailure } from "./reporter"

/** 토큰 만료 401은 authFetch가 refresh로 처리하는 정상 흐름이다. */
const IGNORED_GRAPHQL_STATUSES = new Set([401])

/**
 * 200 + UNAUTHENTICATED는 토큰 없이 나간 요청이다 (무효·만료 토큰은 401). 비로그인 진입의 me 조회거나,
 * 세션이 끊긴 뒤의 재시도라 그 자체는 원인이 아니다 — 세션 종료는 token-refresh가 따로 보고한다.
 */
const IGNORED_GRAPHQL_CODES = new Set(["UNAUTHENTICATED"])

/** 요청별로 화면이 안내까지 처리하는 정상 응답. 같은 코드라도 다른 요청에서 나면 남긴다. */
const EXPECTED_GRAPHQL_CODES: Partial<Record<string, ReadonlySet<string>>> = {
  // 이미 참여한 팟·정원이 찬 팟의 초대코드 — PotJoinPage가 지도 이동이나 토스트로 처리한다
  PartyPreview: new Set(["ALREADY_JOINED_PARTY", "PARTY_FULL"]),
}

/**
 * graphql-request의 responseMiddleware에 그대로 넘긴다. GraphQL 에러·5xx·네트워크 실패만 보고한다.
 * 정상 응답 객체는 ClientError도 Error도 아니므로 아무것도 하지 않는다.
 */
export function reportGraphQLResponse(
  response: ClientError | Error | { status: number },
  request: { operationName?: string }
): void {
  const name = request.operationName ?? "unknown"

  if (response instanceof ClientError) {
    const status = response.response.status
    if (IGNORED_GRAPHQL_STATUSES.has(status)) return
    const extensions = response.response.errors?.[0]?.extensions as
      | { code?: string }
      | undefined
    if (extensions?.code && IGNORED_GRAPHQL_CODES.has(extensions.code)) return
    if (extensions?.code && EXPECTED_GRAPHQL_CODES[name]?.has(extensions.code))
      return
    reportApiFailure(
      { protocol: "graphql", name, status, code: extensions?.code },
      response
    )
    return
  }

  if (response instanceof Error) {
    reportApiFailure(
      { protocol: "graphql", name, status: undefined, code: undefined },
      response
    )
  }
}

const ID_SEGMENT =
  /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,})(\.\w+)?$/i

/** 쿼리스트링을 떼고 숫자·UUID·긴 hex(업로드 파일명처럼 확장자가 붙은 것 포함) 세그먼트를 :id로 바꾼다. 절대 URL은 origin을 유지한다. */
export function normalizeRestPath(path: string): string {
  const [withoutQuery] = path.split("?")
  const isAbsolute = /^https?:\/\//.test(withoutQuery)
  const origin = isAbsolute ? new URL(withoutQuery).origin : ""
  const pathname = isAbsolute ? new URL(withoutQuery).pathname : withoutQuery
  const normalized = pathname
    .split("/")
    .map((segment) => (ID_SEGMENT.test(segment) ? ":id" : segment))
    .join("/")
  return origin + normalized
}

/** REST 호출부용. 5xx 또는 fetch 예외만 보고한다 (4xx는 정상 흐름). */
export function reportRestFailure(
  method: string,
  path: string,
  outcome: { status: number } | { error: unknown }
): void {
  const name = `${method} ${normalizeRestPath(path)}`
  if ("status" in outcome) {
    if (outcome.status < 500) return
    reportApiFailure({ protocol: "rest", name, status: outcome.status })
    return
  }
  reportApiFailure({ protocol: "rest", name, status: undefined }, outcome.error)
}
