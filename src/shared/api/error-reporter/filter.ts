// 노이즈 판정 — 우리 코드가 원인일 수 없는 에러는 노션에 쌓지 않는다.
const IGNORED_MESSAGE_PATTERNS = [
  /^Script error\.?$/, // 크로스오리진 스크립트: 내용을 알 수 없는 빈 에러
  /^ResizeObserver loop/, // 브라우저가 내는 무해한 경고
  /AbortError/, // 사용자가 탭을 닫거나 요청을 취소한 것
  // 탭 숨김·화면 크기 변경·새 전환 시작으로 브라우저가 화면 전환 효과를 건너뛰거나 중단한 것. 이동 자체는 된다.
  // 문구가 브라우저마다 달라 한꺼번에 거른다. 우리 화면 갱신이 느려서 나는 시간 초과(timeout)는 남긴다
  /^(?!.*time(d )?out).*(\bview transition\b.*(skipped|aborted)|skipping view transition|\btransition was (skipped|aborted))/i,
  /Can't find variable: EmptyRanges/, // iOS WebKit 내장 미디어 컨트롤(스택이 played/syncControl/handleEvent뿐) 내부 오류 — 우리 코드엔 EmptyRanges가 없다
  /window\.webkit\.messageHandlers/, // 인스타그램 등 인앱 브라우저가 페이지 URL 프레임으로 주입한 sendDataToNative — 우리 코드엔 messageHandlers 호출이 없다
  /Database deleted by request of the user/, // 우리는 IndexedDB를 안 쓴다 — 브라우저·인앱 웹뷰가 사용자 요청으로 DB를 지운 것
]

const THIRD_PARTY_ORIGINS = [
  "clarity.ms",
  "googletagmanager.com",
  "google-analytics.com",
  "chrome-extension://",
  "moz-extension://",
  "safari-extension://",
  "safari-web-extension://",
  "iabjs://", // 인스타그램 등 인앱 브라우저가 주입하는 스크립트
]

const FRAME_URL_PATTERN =
  /(?:https?|iabjs|chrome-extension|moz-extension|safari-extension|safari-web-extension):\/\/[^\s)]+/g

export function shouldIgnoreError(input: {
  message: string
  name?: string
  stack?: string
}): boolean {
  // DOMException은 message에 이름이 안 들어간다 ("Transition was skipped...") — name도 함께 본다
  const texts = input.name
    ? [input.message, `${input.name}: ${input.message}`]
    : [input.message]
  if (
    IGNORED_MESSAGE_PATTERNS.some((pattern) =>
      texts.some((text) => pattern.test(text))
    )
  )
    return true

  const frameUrls = input.stack?.match(FRAME_URL_PATTERN) ?? []
  if (frameUrls.length === 0) return false
  return frameUrls.every((url) =>
    THIRD_PARTY_ORIGINS.some((origin) => url.includes(origin))
  )
}
