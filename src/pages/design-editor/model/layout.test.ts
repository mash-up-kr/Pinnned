import { expect, it } from "vitest"

import { findBreaks } from "./layout"
import type { TextShape } from "./layout"

const shape = (text: string, top: number, more = {}): TextShape => ({
  text,
  lines: 1,
  clipped: false,
  outside: false,
  box: { left: 0, top, right: 100, bottom: top + 20 },
  layer: null,
  ...more,
})

it("고친 뒤 새로 깨진 곳만 찾는다", () => {
  const before = [shape("마이페이지", 0), shape("이용 약관", 40)]
  expect(findBreaks(before, before)).toEqual([])
  expect(
    findBreaks(before, [shape("마이페이지", 0, { lines: 2 }), before[1]])
  ).toEqual(["‘마이페이지’ 글자가 2줄로 나뉘어요"])
  expect(
    findBreaks(before, [before[0], shape("이용 약관", 40, { clipped: true })])
  ).toEqual(["‘이용 약관’ 글자가 잘려요"])
  expect(findBreaks(before, [before[0], shape("이용 약관", 10)])).toEqual([
    "‘마이페이지’와 ‘이용 약관’ 글자가 겹쳐요",
  ])
})

it("원래 두 줄이거나 잘리던 글자, 다른 층과의 겹침은 넘어간다", () => {
  const old = [
    shape("긴 설명", 0, { lines: 2, clipped: true }),
    shape("하단 탭", 60, { layer: {} }),
  ]
  expect(
    findBreaks(old, [shape("긴 설명", 50, { lines: 3, clipped: true }), old[1]])
  ).toEqual([])
})
