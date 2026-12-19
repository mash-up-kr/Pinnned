#!/usr/bin/env node
// 노션 QA DB 조작 (CI·로컬 공용, 의존성 없음). env: NOTION_TOKEN, NOTION_QA_DB_ID
//   node scripts/qa-notion.mjs create-db --parent <pageId>            DB 생성, ID 출력
//   node scripts/qa-notion.mjs list --until <ISO>                      until 이전 Todo 행 전부 JSON 배열
//   node scripts/qa-notion.mjs burst                                   지금 트리아지가 필요한 급증 행 JSON 배열
//   node scripts/qa-notion.mjs history                                 Done 행을 원인별로 줄인 JSON 배열
//   node scripts/qa-notion.mjs update <pageId> --json '{"원인 요약":"...","FE 이슈":"<url>"}'
//   node scripts/qa-notion.mjs resolve --pr-body-file <path> [--pr-url <url>]   본문의 노션 링크 행을 Done으로 + 해결 내용 기록
import { readFileSync } from "node:fs"

import {
  buildListFilter,
  buildResolutionBlocks,
  createDbProperties,
  createNotionApi,
  extractNotionPageIds,
  findBurstRows,
  flattenPage,
  isOpenQaRow,
  parseResolutions,
  summarizeHistory,
  toNotionProperty,
} from "./qa-notion/lib.mjs"

const [command, ...rest] = process.argv.slice(2)
const flags = {}
const positional = []
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) flags[rest[i].slice(2)] = rest[++i]
  else positional.push(rest[i])
}

const token = process.env.NOTION_TOKEN
if (!token) fail("NOTION_TOKEN이 없다")
const api = createNotionApi(token)
const databaseId = () =>
  process.env.NOTION_QA_DB_ID || fail("NOTION_QA_DB_ID가 없다")

function fail(message) {
  console.error(message)
  process.exit(1)
}

async function queryAll(path, body) {
  const results = []
  let cursor
  do {
    const page = await api.call("POST", path, { ...body, start_cursor: cursor })
    results.push(...page.results)
    cursor = page.has_more ? page.next_cursor : undefined
  } while (cursor)
  return results
}

const richText = (rich) => (rich ?? []).map((r) => r.plain_text).join("")

/** 페이지 본문을 평문으로. 토글("개발자 참고") 안은 한 단계 내려가 읽는다. */
async function readBody(pageId) {
  const blocks = await api.call(
    "GET",
    `/blocks/${pageId}/children?page_size=100`
  )
  const lines = []
  for (const block of blocks.results) {
    const content = block[block.type]
    if (content?.rich_text) lines.push(richText(content.rich_text))
    if (block.type === "toggle" && block.has_children) {
      const inner = await api.call(
        "GET",
        `/blocks/${block.id}/children?page_size=100`
      )
      for (const child of inner.results) {
        const c = child[child.type]
        if (c?.rich_text) lines.push(richText(c.rich_text))
      }
    }
  }
  return lines.join("\n")
}

/** 진행 상태로 행을 최신순으로 읽는다 (본문 없이). */
async function queryByProgress(progress) {
  const pages = await queryAll(`/databases/${databaseId()}/query`, {
    filter: { property: "진행", select: { equals: progress } },
    sorts: [{ property: "마지막 발생", direction: "descending" }],
  })
  return pages.map((page) => flattenPage(page))
}

const commands = {
  async "create-db"() {
    const parent = flags.parent ?? fail("--parent <pageId>가 필요하다")
    const db = await api.call("POST", "/databases", {
      parent: { type: "page_id", page_id: parent },
      title: [{ type: "text", text: { content: "QA 이슈" } }],
      properties: createDbProperties(),
    })
    console.log(db.id.replaceAll("-", ""))
  },

  async list() {
    const until = flags.until ?? fail("--until <ISO>가 필요하다")
    const pages = await queryAll(`/databases/${databaseId()}/query`, {
      filter: buildListFilter(until),
      sorts: [{ property: "마지막 발생", direction: "descending" }],
    })
    const rows = []
    for (const page of pages)
      rows.push(flattenPage(page, await readBody(page.id)))
    console.log(JSON.stringify(rows, null, 2))
  },

  async burst() {
    const rows = findBurstRows(await queryByProgress("Todo"))
    console.log(
      JSON.stringify(
        rows.map(({ title, count, url }) => ({ title, count, url }))
      )
    )
  },

  async history() {
    const rows = summarizeHistory(await queryByProgress("Done"))
    console.log(JSON.stringify(rows, null, 2))
  },

  async update() {
    const pageId = positional[0] ?? fail("<pageId>가 필요하다")
    const values = JSON.parse(flags.json ?? fail("--json이 필요하다"))
    const properties = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [
        name,
        toNotionProperty(name, value),
      ])
    )
    await api.call("PATCH", `/pages/${pageId}`, { properties })
    console.log(`updated ${pageId}: ${Object.keys(values).join(", ")}`)
  },

  async resolve() {
    const file =
      flags["pr-body-file"] ?? fail("--pr-body-file <path>가 필요하다")
    const body = readFileSync(file, "utf8")
    const ids = extractNotionPageIds(body)
    if (ids.length === 0) return console.log("노션 링크 없음")
    const resolutions = parseResolutions(body)
    for (const id of ids) {
      try {
        // 라벨 없는 PR도 처리하므로, QA DB의 열린 행만 닫는다 (기획 문서 링크·이미 닫힌 행은 건너뜀)
        const page = await api.call("GET", `/pages/${id}`)
        if (!isOpenQaRow(page, databaseId())) {
          console.log(`건너뜀 ${id}: QA DB의 Todo 행이 아님`)
          continue
        }
        await api.call("PATCH", `/pages/${id}`, {
          properties: { 진행: toNotionProperty("진행", "Done") },
        })
        // 행 본문 끝에 무엇이 문제였고 어떻게 고쳤는지 남긴다 (묶음 밖 링크는 Done만)
        const resolution = resolutions.find((r) => r.pageIds.includes(id))
        if (resolution)
          await api.call("PATCH", `/blocks/${id}/children`, {
            children: buildResolutionBlocks(resolution, flags["pr-url"]),
          })
        console.log(`Done: ${id}`)
      } catch (error) {
        // 링크 하나가 DB 자체나 보관된 페이지여도 나머지 행은 계속 처리한다
        console.error(`건너뜀 ${id}: ${error.message}`)
      }
    }
  },
}

const run = commands[command]
if (!run)
  fail(
    `알 수 없는 명령: ${command}. create-db | list | burst | history | update | resolve`
  )
run().catch((error) => fail(error.message))
