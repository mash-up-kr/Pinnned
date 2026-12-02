export const PRODUCTION_HOST = "www.pinnned.co.kr"

/** 운영 배포(main → www)에서만 true. dev 브랜치·Vercel 미리보기·로컬 기록이 운영 지표·QA DB에 섞이지 않게 한다. */
export function isProductionHost(): boolean {
  return (
    import.meta.env.PROD &&
    typeof location !== "undefined" &&
    location.hostname === PRODUCTION_HOST
  )
}
