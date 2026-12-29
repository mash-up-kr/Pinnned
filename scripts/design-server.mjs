// 디자인 편집기 서버가 하는 일: 비밀번호 확인, 쓰는 화면 찾기, PR 미리보기.
// 읽고 계산만 하며 코드나 GitHub를 바꾸지 않는다.
import { createHash, timingSafeEqual } from "node:crypto"

import { previewPr, screensFor } from "./design-pr.mjs"

const MAX_BODY = 1024 * 1024

const hash = (text) => createHash("sha256").update(text).digest()

/** 아이디는 아무거나 되고 비밀번호만 본다 */
function isAllowed(request, password) {
  const [, sent = ""] =
    /^Basic (.+)$/i.exec(request.headers.get("authorization") ?? "") ?? []
  const text = Buffer.from(sent, "base64").toString("utf8")
  const given = text.slice(text.indexOf(":") + 1)
  return timingSafeEqual(hash(given), hash(password))
}

/**
 * 편집기 몫의 요청이면 답을, 앱 화면이면 null을 돌려준다.
 * @param {Request} request
 * @param {{ project: () => object, password: string | undefined, isOpen?: boolean }} options isOpen: 내 컴퓨터에서 띄운 개발 서버
 * @returns {Promise<Response | null>}
 */
export async function respond(request, { project, password, isOpen = false }) {
  if (!isOpen) {
    // 설정을 빠뜨렸을 때 아무나 들어오지 않게 닫아 둔다
    if (!password)
      return new Response("DESIGN_PASSWORD가 없어요.", { status: 503 })
    if (!isAllowed(request, password))
      return new Response("비밀번호가 필요해요.", {
        status: 401,
        headers: {
          "WWW-Authenticate": 'Basic realm="Pinnned Design", charset="UTF-8"',
          "Content-Type": "text/plain; charset=utf-8",
        },
      })
  }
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
