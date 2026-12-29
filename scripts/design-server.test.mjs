// @vitest-environment node
import { expect, it } from "vitest"

import { respond } from "./design-server.mjs"

const project = () => ({
  sources: {
    "shared/ui/a.tsx": "",
    "app/routes/signup.tsx": `import { A } from "@/shared/ui/a"`,
  },
  css: "",
  format: async (code) => code,
})
const ask = (path, { login, ...init } = {}, options = {}) =>
  respond(
    new Request(`https://design.test${path}`, {
      ...init,
      headers: login && {
        authorization: `Basic ${Buffer.from(login).toString("base64")}`,
      },
    }),
    { project, password: "비밀:번호", ...options }
  )

it("비밀번호가 맞아야 앱 화면으로 넘긴다", async () => {
  expect((await ask("/design")).status).toBe(401)
  expect((await ask("/my-page", { login: "a:틀림" })).status).toBe(401)
  expect((await ask("/__design/screens?path=a")).status).toBe(401)
  expect(await ask("/design", { login: "누구나:비밀:번호" })).toBeNull()
})

it("비밀번호를 정하지 않은 배포는 닫혀 있고, 개발 서버는 열려 있다", async () => {
  const login = "a:"
  expect((await ask("/design", { login }, { password: "" })).status).toBe(503)
  expect(
    await ask("/design", {}, { password: undefined, isOpen: true })
  ).toBeNull()
})

it("쓰는 화면을 답하고, 잘못된 요청은 까닭과 함께 거절한다", async () => {
  const login = "a:비밀:번호"
  const found = await ask("/__design/screens?path=shared/ui/a.tsx", { login })
  expect((await found.json()).map((s) => s.name)).toEqual(["회원가입"])
  const post = (body) =>
    ask("/__design/pr", { login, method: "POST", body }).then((r) => r.status)
  expect(await post("{")).toBe(400)
  expect(await post(" ".repeat(1024 * 1024 + 1))).toBe(413)
  expect((await ask("/__design/x", { login })).status).toBe(404)
})
