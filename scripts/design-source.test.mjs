import { describe, expect, it } from "vitest"
import { annotate, withOrder } from "./design-source.mjs"

/** 심은 속성만 꺼내고, 위치가 실제 문자열을 가리키는지 함께 확인한다. */
function marks(source) {
  return [
    ...annotate(source, "a.tsx").matchAll(/data-ds=\{("(?:[^"\\]|\\.)*")\}/g),
  ].map((m) => {
    const [id, kind, cls] = JSON.parse(m[1]).split("|")
    const at = Number(id.split(":")[1])
    expect(
      source.replace(/\r\n/g, "\n").slice(at + 1, at + 1 + cls.length)
    ).toBe(cls)
    return `${kind}:${cls}`
  })
}

describe("annotate", () => {
  it("문자열·상수·cn 첫 인자를 찾는다", () => {
    expect(
      marks(`const rowCls = "p-4"
const A = ({ on }) => (
  <div className="gap-2">
    <p className={rowCls} /><p className={rowCls} />
    <i className={cn("px-1", on && "px-2")} />
    <Card<string> className="w-full" />
  </div>
)`).sort()
    ).toEqual(["c:px-1", "p:w-full", "s2:p-4", "s2:p-4", "s:gap-2"])
  })

  it("부품에 넘겨도 뒤에 더 붙는 스타일은 c로 표시한다", () => {
    expect(
      marks(`const A = (p) => <Title className={cn("p-4", p.className)} />`)
    ).toEqual(["c:p-4"])
  })

  it("cva로 만든 버튼은 공통 스타일을 찾는다", () => {
    expect(
      marks(`const v = cva("p-4", { variants: {} })
const A = (p) => <><button className={cn(v(p), p.className)} /><i className={v(p)} /><b className={other(p)} /></>`)
    ).toEqual(["c:p-4", "c:p-4"])
  })

  it("확실하지 않은 스타일은 건너뛴다", () => {
    expect(
      marks(`const cls = "p-4"
const A = ({ on, cls }) => <div><p className={cls} /><p className={on ? "a" : "b"} /></div>`)
    ).toEqual([])
  })

  it("{...props}가 덮어쓸 수 있게 태그 이름 바로 뒤에 넣는다", () => {
    expect(
      annotate(`const A = (p) => <div {...p} className="p-1" />`, "a.tsx")
    ).toMatch(/<div data-ds=.* \{\.\.\.p\}/)
  })

  it("쓰는 쪽의 표시가 덮어쓰는 부품에는 부품 자신의 표시와 이름을 따로 남긴다", () => {
    const mainOf = (code) => {
      const [, name, mark = '""'] =
        /data-ds-name="(\w+)" data-ds-main=\{("[^}]*")\}/.exec(
          annotate(`const v = cva("p-4")\n${code}`, "a.tsx")
        ) ?? []
      return [name, JSON.parse(mark).split("|").slice(1).join("|")]
    }
    expect(
      mainOf(`function Title({ className, ...p }) {
        return <b className={cn("p-1", className)} {...p} />
      }`)
    ).toEqual(["Title", "c|p-1"])
    expect(
      mainOf(
        `const Button = ({ className, ...p }) => <b className={cn(v({ className }))} {...p} />`
      )
    ).toEqual(["Button", "c|p-4"])
    // 덮어쓰지 않거나, 스타일을 통째로 갈아 끼우는 곳에는 필요 없다
    for (const jsx of [
      `({ className }) => <b className={cn("p-1", className)} />`,
      `(p) => <b className={cn("p-1", p.on && "p-2")} {...p} />`,
      `(p) => <b className="p-1" {...p} />`,
    ])
      expect(mainOf(`const A = ${jsx}`)).toEqual([undefined, ""])
  })

  it("줄바꿈이 CRLF여도 LF 기준 위치를 쓴다", () => {
    expect(
      marks(`const a = 1\r\nconst A = () => <b className="p-1" />`)
    ).toEqual(["s:p-1"])
  })
})

describe("종류·상태마다 다른 스타일", () => {
  /** 심은 표시를 "종류:스타일"로. 위치가 고칠 문자열을 가리키고, 표시 뒤에 그 문자열이 그대로 있는지도 본다 */
  const variants = (source) => {
    const out = annotate(source, "a.tsx")
    return [...out.matchAll(/(?<=["'`])ds=(\S+) /g)].map((m) => {
      const [id, name, ...rest] = decodeURIComponent(m[1]).split("|")
      const cls = rest.join("|")
      const at = Number(id.split(":")[1])
      expect(source.slice(at + 1, at + 1 + cls.length)).toBe(cls)
      expect(
        out.slice(m.index + m[0].length, m.index + m[0].length + cls.length)
      ).toBe(cls)
      return `${name}:${cls}`
    })
  }

  it("cn 뒤쪽의 조건부 스타일은 ?, 늘 붙는 스타일은 빈 이름", () => {
    expect(
      variants(
        `const A = ({ tab }) => <p className={cn("p-4", "mt-1", tab === "a" && "px-2", tab ? "a" : \`b\`)} />`
      )
    ).toEqual([":mt-1", "?:px-2", "?:a", "?:b"])
  })

  it("cva와 표는 피그마의 variant처럼 속성=값으로 부른다", () => {
    expect(
      variants(`const button = cva("p-4", {
  variants: { variant: { primary: "bg-a", "icon-sm": "bg-b" }, size: { sm: "h-4" } },
  defaultVariants: { variant: "primary" },
})
const sizes: Record<string, string> = { lg: "size-6" }
const A = (p) => <><b className={cn(button(p), p.className)} /><i className={cn("p-1", sizes[p.size])} /></>`)
    ).toEqual([
      "variant=primary:bg-a",
      "variant=icon-sm:bg-b",
      "size=sm:h-4",
      "size=lg:size-6",
    ])
  })

  it("상수에 담긴 것은 상수가 있는 곳을 가리킨다", () => {
    expect(
      variants(`const extra = "p-1"
const A = ({ on }) => <><p className={cn("p-4", on && extra)} /><p className={cn("p-5", on && extra)} /></>`)
    ).toEqual(["?:p-1"])
  })

  it("스타일이 아닌 데도 쓰이는 상수와 빈 문자열은 건드리지 않는다", () => {
    expect(
      variants(`const extra = "p-1"
const sizes = { sm: "size-4" }
const A = ({ on, s }) => <p id={extra} title={sizes[s]} className={cn("p-4", on && extra, sizes[s], on ? "" : "p-2")} />`)
    ).toEqual(["?:p-2"])
  })

  it("함수나 다른 이름의 속성으로 넘긴 스타일은 p로 부른다", () => {
    expect(
      variants(`const cardClassName = "p-4"
const open = () => openModal("p-1", { className: cardClassName, title: "p-2" })
const list = [{ className: "p-3" }]
const A = () => <Field inputClassName="rounded-xl" label="p-5" />`)
    ).toEqual(["p:p-4", "p:rounded-xl"])
  })

  it("상수를 여러 자리에서 쓰면 종류 뒤에 그 수를 적는다", () => {
    const code = `// cardCls와 rowCls
const cardCls = "p-4"
const rowCls = "p-5"
const open = () => openModal({ className: cardCls })
const close = () => openModal({ className: cardCls })
const A = () => <p className={rowCls} />`
    expect(variants(code)).toEqual(["p2:p-4"])
    expect(marks(code)).toEqual(["s:p-5"])
  })

  it("넘겨받은 부품은 그 스타일을 쓰는 쪽의 표시로 내보인다", () => {
    const [, passed] = /inputClassName="(.*?)"/.exec(
      annotate(
        `const A = () => <Field inputClassName="p-3 text-h6" />`,
        "a.tsx"
      )
    )
    const [, mark] = /data-ds=\{(.*?)\} data-ds-name/.exec(
      annotate(
        `const Input = ({ className, ...p }) => <input className={cn("p-1", className)} {...p} />`,
        "b.tsx"
      )
    )
    const markFor = (className) =>
      new Function("className", `return ${mark}`)(className)
    expect(markFor(passed)).toMatch(/^a\.tsx:\d+\|p\|p-3 text-h6$/)
    expect(markFor("ds=a.tsx%3A1%7Cp12%7Cp-3 p-3")).toBe("a.tsx:1|p12|p-3")
    expect(markFor(`ds=c.tsx%3A1%7C%3F%7Cp-9 p-9 ${passed}`)).toMatch(/^a/)
    for (const className of [undefined, "p-3", "ds=c.tsx%3A1%7C%3F%7Cp-9 p-9"])
      expect(markFor(className)).toMatch(/^b\.tsx:\d+\|c\|p-1$/)
  })

  it("따옴표가 든 스타일도 코드를 깨뜨리지 않는다", () => {
    const code = `const A = ({ on }) => <p className={cn('p-4', on && 'before:content-["it\\'s"]')} />`
    expect(annotate(code, "it's.tsx")).not.toMatch(/(?<=["'`])ds=[^ ]*'/)
  })
})

describe("withOrder", () => {
  it("스토리를 파일에 적힌 순서대로 내보낸다", () => {
    const code = `const meta = {}
export default meta
export const Variants: Story = {}
export const 기준_모바일: Story = {}
export const Default = {}`
    expect(withOrder(code)).toContain(
      `export const __namedExportsOrder = ["Variants","기준_모바일","Default"]`
    )
  })
})
