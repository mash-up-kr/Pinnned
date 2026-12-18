import { AppPreview } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { MyPagePage } from "@/pages/my-page/ui/MyPagePage"

function Preview({
  language = "ko",
  potStatus = "ready",
  partyCount = 1,
}: {
  language?: Locale
  potStatus?: "ready" | "error" | "empty"
  partyCount?: number
}) {
  return (
    <AppPreview
      path="/my-page"
      component={MyPagePage}
      language={language}
      options={{ authenticated: true, potStatus, partyCount }}
    />
  )
}

const meta = {
  id: "ui-changes-my-page",
  title: "Figma 최신화/마이페이지 및 피드백/마이페이지",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-11-05 · #167. 피드백 진입 행과 활성 하단 탭. Figma 3065-17083. */
export const Default: Story = { name: "마이페이지와 하단 탭" }
export const Scrolling: Story = {
  name: "스크롤할 때 상단 헤더 고정",
  args: { partyCount: 24 },
}
export const Empty: Story = { name: "빈 팟 목록", args: { potStatus: "empty" } }
export const Error: Story = {
  name: "팟 조회 실패",
  args: { potStatus: "error" },
}
export const English: Story = { name: "영어", args: { language: "en" } }
