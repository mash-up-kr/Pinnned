import { userEvent, within } from "storybook/test"
import { AppPreview, PREVIEW_CODE } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { PotJoinPage } from "@/pages/pot-join/ui/PotJoinPage"

function PotJoinPreview() {
  return <PotJoinPage initialCode={PREVIEW_CODE} />
}

function Preview({ count = 1, pending = false, locale = "ko" as Locale }) {
  return (
    <AppPreview
      path="/pot-join"
      component={PotJoinPreview}
      language={locale}
      options={{ authenticated: true, members: count, pendingJoin: pending }}
    />
  )
}

const meta = {
  id: "ui-changes-ticket",
  title: "Figma 최신화/팟 초대 및 티켓/참여 확인 티켓",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-11-01~12-12 · #165 #189 #205. Figma 2588-37965. */
export const Single: Story = { name: "한 명 및 QR" }
/** 뷰포트 높이를 줄이면 제목과 하단 CTA 사이에 맞춰 티켓이 축소된다. */
export const Multiple: Story = {
  name: "여러 명과 하단 여백",
  args: { count: 4 },
}
export const Pending: Story = {
  name: "참여 중",
  args: { count: 4, pending: true },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      await within(canvasElement).findByRole("button", { name: "맞아요" })
    )
  },
}
export const English: Story = { name: "영어", args: { count: 4, locale: "en" } }
