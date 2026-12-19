import * as React from "react"

export function PwaRuntime() {
  React.useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      // 설치형 앱용 부가 기능이라 등록이 막힌 브라우저(보안 설정·자동화 도구)에서도 화면은 그대로 동작한다
      navigator.serviceWorker.register("/sw.js").catch(() => {})
    }
  }, [])

  return null
}
