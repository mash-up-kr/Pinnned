// 디자인 편집기 서버가 하는 일: 쓰는 화면 찾기, PR 미리보기.
// 읽고 계산만 하며 코드나 GitHub를 바꾸지 않는다.
import { previewPr, screensFor } from "./design-pr.mjs"

const MAX_BODY = 1024 * 1024

/**
 * 편집기 몫의 요청이면 답을, 앱 화면이면 null을 돌려준다.
 * @param {Request} request
 * @param {() => object} project
 * @returns {Promise<Response | null>}
 */
export async function respond(request, project) {
  const url = new URL(request.url)
  if (!url.pathname.startsWith("/__design/")) return null
  const reply = (status, data) => Response.json(data, { status })
  try {
    if (url.pathname === "/__design/screens")
      return reply(
        200,
        screensFor(project(), Object.fromEntries(url.searchParams))
      )
    if (url.pathname !== "/__design/pr" || request.method !== "POST")
      return reply(404, { message: "없는 주소" })
    const body = await request.text()
    if (body.length > MAX_BODY)
      return reply(413, { message: "한 번에 올리기에는 변경이 너무 많아요." })
    return reply(200, await previewPr(project(), JSON.parse(body)))
  } catch (e) {
    return reply(400, { message: e instanceof Error ? e.message : String(e) })
  }
}
