import { defineConfig, loadEnv } from "vite"
import { devtools } from "@tanstack/devtools-vite"
import { nitro } from "nitro/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import viteTsConfigPaths from "vite-tsconfig-paths"
import tailwindcss from "@tailwindcss/vite"
import { designSource } from "./scripts/design-source.mjs"

// vitest에서 tanstackStart가 React를 이중 로드해 컴포넌트 테스트가 깨진다(useEffect of null). 테스트는 라우터·서버 번들이 필요 없다.
const isVitest = Boolean(process.env.VITEST)

const config = defineConfig(({ mode }) => {
  // 프록시 대상 백엔드 — 운영은 미설정(폴백), 개발 배포(dev)는 Vercel Preview env로 dev 서버를 넣는다.
  // shared/api/client.ts의 API_BASE_URL(OAuth 시작 주소)과 같은 값·폴백을 쓴다.
  const apiBaseUrl =
    loadEnv(mode, process.cwd(), "VITE_").VITE_API_BASE_URL ||
    "https://pinnnned.duckdns.org"

  return {
    server: {
      // 개발 서버에서 /graphql을 사내 서버로 프록시 — 브라우저 CORS 없이 실서버 연동
      proxy: {
        "/graphql": {
          target: apiBaseUrl,
          changeOrigin: true,
        },
        // 카카오 로그인 REST API (/api/auth/*) — same-origin 상대경로 호출용
        "/api": {
          target: apiBaseUrl,
          changeOrigin: true,
        },
      },
    },
    // 테스트는 항상 목 모드 — 로컬 .env의 VITE_USE_MOCK에 결과가 흔들리면 안 된다
    test: {
      env: { VITE_USE_MOCK: "true" },
    },
    // 운영 에러 스택을 /report-error 서버 라우트가 원본 소스 위치로 복원하기 위해 .map을 함께 배포한다.
    // hidden: 번들에 sourceMappingURL 주석을 남기지 않아 브라우저 devtools가 자동 로드하지 않는다.
    build: { sourcemap: "hidden" },
    define: {
      // 에러 리포트에 실리는 앱 버전 — CI(deploy.yml)에서는 커밋 SHA, 로컬은 "dev"
      "import.meta.env.VITE_APP_VERSION": JSON.stringify(
        (process.env.GITHUB_SHA ?? "dev").slice(0, 7)
      ),
    },
    plugins: [
      ...(mode === "design" ? [designSource()] : []),
      devtools(),
      viteTsConfigPaths({
        projects: ["./tsconfig.json"],
      }),
      tailwindcss(),
      ...(isVitest
        ? []
        : [
            tanstackStart({
              router: {
                entry: "./app/router.tsx",
                routesDirectory: "./app/routes",
                generatedRouteTree: "./routeTree.gen.ts",
              },
              // SSR 예외를 에러 리포트로 남기기 위해 서버 엔트리를 직접 둔다 (src/app/server.ts)
              server: {
                entry:
                  mode === "design"
                    ? "./app/design-server.ts"
                    : "./app/server.ts",
              },
            }),
            // Vercel 배포용 서버 번들 변환 — 없으면 SSR 함수가 생성되지 않아 404 (Vercel 공식 TanStack Start 가이드)
            nitro(
              mode === "design"
                ? // 목 데이터만 쓰므로 백엔드로 가는 길을 두지 않는다.
                  // typescript는 ESM으로 합치면 깨져서 패키지 그대로 둔다
                  { traceDeps: ["typescript"] }
                : {
                    // prod에서 백엔드 직접 fetch는 CORS에 막힘 — 서버사이드 프록시로 same-origin 유지
                    routeRules: {
                      "/graphql": { proxy: `${apiBaseUrl}/graphql` },
                      "/api/**": { proxy: `${apiBaseUrl}/api/**` },
                    },
                  }
            ),
          ]),
      viteReact(),
    ],
  }
})

export default config
