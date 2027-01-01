// @vitest-environment node
import { beforeEach, expect, it } from "vitest"

import { githubOf, stepsOf, submitPr } from "./design-github.mjs"

const PATH = "pages/signup/ui/SignupPage.tsx"
const CODE = `export const A = () => <p className="p-4" />\n`
const project = {
  sources: { [PATH]: CODE },
  css: "@theme {\n    --color-red-500: #ff0000;\n}\n",
  format: async (code) => code,
}
const at = CODE.indexOf('"p-4"')
const change = {
  edits: [{ path: PATH, at, from: "p-4", to: "p-6", label: "p" }],
  vars: {},
  items: [{ key: PATH, label: "p", changes: ["Padding 16 → 24"] }],
  summary: "p Padding 16 → 24",
  reason: "",
  figma: false,
  warnings: [],
}

let calls, answers
const send = async (url, { method = "GET", body } = {}) => {
  const path = url.replace(/^.*\/repos\/mash-up-kr\/Pinnned/, "")
  calls.push([method, path, body && JSON.parse(body)])
  const found = answers[`${method} ${path}`] ?? { status: 404, data: {} }
  return Response.json(found.data ?? {}, { status: found.status ?? 200 })
}
const github = () => githubOf({ token: "t", fetch: send })
const sent = (method, path) =>
  calls.find(([m, p]) => m === method && p.startsWith(path))?.[2]
const fileOf = (code) => ({
  data: { content: Buffer.from(code).toString("base64") },
})

beforeEach(() => {
  calls = []
  answers = {
    "GET /git/ref/heads/dev": { data: { object: { sha: "dev1" } } },
    [`GET /contents/src/${PATH}?ref=dev1`]: fileOf(CODE),
    "GET /git/commits/dev1": { data: { tree: { sha: "devtree" } } },
    "POST /git/trees": { data: { sha: "tree1" } },
    "POST /git/commits": { data: { sha: "new1" } },
    "POST /git/refs": {},
    "POST /pulls": {
      data: { number: 7, html_url: "https://github.com/x/7" },
    },
    "POST /pulls/7/requested_reviewers": {},
    "POST /issues/7/assignees": {},
  }
})

it("최신 dev에서 브랜치를 따고 고친 파일만 담아 PR을 만든다", async () => {
  expect(await submitPr(project, change, github())).toEqual({
    number: 7,
    url: "https://github.com/x/7",
    sha: "new1",
  })
  expect(sent("POST", "/git/trees")).toEqual({
    base_tree: "devtree",
    tree: [
      {
        path: `src/${PATH}`,
        mode: "100644",
        type: "blob",
        content: CODE.replace("p-4", "p-6"),
      },
    ],
  })
  expect(sent("POST", "/git/commits")).toMatchObject({
    message: "style: p Padding 16 → 24",
    parents: ["dev1"],
  })
  const { ref } = sent("POST", "/git/refs")
  expect(ref).toMatch(/^refs\/heads\/design\/\d{8}-signup-/)
  expect(sent("POST", "/pulls")).toMatchObject({
    base: "dev",
    head: ref.replace("refs/heads/", ""),
    title: "style: p Padding 16 → 24",
  })
})

it("dev에서 그 줄이 바뀌었으면 덮어쓰지 않는다", async () => {
  answers[`GET /contents/src/${PATH}?ref=dev1`] = fileOf(`// 새 줄\n${CODE}`)
  await expect(submitPr(project, change, github())).rejects.toThrow(
    "그 사이 코드가 바뀌었어요"
  )
  expect(calls.every(([method]) => method === "GET")).toBe(true)
})

it("범위를 넘는 수정과 빈 수정은 올리지 않는다", async () => {
  const css = "shared/lib/a.ts"
  answers[`GET /contents/src/${css}?ref=dev1`] = fileOf(`const a = "p-4"\n`)
  await expect(
    submitPr(
      { ...project, sources: { [css]: `const a = "p-4"\n` } },
      {
        ...change,
        items: [],
        edits: [{ ...change.edits[0], path: css, at: 10 }],
      },
      github()
    )
  ).rejects.toThrow("고칠 수 있는 범위")
  await expect(
    submitPr(project, { ...change, edits: [], items: [] }, github())
  ).rejects.toThrow("바뀐 내용이 없어요")
})

