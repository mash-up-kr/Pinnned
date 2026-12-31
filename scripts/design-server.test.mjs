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

it("토큰이 있어야 올릴 수 있다", async () => {
  const env = { DESIGN_GITHUB_TOKEN: "t" }
  const ready = (given) => answer("/api/design/ready", {}, given)
  expect(await ready({})).toEqual([200, { ready: false }])
  expect(await ready(env)).toEqual([200, { ready: true }])
  const init = { method: "POST", body: "{}" }
  expect((await answer("/api/design/submit", init, {}))[0]).toBe(503)
})
