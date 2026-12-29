import { expect, it } from "vitest"

import { record, redo, startHistory, undo } from "./history"
import type { Edit } from "./edits"

const edits = (label: string): Array<Edit> => [
  {
    target: { id: "a.tsx:1", kind: "s", cls: "" },
    label,
    values: {},
    before: {},
  },
]

it("변경을 하나씩 되돌리고 다시 적용한다", () => {
  let h = record(startHistory<Array<Edit>>([]), edits("색"))
  h = record(h, edits("여백"))
  expect(undo(h).now).toEqual(edits("색"))
  expect(undo(undo(undo(h))).now).toEqual([])
  expect(redo(undo(h)).now).toEqual(edits("여백"))
  expect(redo(h)).toBe(h)
})

it("한 번에 입력하거나 끈 값은 오래 걸려도 한 번에 되돌린다", () => {
  let h = startHistory<Array<Edit>>([])
  for (const v of ["1", "12", "125"]) h = record(h, edits(v), "pt 1")
  expect(undo(h).now).toEqual([])
  // 다시 잡았거나 다른 값을 바꾸면 따로 돌아간다
  expect(undo(record(h, edits("다시"), "pt 2")).now).toEqual(edits("125"))
  expect(undo(record(h, edits("다른"), "pb 1")).now).toEqual(edits("125"))
  // 되돌린 뒤 이어서 쓴 값은 새 변경이다
  expect(undo(record(undo(h), edits("9"), "pt 1")).now).toEqual([])
})

it("되돌린 뒤 새로 고치면 다시 적용할 것이 없다", () => {
  const h = record(
    undo(record(startHistory<Array<Edit>>([]), edits("1"))),
    edits("2")
  )
  expect(redo(h).now).toEqual(edits("2"))
})

it("고친 레이어와 토큰을 한 기록에서 순서대로 되돌린다", () => {
  let h = record(startHistory({ edits: edits("처음"), vars: {} }), {
    edits: edits("처음"),
    vars: { "text-h5": "19px" },
  })
  h = record(h, { edits: edits("색"), vars: { "text-h5": "19px" } })
  expect(undo(h).now).toEqual({
    edits: edits("처음"),
    vars: { "text-h5": "19px" },
  })
  expect(undo(undo(h)).now.vars).toEqual({})
})
