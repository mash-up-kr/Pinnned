// 디자인 편집기 서버가 하는 일: 쓰는 화면 찾기, 올려도 되는지 검사, PR 올리기, 올린 PR의 상태 읽기.
// 편집기는 누구나 열 수 있으므로 GitHub를 바꾸는 올리기만 팀 비밀번호를 확인한다.
import { createHash, timingSafeEqual } from "node:crypto"

import { githubOf, statusOf, submitPr } from "./design-github.mjs"
import { previewPr, screensFor } from "./design-pr.mjs"

const MAX_BODY = 1024 * 1024

const hash = (text) => createHash("sha256").update(String(text)).digest()

/** 여러 사람이 함께 봐도 GitHub에 덜 묻도록 잠깐 들고 있는다 */
const FRESH = 3000
const statuses = new Map()

/**
 * 편집기 몫의 요청이면 답을, 앱 화면이면 null을 돌려준다.
 * @param {Request} request
 * @param {() => object} project
 * @param {Partial<Record<string, string>>} env
 * @returns {Promise<Response | null>}
 */
export async function respond(request, project, env = process.env) {
  const url = new URL(request.url)
  // 앱의 서비스 워커(public/sw.js)는 /api/ 밖의 답을 저장해 두고 계속 돌려준다
  if (!url.pathname.startsWith("/api/design/")) return null
  const reply = (status, data) => Response.json(data, { status })
  const { DESIGN_GITHUB_TOKEN: token, DESIGN_PASSWORD: password } = env
  const isReady = Boolean(token && password)
  const github = githubOf({ token, api: env.DESIGN_GITHUB_API })
  try {
    if (url.pathname === "/api/design/ready")
      return reply(200, { ready: isReady })
    if (url.pathname === "/api/design/status") {
      const number = Number(url.searchParams.get("pr"))
      if (!isReady || !Number.isInteger(number) || number < 1)
        return reply(404, { message: "올린 PR을 찾지 못했어요." })
      const old = statuses.get(number)
      if (old && Date.now() - old.at < FRESH) return reply(200, old.data)
      const data = await statusOf(number, github)
      statuses.set(number, { at: Date.now(), data })
      return reply(200, data)
    }
    if (url.pathname === "/api/design/screens")
      return reply(
        200,
        screensFor(project(), Object.fromEntries(url.searchParams))
      )
    const isSubmit = url.pathname === "/api/design/submit"
    if (
      (url.pathname !== "/api/design/pr" && !isSubmit) ||
      request.method !== "POST"
    )
      return reply(404, { message: "없는 주소" })
    const body = await request.text()
    if (body.length > MAX_BODY)
      return reply(413, { message: "한 번에 올리기에는 변경이 너무 많아요." })
    const data = JSON.parse(body)
    if (!isSubmit) return reply(200, await previewPr(project(), data))
    if (!isReady) return reply(503, { message: "아직 올릴 수 없어요." })
    const { password: given = "", ...change } = data
    if (!timingSafeEqual(hash(given), hash(password))) {
      // 마구 넣어 보는 것을 늦춘다
      await new Promise((done) => setTimeout(done, 1000))
      return reply(401, { message: "비밀번호가 맞지 않아요." })
    }
    const pr = await submitPr(project(), change, github)
    statuses.delete(pr.number)
    return reply(200, pr)
  } catch (e) {
    return reply(400, { message: e instanceof Error ? e.message : String(e) })
  }
}
