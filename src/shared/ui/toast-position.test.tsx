// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"

import { toastBottom } from "./toast"

/** 화면 높이 800 — top부터 바닥까지 차지하는 하단 고정 요소 */
function addAnchor(top: number, style = "") {
  const el = document.createElement("div")
  el.setAttribute("data-toast-anchor", "")
  el.style.cssText = style
  el.getBoundingClientRect = () => new DOMRect(0, top, 375, 800 - top)
  document.body.append(el)
  return el
}

const place = () => toastBottom({ edge: 800, fallback: 36 })

describe("toastBottom", () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it("하단 고정 요소가 없으면 기본 위치", () => {
    expect(place()).toBe(36)
  })

  it("하단 고정 요소가 커지면 따라 올라가 항상 18px 위에 선다", () => {
    const el = addAnchor(626)
    document.elementsFromPoint = () => [el]
    expect(place()).toBe(800 - 626 + 18)
    el.getBoundingClientRect = () => new DOMRect(0, 580, 375, 220)
    expect(place()).toBe(800 - 580 + 18)
  })

  it("영역의 위쪽 여백은 빼고 보이는 내용 기준으로 잰다", () => {
    const el = addAnchor(600, "padding-top: 24px")
    document.elementsFromPoint = () => [el]
    expect(place()).toBe(800 - 624 + 18)
  })

  it("다른 화면에 덮인 요소는 무시한다", () => {
    const el = addAnchor(600)
    const cover = document.createElement("div")
    document.body.append(cover)
    document.elementsFromPoint = () => [cover, el]
    expect(place()).toBe(36)
  })

  it("팝업의 딤에 덮인 버튼은 그대로 피한다", () => {
    const el = addAnchor(600)
    const dim = document.createElement("div")
    dim.dataset.slot = "dialog-overlay"
    document.elementsFromPoint = () => [dim, el]
    expect(place()).toBe(800 - 600 + 18)
  })

  it("곧 나타날(visibility: hidden) 요소의 자리는 미리 비워 둔다", () => {
    addAnchor(600, "visibility: hidden")
    document.elementsFromPoint = () => []
    expect(place()).toBe(218)
  })

  it("화면 밖으로 밀려난 요소 때문에 기본 위치보다 내려가지 않는다", () => {
    const el = addAnchor(900)
    document.elementsFromPoint = () => [el]
    expect(place()).toBe(36)
  })
})

describe("하단 버튼 영역 표시", () => {
  it("하단 안전 여백과 CTA를 가진 화면은 data-toast-anchor를 붙인다", () => {
    const missing = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx") && !/\.(test|stories)\.tsx$/.test(f))
      // 마이페이지의 CTA는 모달 안에만 있고, 하단 고정 요소는 공용 BottomNav다
      .filter((f) => !f.endsWith("MyPagePage.tsx"))
      .filter((f) => {
        const code = readFileSync(join("src", f), "utf8")
        return (
          code.includes("<ButtonCta") &&
          /pb-\[[^\]]*safe-area-inset-bottom/.test(code) &&
          !code.includes("data-toast-anchor")
        )
      })
    expect(missing).toEqual([])
  })
})
