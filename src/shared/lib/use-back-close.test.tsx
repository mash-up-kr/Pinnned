// @vitest-environment jsdom
import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useBackClose } from "./use-back-close"

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

function Overlay({ open, onBack }: { open: boolean; onBack: () => void }) {
  useBackClose(open, onBack)
  return null
}

const popped = () =>
  new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true })
  )

function setup() {
  const root = createRoot(document.createElement("div"))
  const render = (node: React.ReactNode) => act(() => root.render(node))
  return { root, render }
}

describe("useBackClose", () => {
  afterEach(() => vi.useRealTimers())

  it("기기 뒤로가기는 오버레이만 닫고 페이지 히스토리는 그대로 둔다", async () => {
    const { root, render } = setup()
    const length = window.history.length
    const onBack = vi.fn()
    render(<Overlay open onBack={onBack} />)
    expect(window.history.length).toBe(length + 1)

    const pop = popped()
    window.history.back()
    await pop
    expect(onBack).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
  })

  it("버튼으로 닫으면 쌓은 항목을 걷어내 다음 뒤로가기가 이전 화면으로 간다", async () => {
    const { root, render } = setup()
    const onBack = vi.fn()
    render(<Overlay open onBack={onBack} />)
    const pushed: unknown = window.history.state

    const pop = popped()
    render(<Overlay open={false} onBack={onBack} />)
    await pop
    expect(window.history.state).not.toBe(pushed)
    expect(onBack).not.toHaveBeenCalled()
    act(() => root.unmount())
  })

  it("닫으면서 다른 화면으로 갔다가 돌아오면 닫힌 항목은 건너뛴다", async () => {
    const { root, render } = setup()
    window.history.replaceState({ page: "base" }, "")
    const onBack = vi.fn()
    render(<Overlay open onBack={onBack} />)
    render(<Overlay open={false} onBack={onBack} />)
    window.history.pushState({ page: "next" }, "")
    await new Promise((resolve) => setTimeout(resolve))

    const pops = new Promise<void>((resolve) => {
      let count = 0
      const onPop = () => {
        count += 1
        if (count < 2) return
        window.removeEventListener("popstate", onPop)
        resolve()
      }
      window.addEventListener("popstate", onPop)
    })
    window.history.back()
    await pops
    expect(window.history.state).toEqual({ page: "base" })
    expect(onBack).not.toHaveBeenCalled()
    act(() => root.unmount())
  })

  it("겹친 오버레이는 뒤로가기 한 번에 위의 것만 닫힌다", async () => {
    const { root, render } = setup()
    const lower = vi.fn()
    const upper = vi.fn()
    render(
      <>
        <Overlay open onBack={lower} />
        <Overlay open onBack={upper} />
      </>
    )

    const pop = popped()
    window.history.back()
    await pop
    expect(upper).toHaveBeenCalledTimes(1)
    expect(lower).not.toHaveBeenCalled()
    act(() => root.unmount())
  })
})
