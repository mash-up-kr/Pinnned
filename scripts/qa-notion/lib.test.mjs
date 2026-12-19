import { describe, expect, it } from "vitest"

import {
  buildListFilter,
  buildResolutionBlocks,
  createDbProperties,
  extractNotionPageIds,
  findBurstRows,
  flattenPage,
  isOpenQaRow,
  parseResolutions,
  summarizeHistory,
  toNotionProperty,
} from "./lib.mjs"

describe("findBurstRows", () => {
  const now = Date.parse("2026-12-10T09:00:00+09:00")
  const row = (over) => ({
    severity: "높음",
    count: 3,
    lastSeen: "2026-12-10T01:00:00.000+09:00",
    causeSummary: "",
    feIssue: "",
    beIssue: "",
    pr: "",
    ...over,
  })

  it("하루 안에 난 높음 3회·그 외 20회부터 급증으로 본다", () => {
    expect(findBurstRows([row()], now)).toHaveLength(1)
    expect(findBurstRows([row({ count: 2 })], now)).toHaveLength(0)
    expect(
      findBurstRows([row({ severity: "보통", count: 19 })], now)
    ).toHaveLength(0)
    expect(
      findBurstRows([row({ severity: "보통", count: 20 })], now)
    ).toHaveLength(1)
  })

  it("하루 넘게 잠잠하거나 날짜가 없으면 뺀다", () => {
    const old = row({ lastSeen: "2026-12-09T08:59:00.000+09:00" })
    expect(findBurstRows([old, row({ lastSeen: "" })], now)).toHaveLength(0)
  })

  it("이미 판정한 행은 빼서 매일 다시 돌지 않는다. 재발 행은 새로 본다", () => {
    const judged = [
      row({ causeSummary: "[보류] 단서 부족" }),
      row({ beIssue: "https://github.com/x/y/issues/1" }),
      row({ feIssue: "https://github.com/x/y/issues/2" }),
      row({ pr: "https://github.com/x/y/pull/3" }),
    ]
    expect(findBurstRows(judged, now)).toHaveLength(0)
    expect(
      findBurstRows([row({ causeSummary: "[재발] 이전 해결 행: x" })], now)
    ).toHaveLength(1)
  })
})

describe("summarizeHistory", () => {
  it("같은 원인으로 닫힌 행은 하나로 합치고 횟수를 더한다", () => {
    const row = (over) => ({
      title: "[지도] 업로드 실패 a.jpg",
      causeSummary: "본문을 못 읽음",
      count: 1,
      lastSeen: "2026-12-10",
      url: "https://n/1",
      feIssue: "",
      beIssue: "",
      pr: "",
      bodyText: "길다",
      ...over,
    })
    expect(
      summarizeHistory([
        row({ lastSeen: "2026-12-11" }),
        row({ title: "[지도] 업로드 실패 b.jpg", count: 4 }),
        row({ causeSummary: "", title: "원인 없음" }),
        row({ causeSummary: "[테스트] 예시" }),
      ])
    ).toEqual([
      {
        title: "[지도] 업로드 실패 a.jpg",
        cause: "본문을 못 읽음",
        rows: 2,
        count: 5,
        lastSeen: "2026-12-11",
        url: "https://n/1",
        links: [],
      },
      {
        title: "원인 없음",
        cause: "",
        rows: 1,
        count: 1,
        lastSeen: "2026-12-10",
        url: "https://n/1",
        links: [],
      },
    ])
  })
})

