// 노션 QA DB용 공용 함수 (CI 스크립트 전용, 의존성 없음).
// 속성 이름은 src/shared/server/qa-notion.ts의 QA_PROPS와 같아야 한다.

export const NOTION_API = "https://api.notion.com/v1"
export const NOTION_VERSION = "2022-06-28"
const RICH_TEXT_LIMIT = 2000

/** 표 맨 왼쪽 뱃지. 둘뿐 — 보류·노이즈·재발 같은 세부 사정은 원인 요약에 적는다 */
export const PROGRESS_OPTIONS = [
  { name: "Todo", color: "red" },
  { name: "Done", color: "green" },
]

const SELECT_PROPS = {
  진행: PROGRESS_OPTIONS.map((o) => o.name),
  심각도: ["치명", "높음", "보통", "낮음"],
  // src/shared/server/row-content.ts의 KIND_LABELS와 같아야 한다
  종류: [
    "동작 오류",
    "비동기 오류",
    "화면 표시 오류",
    "페이지 로드 실패",
    "서버 요청 실패",
    "기타",
  ],
}
const URL_PROPS = new Set(["FE 이슈", "BE 이슈", "PR"])
const TEXT_PROPS = ["화면", "현상", "환경", "원인 요약", "지문"]

/** 표에 보이는 8개 + 행을 열면 보이는 것 + 숨김(마지막 발생·지문). `create-db`가 이걸로 DB를 만든다. */
export function createDbProperties() {
  const props = { 제목: { title: {} } }
  for (const [name, options] of Object.entries(SELECT_PROPS))
    props[name] = { select: { options: options.map((o) => ({ name: o })) } }
  props["진행"] = { select: { options: PROGRESS_OPTIONS } }
  for (const name of TEXT_PROPS) props[name] = { rich_text: {} }
  for (const name of URL_PROPS) props[name] = { url: {} }
  props["발생 횟수"] = { number: {} }
  props["스크린샷"] = { files: {} }
  props["발생일"] = { date: {} }
  props["마지막 발생"] = { date: {} }
  return props
}

/** `update --json`의 값을 속성 타입에 맞게 감싼다. */
export function toNotionProperty(name, value) {
  if (name in SELECT_PROPS) return { select: { name: value } }
  if (URL_PROPS.has(name)) return { url: value }
  return {
    rich_text: [{ text: { content: String(value).slice(0, RICH_TEXT_LIMIT) } }],
  }
}

/**
 * 주간 대상: until(배타) 이전의 Todo 행 전부. 이번 주 행뿐 아니라 지난 보류·BE 대기·수동 제보 행도 매주 다시 봐야
 * PR 머지·이슈 종료·재발 없음을 확인해 닫을 수 있다 — 사람이 Done을 누르지 않게. 날짜 없는 수동 제보도 포함.
 */
export function buildListFilter(until) {
  return {
    and: [
      { property: "진행", select: { equals: "Todo" } },
      {
        or: [
          { property: "마지막 발생", date: { before: until } },
          { property: "마지막 발생", date: { is_empty: true } },
        ],
      },
    ],
  }
}

/** 이 페이지가 QA DB의 아직 열린(Todo) 행인가. 하이픈 유무가 섞인 DB ID를 맞춰 비교한다. */
export function isOpenQaRow(page, databaseId) {
  const parent = page.parent?.database_id?.replaceAll("-", "")
  return (
    parent === databaseId.replaceAll("-", "") &&
    page.properties?.["진행"]?.select?.name !== "Done"
  )
}

/** PR 본문에서 노션 링크 안의 페이지 ID만 뽑는다 (커밋 SHA 같은 32자리 hex는 제외). 하이픈 UUID도 정규화. */
export function extractNotionPageIds(text) {
  const pattern =
    /notion\.(?:so|com)\/[^\s)"'<>]*?([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?![0-9a-f])/gi
  const ids = new Set()
  for (const match of text.matchAll(pattern))
    ids.add(match[1].replaceAll("-", "").toLowerCase())
  return [...ids]
}

