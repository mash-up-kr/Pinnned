// @vitest-environment jsdom
import { expect, it } from "vitest"

import { findLayer, describe as nameOf, readLayers } from "./layers"
import { parseTarget } from "./edits"

const first = (html: string) => {
  document.body.innerHTML = html
  return document.body.firstElementChild!
}

it.each([
  ["글자가 먼저", `<button aria-label="닫기">취소</button>`, "Button · 취소"],
  [
    "글자 없는 버튼",
    `<button aria-label="뒤로 가기"><svg></svg></button>`,
    "Button · 뒤로 가기",
  ],
  ["사진 설명", `<img alt="지도" src="/a/icon-map.svg">`, "Image · 지도"],
  [
    "그림 파일 이름",
    `<img alt="" src="/src/icon-map.svg?v=1">`,
    "Image · icon-map",
  ],
  [
    "내용이 주소인 그림",
    `<img alt="" src="data:image/svg+xml,%3Csvg/%3E">`,
    "Image",
  ],
  [
    "아이콘",
    `<svg class="lucide lucide-arrow-left size-6"></svg>`,
    "Image · arrow-left",
  ],
  ["입력 칸", `<input placeholder="팟 이름">`, "Input · 팟 이름"],
  [
    "안쪽 이름을 빌림",
    `<div><i></i><button aria-label="더보기"></button></div>`,
    "Frame · 더보기",
  ],
  [
    "안쪽 사진",
    `<div><img alt="" src="/icon-map.svg"></div>`,
    "Frame · icon-map",
  ],
  ["빈 상자", `<div></div>`, "Frame"],
])("%s", (_, html, name) => expect(nameOf(first(html))).toBe(name))

it("나란히 놓인 글자는 띄어 쓰고, 한 덩어리는 그대로 둔다", () => {
  expect(nameOf(first(`<div><b>삭제</b><b>나가기</b></div>`))).toBe(
    "Frame · 삭제 나가기"
  )
  const score = first(`<p>1</p>`)
  score.append("점")
  expect(nameOf(score)).toBe("Text · 1점")
})

it("이름 없는 그림은 자신이 든 버튼이나 카드의 이름을 빌린다", () => {
  first(`<button><i><img alt="" src="data:,"></i>카카오로 시작</button>`)
  expect(nameOf(document.querySelector("img")!)).toBe("Image · 카카오로 시작")
  first(`<main>긴 화면 글<img alt="" src="data:,"></main>`)
  expect(nameOf(document.querySelector("img")!)).toBe("Image")
})

it("얇은 빈 상자는 선이라고 부른다", () => {
  const el = first(`<div></div>`)
  el.getBoundingClientRect = () => new DOMRect(0, 0, 343, 1)
  expect(nameOf(el)).toBe("Line")
})

const show = (el: Element, w: number, h: number, visible = true, x = 0) => {
  el.getBoundingClientRect = () => new DOMRect(x, 0, w, h)
  el.checkVisibility = () => visible
}

it("화면 낭독기만 읽는 1px 글자는 목록에 없다", () => {
  first(`<h1 data-ds="a">숨은 제목</h1><hr data-ds="b">`)
  const [hidden, line] = document.querySelectorAll("[data-ds]")
  show(hidden, 1, 1)
  show(line, 343, 1)
  expect(readLayers(document).map((l) => l.el)).toEqual([line])
})

it("닫힌 창 안의 레이어는 찾지 않고, 옆으로 넘겨야 보이는 것은 찾는다", () => {
  first(`<b data-ds="a|s|p-1"></b><b data-ds="a|s|p-1"></b>`)
  const [closed, aside] = document.querySelectorAll("[data-ds]")
  const target = parseTarget("a|s|p-1")
  show(closed, 0, 0, false)
  show(aside, 0, 0, false)
  expect(findLayer(document, target)).toBeUndefined()
  show(aside, 10, 10, true, 900)
  expect(findLayer(document, target)).toBe(aside)
})