describe("extractNotionPageIds", () => {
  it("notion.so 링크 안의 32자리 ID만 뽑는다 (커밋 SHA 등은 제외)", () => {
    const text =
      "https://www.notion.so/QA-1a2b3c4d5e6f47a8b9c0d1e2f3a4b5c6 and sha 1a2b3c4d5e6f47a8b9c0d1e2f3a4b5c7"
    expect(extractNotionPageIds(text)).toEqual([
      "1a2b3c4d5e6f47a8b9c0d1e2f3a4b5c6",
    ])
  })

  it("하이픈 UUID 형식 링크도 32자리로 정규화한다", () => {
    expect(
      extractNotionPageIds(
        "see https://notion.so/1a2b3c4d-5e6f-47a8-b9c0-d1e2f3a4b5c6"
      )
    ).toEqual(["1a2b3c4d5e6f47a8b9c0d1e2f3a4b5c6"])
  })

  it("app.notion.com 링크와 중복을 처리한다", () => {
    const url = "https://app.notion.com/p/QA-413379ef2f0d80b6a699d280132815d0"
    expect(extractNotionPageIds(`${url}\n${url}`)).toEqual([
      "413379ef2f0d80b6a699d280132815d0",
    ])
  })
})

describe("toNotionProperty", () => {
  it("select 속성", () => {
    expect(toNotionProperty("진행", "Done")).toEqual({
      select: { name: "Done" },
    })
    expect(toNotionProperty("심각도", "높음")).toEqual({
      select: { name: "높음" },
    })
  })

  it("url 속성", () => {
    expect(toNotionProperty("PR", "https://x")).toEqual({ url: "https://x" })
    expect(toNotionProperty("FE 이슈", "https://y")).toEqual({
      url: "https://y",
    })
  })

  it("그 외는 rich_text", () => {
    expect(toNotionProperty("원인 요약", "텍스트")).toEqual({
      rich_text: [{ text: { content: "텍스트" } }],
    })
  })
})

describe("createDbProperties", () => {
  const props = createDbProperties()

  it("속성은 16개, 표에 보이는 8개가 전부 있다", () => {
    expect(Object.keys(props)).toHaveLength(16)
    for (const name of [
      "제목",
      "진행",
      "발생일",
      "심각도",
      "종류",
      "화면",
      "현상",
      "발생 횟수",
      "환경",
      "원인 요약",
      "FE 이슈",
      "BE 이슈",
      "PR",
      "스크린샷",
      "마지막 발생",
      "지문",
    ])
      expect(props, name).toHaveProperty(name)
  })

  it("없앤 속성은 다시 생기지 않는다", () => {
    for (const removed of [
      "상태",
      "출처",
      "판정",
      "오류 위치",
      "메모",
      "라우트",
      "첫 발생",
      "원인 그룹",
      "재현 방법",
      "기대 동작",
    ])
      expect(props).not.toHaveProperty(removed)
  })

  it("진행은 Todo(빨강)·Done(초록) 둘, 심각도 4개, 종류 라벨 포함", () => {
    expect(props["진행"].select.options).toEqual([
      { name: "Todo", color: "red" },
      { name: "Done", color: "green" },
    ])
    expect(props["심각도"].select.options.map((o) => o.name)).toEqual([
      "치명",
      "높음",
      "보통",
      "낮음",
    ])
    expect(props["종류"].select.options.map((o) => o.name)).toContain(
      "서버 요청 실패"
    )
  })

  it("타입: title / number / date / url / files", () => {
    expect(props["제목"]).toEqual({ title: {} })
    expect(props["발생 횟수"]).toEqual({ number: {} })
    expect(props["발생일"]).toEqual({ date: {} })
    expect(props["마지막 발생"]).toEqual({ date: {} })
    expect(props["PR"]).toEqual({ url: {} })
    expect(props["스크린샷"]).toEqual({ files: {} })
  })
})

