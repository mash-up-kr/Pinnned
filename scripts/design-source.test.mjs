import { describe, expect, it } from "vitest"
import { annotate } from "./design-source.mjs"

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
    ).toEqual(["c:px-1", "p:w-full", "s:gap-2", "s:p-4", "s:p-4"])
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
