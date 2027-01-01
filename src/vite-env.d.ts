/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** vite.config.ts의 define으로 주입 — 커밋 SHA 앞 7자, 로컬은 "dev" */
  readonly VITE_APP_VERSION: string
}

/** scripts/design-source.mjs가 `vite --mode design`에서 만든다 */
declare module "virtual:design-server" {
  export const respond: (request: Request) => Promise<Response | null>
}
