// 노이즈 판정 — 우리 코드가 원인일 수 없는 에러는 노션에 쌓지 않는다.
const IGNORED_MESSAGE_PATTERNS = [
  /^Script error\.?$/, // 크로스오리진 스크립트: 내용을 알 수 없는 빈 에러
  /^ResizeObserver loop/, // 브라우저가 내는 무해한 경고
  /AbortError/, // 사용자가 탭을 닫거나 요청을 취소한 것
  /View transition was skipped because document visibility state is hidden/, // 탭이 백그라운드라 브라우저가 전환을 건너뜀
  /Transition was aborted because of invalid state/, // 전환 중 탭 숨김·뷰포트 크기 변경(인앱 브라우저 UI 등)으로 브라우저가 중단한 View transition
  /Skipping view transition because document visibility state has become hidden/, // 위와 같은 상황의 Safari 문구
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
