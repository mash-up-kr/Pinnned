import { AppPreview } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { BlockedUsersPage } from "@/pages/my-page/ui/BlockedUsersPage"

function Preview({
  state = "list",
  locale = "ko",
}: {
  state?: "list" | "empty" | "error"
  locale?: Locale
}) {
  return (
    <AppPreview
      path="/my-page/blocked-users"
      component={BlockedUsersPage}
      language={locale}
      options={{ authenticated: true, blocked: state }}
    />
  )
}

const meta = {
  id: "ui-changes-blocked-users",
  title: "Figma 최신화/사진 신고 및 차단/차단한 사용자",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-11-06 · #168. 해제하면 성공 토스트와 빈 상태가 표시된다. */
export const List: Story = { name: "목록 및 해제" }
export const Empty: Story = { name: "빈 목록", args: { state: "empty" } }
export const Error: Story = { name: "조회 오류", args: { state: "error" } }
export const English: Story = { name: "영어", args: { locale: "en" } }