/**
 * 트리아지 PR 본문의 "### <원인 한 줄>" 묶음마다 원인·수정·검증 줄과 그 묶음의 노션 행을 뽑는다.
 * 노션 링크가 없는 묶음은 버린다.
 */
export function parseResolutions(prBody) {
  return prBody
    .split(/^### /m)
    .slice(1)
    .map((section) => {
      const [heading, ...rest] = section.split("\n")
      const body = rest.join("\n").split(/^## /m)[0]
      const line = (label) =>
        body.match(new RegExp(`^- ${label}:[ \\t]*(.+)$`, "m"))?.[1].trim() ??
        ""
      return {
        title: heading.trim(),
        cause: line("원인"),
        fix: line("수정"),
        verify: line("검증"),
        pageIds: extractNotionPageIds(body),
      }
    })
    .filter((resolution) => resolution.pageIds.length > 0)
}

/** 해결된 행 본문 끝에 붙일 블록: 문제가 뭐였고 어떻게 고쳤는지. 빈 항목은 뺀다. */
export function buildResolutionBlocks(resolution, prUrl) {
  const block = (type, content) => ({
    object: "block",
    type,
    [type]: {
      rich_text: [
        { type: "text", text: { content: content.slice(0, RICH_TEXT_LIMIT) } },
      ],
    },
  })
  const items = [
    ["문제", [resolution.title, resolution.cause].filter(Boolean).join(" — ")],
    ["해결", resolution.fix],
    ["검증", resolution.verify],
    ["PR", prUrl ?? ""],
  ]
  return [
    block("heading_3", "해결 내용"),
    ...items
      .filter(([, value]) => value)
      .map(([label, value]) =>
        block("bulleted_list_item", `${label}: ${value}`)
      ),
  ]
}

const plain = (rich) => (rich ?? []).map((r) => r.plain_text ?? "").join("")

/** 노션 페이지 객체 → 주간 분석이 읽기 쉬운 평면 객체 */
export function flattenPage(page, bodyText = "") {
  const p = page.properties
  const text = (name) => plain(p[name]?.rich_text)
  const select = (name) => p[name]?.select?.name ?? ""
  const date = (name) => p[name]?.date?.start ?? ""
  const fingerprint = text("지문")
  return {
    pageId: page.id.replaceAll("-", ""),
    url: page.url,
    title: plain(p["제목"]?.title),
    progress: select("진행"),
    severity: select("심각도"),
    kind: select("종류"),
    screen: text("화면"),
    symptom: text("현상"),
    count: p["발생 횟수"]?.number ?? 0,
    firstSeen: date("발생일"),
    lastSeen: date("마지막 발생"),
    environment: text("환경"),
    causeSummary: text("원인 요약"),
    feIssue: p["FE 이슈"]?.url ?? "",
    beIssue: p["BE 이슈"]?.url ?? "",
    pr: p["PR"]?.url ?? "",
    fingerprint,
    // 수동 제보 행은 코드가 만든 게 아니라 지문이 없다
    manual: fingerprint === "",
    // 본문 전체 텍스트: 재현 절차·기대 결과·개발자 참고(스택·API·원본 로그)
    bodyText,
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 노션 API 호출. 3rps 한도 보호로 호출 사이 350ms, 429는 Retry-After 뒤 1회 재시도. */
export function createNotionApi(token, fetchImpl = fetch) {
  let last = 0
  async function call(method, path, body) {
    const wait = 350 - (Date.now() - last)
    if (wait > 0) await sleep(wait)
    for (let attempt = 0; attempt < 2; attempt++) {
      last = Date.now()
      const res = await fetchImpl(`${NOTION_API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Notion-Version": NOTION_VERSION,
          "Content-Type": "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      if (res.status === 429 && attempt === 0) {
        await sleep(Number(res.headers.get("retry-after") ?? 1) * 1000)
        continue
      }
      if (!res.ok)
        throw new Error(
          `Notion ${method} ${path} → ${res.status} ${await res.text()}`
        )
      return res.json()
    }
    throw new Error(`Notion ${method} ${path} → 429 (재시도 실패)`)
  }
  return { call }
}
