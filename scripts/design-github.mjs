// 디자인 편집기에서 고친 것을 GitHub PR로 올리고, 그 PR의 검사 상태를 읽는다.
// design/* 브랜치와 그 PR만 만들고 고친다. 병합은 하지 않는다.
import { lf, previewPr } from "./design-pr.mjs"

const REPO = "mash-up-kr/Pinnned"
const BASE = "dev"
const BRANCH = /^design\/[\w-]+$/
const REVIEWER = "2YH02"
const ASSIGNEE = "inhachoi"

/** @param {{ token: string, api?: string, fetch?: typeof fetch }} options api: 시험할 때 쓰는 가짜 주소 */
export function githubOf({
  token,
  api = "https://api.github.com",
  fetch: send = fetch,
}) {
  return async (method, path, body) => {
    const res = await send(`${api}/repos/${REPO}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "pinnned-design",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    }).catch((e) => {
      console.error(`[design] ${method} ${path}`, e)
      return null
    })
    const data = await res?.json().catch(() => null)
    if (res?.ok && (data || res.status === 204)) return data
    if (res)
      console.error(`[design] ${method} ${path} ${res.status}`, data?.message)
    throw new Error(
      res?.status === 401 || res?.status === 403
        ? "GitHub에 올릴 권한이 없어요. FE에게 알려 주세요."
        : "GitHub가 답하지 않아요. 잠시 뒤 다시 해 주세요."
    )
  }
}

/** 고칠 파일은 배포할 때 담아 둔 것이 아니라 지금 dev에서 읽는다 */
async function projectAt(sha, project, { edits, vars }, github) {
  const read = async (path) => {
    const { content } = await github("GET", `/contents/${path}?ref=${sha}`)
    return lf(Buffer.from(content, "base64").toString("utf8"))
  }
  const paths = [...new Set(edits.map((e) => e.path))]
  // 요청에 담긴 경로를 그대로 믿지 않는다
  const unknown = paths.find((p) => !Object.hasOwn(project.sources, p))
  if (unknown) throw new Error(`없는 파일: ${unknown}`)
  const [css, ...codes] = await Promise.all([
    Object.keys(vars).length > 0 ? read("src/app/styles.css") : project.css,
    ...paths.map((path) => read(`src/${path}`)),
  ])
  return {
    ...project,
    css,
    sources: {
      ...project.sources,
      ...Object.fromEntries(paths.map((path, i) => [path, codes[i]])),
    },
  }
}

/** 이어서 고칠 PR. 병합했거나 닫았으면 없다 */
async function openPr(pr, github) {
  if (!pr) return null
  const found = await github("GET", `/pulls/${Number(pr.number)}`)
  const { ref, sha, repo } = found.head
  if (found.state !== "open" || !BRANCH.test(ref) || repo?.full_name !== REPO)
    return null
  if (sha !== pr.sha)
    throw new Error("올린 PR을 FE가 이어서 고치고 있어요. FE에게 말해 주세요.")
  return found
}

/** 고친 것을 PR로 올린다. 앞서 올린 PR이 열려 있으면 그 PR을 고친다 */
export async function submitPr(project, { pr, vars = {}, ...change }, github) {
  const { object } = await github("GET", `/git/ref/heads/${BASE}`)
  const [now, old] = await Promise.all([
    projectAt(object.sha, project, { ...change, vars }, github),
    openPr(pr, github),
  ])
  const made = await previewPr(now, { ...change, vars })
  if (made.files.every(({ diff }) => diff.length === 0))
    throw new Error("바뀐 내용이 없어요.")
  if (made.verdict === "blocked")
    throw new Error("여기서 고칠 수 있는 범위를 넘었어요.")

  const parent = await github("GET", `/git/commits/${object.sha}`)
  const tree = await github("POST", "/git/trees", {
    base_tree: parent.tree.sha,
    tree: made.files.map(({ path, after }) => ({
      path,
      mode: "100644",
      type: "blob",
      content: after,
    })),
  })
  const { sha } = await github("POST", "/git/commits", {
    message: made.title,
    tree: tree.sha,
    parents: [object.sha],
  })
  const text = { title: made.title, body: made.body }
  if (old) {
    await github("PATCH", `/git/refs/heads/${old.head.ref}`, {
      sha,
      force: true,
    })
    await github("PATCH", `/pulls/${old.number}`, text)
    return { number: old.number, url: old.html_url, sha }
  }

  const branch = `${made.branch}-${Date.now().toString(36)}`
  await github("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha })
  const created = await github("POST", "/pulls", {
    ...text,
    base: BASE,
    head: branch,
  }).catch(async (e) => {
    await github("DELETE", `/git/refs/heads/${branch}`).catch(() => null)
    throw e
  })
  // 못 붙여도 PR은 올라갔다
  await Promise.allSettled([
    github("POST", `/pulls/${created.number}/requested_reviewers`, {
      reviewers: [REVIEWER],
    }),
    github("POST", `/issues/${created.number}/assignees`, {
      assignees: [ASSIGNEE],
    }),
  ])
  return { number: created.number, url: created.html_url, sha }
}

const stateOf = (found) => {
  if (!found) return "waiting"
  if (found.status !== "completed")
    return found.status === "in_progress" ? "running" : "waiting"
  if (found.conclusion === "skipped") return "skipped"
  return ["success", "neutral"].includes(found.conclusion) ? "done" : "failed"
}

const rowOf = (name, found) => ({
  name,
  state: stateOf(found),
  startedAt: found?.started_at ?? null,
  finishedAt: found?.completed_at ?? null,
})

/**
 * GitHub의 검사를 디자이너가 볼 줄로 바꾼다.
 * @param checks PR의 검사 목록
 * @param steps CI(verify) 작업 안의 단계. 아직 없으면 undefined
 */
export function stepsOf(checks, steps = []) {
  const of = (name) => checks.find((c) => c.name === name)
  const verify = of("verify")
  const build = steps.find((s) => s.name === "Build")
  const code = rowOf("코드 검사", verify)
  // 빌드가 시작됐거나 끝났으면 그 앞의 검사는 통과했다
  if (["running", "done", "failed"].includes(stateOf(build)))
    Object.assign(code, { state: "done", finishedAt: build.started_at })
  const known = ["scope", "verify", "review"]
  return [
    ...(of("scope") ? [rowOf("고칠 수 있는 범위인지 확인", of("scope"))] : []),
    code,
    rowOf(
      "앱이 문제없이 만들어지는지 확인",
      build ?? (code.state === "failed" ? { ...SKIPPED } : undefined)
    ),
    rowOf("자동 리뷰", of("review")),
    ...checks
      .filter((c) => !known.includes(c.name) && c.conclusion !== "skipped")
      .map((c) => rowOf(c.name, c)),
  ]
}

const SKIPPED = { status: "completed", conclusion: "skipped" }

/** 올린 PR과 그 검사가 지금 어떤지 */
export async function statusOf(number, github) {
  const pull = await github("GET", `/pulls/${number}`)
  if (!BRANCH.test(pull.head.ref))
    throw new Error("편집기에서 올린 PR이 아니에요.")
  const { check_runs: checks } = await github(
    "GET",
    `/commits/${pull.head.sha}/check-runs?per_page=100`
  )
  const verify = checks.find((c) => c.name === "verify")
  const job = verify && (await github("GET", `/actions/jobs/${verify.id}`))
  return {
    state: pull.merged ? "merged" : pull.state,
    steps: stepsOf(checks, job?.steps),
  }
}
