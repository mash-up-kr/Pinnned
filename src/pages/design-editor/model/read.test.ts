// @vitest-environment jsdom
import { expect, it } from "vitest"

import { parseTarget } from "./edits"
import { readValues } from "./read"

const tokens = {
  texts: [
    {
      name: "b6",
      size: "14px",
      lineHeight: "20px",
      weight: "500",
      letterSpacing: "-0.1px",
    },
  ],
  colors: [{ name: "neutral-0", value: "#ffffff" }],
  rules: [],
}

/** 코드에 적힌 클래스와 화면에 나온 모양으로 지금 값을 읽는다 */
function read(cls: string, style: string) {
  document.body.innerHTML = `<p class="${cls}" style="${style}">글자</p>`
  return readValues(
    document.body.children[0],
    parseTarget(`a.tsx:1|s|${cls}`),
    tokens
  )
}

it("최소·최대 크기는 px로 정한 것만 있는 것으로 본다", () => {
  const limits = ({ minw, maxw, minh, maxh }: ReturnType<typeof read>) => [
    minw,
    maxw,
    minh,
    maxh,
  ]
  expect(
    limits(read("", "min-width:0px;max-width:100%;min-height:auto"))
  ).toEqual(["none", "none", "none", "none"])
  expect(limits(read("", "min-width:80px;max-height:240.5px"))).toEqual([
    "80",
    "none",
    "none",
    "240.5",
  ])
})

it("글자는 스타일 이름을, 없으면 화면에 나온 모양을 적는다", () => {
  const look =
    "font-size:14px;line-height:20px;font-weight:600;letter-spacing:-0.1px"
  expect(read("text-b6", look)).toMatchObject({
    text: "b6",
    weight: "600",
    leading: "20",
    tracking: "-0.1",
  })
  expect(read("text-[14px]", look).text).toBe("SemiBold · 14/20")
  expect(read("", "line-height:normal").leading).toBe("Auto")
})

it("색은 토큰 이름을, 없으면 화면에 나온 색을 적는다", () => {
  expect(
    read("bg-neutral-0", "background-color:rgb(255,255,255);color:rgb(1,2,3)")
  ).toMatchObject({ bg: "neutral-0", color: "#010203" })
  expect(read("", "background-color:rgba(0,0,0,0)").bg).toBe("")
})

it("부품이 정한 스타일도 이름으로 적는다", () => {
  document.body.innerHTML = `<p class="text-b6 bg-neutral-0 mt-1" style="font-size:14px">글자</p>`
  expect(
    readValues(document.body.children[0], parseTarget("a.tsx:1|p|mt-1"), tokens)
  ).toMatchObject({ text: "b6", bg: "neutral-0" })
})

it("끝까지 둥근 모서리는 999로 읽는다", () => {
  expect(read("rounded-full", "border-top-left-radius:33554400px").radius).toBe(
    "999"
  )
})

it("종류마다 다른 테두리와 둥글기는 그 종류에 적힌 쪽을 읽는다", () => {
  const kind = "rounded-b-[24px] border-b-2"
  const marker = `ds=${encodeURIComponent(`a.tsx:20|size=full|${kind}`)}`
  document.body.innerHTML = `
    <style>p{border-bottom:2px solid;border-bottom-left-radius:24px}</style>
    <p class="flex ${marker} ${kind}">글자</p>`
  const el = document.body.children[1]
  expect(readValues(el, parseTarget("a.tsx:1|c|flex"), tokens)).toMatchObject({
    radius: "24",
    border: "2",
  })
})
