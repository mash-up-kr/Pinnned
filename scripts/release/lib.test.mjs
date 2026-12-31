import { describe, expect, it } from "vitest"

import { planRelease } from "./lib.mjs"

/** v1.1까지 나온 뒤 새 커밋이 배포된 상황이 기본값 */
const plan = (over) =>
  planRelease({
    tags: ["v1.0", "v1.1"],
    mergedTags: ["v1.0", "v1.1"],
    headTags: [],
    messages: [],
    pastMessages: [],
    major: false,
    ...over,
  })

describe("첫 릴리즈", () => {
  const first = {
    tag: "v1.0",
    body: "버전 관리를 시작합니다\n",
  }
  const none = { tags: [], mergedTags: [] }

  it("커밋 종류와 상관없이 v1.0, 본문은 한 줄", () => {
    expect(plan({ ...none, messages: ["feat: 지도", "ci: 설정"] })).toEqual(
      first
    )
    expect(plan({ ...none, messages: ["ci: 설정"] })).toEqual(first)
  })

  it("major로 실행해도 v1.0부터", () => {
    expect(plan({ ...none, major: true })).toEqual(first)
  })

  it("버전 형식이 아닌 태그는 없는 것으로 본다", () => {
    expect(plan({ tags: ["test", "v1.0.0"], mergedTags: [] })).toEqual(first)
  })
})

describe("자동 버전", () => {
  it("feat가 하나라도 있으면 뒷자리를 올리고 기능만 싣는다", () => {
    expect(
      plan({
        messages: [
          "fix: 토스트가 버튼을 가리던 문제",
          "feat: 나라별 기록",
          "hotfix: 로그인 풀림",
          "perf: 지도 로딩 개선",
          "ci: 배포 설정",
        ],
      })
    ).toEqual({ tag: "v1.2", body: "## 새로 생긴 것\n\n- 나라별 기록\n" })
  })

  it.each(["fix", "hotfix", "perf"])("%s만 있으면 만들지 않는다", (type) => {
    expect(plan({ messages: [`${type}: 고침`] })).toBeNull()
  })

  it.each(["ci", "chore", "docs", "test", "refactor", "style", "spike"])(
    "%s만 있으면 만들지 않는다",
    (type) => {
      expect(plan({ messages: [`${type}: 정리`] })).toBeNull()
    }
  )

  it("종류를 알 수 없는 제목은 무시한다", () => {
    expect(
      plan({
        messages: ["Qa 4 (#152)", 'Revert "feat: 지도"', "feature: 지도"],
      })
    ).toBeNull()
  })

  it("scope와 !가 붙어도 feat로 보고, 앞자리는 올리지 않는다", () => {
    expect(plan({ messages: ["feat(map)!: 지도 개편"] })).toEqual({
      tag: "v1.2",
      body: "## 새로 생긴 것\n\n- 지도 개편\n",
    })
  })

  it("버전은 글자가 아니라 숫자로 비교한다 (v1.9 → v1.10 → v1.11)", () => {
    const messages = ["feat: 지도"]
    const nine = ["v1.9", "v1.2"]
    expect(plan({ tags: nine, mergedTags: nine, messages }).tag).toBe("v1.10")
    const ten = ["v1.10", "v1.9", "v1.2"]
    expect(plan({ tags: ten, mergedTags: ten, messages }).tag).toBe("v1.11")
  })
})

describe("본문 정리", () => {
  it("병합 커밋과 중복 제목을 뺀다", () => {
    expect(
      plan({
        messages: [
          "Merge pull request #1 from a/dev",
          "feat: 지도 (#10)",
          "feat: 지도",
        ],
      }).body
    ).toBe("## 새로 생긴 것\n\n- 지도\n")
  })

  it("지난 릴리즈에 이미 나간 제목은 빼고, 그것뿐이면 만들지 않는다", () => {
    const pastMessages = ["feat: 지도 (#10)\n\n- 설명"]
    expect(
      plan({ pastMessages, messages: ["feat: 앨범", "feat: 지도"] }).body
    ).toBe("## 새로 생긴 것\n\n- 앨범\n")
    expect(plan({ pastMessages, messages: ["feat: 지도"] })).toBeNull()
  })

  it("PR 번호·링크·이메일·멘션을 지운다", () => {
    expect(
      plan({
        messages: [
          "feat: 초대 @inhachoi 개선 https://notion.so/abc?x=1 a.b@c.com (#197) (#198)",
        ],
      }).body
    ).toBe("## 새로 생긴 것\n\n- 초대 개선\n")
  })
})

describe("기능 설명", () => {
  const body = (message) => plan({ messages: [message] }).body

  it("커밋 본문의 '- ' 줄을 기능 아래에 붙인다", () => {
    expect(
      body(
        "feat: 지도를 전 세계로\n\n- 세계 전체가 보이게 축소한다 (#12)\r\n- 가까운 나라는 묶는다 https://notion.so/a\n"
      )
    ).toBe(
      "## 새로 생긴 것\n\n- 지도를 전 세계로\n  - 세계 전체가 보이게 축소한다\n  - 가까운 나라는 묶는다\n"
    )
  })

  it("제목과 본문 사이에 빈 줄이 없어도 나눈다", () => {
    expect(body("feat: 앨범\n- 나라별로 본다")).toBe(
      "## 새로 생긴 것\n\n- 앨범\n  - 나라별로 본다\n"
    )
  })

  it("목록이 아닌 줄과 지우고 나서 빈 줄은 싣지 않는다", () => {
    expect(
      body("feat: 앨범\n\n배경 설명\n- https://notion.so/a\n\nRefs: x")
    ).toBe("## 새로 생긴 것\n\n- 앨범\n")
  })

  it("스쿼시 병합이 붙인 커밋 목록('* ')부터는 싣지 않는다", () => {
    expect(
      body(
        "feat: 앨범 (#3)\n\n- 나라별로 본다\n\n* fix: 리뷰 반영\n\n- 내부 수정"
      )
    ).toBe("## 새로 생긴 것\n\n- 앨범\n  - 나라별로 본다\n")
  })
})

describe("앞자리 수동 올리기", () => {
  it("새 기능이 있으면 목록과 함께 올린다", () => {
    expect(plan({ major: true, messages: ["feat: 앨범"] })).toEqual({
      tag: "v2.0",
      body: "## 새로 생긴 것\n\n- 앨범\n",
    })
  })

  it("새 기능이 없거나 이미 버전이 붙은 커밋에도 올릴 수 있다", () => {
    const release = {
      tag: "v2.0",
      body: "v1.1까지의 변경을 묶어 v2.0으로 올립니다\n",
    }
    expect(plan({ major: true, headTags: ["v1.1"] })).toEqual(release)
    expect(plan({ major: true, messages: ["fix: 로그인"] })).toEqual(release)
  })

  it("같은 커밋으로 다시 실행하면 만들지 않는다", () => {
    const tags = ["v1.0", "v1.1", "v2.0"]
    const headTags = ["v1.1", "v2.0"]
    expect(plan({ major: true, tags, mergedTags: tags, headTags })).toBeNull()
  })
})

describe("다시 실행", () => {
  it("이미 릴리즈한 커밋이면 만들지 않는다", () => {
    expect(plan({ headTags: ["v1.1"] })).toBeNull()
  })

  it("더 새로운 커밋이 먼저 릴리즈됐으면 major여도 만들지 않는다", () => {
    const old = { mergedTags: ["v1.0"], messages: ["feat: 지도"] }
    expect(plan(old)).toBeNull()
    expect(plan({ ...old, major: true })).toBeNull()
  })
})
