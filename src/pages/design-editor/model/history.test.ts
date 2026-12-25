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
  let h = record(startHistory([]), edits("색"), 0)
  h = record(h, edits("여백"), 10)
  expect(undo(h).now).toEqual(edits("색"))
  expect(undo(undo(undo(h))).now).toEqual([])
  expect(redo(undo(h)).now).toEqual(edits("여백"))
  expect(redo(h)).toBe(h)
})

it("이어서 끈 값은 한 번에 되돌린다", () => {
  let h = startHistory([])
  for (const at of [0, 100, 200]) h = record(h, edits(String(at)), at, "pt")
  expect(undo(h).now).toEqual([])
  // 잠시 쉬었거나 다른 값을 바꾸면 따로 돌아간다
  expect(undo(record(h, edits("다시"), 2000, "pt")).now).toEqual(edits("200"))
  expect(undo(record(h, edits("다른"), 210, "pb")).now).toEqual(edits("200"))
})

it("되돌린 뒤 새로 고치면 다시 적용할 것이 없다", () => {
  const h = record(undo(record(startHistory([]), edits("1"), 0)), edits("2"), 5)
  expect(redo(h).now).toEqual(edits("2"))
})
