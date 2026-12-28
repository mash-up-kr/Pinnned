import { describe, expect, it } from "vitest"

import { applyEdits, screensUsing, verdictOf } from "./design-pr.mjs"

describe("applyEdits", () => {
  const code = `<div className="p-4 flex"><b className="p-4 flex" /></div>`
  const [first, second] = [...code.matchAll(/"p-4/g)].map((m) => m.index)

  it("가리킨 위치의 스타일만 바꾼다", () => {
    expect(
      applyEdits(code, [{ at: second, from: "p-4 flex", to: "flex p-[5px]" }])
    ).toBe(`<div className="p-4 flex"><b className="flex p-[5px]" /></div>`)
  })
  it("한 파일의 여러 곳을 함께 바꾼다", () => {
    expect(
      applyEdits(code, [
        { at: first, from: "p-4 flex", to: "flex p-10" },
        { at: second, from: "p-4 flex", to: "flex -mt-2" },
      ])
    ).toBe(`<div className="flex p-10"><b className="flex -mt-2" /></div>`)
  })
  it("코드가 바뀌어 위치가 어긋나면 어느 것인지 알리고 멈춘다", () => {
    expect(() =>
      applyEdits(code, [
        { at: first, from: "p-4 flex", to: "flex", label: "제목" },
        { at: first + 1, from: "p-4 flex", to: "flex", label: "버튼" },
        { at: second, from: "p-5 flex", to: "flex", label: "설명" },
      ])
    ).toThrow(/^(?!.*제목).*버튼, 설명/)
  })
  it("노치·홈 바를 피하는 계산식만 괄호를 받는다", () => {
    const to = (cls) => () =>
      applyEdits(code, [{ at: first, from: "p-4 flex", to: cls }])
    expect(to("pt-[calc(var(--safe-top)_+_16px)]")).not.toThrow()
    expect(to("mt-[var(--safe-top)]")).not.toThrow()
    expect(to("pt-[calc(var(--safe-top)_+_12.5px)]")).not.toThrow()
    expect(
      to("pb-[calc(max(env(safe-area-inset-bottom),34px)_+_16px)]")
    ).not.toThrow()
    expect(to("bg-[url(a)]")).toThrow()
    expect(to("pt-[calc(1px+2px)]")).toThrow()
  })
  it("편집기가 만드는 그림자만 받는다", () => {
    const to = (cls) => () =>
      applyEdits(code, [{ at: first, from: "p-4 flex", to: cls }])
    expect(
      to("shadow-[0px_4px_20px_-2px_rgba(142,150,169,0.12)]")
    ).not.toThrow()
    expect(to("shadow-[0px_1.5px_2px_0px_rgba(0,0,0,1)]")).not.toThrow()
    expect(to("shadow-[0_0_4px_url(a)]")).toThrow()
    expect(to("shadow-[0px_0px_4px_0px_rgba(0,0,0,1),evil]")).toThrow()
  })
  it("코드를 끼워 넣을 수 없다", () => {
    expect(() =>
      applyEdits(code, [
        { at: first, from: "p-4 flex", to: 'p-4" onClick={x}' },
      ])
    ).toThrow()
  })
})

it("부품을 쓰는 화면을 거슬러 찾는다", () => {
  const sources = {
    "shared/ui/button.tsx": "",
    "features/a/ui/A.tsx": `import { Button } from "@/shared/ui/button"`,
    "pages/my-page/ui/MyPage.tsx": `import { A } from "../../../features/a/ui/A"`,
    "app/routes/my-page.tsx": `import { MyPage } from "@/pages/my-page/ui/MyPage"`,
    "app/routes/pot-join.tsx": `const P = lazy(() => import("@/shared/ui/button"))`,
    "app/routes/signup.tsx": `import x from "react"`,
  }
  const names = screensUsing("shared/ui/button.tsx", sources).map((s) => s.name)
  expect(names.sort()).toEqual(["마이페이지", "여행팟 참여"])
})

it("화면이 깨지거나 앱 전체에 퍼지면 안전하다고 하지 않는다", () => {
  const safe = { verdict: "pass", findings: [] }
  const page = { "pages/a.tsx": [{ name: "마이페이지" }] }
  const nav = { "widgets/nav.tsx": screensUsing("app/routes/__root.tsx", {}) }
  expect(verdictOf(safe, page, []).verdict).toBe("pass")
  expect(verdictOf(safe, nav, []).verdict).toBe("review")
  expect(verdictOf(safe, page, ["글자가 잘려요"])).toEqual({
    verdict: "review",
    reasons: ["글자가 잘려요"],
  })
  const over = { verdict: "blocked", findings: [{ reason: "범위 초과" }] }
  expect(verdictOf(over, page, ["글자가 잘려요"]).verdict).toBe("blocked")
})
