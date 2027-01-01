// @vitest-environment jsdom
import { expect, it } from "vitest"

import { findBreaks, findEscapes } from "./layout"
import type { TextShape } from "./layout"

const shape = (text: string, top: number, more = {}): TextShape => ({
  text,
  lines: 1,
  clipped: false,
  outside: false,
  sideways: false,
  clamp: "none",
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

it("일부러 켜고 끈 말줄임은 깨진 것이 아니다", () => {
  const long = [shape("긴 설명", 0)]
  expect(
    findBreaks(long, [shape("긴 설명", 0, { clipped: true, clamp: "1" })])
  ).toEqual([])
  expect(
    findBreaks(
      [shape("긴 설명", 0, { clipped: true, clamp: "1" })],
      [shape("긴 설명", 0, { lines: 2, clamp: "2" })]
    )
  ).toEqual([])
  // 말줄임이 있던 글자라도 다른 것을 고쳐 잘렸으면 알린다
  expect(
    findBreaks(
      [shape("긴 설명", 0, { clamp: "1" })],
      [shape("긴 설명", 0, { clipped: true, clamp: "1" })]
    )
  ).toEqual(["‘긴 설명’ 글자가 잘려요"])
})

it("옆으로 넘겨 보는 목록은 화면 밖으로 나가도 괜찮다", () => {
  const out = [shape("키워드", 0, { outside: true })]
  expect(findBreaks([shape("키워드", 0, { sideways: true })], out)).toEqual([])
  expect(findBreaks([shape("키워드", 0)], out)).toEqual([
    "‘키워드’ 글자가 화면 밖으로 나가요",
  ])
})

it("고친 뒤 화면 밖으로 나간 상자를 바깥 것만 찾는다", () => {
  const card = document.createElement("div")
  card.innerHTML = "<p></p>"
  const box = (el: Element, name: string, more = {}) => ({
    el,
    name,
    outside: false,
    sideways: false,
    ...more,
  })
  const before = [box(card, "Frame · 카드"), box(card.children[0], "Text")]
  expect(findEscapes(before, before)).toEqual([])
  expect(
    findEscapes(before, [
      box(card, "Frame · 카드", { outside: true }),
      box(card.children[0], "Text", { outside: true }),
    ])
  ).toEqual(["‘Frame · 카드’ 레이어가 화면 밖으로 나가요"])
  // 원래 나가 있었거나 옆으로 넘겨 보는 목록 안이면 넘어간다
  for (const old of [{ outside: true }, { sideways: true }])
    expect(
      findEscapes(
        [box(card, "Frame · 카드", old)],
        [box(card, "Frame · 카드", { outside: true })]
      )
    ).toEqual([])
})
