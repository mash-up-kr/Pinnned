import {
  createRouter as createTanStackRouter,
  parseSearchWith,
  stringifySearchWith,
} from "@tanstack/react-router"
import { routeTree } from "../routeTree.gen"
import { ErrorFallback } from "./error-fallback"
import { navigationMotion } from "@/shared/lib/navigation-motion"

// 검색 파라미터 값은 숫자로 바꾸지 않는다 — 초대코드 "12e345"가 JSON.parse로 숫자(Infinity)가 되어
// 참여 화면이 깨졌다. 앱의 검색 파라미터는 모두 문자열이다
function parseSearchValue(value: string): unknown {
  const parsed: unknown = JSON.parse(value)
  if (typeof parsed === "number") throw new Error("keep as string")
  return parsed
}

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    parseSearch: parseSearchWith(parseSearchValue),
    stringifySearch: stringifySearchWith(JSON.stringify, parseSearchValue),
    scrollRestoration: true,
    // 데스크탑 폰 프레임에서는 문서가 아니라 이 요소가 스크롤된다 — 새 화면이 맨 위에서 열리게 한다
    scrollToTopSelectors: ["[data-app-screen]"],
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    // 렌더·로더 에러를 사용자에게 보여주고 에러 수집기로 보낸다
    defaultErrorComponent: ErrorFallback,
    defaultViewTransition: {
      types: ({ fromLocation, toLocation, pathChanged }) => {
        if (!pathChanged) return false
        const motion = navigationMotion(
          fromLocation?.pathname,
          toLocation.pathname
        )
        // 공통 탭바가 있는 탭 이동은 DOM을 그대로 유지하고 스냅샷 전환을 생략한다.
        return motion === "app-tab" ? false : [motion]
      },
    },
  })

  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