describe("isOpenQaRow", () => {
  const row = (databaseId, progress) => ({
    parent: { type: "database_id", database_id: databaseId },
    properties: { 진행: { select: { name: progress } } },
  })
  const db = "414379ef2f0d816fa481cd85ed6d90bc"

  it("QA DB의 Todo 행만 참이다 (하이픈 섞인 ID도 같은 DB)", () => {
    expect(
      isOpenQaRow(row("414379ef-2f0d-816f-a481-cd85ed6d90bc", "Todo"), db)
    ).toBe(true)
    expect(isOpenQaRow(row(db, "Done"), db)).toBe(false)
    expect(
      isOpenQaRow(row("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "Todo"), db)
    ).toBe(false)
    expect(
      isOpenQaRow({ parent: { type: "page_id" }, properties: {} }, db)
    ).toBe(false)
  })
})

describe("buildListFilter", () => {
  it("until(배타) 이전 Todo 행 전부 — 지난 보류·BE 대기·날짜 없는 수동 제보까지 매주 다시 본다", () => {
    expect(buildListFilter("2026-11-10T00:00:00+09:00")).toEqual({
      and: [
        { property: "진행", select: { equals: "Todo" } },
        {
          or: [
            {
              property: "마지막 발생",
              date: { before: "2026-11-10T00:00:00+09:00" },
            },
            { property: "마지막 발생", date: { is_empty: true } },
          ],
        },
      ],
    })
  })
})

describe("flattenPage", () => {
  it("지문이 없으면 수동 제보로 본다", () => {
    const base = {
      id: "aaaa-bbbb",
      url: "https://notion.so/x",
      properties: {
        제목: { title: [{ plain_text: "[지도] 서버 요청 실패" }] },
        진행: { select: { name: "Todo" } },
        "발생 횟수": { number: 2 },
        지문: { rich_text: [] },
      },
    }
    expect(flattenPage(base, "본문")).toMatchObject({
      pageId: "aaaabbbb",
      title: "[지도] 서버 요청 실패",
      progress: "Todo",
      count: 2,
      manual: true,
      bodyText: "본문",
    })
    expect(
      flattenPage({
        ...base,
        properties: {
          ...base.properties,
          지문: { rich_text: [{ plain_text: "ab" }] },
        },
      }).manual
    ).toBe(false)
  })
})

describe("parseResolutions · buildResolutionBlocks", () => {
  const PR_BODY = [
    "## 📝 작업 내용",
    "",
    "### View transition 노이즈",
    "- 증상: 노션 행 2개 — https://app.notion.com/p/417379ef2f0d81a99e78e7e0540e98f5 , https://app.notion.com/p/417379ef2f0d81b0b308c53efcefe672",
    "- 원인: `filter.ts:2-6` — name을 안 봄",
    "- 수정: name도 검사",
    "- 검증: 테스트 추가",
    "",
    "### 링크 없는 묶음",
    "- 원인: x",
    "",
    "## 💬 추가 설명",
    "",
    "- 보류: https://app.notion.com/p/417379ef2f0d81179231d8dbb986c27c",
  ].join("\n")

  it("묶음마다 원인·수정·검증과 그 묶음의 노션 행만 뽑는다 (다음 섹션 링크는 제외)", () => {
    expect(parseResolutions(PR_BODY)).toEqual([
      {
        title: "View transition 노이즈",
        cause: "`filter.ts:2-6` — name을 안 봄",
        fix: "name도 검사",
        verify: "테스트 추가",
        pageIds: [
          "417379ef2f0d81a99e78e7e0540e98f5",
          "417379ef2f0d81b0b308c53efcefe672",
        ],
      },
    ])
  })

  it("해결 내용 블록은 제목 + 문제·해결·검증·PR, 빈 항목은 뺀다", () => {
    const [resolution] = parseResolutions(PR_BODY)
    const texts = (blocks) =>
      blocks.map((b) => b[b.type].rich_text[0].text.content)

    expect(texts(buildResolutionBlocks(resolution, "https://pr/1"))).toEqual([
      "해결 내용",
      "문제: View transition 노이즈 — `filter.ts:2-6` — name을 안 봄",
      "해결: name도 검사",
      "검증: 테스트 추가",
      "PR: https://pr/1",
    ])
    expect(
      texts(buildResolutionBlocks({ ...resolution, verify: "" }, undefined))
    ).toHaveLength(3)
  })
})
