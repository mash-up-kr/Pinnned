import * as React from "react"
import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import { TanStackDevtools } from "@tanstack/react-devtools"
import { OverlayProvider } from "overlay-kit"
import appCss from "../styles.css?url"
import { DesktopGuide } from "@/widgets/desktop-guide"

import { QueryProvider } from "@/shared/api/QueryProvider"
import { AnalyticsRuntime } from "@/shared/api/analytics-runtime"
import { APP_USER_AGENT_MARKER } from "@/shared/api/google-analytics"
import { ErrorReporterRuntime } from "@/shared/api/error-reporter"
import { PwaRuntime } from "@/shared/ui/pwa-runtime"
import { AppBottomNavProvider } from "@/shared/ui/app-bottom-nav-context"
import { AppBottomNav } from "@/app/ui/AppBottomNav"
import { RegionNameProvider } from "@/app/ui/RegionNameProvider"
import { getLocale } from "@/app/locale"
import { LocaleContext, useTranslation } from "@/shared/lib/locale-context"
import { PRODUCTION_HOST } from "@/shared/lib/production-host"

// Microsoft Clarity 사용자 행동 분석 스니펫 — 운영 주소에서만 녹화한다 (dev·미리보기·로컬 세션이 섞이지 않게)
const CLARITY_SNIPPET = `(function(c,l,a,r,i,t,y){
    if(c.location.hostname!=="${PRODUCTION_HOST}")return;
    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "xl5xvglqsb");`

// 앱 안에서는 상단 안전 여백을 끈다(styles.css) — 첫 화면부터 적용되도록 그리기 전에 표시한다
const IN_APP_SNIPPET = `if(navigator.userAgent.includes("${APP_USER_AGENT_MARKER}"))document.documentElement.dataset.inApp=""`

export const Route = createRootRoute({
  loader: () => getLocale(),
  head: ({ loaderData }) => {
    const description =
      loaderData === "en"
        ? "Create a travel group with friends and fill your shared map with memories."
        : "친구들과 팟을 만들어 여행 기록으로 우리만의 지도를 채워보세요. 함께 만드는 여행 지도, Pinnned."
    return {
      meta: [
        { charSet: "utf-8" },
        {
          name: "google-site-verification",
          content: "kJI4AB8_CY9womKjgUYYOAsyrFh-KpYbV7HD8xShLBI",
        },
        {
          name: "naver-site-verification",
          content: "e7bd974cd6749cd7e68a89bc5d2d86831dee4d39",
        },
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
        },
        { title: "Pinnned" },
        // 앱 화면은 기본 색인 제외. 공개 페이지는 각 라우트의 head에서 명시적으로 허용한다.
        { name: "robots", content: "noindex, follow" },
        {
          name: "description",
          content: description,
        },
        // 카카오톡 등 링크 공유 미리보기용 OG 태그 — og:image는 절대 URL 필수
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Pinnned" },
        {
          property: "og:locale",
          content: loaderData === "en" ? "en_US" : "ko_KR",
        },
        { property: "og:title", content: "Pinnned" },
        {
          property: "og:description",
          content: description,
        },
        {
          property: "og:image",
          content: "https://www.pinnned.co.kr/og-image.jpg",
        },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:url", content: "https://www.pinnned.co.kr/" },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "theme-color",
          content: "#76bdf3",
        },
        {
          name: "apple-mobile-web-app-capable",
          content: "yes",
        },
        {
          name: "apple-mobile-web-app-status-bar-style",
          content: "default",
        },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "manifest", href: "/manifest.json" },
        // iOS는 apple-touch-icon으로 SVG를 받지 않는다 — 180×180 PNG로 지정
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
      ],
      scripts: [{ children: IN_APP_SNIPPET }, { children: CLARITY_SNIPPET }],
    }
  },
  notFoundComponent: NotFoundPage,
  shellComponent: RootDocument,
})

function NotFoundPage() {
  const t = useTranslation()
  return (
    <main className="container mx-auto p-4 pt-16">
      <h1>404</h1>
      <p>
        {t(
          "요청한 페이지를 찾을 수 없어요.",
          "The requested page could not be found."
        )}
      </p>
    </main>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const locale = Route.useLoaderData()
  return (
    // data-in-app은 하이드레이션 전에 붙으므로 서버 HTML과 다를 수 있다
    <html lang={locale} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PwaRuntime />
        <AnalyticsRuntime />
        <ErrorReporterRuntime />
        <LocaleContext.Provider value={locale}>
          <QueryProvider>
            <RegionNameProvider>
              <AppBottomNavProvider>
                <DesktopGuide bottomNav={<AppBottomNav />}>
                  <OverlayProvider>{children}</OverlayProvider>
                </DesktopGuide>
              </AppBottomNavProvider>
            </RegionNameProvider>
          </QueryProvider>
        </LocaleContext.Provider>
        <TanStackDevtools
          config={{ position: "bottom-right" }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
