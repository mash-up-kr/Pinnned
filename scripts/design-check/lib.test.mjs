import { describe, expect, it } from "vitest"

import { judge } from "./lib.mjs"

const CSS = `
  --color-neutral-500: #6b7384;
  --color-bg-brand-solid: var(--color-blue-500);
  --text-b6: 14px;
  --text-b6--line-height: 20px;
  --text-b5: 15px;
`
const PAGE = "src/pages/my-page/ui/MyPagePage.tsx"
const run = (before, after, path = PAGE, extra = {}) =>
  judge({
    files: [{ path, status: "M", before, after }],
    lines: 1,
    css: CSS,
    ...extra,
  })
const verdict = (...args) => run(...args).verdict
const el = (attrs, body = "hi") =>
  `export const A = () => <p ${attrs}>${body}</p>`
const cls = (c) => el(`className="${c}"`)

describe("스타일 값만 바뀌면 통과", () => {
  it.each([
    ["글자 크기 토큰", "text-b6", "text-b5"],
    ["여백 px", "px-4 pt-[7px]", "px-4 pt-[8px]"],
    ["간격", "gap-2", "gap-2.5"],
    ["테두리", "border", "border-2"],
    ["모서리", "rounded-[12px]", "rounded-[16px]"],
    ["색상 토큰", "text-neutral-500", "bg-bg-brand-solid"],
    ["크기", "size-5", "size-6"],
    ["줄 높이", "leading-5", "leading-5.5"],
  ])("%s", (_, a, b) => expect(verdict(cls(a), cls(b))).toBe("pass"))

  it("className이 없던 요소에 추가", () =>
    expect(verdict(el(`id="x"`), el(`id="x" className="mt-2"`))).toBe("pass"))
  it("cn의 고정 클래스", () =>
    expect(
      verdict(
        el(`className={cn("p-2", on && "mt-1")}`),
        el(`className={cn("p-3", on && "mt-1")}`)
      )
    ).toBe("pass"))
  it("Cls 상수", () =>
    expect(verdict(`const rowCls = "p-2"`, `const rowCls =\n  "p-3"`)).toBe(
      "pass"
    ))
  it("함수에 className으로 넘긴 문자열", () =>
    expect(
      verdict(
        `openModal(body, { className: "p-2" })`,
        `openModal(body, { className: "p-3" })`
      )
    ).toBe("pass"))
  it("prettier 줄바꿈만 달라진 경우", () =>
    expect(
      verdict(
        `const A = () => <p className="p-2" id="a">hi</p>`,
        `const A = () => (\n  <p\n    className="p-3"\n    id="a"\n  >\n    hi\n  </p>\n)`
      )
    ).toBe("pass"))
})

describe("FE 리뷰", () => {
  it.each([
    ["토큰에 없는 글자 크기", cls("text-b6"), cls("text-[17px]")],
    ["토큰에 없는 색", cls("bg-neutral-500"), cls("bg-[#fff000]")],
    ["숨김 처리", cls("p-2"), cls("p-2 hidden")],
    ["상태 스타일", cls("p-2"), cls("p-2 disabled:p-3")],
    ["문구", el("", "hi"), el("", "hello")],
    ["번역 문구", el("", `{t("가", "a")}`), el("", `{t("나", "b")}`)],
    [
      "조건부 스타일",
      el(`className={on ? "p-2" : "p-4"}`),
      el(`className={on ? "p-3" : "p-4"}`),
    ],
    ["요소 순서", el("", "<b>1</b><i>2</i>"), el("", "<i>2</i><b>1</b>")],
    ["주석", `// a\n${cls("p-2")}`, `// @ts-nocheck\n${cls("p-2")}`],
  ])("%s", (_, a, b) => expect(verdict(a, b)).toBe("review"))

  it("공용 컴포넌트", () =>
    expect(verdict(cls("p-2"), cls("p-3"), "src/shared/ui/chip.tsx")).toBe(
      "review"
    ))
  it("토큰 파일", () =>
    expect(verdict("", "", "src/app/styles.css")).toBe("review"))
  it("줄 수 초과", () =>
    expect(verdict(cls("p-2"), cls("p-3"), PAGE, { lines: 51 })).toBe("review"))
})

describe("차단", () => {
  it.each([
    ["클릭 동작", el("onClick={open}"), el("onClick={close}")],
    ["조건", el("", "{a && b}"), el("", "{a || b}")],
    [
      "클래스 안의 조건값",
      el(`className={tab === "a" ? "p-2" : "p-3"}`),
      el(`className={tab === "b" ? "p-2" : "p-3"}`),
    ],
    ["부정 연산자", el("", "{!a}"), el("", "{+a}")],
    ["요소 추가", el("", "<b>1</b>"), el("", "<b>1</b><i>2</i>")],
    ["상수 문자열", `const url = "/a"`, `const url = "/b"`],
    ["숫자", "const max = 3", "const max = 4"],
    ["속성 값", el(`id="a"`), el(`id="b"`)],
    ["const를 let으로", "const a = 1", "let a = 1"],
    ["import", `import a from "a"`, `import a from "b"`],
    ["문법 오류", cls("p-2"), `export const A = () => <p`],
    [
      "className 추가에 동작 추가를 섞음",
      el(`id="x"`),
      el(`id="x" className="mt-2" onClick={go}`),
    ],
  ])("%s", (_, a, b) => expect(verdict(a, b)).toBe("blocked"))

  it.each([
    "package.json",
    ".github/workflows/ci.yml",
    "scripts/design-check/lib.mjs",
    "src/shared/api/client.ts",
    "src/pages/a/ui/A.test.tsx",
  ])("%s", (path) => expect(verdict("", "", path)).toBe("blocked"))

  it("새 파일", () =>
    expect(
      judge({ files: [{ path: PAGE, status: "A" }], lines: 1, css: CSS })
        .verdict
    ).toBe("blocked"))
})

describe("이름에 className이 없는 상수", () => {
  const base = (c) => `const base = "${c}"`
  const sizes = (c) => `const sizes = { sm: "${c}", lg: "p-9" }`
  /** 상수만 고치고 쓰는 곳은 그대로 둔다 */
  const change = (declare, ...uses) =>
    verdict(...["p-2", "p-3"].map((c) => [declare(c), ...uses].join("\n")))

  it.each([
    [el("className={base}")],
    [el(`className={cn(base, "mt-1")}`), el(`className={cn("mt-1", base)}`)],
  ])("스타일에만 쓰이면 스타일로 본다: %s", (...uses) =>
    expect(change(base, ...uses)).toBe("pass")
  )

  it.each([
    [base, el(`className={cn("mt-1", on && base)}`)],
    [sizes, el(`className={cn("mt-1", sizes[size])}`)],
  ])("종류나 상태에 따라 골라 쓰면 FE 리뷰: %s", (declare, use) =>
    expect(change(declare, use)).toBe("review")
  )

  it.each([
    ["다른 데도 쓰임", base, el("className={base}"), "fetch(base)"],
    ["값을 견주는 데 쓰임", sizes, el("className={cn(sizes[a] === b)}")],
    ["묶어서 넘김", base, el("className={base}"), "save({ base })"],
    ["쓰는 곳이 없음", base],
    ["밖으로 내보냄", (c) => `export ${base(c)}`, el("className={base}")],
    ["따로 내보냄", base, el("className={base}"), "export { base }"],
  ])("스타일인지 알 수 없으면 차단: %s", (_, declare, ...uses) =>
    expect(change(declare, ...uses)).toBe("blocked")
  )
})
