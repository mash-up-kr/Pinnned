// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { InviteAppPrompt } from "./index"

vi.mock("@/shared/lib/locale-context", () => ({
  useTranslation: () => (ko: string) => ko,
}))
vi.mock("@/shared/ui/app-splash", () => ({ AppSplash: () => null }))
vi.mock("@/entities/travel-pot", () => ({ setPendingInviteCode: vi.fn() }))

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.restoreAllMocks()
})

function mount(userAgent: string, code: string | undefined = "LMLOQN") {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent)
  return render(
    <InviteAppPrompt inviteCode={code}>
      <p>웹 참여 화면</p>
    </InviteAppPrompt>
  )
}

describe("아이폰 초대 앱 열기", () => {
  it("로그인 화면을 마운트하기 전에 스킴·스토어 선택을 제공한다", () => {
    mount("Mozilla/5.0 (iPhone) Instagram")
    expect(screen.queryByText("웹 참여 화면")).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("dialog"))
    expect(screen.getByText("앱에서 열기").getAttribute("href")).toBe(
      "pinnned://pot-start?inviteCode=lmloqn"
    )
    expect(screen.getByText("설치 / 업데이트").getAttribute("href")).toBe(
      "https://apps.apple.com/app/id6826485099"
    )
  })

  it("웹 계속 선택 후 같은 초대는 새로고침해도 다시 막지 않는다", () => {
    const view = mount("iPhone")
    fireEvent.click(screen.getByText("웹으로 계속하기"))
    expect(screen.getByText("웹 참여 화면")).toBeDefined()
    view.unmount()
    mount("iPhone")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByText("웹 참여 화면")).toBeDefined()
  })

  it.each(["iPhone PinnnedApp", "Android", "Windows", "iPad"])(
    "%s에서는 팝업을 띄우지 않는다",
    (ua) => {
      mount(ua)
      expect(screen.queryByRole("dialog")).toBeNull()
      expect(screen.getByText("웹 참여 화면")).toBeDefined()
    }
  )

  it("유효하지 않은 초대는 팝업 없이 기존 흐름을 따른다", () => {
    mount("iPhone", "invalid")
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})
