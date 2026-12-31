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
const ask = (path, init) =>
  respond(new Request(`https://design.test${path}`, init), project)

it("앱 화면은 건드리지 않고 넘긴다", async () => {
  expect(await ask("/design")).toBeNull()
})

it("쓰는 화면을 답하고, 잘못된 요청은 까닭과 함께 거절한다", async () => {
  const found = await ask("/api/design/screens?path=shared/ui/a.tsx")
  expect((await found.json()).map((s) => s.name)).toEqual(["회원가입"])
  const post = (body) =>
    ask("/api/design/pr", { method: "POST", body }).then((r) => r.status)
  expect(await post("{")).toBe(400)
  expect(await post(" ".repeat(1024 * 1024 + 1))).toBe(413)
  expect((await ask("/api/design/x")).status).toBe(404)
})

const answer = async (path, init, env) => {
  const res = await respond(
    new Request(`https://design.test${path}`, init),
    project,
    env
  )
  return [res.status, await res.json()]
}

it("토큰과 비밀번호가 모두 있어야 올릴 수 있다고 답한다", async () => {
  const ready = (env) => answer("/api/design/ready", {}, env)
  expect(await ready({})).toEqual([200, { ready: false }])
  expect(await ready({ DESIGN_GITHUB_TOKEN: "t" })).toEqual([
    200,
    { ready: false },
  ])
  expect(
    await ready({ DESIGN_GITHUB_TOKEN: "t", DESIGN_PASSWORD: "p" })
  ).toEqual([200, { ready: true }])
})

it("비밀번호가 틀리거나 준비가 안 됐으면 올리지 않는다", async () => {
  const submit = (password, env) =>
    answer(
      "/api/design/submit",
      { method: "POST", body: JSON.stringify({ password }) },
      env
    )
  const env = { DESIGN_GITHUB_TOKEN: "t", DESIGN_PASSWORD: "p" }
  expect((await submit("x", env))[0]).toBe(401)
  expect((await submit(undefined, env))[0]).toBe(401)
  expect((await submit("p", {}))[0]).toBe(503)
})