it("PR을 못 만들면 만든 브랜치를 지운다", async () => {
  answers["POST /pulls"] = { status: 422, data: { message: "x" } }
  await expect(submitPr(project, change, github())).rejects.toThrow()
  const ref = sent("POST", "/git/refs").ref.replace("refs/", "")
  expect(calls.at(-1).slice(0, 2)).toEqual(["DELETE", `/git/refs/${ref}`])
})

const open = {
  state: "open",
  number: 7,
  html_url: "https://github.com/x/7",
  head: {
    ref: "design/20270101-signup-1",
    sha: "old1",
    repo: { full_name: "mash-up-kr/Pinnned" },
  },
}

it("연결이 끊기거나 답을 읽지 못하면 디자이너가 알 수 있는 말로 알린다", async () => {
  const broken = [
    () => Promise.reject(new TypeError("fetch failed")),
    () => Promise.resolve(new Response("<html>", { status: 200 })),
  ]
  for (const fetch of broken)
    await expect(
      submitPr(project, change, githubOf({ token: "t", fetch }))
    ).rejects.toThrow("GitHub가 답하지 않아요")
})

it("올린 PR이 열려 있으면 새로 만들지 않고 그 PR을 고친다", async () => {
  answers["GET /pulls/7"] = { data: open }
  answers["PATCH /git/refs/heads/design/20270101-signup-1"] = {}
  answers["PATCH /pulls/7"] = { data: open }
  const pr = { number: 7, sha: "old1" }
  expect(await submitPr(project, { ...change, pr }, github())).toEqual({
    number: 7,
    url: "https://github.com/x/7",
    sha: "new1",
  })
  expect(sent("PATCH", "/git/refs")).toEqual({ sha: "new1", force: true })
  expect(sent("POST", "/pulls")).toBeUndefined()
})

it("FE가 이어서 고친 PR은 덮어쓰지 않고, 닫힌 PR이면 새로 만든다", async () => {
  const pr = { number: 7, sha: "old1" }
  answers["GET /pulls/7"] = {
    data: { ...open, head: { ...open.head, sha: "fe1" } },
  }
  await expect(submitPr(project, { ...change, pr }, github())).rejects.toThrow(
    "FE가 이어서 고치고"
  )
  answers["GET /pulls/7"] = { data: { ...open, state: "closed" } }
  await submitPr(project, { ...change, pr }, github())
  expect(sent("POST", "/pulls")).toBeDefined()
})

const check = (name, status, conclusion = null) => ({
  id: 1,
  name,
  status,
  conclusion,
  started_at: "2027-01-01T00:00:00Z",
  completed_at: conclusion && "2027-01-01T00:01:00Z",
})
const step = (name, status, conclusion = null) => ({
  name,
  status,
  conclusion,
  started_at: "2027-01-01T00:00:10Z",
  completed_at: conclusion && "2027-01-01T00:00:30Z",
})
const states = (...args) =>
  Object.fromEntries(stepsOf(...args).map((s) => [s.name, s.state]))

it("검사가 아직 안 생겼으면 기다리는 중이다", () => {
  expect(states([], undefined)).toEqual({
    "코드 검사": "waiting",
    "앱이 문제없이 만들어지는지 확인": "waiting",
    "자동 리뷰": "waiting",
  })
})

it("한 작업 안의 코드 검사와 빌드를 나눠 보여준다", () => {
  const running = [check("verify", "in_progress")]
  const names = (steps) => Object.values(states(running, steps)).slice(0, 2)
  expect(
    names([step("Lint", "in_progress"), step("Build", "pending")])
  ).toEqual(["running", "waiting"])
  expect(
    names([step("Test", "completed", "success"), step("Build", "in_progress")])
  ).toEqual(["done", "running"])
})

it("앞에서 실패하면 빌드는 하지 않은 것으로 보여준다", () => {
  expect(
    Object.values(
      states(
        [check("verify", "completed", "failure")],
        [
          step("Lint", "completed", "failure"),
          step("Build", "completed", "skipped"),
        ]
      )
    ).slice(0, 2)
  ).toEqual(["failed", "skipped"])
})

it("범위 확인과 처음 보는 검사도 보여주고, 건너뛴 검사는 뺀다", () => {
  expect(
    states(
      [
        check("scope", "completed", "success"),
        check("deploy", "completed", "skipped"),
        check("new-check", "completed", "failure"),
        check("review", "completed", "success"),
      ],
      undefined
    )
  ).toMatchObject({
    "고칠 수 있는 범위인지 확인": "done",
    "자동 리뷰": "done",
    "new-check": "failed",
  })
})
