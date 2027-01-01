// @vitest-environment jsdom
import { expect, it } from "vitest"

import { groupChanges, labelsOf } from "./changes"
import { kindName } from "./edits"
import { describe as nameOf, readLayers } from "./layers"
import type { Direction } from "./styles"

const zero = { pt: "0", pr: "0", pb: "0", pl: "0" }
const lines = (values: object, before: object = zero, own: Direction = "") =>
  groupChanges({ values, before, flow: { parent: "", own } }).map(
    ({ label, from, to }) => `${label} ${from}→${to}`
  )

it("같은 값으로 바뀐 방향은 한 줄로 묶는다", () => {
  expect(lines({ pt: "10", pb: "10", pl: "17", pr: "17" })).toEqual([
    "Vertical padding 0→10",
    "Horizontal padding 0→17",
  ])
  expect(lines({ pt: "8", pr: "8", pb: "8", pl: "8" })).toEqual(["Padding 0→8"])
})

it("값이 다르거나 한쪽만 바뀌면 따로 보여준다", () => {
  expect(lines({ pt: "10", pb: "4" })).toEqual([
    "Padding top 0→10",
    "Padding bottom 0→4",
  ])
  expect(lines({ pt: "10", pb: "10" }, { pt: "0", pb: "2" })).toHaveLength(2)
  expect(lines({ color: "neutral-300" }, { color: "#8e96a9" })).toEqual([
    "Text fill #8e96a9→neutral-300",
  ])
  expect(lines({ bg: "bg-dim" }, { bg: "#ffffff99" })).toEqual([
    "Fill #ffffff 60%→bg-dim",
  ])
})

it("값 이름만 적을 때도 마주 보는 쪽은 묶는다", () => {
  expect(labelsOf(["pl", "pr", "gap"])).toEqual(["Horizontal padding", "Gap"])
  expect(labelsOf(["ml"])).toEqual(["Margin left"])
})

it("종류는 그대로, 이름 없는 상태는 지금 상태라고 적는다", () => {
  const nameOfKind = (name?: string) =>
    kindName({ id: "a.tsx:1", kind: "v", cls: "p-2", name })
  expect(["size=sm", "?", "", undefined].map(nameOfKind)).toEqual([
    "size=sm",
    "지금 상태",
    "",
    "",
  ])
})

it("정해진 방식은 피그마에서 보던 말로 적는다", () => {
  expect(lines({ w: "hug", h: "40" }, { w: "fill", h: "36" })).toEqual([
    "Width Fill→Hug",
    "Height 36→40",
  ])
  expect(lines({ w: "24", h: "24" }, { w: "20", h: "20" })).toEqual([
    "Dimensions 20→24",
  ])
  expect(lines({ maxw: "240" }, { maxw: "none" })).toEqual([
    "Max width 없음→240",
  ])
  expect(
    lines(
      { weight: "700", align: "center", clamp: "2", wrap: "keep" },
      { weight: "600", align: "left", clamp: "none", wrap: "normal" }
    )
  ).toEqual([
    "Weight SemiBold→Bold",
    "Text align Left→Center",
    "Truncate text 없음→2줄",
    "Wrap style 글자 단위→단어 단위",
  ])
  expect(lines({ shadow: "0 4 20 0 #8e96a9 12" }, { shadow: "none" })).toEqual([
    "Drop shadow 없음→0 4 20 0 #8e96a9 12%",
  ])
})

it("정렬은 안을 놓는 방향에 맞춰 가로·세로로 적는다", () => {
  const values = { items: "center", justify: "end" }
  const before = { items: "stretch", justify: "start" }
  expect(lines(values, before, "col")).toEqual([
    "Horizontal align Left→Center",
    "Vertical align Top→Bottom",
  ])
  expect(lines(values, before, "row")).toEqual([
    "Vertical align Top→Center",
    "Horizontal align Left→Right",
  ])
  expect(lines({ justify: "between" }, before, "row")).toEqual([
    "Horizontal align Left→Space between",
  ])
})

it("보이는 레이어를 바깥부터 깊이와 함께 읽는다", () => {
  document.body.innerHTML = `<div data-ds="a"><p><button data-ds="b">저장</button></p><i data-ds="hidden"></i></div>`
  for (const el of document.querySelectorAll("div,button")) {
    el.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10)
    el.checkVisibility = () => true
  }
  expect(readLayers(document).map((l) => [l.name, l.depth])).toEqual([
    ["Frame · 저장", 0],
    ["Button · 저장", 1],
  ])
  document.body.innerHTML = `<div><div class="gm-style">키 입력작업</div></div>`
  expect(nameOf(document.body.children[0])).toBe("Frame · 지도")
})
