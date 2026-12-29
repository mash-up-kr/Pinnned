import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import {
  applyEdits,
  applyVars,
  diffOf,
  filesUsing,
  previewPr,
  screensUsing,
  verdictOf,
} from "./design-pr.mjs"
import { readProject } from "./design-project.mjs"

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

describe("applyVars", () => {
  const css = readFileSync("src/app/styles.css", "utf8").replace(/\r\n/g, "\n")
  /** 바뀌거나 더해진 줄과 그 바로 앞 줄. 나머지 줄은 그대로여야 한다 */
  const changed = (vars) => {
    const before = css.split("\n")
    const after = applyVars(css, vars).split("\n")
    const added = after.length - before.length
    const at = after.findIndex((line, i) => line !== before[i])
    const count = added || 1
    expect(after.slice(at + count)).toEqual(before.slice(at + (added ? 0 : 1)))
    return after.slice(at - 1, at + count).map((line) => line.trim())
  }

  it("값만 바꾸고 다른 줄은 그대로 둔다", () => {
    expect(changed({ "color-blue-500": "#5cb0f0" })[1]).toBe(
      "--color-blue-500: #5cb0f0;"
    )
    expect(changed({ "text-h5--font-weight": "600" })[1]).toBe(
      "--text-h5--font-weight: 600;"
    )
  })

  it("새 토큰은 비슷한 이름 곁에 순서대로 넣는다", () => {
    const hex = "#112233"
    expect(changed({ "color-blue-550": hex })).toEqual([
      "--color-blue-500: #6cbcf9;",
      "--color-blue-550: #112233;",
    ])
    expect(changed({ "color-blue-25": hex })).toEqual([
      "",
      "--color-blue-25: #112233;",
    ])
    // 처음 만드는 색 계열은 팔레트 끝에 한 줄 띄고 넣는다
    expect(changed({ "color-mint-500": hex, "color-mint-100": hex })).toEqual([
      "",
      "--color-mint-100: #112233;",
      "--color-mint-500: #112233;",
      "",
    ])
    expect(changed({ "color-bg-brand-bold": "var(--color-blue-700)" })).toEqual(
      [
        "--color-bg-brand-solid: var(--color-blue-500);",
        "--color-bg-brand-bold: var(--color-blue-700);",
      ]
    )
    expect(
      changed({ "color-fg-accent-solid": "var(--color-red-500)" })
    ).toEqual([
      "--color-fg-danger-solid: var(--color-red-500);",
      "--color-fg-accent-solid: var(--color-red-500);",
    ])
    const style = {
      "text-h10": "12px",
      "text-h10--line-height": "16px",
      "text-h10--font-weight": "600",
      "text-h10--letter-spacing": "-0.1px",
    }
    expect(changed(style)).toEqual([
      "--text-h9--letter-spacing: -0.1px;",
      ...Object.entries(style).map(([name, value]) => `--${name}: ${value};`),
    ])
  })

  it("토큰이 아닌 이름이나 값은 받지 않는다", () => {
    for (const vars of [
      { "font-sans": "serif" },
      { "color-blue-500": "red; } body { display: none" },
      { "color-blue-500": "url(https://example.com)" },
      { "color-blue-500: red; --x": "#112233" },
      { "text-h5": "calc(1px + 2px)" },
      { "text-h5": "-4px" },
      { "text-h5--font-weight": "bold" },
      // 쓰임새 색은 기본 팔레트를 가리킨다
      { "color-bg-brand-solid": "#112233" },
      { "color-bg-brand-solid": "var(--color-bg-brand-weak)" },
      { "color-bg-brand-solid": "var(--color-mint-500)" },
    ])
      expect(() => applyVars(css, vars), JSON.stringify(vars)).toThrow()
    expect(() =>
      applyVars(css, {
        "color-bg-brand-solid": "var(--color-mint-500)",
        "color-mint-500": "#00c2a8",
      })
    ).not.toThrow()
  })
})

it("토큰을 쓰는 파일을 다른 토큰과 직접 적은 클래스까지 따라 찾는다", () => {
  const css = `
    --color-blue-500: #6cbcf9;
    --color-bg-brand-solid: var(--color-blue-500);
    --text-h3: 24px;
    .ticket-title {
      font-size: clamp(20px, 6.4vw, var(--text-h3));
    }`
  const sources = {
    "a.tsx": `<i className="bg-blue-500/60" />`,
    "b.tsx": `<i className="hover:bg-bg-brand-solid" />`,
    "c.tsx": `<i className="bg-bg-brand-solid-disabled bg-blue-5000" />`,
    "d.tsx": `<i style={{ color: "var(--color-blue-500)" }} />`,
    "e.tsx": `<i className="text-h3" />`,
    "f.tsx": `<i className="text-h3-1" />`,
    "g.tsx": `<i className="ticket-title" />`,
    // 편집기 자신은 고칠 화면이 아니다
    "pages/design-editor/ui/A.tsx": `<i className="bg-blue-500 text-h3" />`,
  }
  expect(filesUsing("color-blue-500", sources, css)).toEqual([
    "a.tsx",
    "b.tsx",
    "d.tsx",
  ])
  expect(filesUsing("color-bg-brand-solid", sources, css)).toEqual(["b.tsx"])
  expect(filesUsing("text-h3", sources, css)).toEqual(["e.tsx", "g.tsx"])
})

it("토큰만 고쳐도 PR이 되고, 쓰는 화면과 FE 확인 이유를 알려 준다", async () => {
  const pr = await previewPr(readProject("src"), {
    summary: "브랜드 색 조정",
    edits: [],
    vars: { "color-blue-500": "#5cb0f0", "color-mint-500": "#00c2a8" },
    items: [
      { key: "color-blue-500", label: "blue-500", changes: ["Value 전 → 후"] },
      { key: "color-mint-500", label: "mint-500", changes: ["New variable"] },
    ],
  })
  expect(pr.files.map((f) => f.path)).toEqual(["src/app/styles.css"])
  expect(
    pr.files[0].diff.filter((l) => /^[+-]./.test(l)).map((l) => l.trim())
  ).toEqual([
    "-    --color-blue-500: #6cbcf9;",
    "+    --color-blue-500: #5cb0f0;",
    "+    --color-mint-500: #00c2a8;",
  ])
  expect(pr.verdict).toBe("review")
  expect(pr.screens["color-blue-500"].map((s) => s.name)).toContain(
    "마이페이지"
  )
  expect(pr.screens["color-mint-500"]).toEqual([])
  expect(pr.body).toContain("쓰는 화면: 아직 없음")
})

it("git diff와 같은 줄을 보여 준다", () => {
  const before = Array.from({ length: 30 }, (_, i) => `줄${i}`)
  const after = [...before]
  after[3] = "고침"
  after.splice(6, 1)
  after.splice(20, 0, "새 줄", "새 줄 2")
  after[after.length - 1] = "끝"
  const dir = mkdtempSync(join(tmpdir(), "diff-"))
  let git = ""
  try {
    writeFileSync(join(dir, "a"), before.join("\n"))
    writeFileSync(join(dir, "b"), after.join("\n"))
    execFileSync("git", ["diff", "--no-index", "-U2", "--no-color", "a", "b"], {
      cwd: dir,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch (e) {
    git = String(e.stdout)
  } finally {
    rmSync(dir, { recursive: true })
  }
  const lines = git.slice(git.indexOf("@@")).split("\n")
  expect(diffOf(before.join("\n"), after.join("\n"))).toEqual(
    lines
      .filter((l) => l && !l.startsWith("\\"))
      .map((l) => l.replace(/^(@@ .*? @@).*/, "$1"))
  )
})
