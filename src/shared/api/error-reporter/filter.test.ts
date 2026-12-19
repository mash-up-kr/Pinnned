import { describe, expect, it } from "vitest"

import { shouldIgnoreError } from "./filter"

const OWN_STACK =
  "TypeError: Cannot read properties of undefined\n    at https://www.pinnned.co.kr/assets/index-abc.js:1:100"

describe("shouldIgnoreError", () => {
  it("크로스오리진 스크립트의 'Script error.'는 무시한다", () => {
    expect(shouldIgnoreError({ message: "Script error." })).toBe(true)
  })

  it("ResizeObserver 루프 경고는 무시한다", () => {
    expect(
      shouldIgnoreError({
        message:
          "ResizeObserver loop completed with undelivered notifications.",
      })
    ).toBe(true)
    expect(
      shouldIgnoreError({ message: "ResizeObserver loop limit exceeded" })
    ).toBe(true)
  })

  it("사용자가 취소한 요청(AbortError)은 무시한다", () => {
    expect(
      shouldIgnoreError({ message: "AbortError: The user aborted a request." })
    ).toBe(true)
  })

  it("DOMException AbortError는 message에 이름이 없어도 name으로 무시한다", () => {
    expect(
      shouldIgnoreError({
        name: "AbortError",
        message: "Transition was skipped. New ViewTransition started",
      })
    ).toBe(true)
  })

  it("탭이 숨겨져 건너뛴 View transition은 무시한다", () => {
    expect(
      shouldIgnoreError({
        name: "InvalidStateError",
        message:
          "View transition was skipped because document visibility state is hidden.",
      })
    ).toBe(true)
  })

  it("스택 프레임이 전부 Clarity면 무시한다", () => {
    expect(
      shouldIgnoreError({
        message: "x is not a function",
        stack:
          "TypeError: x is not a function\n    at https://www.clarity.ms/tag/xl5xvglqsb:1:200\n    at https://www.clarity.ms/s/0.8.1/clarity.js:2:10",
      })
    ).toBe(true)
  })

  it("스택 프레임이 전부 브라우저 확장이면 무시한다", () => {
    expect(
      shouldIgnoreError({
        message: "boom",
        stack: "Error: boom\n    at chrome-extension://abc/content.js:10:5",
      })
    ).toBe(true)
  })

  it("스택 프레임이 전부 gtag면 무시한다", () => {
    expect(
      shouldIgnoreError({
        message: "boom",
        stack:
          "Error: boom\n    at https://www.googletagmanager.com/gtag/js?id=G-1:3:4",
      })
    ).toBe(true)
  })

  it("자사 번들 프레임이 하나라도 있으면 보낸다", () => {
    expect(
      shouldIgnoreError({
        message: "Cannot read properties of undefined",
        stack:
          "TypeError: x\n    at https://www.clarity.ms/tag/x:1:1\n" + OWN_STACK,
      })
    ).toBe(false)
  })

  it("스택이 없는 일반 에러는 보낸다", () => {
    expect(shouldIgnoreError({ message: "something broke" })).toBe(false)
  })

  it("'Failed to fetch'는 스택이 없어도 보낸다 (API 실패 경로가 따로 분류)", () => {
    expect(shouldIgnoreError({ message: "Failed to fetch" })).toBe(false)
  })

  it("브라우저가 중단한 View transition(InvalidStateError)은 무시한다", () => {
    for (const reason of ["Document hidden", "Viewport size changed"]) {
      expect(
        shouldIgnoreError({
          message: `InvalidStateError: Transition was aborted because of invalid state. ${reason}`,
        })
      ).toBe(true)
    }
  })

  it("브라우저가 건너뛰거나 중단한 View transition은 문구가 달라도 무시한다", () => {
    for (const message of [
      "Transition was skipped",
      "Old view transition aborted by new view transition.",
      "View transition was skipped because of a reason we have not seen yet.",
      "Transition was aborted because of invalid state",
    ])
      expect(shouldIgnoreError({ message })).toBe(true)
  })

  it("우리 쪽 원인일 수 있는 View transition 오류는 보낸다", () => {
    for (const message of [
      "Transition was aborted because of timeout in DOM update",
      "View transition update callback timed out",
      "document.startViewTransition is not a function",
    ])
      expect(shouldIgnoreError({ name: "TimeoutError", message })).toBe(false)
  })

  it("Safari view transition 건너뜀·WebKit 미디어 컨트롤·인앱 주입 스크립트 에러는 무시한다", () => {
    for (const message of [
      "InvalidStateError: Skipping view transition because document visibility state has become hidden.",
      "ReferenceError: Can't find variable: EmptyRanges",
      "TypeError: undefined is not an object (evaluating 'window.webkit.messageHandlers')",
    ]) {
      expect(shouldIgnoreError({ message })).toBe(true)
    }
  })

  it("사용자 요청으로 DB가 삭제된 브라우저 에러는 무시한다", () => {
    expect(
      shouldIgnoreError({
        message: "UnknownError: Database deleted by request of the user",
      })
    ).toBe(true)
  })

  it("인앱 브라우저 주입 스크립트(iabjs://)만 스택에 있으면 무시한다", () => {
    expect(
      shouldIgnoreError({
        message: "Error: Error invoking postMessage: Java object is gone",
        stack:
          "Error: x\n    at sendDataToNative (iabjs://navigation_performance_logger_android:1:11722)",
      })
    ).toBe(true)
    expect(
      shouldIgnoreError({
        message: "Error: x",
        stack: `Error: x\n    at iabjs://a:1:1\n    at ${OWN_STACK.split("at ")[1]}`,
      })
    ).toBe(false)
  })
})
